import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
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
    const monitorId = event.pathParameters?.monitorId;

    if (!monitorId) {
      return errorResponse(400, 'Missing monitorId path parameter');
    }

    const monitorPk = `MONITOR#${monitorId}`;
    const { limit, from, to, emptyWindow, exclusiveStartKey } = parseTelemetryQuery(
      event.queryStringParameters,
      {
        defaultLimit: 200,
        expectedPk: monitorPk,
        expectedSkPrefix: 'CHECK#',
      }
    );

    // 1. Verify tenant owns this monitor
    const monitorResult = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
      })
    );

    if (!monitorResult.Item) {
      return errorResponse(404, `Monitor with ID ${monitorId} not found`);
    }

    if (emptyWindow) {
      return jsonResponse(200, {
        monitorId,
        checks: [],
        count: 0,
      });
    }

    // 2. Query check logs for this monitor (sorted descending by timestamp)
    const range = buildPrefixedRangeQuery(monitorPk, 'CHECK#', from, to);
    const checkLogsResult = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: range.KeyConditionExpression,
        ExpressionAttributeValues: range.ExpressionAttributeValues,
        ScanIndexForward: false,
        Limit: limit,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      })
    );

    const checks = (checkLogsResult.Items || []).map((item) => {
      const { PK, SK, ...check } = item;
      void PK;
      void SK;
      return check;
    });

    const nextCursor = encodeCursor(checkLogsResult.LastEvaluatedKey);

    return jsonResponse(200, {
      monitorId,
      checks,
      count: checks.length,
      ...(nextCursor ? { nextCursor } : {}),
    });
  } catch (err: unknown) {
    if (err instanceof QueryValidationError) {
      return errorResponse(err.statusCode, err.message);
    }
    logger.error('Error fetching check logs', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
