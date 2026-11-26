import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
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
  getEffectiveManualProbesUsedToday,
  getOrCreateTenantProfile,
  getPlanLimits,
} from '../../lib/plan-guard.js';
import { getEmailVerificationInfo } from '../../lib/ses-identity.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);
const sesClient = tracer.captureAWSv3Client(new SESv2Client({}));

const TABLE_NAME = process.env.TABLE_NAME || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const email = extractTenantEmail(event);

    const profile = await getOrCreateTenantProfile(docClient, TABLE_NAME, tenantId, email);
    const limits = getPlanLimits(profile.plan);

    const [monitorCountResult, emailVerification] = await Promise.all([
      docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
          ExpressionAttributeValues: {
            ':pk': `TENANT#${tenantId}`,
            ':skPrefix': 'MONITOR#',
          },
          Select: 'COUNT',
        })
      ),
      getEmailVerificationInfo(sesClient, email ?? profile.email),
    ]);

    const monitorsCount = monitorCountResult?.Count ?? 0;
    const manualProbesUsedToday = getEffectiveManualProbesUsedToday(profile);
    const manualProbesRemaining = Math.max(0, limits.maxDailyManualProbes - manualProbesUsedToday);

    logger.info('Fetched tenant account & quota usage', {
      tenantId,
      plan: profile.plan,
      monitorsCount,
      manualProbesUsedToday,
      emailVerification,
    });

    return jsonResponse(200, {
      profile: {
        ...profile,
        manualProbesUsedToday,
      },
      limits,
      usage: {
        monitorsCount,
        manualProbesUsedToday,
        manualProbesRemaining,
      },
      emailVerification,
    });
  } catch (err: unknown) {
    logger.error('Error fetching account profile', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
