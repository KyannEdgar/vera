import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  DeleteCommand,
  GetCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import {
  extractTenantId,
  jsonResponse,
  errorResponse,
  handleApiError,
} from '../../lib/api-response.js';
import { SchedulerRepository } from '../../repositories/scheduler.repo.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);
const schedulerRepo = new SchedulerRepository();

const TABLE_NAME = process.env.TABLE_NAME || '';
const SCHEDULE_GROUP_NAME = process.env.SCHEDULE_GROUP_NAME || '';

function isConditionalCheckFailed(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: string }).name === 'ConditionalCheckFailedException'
  );
}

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

    // 1. Conditionally delete monitor record so concurrent deletes cannot double-decrement
    try {
      await docClient.send(
        new DeleteCommand({
          TableName: TABLE_NAME,
          Key: {
            PK: `TENANT#${tenantId}`,
            SK: `MONITOR#${monitorId}`,
          },
          ConditionExpression: 'attribute_exists(PK)',
        })
      );
    } catch (delErr) {
      if (isConditionalCheckFailed(delErr)) {
        return errorResponse(404, `Monitor with ID ${monitorId} not found`);
      }
      throw delErr;
    }

    // 2. Atomically decrement monitorsCount clamped at >= 0
    try {
      await docClient.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: {
            PK: `TENANT#${tenantId}`,
            SK: 'PROFILE',
          },
          UpdateExpression: 'SET monitorsCount = monitorsCount - :one, updatedAt = :now',
          ConditionExpression: 'attribute_exists(PK) AND monitorsCount >= :one',
          ExpressionAttributeValues: {
            ':one': 1,
            ':now': new Date().toISOString(),
          },
        })
      );
    } catch (decErr) {
      if (!isConditionalCheckFailed(decErr)) {
        throw decErr;
      }
    }

    // 3. Tear down EventBridge schedule
    await schedulerRepo.deleteSchedule(monitorId, SCHEDULE_GROUP_NAME);

    logger.info('Successfully deleted monitor and schedule', { tenantId, monitorId });

    return jsonResponse(200, {
      success: true,
      deletedMonitorId: monitorId,
    });
  } catch (err: unknown) {
    logger.error('Error deleting monitor', { err });
    return handleApiError(err);
  }
};
