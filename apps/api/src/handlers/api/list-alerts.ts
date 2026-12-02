import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, errorResponse } from '../../lib/api-response.js';
import {
  QueryValidationError,
  buildPrefixedRangeQuery,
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
        expectedSkPrefix: 'ALERT#',
      }
    );

    if (emptyWindow) {
      return jsonResponse(200, {
        alerts: [],
        count: 0,
      });
    }

    const range = buildPrefixedRangeQuery(tenantPk, 'ALERT#', from, to);
    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: range.KeyConditionExpression,
        ExpressionAttributeValues: range.ExpressionAttributeValues,
        ScanIndexForward: false,
        Limit: limit,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const alerts = (result.Items || []).map((item) => {
      const { PK, SK, ttl, ...alertLog } = item;
      void PK;
      void SK;
      void ttl;
      return alertLog;
    });

    const nextCursor = encodeCursor(result.LastEvaluatedKey);

    logger.info('Listed tenant alert delivery logs', { tenantId, count: alerts.length });

    return jsonResponse(200, {
      alerts,
      count: alerts.length,
      ...(nextCursor ? { nextCursor } : {}),
    });
  } catch (err: unknown) {
    if (err instanceof QueryValidationError) {
      return errorResponse(err.statusCode, err.message);
    }
    logger.error('Error listing alert delivery logs', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
