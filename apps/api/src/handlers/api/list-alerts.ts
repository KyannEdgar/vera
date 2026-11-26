import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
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
    const limitQuery = event.queryStringParameters?.limit;
    const limit = limitQuery ? Math.min(Math.max(parseInt(limitQuery, 10) || 100, 1), 200) : 100;

    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `TENANT#${tenantId}`,
          ':skPrefix': 'ALERT#',
        },
        ScanIndexForward: false,
        Limit: limit,
      })
    );

    const alerts = (result.Items || []).map((item) => {
      const { PK, SK, ttl, ...alertLog } = item;
      void PK;
      void SK;
      void ttl;
      return alertLog;
    });

    logger.info('Listed tenant alert delivery logs', { tenantId, count: alerts.length });

    return jsonResponse(200, {
      alerts,
      count: alerts.length,
    });
  } catch (err: unknown) {
    logger.error('Error listing alert delivery logs', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
