import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, UpdateCommand, DeleteCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { SchedulerClient, CreateScheduleCommand, DeleteScheduleCommand } from '@aws-sdk/client-scheduler';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import type { APIGatewayProxyEventV2, SQSEvent } from 'aws-lambda';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]),
}));

import { handler as createMonitorHandler } from '../../src/handlers/api/create-monitor.js';
import { handler as getChecksHandler } from '../../src/handlers/api/get-checks.js';
import { handler as deleteMonitorHandler } from '../../src/handlers/api/delete-monitor.js';
import { handler as healthCheckHandler, HealthCheckEventPayload } from '../../src/handlers/workers/health-check.js';
import { handler as alertConsumerHandler } from '../../src/handlers/workers/alert-consumer.js';

describe('Vera End-to-End Simulation: Full Monitor & Alerting Lifecycle', () => {
  const ddbMock = mockClient(DynamoDBDocumentClient);
  const schedulerMock = mockClient(SchedulerClient);
  const sqsMock = mockClient(SQSClient);
  const sesMock = mockClient(SESClient);

  const tenantId = '00000000-1111-2222-3333-444444444444';

  // In-memory mock database store for realistic E2E state transitions
  let database: Record<string, Record<string, any>> = {};

  beforeEach(() => {
    ddbMock.reset();
    schedulerMock.reset();
    sqsMock.reset();
    sesMock.reset();
    database = {};

    process.env.TABLE_NAME = 'VeraSingleTable';
    process.env.SCHEDULE_GROUP_NAME = 'vera-monitors-e2e';
    process.env.HEALTH_CHECK_WORKER_ARN = 'arn:aws:lambda:us-east-1:123456789012:function:health-worker';
    process.env.SCHEDULER_ROLE_ARN = 'arn:aws:iam::123456789012:role/scheduler-role';
    process.env.ALERT_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/123456789012/vera-alerts-queue';
    process.env.ALERT_FROM_EMAIL = 'alerts@vera.dev';
    process.env.STAGE = 'dev';

    // Mock DynamoDB operations to read/write from local in-memory database
    ddbMock.on(PutCommand).callsFake((input) => {
      const { PK, SK, ...rest } = input.Item;
      if (!database[PK]) database[PK] = {};
      database[PK][SK] = { PK, SK, ...rest };
      return {};
    });

    ddbMock.on(GetCommand).callsFake((input) => {
      const { PK, SK } = input.Key;
      return { Item: database[PK]?.[SK] };
    });

    ddbMock.on(UpdateCommand).callsFake((input) => {
      const { PK, SK } = input.Key;
      if (!database[PK]) database[PK] = {};
      if (!database[PK][SK]) database[PK][SK] = { PK, SK };

      if (input.ExpressionAttributeValues) {
        if (':status' in input.ExpressionAttributeValues) {
          database[PK][SK].currentStatus = input.ExpressionAttributeValues[':status'];
        }
        if (':cf' in input.ExpressionAttributeValues) {
          database[PK][SK].consecutiveFailures = input.ExpressionAttributeValues[':cf'];
        }
        if (':ts' in input.ExpressionAttributeValues) {
          database[PK][SK].lastCheckTimestamp = input.ExpressionAttributeValues[':ts'];
        }
        if (':lat' in input.ExpressionAttributeValues) {
          database[PK][SK].lastLatencyMs = input.ExpressionAttributeValues[':lat'];
        }
        if (':one' in input.ExpressionAttributeValues) {
          database[PK][SK].manualProbesUsedToday = input.ExpressionAttributeValues[':one'];
        }
        if (':today' in input.ExpressionAttributeValues) {
          database[PK][SK].manualProbesResetDate = input.ExpressionAttributeValues[':today'];
        }
      }
      return {};
    });

    ddbMock.on(QueryCommand).callsFake((input) => {
      const pk = input.ExpressionAttributeValues?.[':pk'];
      const skPrefix = input.ExpressionAttributeValues?.[':skPrefix'];
      const items = Object.values(database[pk] || {}).filter(
        (item: any) => !skPrefix || item.SK.startsWith(skPrefix)
      );
      return { Items: items, Count: items.length };
    });

    ddbMock.on(DeleteCommand).callsFake((input) => {
      const { PK, SK } = input.Key;
      if (database[PK]) delete database[PK][SK];
      return {};
    });

    ddbMock.on(TransactWriteCommand).callsFake((input) => {
      for (const item of input.TransactItems || []) {
        if (item.Put) {
          const { PK, SK, ...rest } = item.Put.Item;
          if (!database[PK]) database[PK] = {};
          database[PK][SK] = { PK, SK, ...rest };
        } else if (item.Delete) {
          const { PK, SK } = item.Delete.Key;
          if (database[PK]) delete database[PK][SK];
        } else if (item.Update) {
          const { PK, SK } = item.Update.Key;
          if (!database[PK]) database[PK] = {};
          if (!database[PK][SK]) database[PK][SK] = { PK, SK };
          const currentCount = database[PK][SK].monitorsCount ?? 0;
          if (item.Update.UpdateExpression?.includes('+ :one')) {
            database[PK][SK].monitorsCount = currentCount + 1;
          } else if (item.Update.UpdateExpression?.includes('- :one')) {
            database[PK][SK].monitorsCount = Math.max(0, currentCount - 1);
          }
        }
      }
      return {};
    });

    schedulerMock.on(CreateScheduleCommand).resolves({});
    schedulerMock.on(DeleteScheduleCommand).resolves({});
    sqsMock.on(SendMessageCommand).resolves({ MessageId: 'msg-1' });
    sesMock.on(SendEmailCommand).resolves({ MessageId: 'ses-1' });
  });

  it('runs complete lifecycle: create monitor -> initial up -> outage detected -> alert sent -> duplicate outage suppressed -> service recovery -> recovery alert sent -> delete monitor', async () => {
    // -------------------------------------------------------------
    // STEP 1: Tenant registers a new monitor via API Gateway
    // -------------------------------------------------------------
    const createEvent: APIGatewayProxyEventV2 = {
      version: '2.0',
      routeKey: 'POST /v1/monitors',
      rawPath: '/v1/monitors',
      rawQueryString: '',
      headers: { 'content-type': 'application/json' },
      requestContext: {
        accountId: '123456789012',
        apiId: 'api-id',
        domainName: 'api.example.com',
        domainPrefix: 'api',
        http: {
          method: 'POST',
          path: '/v1/monitors',
          protocol: 'HTTP/1.1',
          sourceIp: '1.2.3.4',
          userAgent: 'TestClient/1.0',
        },
        requestId: 'req-1',
        routeKey: 'POST /v1/monitors',
        stage: '$default',
        time: '23/Nov/2026:12:00:00 +0000',
        timeEpoch: 1763900000000,
        authorizer: {
          jwt: {
            claims: { sub: tenantId, email: 'admin@acme.corp' },
            scopes: [],
          },
        },
      } as unknown as APIGatewayProxyEventV2['requestContext'],
      body: JSON.stringify({
        name: 'Acme Payments API',
        url: 'https://api.acme.corp/healthz',
        intervalMinutes: 30,
        timeoutMs: 3000,
        method: 'GET',
        failureThreshold: 2,
      }),
      isBase64Encoded: false,
    };

    const createResp = await createMonitorHandler(createEvent);
    expect(createResp.statusCode).toBe(201);
    const monitor = JSON.parse(createResp.body!);
    const monitorId = monitor.monitorId;

    expect(monitor.name).toBe('Acme Payments API');
    expect(schedulerMock.commandCalls(CreateScheduleCommand).length).toBe(1);

    // Initial monitor state in DB is PENDING, health worker treats previousStatus as UP
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('PENDING');

    // -------------------------------------------------------------
    // STEP 2: EventBridge triggers Health-Check Worker: Target is HEALTHY (200 OK)
    // -------------------------------------------------------------
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    });
    vi.stubGlobal('fetch', mockFetch);

    const checkPayload: HealthCheckEventPayload = {
      tenantId,
      monitorId,
      url: 'https://api.acme.corp/healthz',
      timeoutMs: 3000,
      method: 'GET',
    };

    await healthCheckHandler(checkPayload);

    // Monitor status should now be UP in DynamoDB
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('UP');
    // No alert should be sent to SQS (it stayed healthy)
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);

    // -------------------------------------------------------------
    // STEP 3: Target suffers an OUTAGE (HTTP 503 Service Unavailable)
    // Consecutive failure threshold = 2:
    //  - 1st failure suppresses alert and keeps UP
    //  - 2nd consecutive failure flips to DOWN & enqueues OUTAGE_DETECTED
    // -------------------------------------------------------------
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });

    await healthCheckHandler(checkPayload);
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('UP');
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].consecutiveFailures).toBe(1);
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });

    await healthCheckHandler(checkPayload);

    // Monitor status should flip to DOWN on 2nd consecutive failure
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('DOWN');
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].consecutiveFailures).toBe(2);

    // STATE TRANSITION DETECTED: SQS alert MUST be enqueued!
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(1);
    const sqsCall = sqsMock.commandCalls(SendMessageCommand)[0];
    const alertPayload = JSON.parse(sqsCall.args[0].input.MessageBody as string);
    expect(alertPayload.type).toBe('OUTAGE_DETECTED');
    expect(alertPayload.previousStatus).toBe('UP');
    expect(alertPayload.currentStatus).toBe('DOWN');
    expect(alertPayload.statusCode).toBe(503);

    // -------------------------------------------------------------
    // STEP 4: Alert Consumer Lambda processes SQS message and sends SES email
    // -------------------------------------------------------------
    const sqsEvent: SQSEvent = {
      Records: [
        {
          messageId: 'sqs-record-1',
          receiptHandle: 'handle-1',
          body: JSON.stringify(alertPayload),
          attributes: {} as any,
          messageAttributes: {},
          md5OfBody: 'md5',
          eventSource: 'aws:sqs',
          eventSourceARN: 'arn:aws:sqs:us-east-1:123456789012:vera-alerts-queue',
          awsRegion: 'us-east-1',
        },
      ],
    };

    const alertResult = await alertConsumerHandler(sqsEvent);
    expect(alertResult.batchItemFailures).toEqual([]); // Zero failures

    // -------------------------------------------------------------
    // STEP 5: Target remains DOWN on consecutive check -> ALERT SUPPRESSED!
    // -------------------------------------------------------------
    sqsMock.reset();
    sqsMock.on(SendMessageCommand).resolves({ MessageId: 'msg-2' });

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });

    await healthCheckHandler(checkPayload);

    // Status remains DOWN
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('DOWN');
    // No second alert sent!
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);

    // -------------------------------------------------------------
    // STEP 6: Target RECOVERS to 200 OK -> RECOVERY ALERT ENQUEUED!
    // -------------------------------------------------------------
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      statusText: 'OK',
    });

    await healthCheckHandler(checkPayload);

    // Status flips back to UP
    expect(database[`TENANT#${tenantId}`][`MONITOR#${monitorId}`].currentStatus).toBe('UP');

    // STATE TRANSITION DETECTED (DOWN -> UP): SQS recovery alert enqueued!
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(1);
    const recoveryAlert = JSON.parse(sqsMock.commandCalls(SendMessageCommand)[0].args[0].input.MessageBody as string);
    expect(recoveryAlert.type).toBe('OUTAGE_RESOLVED');
    expect(recoveryAlert.previousStatus).toBe('DOWN');
    expect(recoveryAlert.currentStatus).toBe('UP');

    // -------------------------------------------------------------
    // STEP 7: Tenant views check logs
    // -------------------------------------------------------------
    const getChecksEvent: APIGatewayProxyEventV2 = {
      ...createEvent,
      routeKey: 'GET /v1/monitors/{monitorId}/checks',
      rawPath: `/v1/monitors/${monitorId}/checks`,
      requestContext: {
        ...createEvent.requestContext,
        http: {
          ...createEvent.requestContext.http,
          method: 'GET',
          path: `/v1/monitors/${monitorId}/checks`,
        },
      },
      pathParameters: { monitorId },
    };

    const checksResp = await getChecksHandler(getChecksEvent);
    expect(checksResp.statusCode).toBe(200);
    const checksData = JSON.parse(checksResp.body!);
    expect(checksData.count).toBe(5); // 5 checks recorded

    // -------------------------------------------------------------
    // STEP 8: Tenant deletes monitor -> DB cleaned up and Schedule deleted
    // -------------------------------------------------------------
    const deleteEvent: APIGatewayProxyEventV2 = {
      ...createEvent,
      routeKey: 'DELETE /v1/monitors/{monitorId}',
      rawPath: `/v1/monitors/${monitorId}`,
      requestContext: {
        ...createEvent.requestContext,
        http: {
          ...createEvent.requestContext.http,
          method: 'DELETE',
          path: `/v1/monitors/${monitorId}`,
        },
      },
      pathParameters: { monitorId },
    };

    const deleteResp = await deleteMonitorHandler(deleteEvent);
    expect(deleteResp.statusCode).toBe(200);
    expect(schedulerMock.commandCalls(DeleteScheduleCommand).length).toBe(1);
    expect(database[`TENANT#${tenantId}`]?.[`MONITOR#${monitorId}`]).toBeUndefined();
  });
});
