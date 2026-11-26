import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, errorResponse } from '../../lib/api-response.js';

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

    const limitQuery = event.queryStringParameters?.limit;
    const limit = limitQuery ? Math.min(Math.max(parseInt(limitQuery, 10) || 50, 1), 100) : 50;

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

    // 2. Query check logs for this monitor (sorted descending by timestamp)
    const checkLogsResult = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `MONITOR#${monitorId}`,
          ':skPrefix': 'CHECK#',
        },
        ScanIndexForward: false, // Newest checks first
        Limit: limit,
      })
    );

    const checks = (checkLogsResult.Items || []).map((item) => {
      const { PK, SK, ...check } = item;
      return check;
    });

    return jsonResponse(200, {
      monitorId,
      checks,
      count: checks.length,
    });
  } catch (err: unknown) {
    logger.error('Error fetching check logs', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
