import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, errorResponse } from '../../lib/api-response.js';
import {
  QueryValidationError,
  encodeCursor,
  parseTelemetryQuery,
} from '../../lib/pagination.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);

const TABLE_NAME = process.env.TABLE_NAME || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const tenantPk = `TENANT#${tenantId}`;
    const { limit, from, to, emptyWindow, exclusiveStartKey } = parseTelemetryQuery(
      event.queryStringParameters,
      {
        defaultLimit: 200,
        expectedPk: tenantPk,
        expectedSkPrefix: 'INCIDENT#',
      }
    );

    if (emptyWindow) {
      return jsonResponse(200, {
        incidents: [],
        count: 0,
      });
    }

    // Incident SKs are UUID-keyed (not timestamp-prefixed), so range filtering uses startedAt.
    const exprValues: Record<string, unknown> = {
      ':pk': tenantPk,
      ':skPrefix': 'INCIDENT#',
    };
    let filterExpression: string | undefined;
    if (from && to) {
      filterExpression = 'startedAt BETWEEN :from AND :to';
      exprValues[':from'] = from;
      exprValues[':to'] = to;
    } else if (from) {
      filterExpression = 'startedAt >= :from';
      exprValues[':from'] = from;
    } else if (to) {
      filterExpression = 'startedAt <= :to';
      exprValues[':to'] = to;
    }

    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ...(filterExpression ? { FilterExpression: filterExpression } : {}),
        ExpressionAttributeValues: exprValues,
        Limit: limit,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const incidents = (result.Items || [])
      .map((item) => {
        const { PK, SK, ttl, ...incident } = item;
        void PK;
        void SK;
        void ttl;
        return incident;
      })
      .sort((a, b) => Date.parse(String(b.startedAt || '')) - Date.parse(String(a.startedAt || '')));

    const nextCursor = encodeCursor(result.LastEvaluatedKey);

    logger.info('Listed tenant incidents', { tenantId, count: incidents.length });

    return jsonResponse(200, {
      incidents,
      count: incidents.length,
      ...(nextCursor ? { nextCursor } : {}),
    });
  } catch (err: unknown) {
    if (err instanceof QueryValidationError) {
      return errorResponse(err.statusCode, err.message);
    }
    logger.error('Error listing incidents', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
