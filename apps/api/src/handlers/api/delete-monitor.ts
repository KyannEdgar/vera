import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, DeleteCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import { extractTenantId, jsonResponse, errorResponse } from '../../lib/api-response.js';
import { SchedulerRepository } from '../../repositories/scheduler.repo.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);
const schedulerRepo = new SchedulerRepository();

const TABLE_NAME = process.env.TABLE_NAME || '';
const SCHEDULE_GROUP_NAME = process.env.SCHEDULE_GROUP_NAME || '';

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const monitorId = event.pathParameters?.monitorId;

    if (!monitorId) {
      return errorResponse(400, 'Missing monitorId path parameter');
    }

    logger.info('Deleting monitor', { tenantId, monitorId });

    // Verify ownership before deleting
    const existing = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
      })
    );

    if (!existing.Item) {
      return errorResponse(404, `Monitor with ID ${monitorId} not found`);
    }

    // 1. Delete monitor record in DynamoDB
    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#${monitorId}`,
        },
      })
    );

    // 2. Tear down EventBridge schedule
    await schedulerRepo.deleteSchedule(monitorId, SCHEDULE_GROUP_NAME);

    logger.info('Successfully deleted monitor and schedule', { tenantId, monitorId });

    return jsonResponse(200, {
      success: true,
      deletedMonitorId: monitorId,
    });
  } catch (err: unknown) {
    logger.error('Error deleting monitor', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
