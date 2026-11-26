import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import {
  extractTenantEmail,
  extractTenantId,
  jsonResponse,
  errorResponse,
} from '../../lib/api-response.js';
import {
  PlanLimitError,
  consumeManualProbeQuota,
  getOrCreateTenantProfile,
} from '../../lib/plan-guard.js';
import { runMonitorProbe } from '../../lib/probe-runner.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);

const TABLE_NAME = process.env.TABLE_NAME || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const email = extractTenantEmail(event);
    const monitorId = event.pathParameters?.monitorId;

    if (!monitorId) {
      return errorResponse(400, 'Missing monitorId path parameter');
    }

    // 1. Verify monitor ownership before consuming manual probe quota
    const existing = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
      })
    );

    if (!existing.Item) {
      return errorResponse(404, `Monitor with ID ${monitorId} not found`);
    }

    const monitor = existing.Item;

    // 2. Enforce & consume daily manual "Probe Now" quota and persist latest account email
    const profile = await getOrCreateTenantProfile(docClient, TABLE_NAME, tenantId, email);
    let quota;
    try {
      quota = await consumeManualProbeQuota(docClient, TABLE_NAME, profile);
    } catch (limitErr) {
      if (limitErr instanceof PlanLimitError) {
        return errorResponse(limitErr.statusCode, limitErr.message);
      }
      throw limitErr;
    }

    // 3. Execute unified probe engine synchronously with account email fallback
    const result = await runMonitorProbe({
      tenantId,
      monitorId,
      url: String(monitor.url),
      timeoutMs: typeof monitor.timeoutMs === 'number' ? monitor.timeoutMs : 5000,
      method: monitor.method === 'HEAD' ? 'HEAD' : 'GET',
      fallbackOwnerEmail: profile.email ?? email,
    });

    logger.info('Executed manual probe now', {
      tenantId,
      monitorId,
      status: result.currentStatus,
      manualProbesRemaining: quota.remaining,
    });

    return jsonResponse(200, {
      monitorId,
      check: result.checkRecord,
      currentStatus: result.currentStatus,
      previousStatus: result.previousStatus,
      consecutiveFailures: result.consecutiveFailures,
      alertQueued: result.alertQueued,
      manualProbesUsedToday: quota.usedToday,
      manualProbesRemaining: quota.remaining,
      manualProbeLimit: quota.limit,
    });
  } catch (err: unknown) {
    logger.error('Error executing manual probe', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
