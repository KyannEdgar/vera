import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { UpdateMonitorInputSchema } from '@vera/shared';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { validateUrlForSsrf } from '../../lib/ssrf-guard.js';
import {
  extractTenantEmail,
  extractTenantId,
  jsonResponse,
  errorResponse,
} from '../../lib/api-response.js';
import {
  PlanLimitError,
  enforceMonitorUpdateLimits,
  getOrCreateTenantProfile,
} from '../../lib/plan-guard.js';
import { ensureSandboxEmailsVerificationRequested } from '../../lib/ses-identity.js';
import { SchedulerRepository } from '../../repositories/scheduler.repo.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);
const sesClient = tracer.captureAWSv3Client(new SESv2Client({}));
const schedulerRepo = new SchedulerRepository();

const TABLE_NAME = process.env.TABLE_NAME || '';
const SCHEDULE_GROUP_NAME = process.env.SCHEDULE_GROUP_NAME || '';
const HEALTH_CHECK_WORKER_ARN = process.env.HEALTH_CHECK_WORKER_ARN || '';
const SCHEDULER_ROLE_ARN = process.env.SCHEDULER_ROLE_ARN || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const ownerEmail = extractTenantEmail(event);
    const monitorId = event.pathParameters?.monitorId;

    if (!monitorId) {
      return errorResponse(400, 'Missing monitorId path parameter');
    }

    if (!event.body) {
      return errorResponse(400, 'Request body is required');
    }

    const parseResult = UpdateMonitorInputSchema.safeParse(JSON.parse(event.body));
    if (!parseResult.success) {
      return errorResponse(400, 'Validation failed', parseResult.error.format());
    }

    const updates = parseResult.data;
    if (Object.keys(updates).length === 0) {
      return errorResponse(400, 'At least one field to update must be provided');
    }

    // 1. Sync tenant profile email and enforce plan quotas if interval or alert emails change
    const profile = await getOrCreateTenantProfile(docClient, TABLE_NAME, tenantId, ownerEmail);
    if (updates.intervalMinutes !== undefined || updates.alertEmails !== undefined) {
      try {
        enforceMonitorUpdateLimits(profile, {
          intervalMinutes: updates.intervalMinutes,
          alertEmails: updates.alertEmails,
        });
      } catch (limitErr) {
        if (limitErr instanceof PlanLimitError) {
          return errorResponse(limitErr.statusCode, limitErr.message);
        }
        throw limitErr;
      }
    }

    // 2. Fetch existing monitor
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

    const current = existing.Item;

    // SSRF verification if URL changes
    if (updates.url && updates.url !== current.url) {
      try {
        await validateUrlForSsrf(updates.url);
      } catch (ssrfErr) {
        return errorResponse(
          400,
          `Forbidden URL: ${ssrfErr instanceof Error ? ssrfErr.message : 'Invalid target URL'}`
        );
      }
    }

    const newUrl = updates.url ?? current.url;
    const newInterval = updates.intervalMinutes ?? current.intervalMinutes;
    const newTimeout = updates.timeoutMs ?? current.timeoutMs;
    const newMethod = updates.method ?? current.method;
    const newName = updates.name ?? current.name;
    const newAlertEnabled = updates.alertEnabled ?? current.alertEnabled ?? true;
    const newAlertEmails = updates.alertEmails ?? current.alertEmails ?? [];
    const newFailureThreshold = updates.failureThreshold ?? current.failureThreshold ?? 2;
    const newSlowThresholdMs = updates.slowThresholdMs ?? current.slowThresholdMs ?? 400;
    const newOwnerEmail = ownerEmail ?? profile.email ?? current.ownerEmail;
    const updatedAt = new Date().toISOString();

    // 3. Update DynamoDB record
    await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
        UpdateExpression:
          'SET #name = :name, #url = :url, intervalMinutes = :int, timeoutMs = :to, #method = :m, alertEnabled = :ae, alertEmails = :aem, failureThreshold = :ft, slowThresholdMs = :st, updatedAt = :u' +
          (newOwnerEmail ? ', ownerEmail = :oe' : ''),
        ExpressionAttributeNames: {
          '#name': 'name',
          '#url': 'url',
          '#method': 'method',
        },
        ExpressionAttributeValues: {
          ':name': newName,
          ':url': newUrl,
          ':int': newInterval,
          ':to': newTimeout,
          ':m': newMethod,
          ':ae': newAlertEnabled,
          ':aem': newAlertEmails,
          ':ft': newFailureThreshold,
          ':st': newSlowThresholdMs,
          ':u': updatedAt,
          ...(newOwnerEmail ? { ':oe': newOwnerEmail } : {}),
        },
      })
    );

    // 4. Sync EventBridge Schedule if scheduling parameters changed
    const scheduleChanged =
      updates.intervalMinutes !== undefined ||
      updates.url !== undefined ||
      updates.timeoutMs !== undefined ||
      updates.method !== undefined;

    if (scheduleChanged) {
      await schedulerRepo.updateSchedule({
        tenantId,
        monitorId,
        url: newUrl,
        intervalMinutes: newInterval,
        timeoutMs: newTimeout,
        method: newMethod,
        groupName: SCHEDULE_GROUP_NAME,
        targetArn: HEALTH_CHECK_WORKER_ARN,
        executionRoleArn: SCHEDULER_ROLE_ARN,
      });
    }

    if (updates.alertEmails && updates.alertEmails.length > 0) {
      const previousEmails = new Set(
        Array.isArray(current.alertEmails)
          ? current.alertEmails.map((e: string) => e.trim().toLowerCase())
          : []
      );
      const addedEmails = updates.alertEmails.filter(
        (e) => !previousEmails.has(e.trim().toLowerCase())
      );
      if (addedEmails.length > 0) {
        await ensureSandboxEmailsVerificationRequested(sesClient, addedEmails);
      }
    }

    logger.info('Updated monitor successfully', { tenantId, monitorId });

    const { PK, SK, ...currentSanitized } = current;
    void PK;
    void SK;

    return jsonResponse(200, {
      ...currentSanitized,
      name: newName,
      url: newUrl,
      intervalMinutes: newInterval,
      timeoutMs: newTimeout,
      method: newMethod,
      alertEnabled: newAlertEnabled,
      alertEmails: newAlertEmails,
      failureThreshold: newFailureThreshold,
      slowThresholdMs: newSlowThresholdMs,
      ...(newOwnerEmail ? { ownerEmail: newOwnerEmail } : {}),
      updatedAt,
    });
  } catch (err: unknown) {
    logger.error('Error updating monitor', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
