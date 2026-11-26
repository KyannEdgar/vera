import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z } from 'zod';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, errorResponse } from '../../lib/api-response.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);

const TABLE_NAME = process.env.TABLE_NAME || '';

const UpdateIncidentInputSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'RESOLVED']),
});

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const incidentId = event.pathParameters?.incidentId;

    if (!incidentId) {
      return errorResponse(400, 'Missing incidentId path parameter');
    }

    if (!event.body) {
      return errorResponse(400, 'Request body is required');
    }

    const parsed = UpdateIncidentInputSchema.safeParse(JSON.parse(event.body));
    if (!parsed.success) {
      return errorResponse(400, 'Validation failed', parsed.error.format());
    }

    const existing = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `INCIDENT#${incidentId}`,
        },
      })
    );

    if (!existing.Item) {
      return errorResponse(404, `Incident with ID ${incidentId} not found`);
    }

    const current = existing.Item;
    const nowIso = new Date().toISOString();
    const targetStatus = parsed.data.status;

    const setClauses = ['#st = :st'];
    const exprNames: Record<string, string> = { '#st': 'status' };
    const exprValues: Record<string, unknown> = { ':st': targetStatus };

    let resolvedAt = current.resolvedAt as string | undefined;
    let acknowledgedAt = current.acknowledgedAt as string | undefined;
    let durationSeconds = current.durationSeconds as number | undefined;

    if (targetStatus === 'ACKNOWLEDGED') {
      acknowledgedAt = nowIso;
      setClauses.push('acknowledgedAt = :aa');
      exprValues[':aa'] = nowIso;
    } else if (targetStatus === 'RESOLVED') {
      resolvedAt = nowIso;
      const startedMs = Date.parse(String(current.startedAt || nowIso));
      durationSeconds = Math.max(1, Math.round((Date.parse(nowIso) - startedMs) / 1000));
      setClauses.push('resolvedAt = :ra', 'durationSeconds = :dur');
      exprValues[':ra'] = resolvedAt;
      exprValues[':dur'] = durationSeconds;
    }

    await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `INCIDENT#${incidentId}`,
        },
        UpdateExpression: `SET ${setClauses.join(', ')}`,
        ExpressionAttributeNames: exprNames,
        ExpressionAttributeValues: exprValues,
      })
    );

    // Best-effort clear activeIncidentId link on associated monitor when resolved
    if (targetStatus === 'RESOLVED' && typeof current.monitorId === 'string') {
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: TABLE_NAME,
            Key: {
              PK: `TENANT#${tenantId}`,
              SK: `MONITOR#${current.monitorId}`,
            },
            UpdateExpression: 'SET activeIncidentId = :nullVal',
            ConditionExpression: 'activeIncidentId = :incId',
            ExpressionAttributeValues: {
              ':nullVal': null,
              ':incId': incidentId,
            },
          })
        );
      } catch {
        // Ignore if monitor already resolved or deleted
      }
    }

    logger.info('Updated incident status', { tenantId, incidentId, status: targetStatus });

    const { PK, SK, ttl, ...sanitized } = current;
    void PK;
    void SK;
    void ttl;

    return jsonResponse(200, {
      ...sanitized,
      status: targetStatus,
      ...(acknowledgedAt ? { acknowledgedAt } : {}),
      ...(resolvedAt ? { resolvedAt } : {}),
      ...(durationSeconds !== undefined ? { durationSeconds } : {}),
    });
  } catch (err: unknown) {
    logger.error('Error updating incident', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
