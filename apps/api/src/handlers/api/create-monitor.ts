import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { randomUUID } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { CreateMonitorInputSchema } from '@vera/shared';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { validateUrlForSsrf } from '../../lib/ssrf-guard.js';
import {
  extractTenantEmail,
  extractTenantId,
  jsonResponse,
  errorResponse,
  handleApiError,
} from '../../lib/api-response.js';
import {
  PlanLimitError,
  enforceMonitorCreationLimits,
  getOrCreateTenantProfile,
  getPlanLimits,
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

function isTransactionCanceled(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: string }).name === 'TransactionCanceledException'
  );
}

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const ownerEmail = extractTenantEmail(event);

    if (!event.body) {
      return errorResponse(400, 'Request body is required');
    }

    const parseResult = CreateMonitorInputSchema.safeParse(JSON.parse(event.body));
    if (!parseResult.success) {
      return errorResponse(400, 'Validation failed', parseResult.error.format());
    }

    const input = parseResult.data;

    // Resolve tenant profile and ensure monitorsCount is initialized for legacy profiles
    const profile = await getOrCreateTenantProfile(docClient, TABLE_NAME, tenantId, ownerEmail);
    const limits = getPlanLimits(profile.plan);

    let knownMonitorCount = profile.monitorsCount;
    if (knownMonitorCount === undefined) {
      const existingMonitors = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
          ExpressionAttributeValues: {
            ':pk': `TENANT#${tenantId}`,
            ':skPrefix': 'MONITOR#',
          },
          Select: 'COUNT',
        })
      );
      knownMonitorCount = existingMonitors?.Count ?? 0;

      // Seed monitorsCount once without overwriting concurrent atomic updates
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_NAME,
            Key: { PK: `TENANT#${tenantId}`, SK: 'PROFILE' },
            UpdateExpression: 'SET monitorsCount = if_not_exists(monitorsCount, :count)',
            ExpressionAttributeValues: { ':count': knownMonitorCount },
          })
        );
      } catch {
        // Non-fatal if profile write fails before atomic transaction check
      }
    }

    try {
      enforceMonitorCreationLimits(profile, knownMonitorCount, {
        intervalMinutes: input.intervalMinutes,
        alertEmails: input.alertEmails,
      });
    } catch (limitErr) {
      if (limitErr instanceof PlanLimitError) {
        return errorResponse(limitErr.statusCode, limitErr.message);
      }
      throw limitErr;
    }

    // Upfront SSRF Protection: Reject private/internal targets before creating monitor
    try {
      await validateUrlForSsrf(input.url);
    } catch (ssrfErr) {
      return errorResponse(
        400,
        `Forbidden URL: ${ssrfErr instanceof Error ? ssrfErr.message : 'Invalid target URL'}`
      );
    }

    const monitorId = randomUUID();
    const now = new Date().toISOString();
    const resolvedOwnerEmail = ownerEmail ?? profile.email;

    const monitorRecord = {
      tenantId,
      monitorId,
      name: input.name,
      url: input.url,
      intervalMinutes: input.intervalMinutes,
      timeoutMs: input.timeoutMs,
      method: input.method,
      alertEnabled: input.alertEnabled,
      alertEmails: input.alertEmails,
      ...(resolvedOwnerEmail ? { ownerEmail: resolvedOwnerEmail } : {}),
      failureThreshold: input.failureThreshold,
      slowThresholdMs: input.slowThresholdMs,
      consecutiveFailures: 0,
      currentStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    // 1. Atomically increment PROFILE.monitorsCount (< maxMonitors) and insert monitor record
    try {
      await docClient.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: TABLE_NAME,
                Key: { PK: `TENANT#${tenantId}`, SK: 'PROFILE' },
                UpdateExpression:
                  'SET monitorsCount = if_not_exists(monitorsCount, :zero) + :one, updatedAt = :now',
                ConditionExpression:
                  '(attribute_not_exists(monitorsCount) AND :zero < :maxMonitors) OR monitorsCount < :maxMonitors',
                ExpressionAttributeValues: {
                  ':zero': 0,
                  ':one': 1,
                  ':maxMonitors': limits.maxMonitors,
                  ':now': now,
                },
              },
            },
            {
              Put: {
                TableName: TABLE_NAME,
                Item: {
                  PK: `TENANT#${tenantId}`,
                  SK: `MONITOR#${monitorId}`,
                  ...monitorRecord,
                },
                ConditionExpression: 'attribute_not_exists(PK)',
              },
            },
          ],
        })
      );
    } catch (txErr) {
      if (isTransactionCanceled(txErr)) {
        return errorResponse(
          403,
          `${limits.label} tier limit reached. You can register a maximum of ${limits.maxMonitors} monitors.`
        );
      }
      throw txErr;
    }

    // 2. Provision recurring schedule in EventBridge Scheduler
    try {
      await schedulerRepo.createSchedule({
        tenantId,
        monitorId,
        url: input.url,
        intervalMinutes: input.intervalMinutes,
        timeoutMs: input.timeoutMs,
        method: input.method,
        groupName: SCHEDULE_GROUP_NAME,
        targetArn: HEALTH_CHECK_WORKER_ARN,
        executionRoleArn: SCHEDULER_ROLE_ARN,
      });
    } catch (schedErr) {
      logger.error('Failed to provision EventBridge schedule', { schedErr, monitorId });
      // Compensate: roll back both the monitor item and PROFILE.monitorsCount
      try {
        await docClient.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Delete: {
                  TableName: TABLE_NAME,
                  Key: { PK: `TENANT#${tenantId}`, SK: `MONITOR#${monitorId}` },
                },
              },
              {
                Update: {
                  TableName: TABLE_NAME,
                  Key: { PK: `TENANT#${tenantId}`, SK: 'PROFILE' },
                  UpdateExpression:
                    'SET monitorsCount = monitorsCount - :one, updatedAt = :now',
                  ConditionExpression: 'monitorsCount >= :one',
                  ExpressionAttributeValues: {
                    ':one': 1,
                    ':now': new Date().toISOString(),
                  },
                },
              },
            ],
          })
        );
      } catch {
        // Ignore rollback failure before propagating original scheduler error
      }
      throw schedErr;
    }

    if (input.alertEmails.length > 0) {
      await ensureSandboxEmailsVerificationRequested(sesClient, input.alertEmails);
    }

    logger.info('Successfully created monitor and schedule', { tenantId, monitorId });

    return jsonResponse(201, monitorRecord);
  } catch (err: unknown) {
    logger.error('Error creating monitor', { err });
    return handleApiError(err);
  }
};
