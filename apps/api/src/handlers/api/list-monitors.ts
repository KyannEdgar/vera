import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, handleApiError } from '../../lib/api-response.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);

const TABLE_NAME = process.env.TABLE_NAME || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);

    logger.info('Listing monitors for tenant', { tenantId });

    const result = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
        ExpressionAttributeValues: {
          ':pk': `TENANT#${tenantId}`,
          ':skPrefix': 'MONITOR#',
        },
      })
    );

    const monitors = (result.Items || [])
      .map((item) => {
        // Strip internal single-table PK/SK attributes from output
        const { PK, SK, ...monitor } = item;
        void PK;
        void SK;
        return monitor;
      })
      .filter(
        (monitor) =>
          typeof monitor.name === 'string' &&
          monitor.name.trim().length > 0 &&
          typeof monitor.url === 'string' &&
          monitor.url.trim().length > 0
      );

    return jsonResponse(200, {
      monitors,
      count: monitors.length,
    });
  } catch (err: unknown) {
    logger.error('Error listing monitors', { err });
    return handleApiError(err);
  }
};
