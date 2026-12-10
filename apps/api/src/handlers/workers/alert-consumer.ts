import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import type { SQSEvent, SQSBatchResponse, SQSBatchItemFailure } from 'aws-lambda';
import { DB_TTL_RETENTION_DAYS, type AlertEvent } from '@vera/shared';

const sesClient = tracer.captureAWSv3Client(new SESClient({}));
const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);

async function persistAlertDeliveryLog(
  tableName: string,
  params: {
    alert: AlertEvent;
    queueMessageId: string;
    recipientEmails: string[];
    trigger: string;
    state: 'DELIVERED' | 'SIMULATED' | 'FAILED';
    errorReason?: string;
    deliveryMs: number;
  }
): Promise<void> {
  if (!tableName) return;
  const nowIso = new Date().toISOString();
  const ttl = Math.floor(Date.now() / 1000) + DB_TTL_RETENTION_DAYS * 86400;

  try {
    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          PK: `TENANT#${params.alert.tenantId}`,
          SK: `ALERT#${nowIso}#${params.alert.alertId}`,
          alertId: params.alert.alertId,
          tenantId: params.alert.tenantId,
          monitorId: params.alert.monitorId,
          monitorName: params.alert.monitorName,
          channel: 'SQS -> SES',
          queueMessageId: params.queueMessageId,
          recipientEmails: params.recipientEmails,
          trigger: params.trigger,
          state: params.state,
          ...(params.errorReason ? { errorReason: params.errorReason } : {}),
          deliveryMs: params.deliveryMs,
          timestamp: nowIso,
          ttl,
        },
      })
    );
  } catch (logErr) {
    logger.warn('Failed to persist alert delivery log', {
      alertId: params.alert.alertId,
      error: logErr instanceof Error ? logErr.message : String(logErr),
    });
  }
}

function formatSenderSource(rawFromEmail?: string): string {
  const trimmed = (rawFromEmail || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
  const effective = trimmed || 'alerts@vera.kianabustan.com';
  return effective.includes('<') ? effective : `Vera <${effective}>`;
}

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: SQSBatchItemFailure[] = [];
  const sourceEmail = formatSenderSource(process.env.ALERT_FROM_EMAIL);
  const rawDashboardUrl = (process.env.DASHBOARD_URL || '').trim().replace(/\/$/, '');
  const isDeployedRuntime =
    Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) || process.env.STAGE === 'prod';
  const dashboardUrl =
    rawDashboardUrl || (!isDeployedRuntime ? 'http://localhost:3000' : '');
  if (!rawDashboardUrl && isDeployedRuntime) {
    logger.error(
      'DASHBOARD_URL environment variable is missing in deployed AlertConsumer; omitting localhost link'
    );
  }
  const tableName = process.env.TABLE_NAME || '';

  logger.info(`Received SQS alert batch containing ${event.Records.length} records`);

  for (const record of event.Records) {
    const startedMs = performance.now();
    let parsedAlert: AlertEvent | null = null;
    let toAddresses: string[] = [];
    let triggerLabel = '';

    try {
      const alert: AlertEvent = JSON.parse(record.body);
      parsedAlert = alert;

      logger.info('Processing alert event', {
        alertId: alert.alertId,
        type: alert.type,
        url: alert.url,
      });

      const isOutage = alert.type === 'OUTAGE_DETECTED';
      const monitorDashboardUrl = dashboardUrl
        ? `${dashboardUrl}/dashboard?monitorId=${encodeURIComponent(alert.monitorId)}`
        : null;
      const failureCount = alert.consecutiveFailures ?? 1;

      toAddresses = Array.isArray(alert.recipientEmails)
        ? alert.recipientEmails.filter((e): e is string => typeof e === 'string' && e.includes('@'))
        : [];

      triggerLabel = isOutage
        ? `${alert.previousStatus} -> DOWN (${alert.statusCode ? `HTTP ${alert.statusCode}` : alert.errorReason || 'Probe Fail'})`
        : `${alert.previousStatus} -> UP (HTTP ${alert.statusCode || 200})`;

      // Strictly never fall back to ALERT_FROM_EMAIL / sender address
      if (toAddresses.length === 0) {
        const missingReason = 'No recipient email configured';
        logger.error('Alert delivery failed: no recipient email configured', {
          alertId: alert.alertId,
          monitorId: alert.monitorId,
        });
        await persistAlertDeliveryLog(tableName, {
          alert,
          queueMessageId: record.messageId,
          recipientEmails: [],
          trigger: triggerLabel,
          state: 'FAILED',
          errorReason: missingReason,
          deliveryMs: Math.max(1, Math.round(performance.now() - startedMs)),
        });
        continue;
      }

      const subject = isOutage
        ? `[ALERT] Outage Detected: ${alert.monitorName}`
        : `[RESOLVED] Service Restored: ${alert.monitorName}`;

      const bodyText = isOutage
        ? [
            `Your monitor "${alert.monitorName}" (${alert.url}) is DOWN after ${failureCount} consecutive failed check(s).`,
            '',
            `Error: ${alert.errorReason || 'Timeout'}`,
            `Status Code: ${alert.statusCode || 'N/A'}`,
            `Latency: ${alert.latencyMs}ms`,
            `Timestamp: ${alert.timestamp}`,
            ...(monitorDashboardUrl ? [`Dashboard: ${monitorDashboardUrl}`] : []),
          ].join('\n')
        : [
            `Good news! Your monitor "${alert.monitorName}" (${alert.url}) has RECOVERED.`,
            '',
            `Status Code: ${alert.statusCode || 200}`,
            `Latency: ${alert.latencyMs}ms`,
            `Timestamp: ${alert.timestamp}`,
            ...(monitorDashboardUrl ? [`Dashboard: ${monitorDashboardUrl}`] : []),
          ].join('\n');

      const sendReal = process.env.STAGE === 'prod' || process.env.SEND_REAL_EMAILS === 'true';

      if (sendReal) {
        await sesClient.send(
          new SendEmailCommand({
            Source: sourceEmail,
            Destination: {
              ToAddresses: toAddresses,
            },
            Message: {
              Subject: { Data: subject },
              Body: {
                Text: { Data: bodyText },
              },
            },
          })
        );
      } else {
        logger.info('[DEV] Simulated SES email delivery', {
          to: toAddresses,
          subject,
          bodyText,
        });
      }

      const deliveryMs = Math.max(1, Math.round(performance.now() - startedMs));
      await persistAlertDeliveryLog(tableName, {
        alert,
        queueMessageId: record.messageId,
        recipientEmails: toAddresses,
        trigger: triggerLabel,
        state: sendReal ? 'DELIVERED' : 'SIMULATED',
        deliveryMs,
      });
    } catch (err) {
      const deliveryMs = Math.max(1, Math.round(performance.now() - startedMs));
      const errorReason = err instanceof Error ? err.message : String(err);
      logger.error('Failed to process alert message', {
        messageId: record.messageId,
        error: errorReason,
      });

      if (parsedAlert) {
        await persistAlertDeliveryLog(tableName, {
          alert: parsedAlert,
          queueMessageId: record.messageId,
          recipientEmails: toAddresses,
          trigger: triggerLabel || parsedAlert.type,
          state: 'FAILED',
          errorReason,
          deliveryMs,
        });
      }

      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
