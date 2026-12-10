import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { randomUUID } from 'node:crypto';
import {
  DB_TTL_RETENTION_DAYS,
  type AlertEvent,
  type CheckLogRecord,
  type MonitorStatus,
} from '@vera/shared';
import { executeHttpProbe } from './http-probe.js';
import { logger } from './logger.js';
import { tracer } from './tracer.js';
import { SchedulerRepository } from '../repositories/scheduler.repo.js';

const defaultDdbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const defaultDocClient = DynamoDBDocumentClient.from(defaultDdbClient);
const defaultSqsClient = tracer.captureAWSv3Client(new SQSClient({}));
const defaultSchedulerRepo = new SchedulerRepository();

function isConditionalCheckFailed(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: string }).name === 'ConditionalCheckFailedException'
  );
}

async function cleanupOrphanedSchedule(monitorId: string): Promise<void> {
  const scheduleGroupName = process.env.SCHEDULE_GROUP_NAME || '';
  if (!scheduleGroupName) return;
  try {
    await defaultSchedulerRepo.deleteSchedule(monitorId, scheduleGroupName);
  } catch (err) {
    logger.warn('Failed to clean up lingering schedule for deleted monitor', {
      monitorId,
      err,
    });
  }
}

export interface ProbeRunnerParams {
  tenantId: string;
  monitorId: string;
  url: string;
  timeoutMs?: number;
  method?: 'GET' | 'HEAD';
  fallbackOwnerEmail?: string;
}

export interface ProbeExecutionResult {
  checkRecord: CheckLogRecord;
  previousStatus: MonitorStatus;
  currentStatus: MonitorStatus;
  consecutiveFailures: number;
  alertQueued: boolean;
  abortedDeleted?: boolean;
}

async function resolveProfileEmail(
  docClient: DynamoDBDocumentClient,
  tableName: string,
  tenantId: string
): Promise<string | undefined> {
  if (!tableName) return undefined;
  try {
    const profileRes = await docClient.send(
      new GetCommand({
        TableName: tableName,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: 'PROFILE',
        },
      })
    );
    const email = profileRes.Item?.email;
    return typeof email === 'string' && email.includes('@') ? email.trim().toLowerCase() : undefined;
  } catch {
    return undefined;
  }
}

export async function runMonitorProbe(
  params: ProbeRunnerParams
): Promise<ProbeExecutionResult> {
  const {
    tenantId,
    monitorId,
    url,
    timeoutMs = 5000,
    method = 'GET',
    fallbackOwnerEmail,
  } = params;
  const timestamp = new Date().toISOString();
  const checkId = `chk_${randomUUID()}`;
  const tableName = process.env.TABLE_NAME || '';
  const alertQueueUrl = process.env.ALERT_QUEUE_URL || '';
  const region = process.env.AWS_REGION || 'ap-southeast-1';

  logger.info('Executing monitor probe', { tenantId, monitorId, url });

  const ttl = Math.floor(Date.now() / 1000) + DB_TTL_RETENTION_DAYS * 86400;

  // 1. Read monitor state first; abort immediately if monitor was deleted
  let existingItem: Record<string, unknown> | undefined;
  let confirmedMissing = false;

  if (tableName) {
    try {
      const getResult = await defaultDocClient.send(
        new GetCommand({
          TableName: tableName,
          Key: {
            PK: `TENANT#${tenantId}`,
            SK: `MONITOR#${monitorId}`,
          },
        })
      );

      if (getResult.Item) {
        existingItem = getResult.Item;
      } else {
        confirmedMissing = true;
      }
    } catch (err) {
      logger.error('Failed to retrieve monitor state from DynamoDB', { err });
    }
  }

  if (confirmedMissing) {
    logger.warn('Monitor no longer exists; aborting probe and cleaning up schedule', {
      tenantId,
      monitorId,
    });
    await cleanupOrphanedSchedule(monitorId);
    return {
      checkRecord: {
        checkId,
        monitorId,
        tenantId,
        timestamp,
        status: 'UP',
        latencyMs: 0,
        ttl,
      },
      previousStatus: 'PENDING',
      currentStatus: 'PENDING',
      consecutiveFailures: 0,
      alertQueued: false,
      abortedDeleted: true,
    };
  }

  let previousStatus: MonitorStatus = 'UP';
  let monitorName = url;
  let failureThreshold = 2;
  let alertEnabled = true;
  let prevConsecutiveFailures = 0;
  let activeIncidentId: string | undefined;
  let storedOwnerEmail: string | undefined;
  let itemAlertEmails: string[] = [];

  if (existingItem) {
    previousStatus = (existingItem.currentStatus as MonitorStatus) || 'UP';
    monitorName = (existingItem.name as string) || url;
    if (typeof existingItem.failureThreshold === 'number' && existingItem.failureThreshold >= 1) {
      failureThreshold = existingItem.failureThreshold;
    }
    if (typeof existingItem.alertEnabled === 'boolean') {
      alertEnabled = existingItem.alertEnabled;
    }
    if (
      typeof existingItem.consecutiveFailures === 'number' &&
      existingItem.consecutiveFailures >= 0
    ) {
      prevConsecutiveFailures = existingItem.consecutiveFailures;
    }
    if (
      typeof existingItem.activeIncidentId === 'string' &&
      existingItem.activeIncidentId
    ) {
      activeIncidentId = existingItem.activeIncidentId;
    }
    itemAlertEmails = Array.isArray(existingItem.alertEmails)
      ? existingItem.alertEmails.filter((e): e is string => typeof e === 'string' && e.includes('@'))
      : [];
    storedOwnerEmail =
      typeof existingItem.ownerEmail === 'string' && existingItem.ownerEmail.includes('@')
        ? existingItem.ownerEmail
        : undefined;
  }

  // 2. Execute real SSRF-pinned HTTP/HTTPS probe with phase timings & TLS inspection
  const probe = await executeHttpProbe({ url, method, timeoutMs });
  const { status: probeStatus, statusCode, latencyMs, errorReason, timing, tls } = probe;

  if (probeStatus === 'DOWN') {
    logger.warn('Monitor probe failed', { error: errorReason, latencyMs, url });
  }

  // 3. Resolve authoritative recipient emails: monitor.alertEmails -> monitor.ownerEmail -> profile.email
  const normalizedFallbackOwner =
    fallbackOwnerEmail && fallbackOwnerEmail.includes('@')
      ? fallbackOwnerEmail.trim().toLowerCase()
      : undefined;

  let resolvedOwnerEmail = storedOwnerEmail ?? normalizedFallbackOwner;
  if (itemAlertEmails.length === 0 && !resolvedOwnerEmail) {
    resolvedOwnerEmail = await resolveProfileEmail(defaultDocClient, tableName, tenantId);
  }
  const recipientEmails =
    itemAlertEmails.length > 0
      ? itemAlertEmails
      : resolvedOwnerEmail
        ? [resolvedOwnerEmail]
        : [];

  // 4. Evaluate consecutive failure threshold & incident transitions
  let nextConsecutiveFailures = 0;
  let nextMonitorStatus: MonitorStatus = 'UP';
  let alertType: AlertEvent['type'] | null = null;
  let nextActiveIncidentId: string | null | undefined = activeIncidentId;

  if (probeStatus === 'DOWN') {
    nextConsecutiveFailures = prevConsecutiveFailures + 1;
    const thresholdReached = nextConsecutiveFailures >= failureThreshold;

    if (thresholdReached) {
      nextMonitorStatus = 'DOWN';
      if (previousStatus !== 'DOWN') {
        const newIncidentId = `INC-${randomUUID().slice(0, 6).toUpperCase()}`;
        nextActiveIncidentId = newIncidentId;
        try {
          await defaultDocClient.send(
            new PutCommand({
              TableName: tableName,
              Item: {
                PK: `TENANT#${tenantId}`,
                SK: `INCIDENT#${newIncidentId}`,
                incidentId: newIncidentId,
                monitorId,
                monitorName,
                tenantId,
                severity: 'CRITICAL',
                status: 'ACTIVE',
                startedAt: timestamp,
                httpCode: statusCode ?? null,
                rootCause: errorReason || 'Target endpoint failing consecutive probes',
                region,
                ttl,
              },
            })
          );
        } catch (incErr) {
          logger.error('Failed to persist opened incident record', { incErr, newIncidentId });
        }

        if (alertEnabled) {
          alertType = 'OUTAGE_DETECTED';
        }
      }
    } else {
      nextMonitorStatus = previousStatus === 'DOWN' ? 'DOWN' : previousStatus;
    }
  } else {
    nextConsecutiveFailures = 0;
    nextMonitorStatus = 'UP';
    if (previousStatus === 'DOWN') {
      if (activeIncidentId) {
        try {
          const existingInc = await defaultDocClient.send(
            new GetCommand({
              TableName: tableName,
              Key: {
                PK: `TENANT#${tenantId}`,
                SK: `INCIDENT#${activeIncidentId}`,
              },
            })
          );
          const startedAt =
            typeof existingInc.Item?.startedAt === 'string'
              ? existingInc.Item.startedAt
              : timestamp;
          const durationSeconds = Math.max(
            1,
            Math.round((Date.parse(timestamp) - Date.parse(startedAt)) / 1000)
          );
          await defaultDocClient.send(
            new UpdateCommand({
              TableName: tableName,
              Key: {
                PK: `TENANT#${tenantId}`,
                SK: `INCIDENT#${activeIncidentId}`,
              },
              UpdateExpression: 'SET #st = :res, resolvedAt = :ra, durationSeconds = :dur',
              ExpressionAttributeNames: { '#st': 'status' },
              ExpressionAttributeValues: {
                ':res': 'RESOLVED',
                ':ra': timestamp,
                ':dur': durationSeconds,
              },
            })
          );
        } catch (incErr) {
          logger.error('Failed to auto-resolve incident record', { incErr, activeIncidentId });
        }
        nextActiveIncidentId = null;
      }

      if (alertEnabled) {
        alertType = 'OUTAGE_RESOLVED';
      }
    }
  }

  // 5. Persist CheckLogRecord (30-day TTL)
  const checkRecord: CheckLogRecord = {
    checkId,
    monitorId,
    tenantId,
    timestamp,
    status: probeStatus,
    statusCode,
    latencyMs,
    errorReason,
    ...(timing ? { timing } : {}),
    ...(tls ? { tls } : {}),
    ttl,
  };

  await defaultDocClient.send(
    new PutCommand({
      TableName: tableName,
      Item: {
        PK: `MONITOR#${monitorId}`,
        SK: `CHECK#${timestamp}`,
        ...checkRecord,
      },
    })
  );

  // 6. Update monitor state, timings, TLS metadata, and ownerEmail backfill
  const setClauses = [
    'currentStatus = :status',
    'consecutiveFailures = :cf',
    'lastCheckTimestamp = :ts',
    'lastStatusCode = :sc',
    'lastLatencyMs = :lat',
    'updatedAt = :ts',
  ];
  const exprValues: Record<string, unknown> = {
    ':status': nextMonitorStatus,
    ':cf': nextConsecutiveFailures,
    ':ts': timestamp,
    ':sc': statusCode ?? null,
    ':lat': latencyMs,
  };

  if (timing) {
    setClauses.push('lastTiming = :lt');
    exprValues[':lt'] = timing;
  }
  if (tls) {
    setClauses.push('lastTls = :ltls');
    exprValues[':ltls'] = tls;
  }
  if (!storedOwnerEmail && resolvedOwnerEmail) {
    setClauses.push('ownerEmail = :oe');
    exprValues[':oe'] = resolvedOwnerEmail;
  }
  if (typeof nextActiveIncidentId === 'string') {
    setClauses.push('activeIncidentId = :inc');
    exprValues[':inc'] = nextActiveIncidentId;
  } else if (nextActiveIncidentId === null) {
    setClauses.push('activeIncidentId = :inc');
    exprValues[':inc'] = null;
  }

  try {
    await defaultDocClient.send(
      new UpdateCommand({
        TableName: tableName,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
        UpdateExpression: `SET ${setClauses.join(', ')}`,
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeValues: exprValues,
      })
    );
  } catch (updateErr) {
    if (isConditionalCheckFailed(updateErr)) {
      logger.warn('Monitor was deleted concurrently during probe; skipping state update', {
        tenantId,
        monitorId,
      });
      await cleanupOrphanedSchedule(monitorId);
      return {
        checkRecord,
        previousStatus,
        currentStatus: previousStatus,
        consecutiveFailures: prevConsecutiveFailures,
        alertQueued: false,
        abortedDeleted: true,
      };
    }
    throw updateErr;
  }

  // 7. State-transition alert dispatch to SQS
  let alertQueued = false;
  if (alertType && alertQueueUrl) {
    const alertPreviousStatus: MonitorStatus = previousStatus === 'PENDING' ? 'UP' : previousStatus;
    const alertEvent: AlertEvent = {
      alertId: randomUUID(),
      type: alertType,
      tenantId,
      monitorId,
      monitorName,
      url,
      previousStatus: alertPreviousStatus,
      currentStatus: nextMonitorStatus,
      statusCode,
      latencyMs,
      errorReason,
      ...(recipientEmails.length > 0 ? { recipientEmails } : {}),
      consecutiveFailures: nextConsecutiveFailures,
      timestamp,
    };

    logger.info('State transition detected! Enqueuing alert to SQS', {
      alertType,
      monitorId,
      consecutiveFailures: nextConsecutiveFailures,
      recipientCount: recipientEmails.length,
    });

    await defaultSqsClient.send(
      new SendMessageCommand({
        QueueUrl: alertQueueUrl,
        MessageBody: JSON.stringify(alertEvent),
      })
    );
    alertQueued = true;
  } else {
    logger.info('Probe complete. Alert suppressed', {
      previousStatus,
      probeStatus,
      nextMonitorStatus,
      consecutiveFailures: nextConsecutiveFailures,
      failureThreshold,
      alertEnabled,
    });
  }

  return {
    checkRecord,
    previousStatus,
    currentStatus: nextMonitorStatus,
    consecutiveFailures: nextConsecutiveFailures,
    alertQueued,
  };
}
