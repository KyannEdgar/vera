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
          ':skPrefix': 'INCIDENT#',
        },
        Limit: limit,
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

    logger.info('Listed tenant incidents', { tenantId, count: incidents.length });

    return jsonResponse(200, {
      incidents,
      count: incidents.length,
    });
  } catch (err: unknown) {
    logger.error('Error listing incidents', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
