import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand, UpdateCommand, DeleteCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { SchedulerClient, CreateScheduleCommand, UpdateScheduleCommand, DeleteScheduleCommand } from '@aws-sdk/client-scheduler';
import {
  CreateEmailIdentityCommand,
  GetAccountCommand,
  GetEmailIdentityCommand,
  NotFoundException,
  SESv2Client,
} from '@aws-sdk/client-sesv2';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn().mockImplementation(async (host: string) => {
    if (host === 'localhost' || host === '127.0.0.1') {
      return [{ address: '127.0.0.1', family: 4 }];
    }
    return [{ address: '93.184.216.34', family: 4 }];
  }),
}));

import { handler as createMonitorHandler } from '../../src/handlers/api/create-monitor.js';
import { handler as listMonitorsHandler } from '../../src/handlers/api/list-monitors.js';
import { handler as getMonitorHandler } from '../../src/handlers/api/get-monitor.js';
import { handler as updateMonitorHandler } from '../../src/handlers/api/update-monitor.js';
import { handler as deleteMonitorHandler } from '../../src/handlers/api/delete-monitor.js';
import { handler as getChecksHandler } from '../../src/handlers/api/get-checks.js';
import { handler as getAccountHandler } from '../../src/handlers/api/get-account.js';
import { handler as verifyEmailHandler } from '../../src/handlers/api/verify-email.js';
import { handler as probeNowHandler } from '../../src/handlers/api/probe-now.js';
import { handler as listIncidentsHandler } from '../../src/handlers/api/list-incidents.js';
import { handler as updateIncidentHandler } from '../../src/handlers/api/update-incident.js';
import { handler as listAlertsHandler } from '../../src/handlers/api/list-alerts.js';

describe('Monitor API CRUD Handlers', () => {
  const ddbMock = mockClient(DynamoDBDocumentClient);
  const schedulerMock = mockClient(SchedulerClient);
  const sesMock = mockClient(SESv2Client);

  const tenantId = '11111111-2222-3333-4444-555555555555';

  const createEvent = (
    method: string,
    path: string,
    body?: unknown,
    pathParameters?: Record<string, string>,
    queryStringParameters?: Record<string, string>
  ): APIGatewayProxyEventV2 => {
    return {
      version: '2.0',
      routeKey: `${method} ${path}`,
      rawPath: path,
      rawQueryString: '',
      headers: {
        'content-type': 'application/json',
      },
      requestContext: {
        accountId: '123456789012',
        apiId: 'api-id',
        domainName: 'api.example.com',
        domainPrefix: 'api',
        http: {
          method,
          path,
          protocol: 'HTTP/1.1',
          sourceIp: '1.2.3.4',
          userAgent: 'TestClient/1.0',
        },
        requestId: 'req-id-123',
        routeKey: `${method} ${path}`,
        stage: '$default',
        time: '23/Nov/2026:12:00:00 +0000',
        timeEpoch: 1763900000000,
        authorizer: {
          jwt: {
            claims: {
              sub: tenantId,
              email: 'tenant@example.com',
            },
            scopes: [],
          },
        },
      } as unknown as APIGatewayProxyEventV2['requestContext'],
      body: body ? JSON.stringify(body) : undefined,
      isBase64Encoded: false,
      pathParameters,
      queryStringParameters,
    };
  };

  const todayUtc = new Date().toISOString().slice(0, 10);

  beforeEach(() => {
    ddbMock.reset();
    schedulerMock.reset();
    sesMock.reset();
    sesMock.on(GetAccountCommand).resolves({ ProductionAccessEnabled: false });
    sesMock
      .on(GetEmailIdentityCommand)
      .rejects(new NotFoundException({ message: 'Identity not found', $metadata: {} }));
    ddbMock.on(QueryCommand).resolves({ Count: 0, Items: [] });
    ddbMock.on(TransactWriteCommand).resolves({});
    ddbMock.on(UpdateCommand).resolves({});
    ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'PROFILE' } }).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: 'PROFILE',
        tenantId,
        email: 'tenant@example.com',
        plan: 'free',
        manualProbesUsedToday: 0,
        manualProbesResetDate: todayUtc,
        createdAt: '2026-11-26T00:00:00.000Z',
        updatedAt: '2026-11-26T00:00:00.000Z',
      },
    });
    process.env.TABLE_NAME = 'TestTable';
    process.env.SCHEDULE_GROUP_NAME = 'vera-monitors-test';
    process.env.HEALTH_CHECK_WORKER_ARN = 'arn:aws:lambda:us-east-1:123456789012:function:worker';
    process.env.SCHEDULER_ROLE_ARN = 'arn:aws:iam::123456789012:role/scheduler-role';
  });

  describe('create-monitor handler', () => {
    it('creates a monitor and registers EventBridge schedule on free tier', async () => {
      ddbMock.on(QueryCommand).resolves({ Count: 0 });
      ddbMock.on(TransactWriteCommand).resolves({});
      schedulerMock.on(CreateScheduleCommand).resolves({});

      const event = createEvent('POST', '/v1/monitors', {
        name: 'Production API',
        url: 'https://example.com/health',
        intervalMinutes: 30,
        timeoutMs: 5000,
        method: 'GET',
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(201);

      const body = JSON.parse(response.body!);
      expect(body.name).toBe('Production API');
      expect(body.tenantId).toBe(tenantId);
      expect(body.currentStatus).toBe('PENDING');
      expect(body.ownerEmail).toBe('tenant@example.com');
      expect(body.failureThreshold).toBe(2);
      expect(body.slowThresholdMs).toBe(400);

      // Assert atomic DynamoDB transaction
      expect(ddbMock.commandCalls(TransactWriteCommand).length).toBe(1);
      // Assert EventBridge schedule created
      expect(schedulerMock.commandCalls(CreateScheduleCommand).length).toBe(1);
    });

    it('rejects concurrent creation when atomic transaction fails quota condition', async () => {
      const txError = new Error('Transaction cancelled');
      txError.name = 'TransactionCanceledException';
      ddbMock.on(TransactWriteCommand).rejects(txError);
      schedulerMock.on(CreateScheduleCommand).resolves({});

      const event = createEvent('POST', '/v1/monitors', {
        name: 'Race Condition Monitor',
        url: 'https://example.com/health',
        intervalMinutes: 30,
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body!).error).toContain('Free tier limit reached');
      expect(schedulerMock.commandCalls(CreateScheduleCommand).length).toBe(0);
    });

    it('rolls back DynamoDB monitor and monitorsCount when EventBridge scheduling fails', async () => {
      ddbMock.on(TransactWriteCommand).resolves({});
      schedulerMock.on(CreateScheduleCommand).rejects(new Error('Scheduler unavailable'));

      const event = createEvent('POST', '/v1/monitors', {
        name: 'Rollback Monitor',
        url: 'https://example.com/health',
        intervalMinutes: 30,
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(500);
      expect(ddbMock.commandCalls(TransactWriteCommand).length).toBe(2);
      const rollbackItems = ddbMock.commandCalls(TransactWriteCommand)[1].args[0].input.TransactItems;
      expect(rollbackItems?.[0]).toHaveProperty('Delete');
      expect(rollbackItems?.[1]).toHaveProperty('Update');
    });

    it('rejects 5-minute interval on free tier with 403 Forbidden', async () => {
      ddbMock.on(QueryCommand).resolves({ Count: 0 });

      const event = createEvent('POST', '/v1/monitors', {
        name: 'Fast Interval Free Probe',
        url: 'https://example.com/health',
        intervalMinutes: 5,
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(403);
      expect(JSON.parse(response.body!).error).toContain('Check interval of 5 minute(s)');
      expect(ddbMock.commandCalls(PutCommand).length).toBe(0);
    });

    it('rejects SSRF loopback target with 400 Bad Request', async () => {
      const event = createEvent('POST', '/v1/monitors', {
        name: 'Malicious Monitor',
        url: 'http://127.0.0.1:8080/admin',
        intervalMinutes: 30,
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(400);

      const body = JSON.parse(response.body!);
      expect(body.error).toContain('Forbidden URL');
      // Should not write to DynamoDB or EventBridge
      expect(ddbMock.commandCalls(PutCommand).length).toBe(0);
      expect(schedulerMock.commandCalls(CreateScheduleCommand).length).toBe(0);
    });

    it('rejects monitor creation when free tier limit (5) is reached with 403 Forbidden', async () => {
      ddbMock.on(QueryCommand).resolves({
        Count: 5,
      });

      const event = createEvent('POST', '/v1/monitors', {
        name: 'Sixth Monitor',
        url: 'https://example.com/health',
        intervalMinutes: 30,
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(403);
      const body = JSON.parse(response.body!);
      expect(body.error).toContain('Free tier limit reached');
      expect(ddbMock.commandCalls(PutCommand).length).toBe(0);
    });

    it('rejects invalid interval with 400 validation error', async () => {
      const event = createEvent('POST', '/v1/monitors', {
        name: 'Bad Interval',
        url: 'https://example.com',
        intervalMinutes: 7, // Not in [1, 5, 15, 30, 60]
      });

      const response = await createMonitorHandler(event);
      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body!);
      expect(body.error).toBe('Validation failed');
    });
  });

  describe('list-monitors handler', () => {
    it('returns monitors belonging to the requesting tenant', async () => {
      ddbMock.on(QueryCommand).resolves({
        Items: [
          {
            PK: `TENANT#${tenantId}`,
            SK: 'MONITOR#mon-1',
            monitorId: 'mon-1',
            name: 'API 1',
            url: 'https://api1.example.com',
            currentStatus: 'UP',
          },
          {
            PK: `TENANT#${tenantId}`,
            SK: 'MONITOR#mon-2',
            monitorId: 'mon-2',
            name: 'API 2',
            url: 'https://api2.example.com',
            currentStatus: 'DOWN',
          },
          {
            PK: `TENANT#${tenantId}`,
            SK: 'MONITOR#ghost-no-name',
            currentStatus: 'UP',
          },
        ],
      });

      const event = createEvent('GET', '/v1/monitors');
      const response = await listMonitorsHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.count).toBe(2);
      expect(body.monitors[0].PK).toBeUndefined(); // Internal keys stripped
      expect(body.monitors[0].name).toBe('API 1');
    });
  });

  describe('get-monitor handler', () => {
    it('returns 404 when monitor is not found', async () => {
      ddbMock.on(GetCommand).resolves({ Item: undefined });

      const event = createEvent('GET', '/v1/monitors/mon-missing', undefined, { monitorId: 'mon-missing' });
      const response = await getMonitorHandler(event);

      expect(response.statusCode).toBe(404);
      expect(JSON.parse(response.body!).error).toContain('not found');
    });

    it('returns monitor details when found', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
          name: 'Main Website',
          url: 'https://example.com',
          currentStatus: 'UP',
        },
      });

      const event = createEvent('GET', '/v1/monitors/mon-1', undefined, { monitorId: 'mon-1' });
      const response = await getMonitorHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.name).toBe('Main Website');
      expect(body.PK).toBeUndefined();
    });
  });

  describe('update-monitor handler', () => {
    it('updates monitor in DynamoDB and syncs EventBridge schedule when interval changes', async () => {
      ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'MONITOR#mon-1' } }).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
          name: 'Old Name',
          url: 'https://example.com',
          intervalMinutes: 30,
          timeoutMs: 5000,
          method: 'GET',
        },
      });
      ddbMock.on(UpdateCommand).resolves({});
      schedulerMock.on(UpdateScheduleCommand).resolves({});

      const event = createEvent(
        'PATCH',
        '/v1/monitors/mon-1',
        { intervalMinutes: 60, failureThreshold: 3, slowThresholdMs: 600 },
        { monitorId: 'mon-1' }
      );
      const response = await updateMonitorHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.intervalMinutes).toBe(60);
      expect(body.failureThreshold).toBe(3);
      expect(body.slowThresholdMs).toBe(600);
      expect(ddbMock.commandCalls(UpdateCommand).length).toBe(1);
      expect(schedulerMock.commandCalls(UpdateScheduleCommand).length).toBe(1);
    });

    it('rejects SSRF target on update with 400', async () => {
      ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'MONITOR#mon-1' } }).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
          name: 'Site',
          url: 'https://example.com',
          intervalMinutes: 30,
        },
      });

      const event = createEvent(
        'PATCH',
        '/v1/monitors/mon-1',
        { url: 'http://169.254.169.254/latest/meta-data' },
        { monitorId: 'mon-1' }
      );
      const response = await updateMonitorHandler(event);

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.body!).error).toContain('Forbidden URL');
      expect(ddbMock.commandCalls(UpdateCommand).length).toBe(0);
    });
  });

  describe('delete-monitor handler', () => {
    it('deletes monitor from DynamoDB, decrements quota count, and deletes EventBridge schedule', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
        },
      });
      ddbMock.on(DeleteCommand).resolves({});
      ddbMock.on(UpdateCommand).resolves({});
      schedulerMock.on(DeleteScheduleCommand).resolves({});

      const event = createEvent('DELETE', '/v1/monitors/mon-1', undefined, { monitorId: 'mon-1' });
      const response = await deleteMonitorHandler(event);

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.body!).success).toBe(true);
      expect(ddbMock.commandCalls(DeleteCommand).length).toBe(1);
      expect(ddbMock.commandCalls(UpdateCommand).length).toBe(1);
      expect(schedulerMock.commandCalls(DeleteScheduleCommand).length).toBe(1);
    });
  });

  describe('auth identity hardening', () => {
    const buildUnauthenticatedSpoofEvent = () => {
      const event = createEvent('GET', '/v1/monitors');
      event.headers['X-Tenant-Id'] = 'spoofed-tenant';
      event.headers['X-Tenant-Email'] = 'spoofed@evil.test';
      (event.requestContext as unknown as { authorizer?: unknown }).authorizer = undefined;
      return event;
    };

    it('rejects missing JWT claims and spoofed X-Tenant-* headers by default with 401', async () => {
      delete process.env.ALLOW_DEV_AUTH_HEADERS;
      delete process.env.AWS_LAMBDA_FUNCTION_NAME;
      process.env.STAGE = 'dev';

      const response = await listMonitorsHandler(buildUnauthenticatedSpoofEvent());
      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.body!).error).toContain('Unauthorized');
    });

    it('rejects spoofed X-Tenant-* headers inside deployed Lambdas and prod even if ALLOW_DEV_AUTH_HEADERS=true', async () => {
      process.env.ALLOW_DEV_AUTH_HEADERS = 'true';
      process.env.AWS_LAMBDA_FUNCTION_NAME = 'vera-list-monitors';
      process.env.STAGE = 'dev';

      const lambdaRes = await listMonitorsHandler(buildUnauthenticatedSpoofEvent());
      expect(lambdaRes.statusCode).toBe(401);

      delete process.env.AWS_LAMBDA_FUNCTION_NAME;
      process.env.STAGE = 'prod';

      const prodRes = await listMonitorsHandler(buildUnauthenticatedSpoofEvent());
      expect(prodRes.statusCode).toBe(401);

      delete process.env.ALLOW_DEV_AUTH_HEADERS;
      process.env.STAGE = 'dev';
    });

    it('allows X-Tenant-Id fallback only in explicit non-Lambda local dev mode', async () => {
      process.env.ALLOW_DEV_AUTH_HEADERS = 'true';
      process.env.STAGE = 'dev';
      delete process.env.AWS_LAMBDA_FUNCTION_NAME;

      const response = await listMonitorsHandler(buildUnauthenticatedSpoofEvent());
      expect(response.statusCode).toBe(200);
      expect(ddbMock.commandCalls(QueryCommand)[0].args[0].input.ExpressionAttributeValues?.[':pk']).toBe(
        'TENANT#spoofed-tenant'
      );

      delete process.env.ALLOW_DEV_AUTH_HEADERS;
    });
  });

  describe('get-checks handler', () => {
    it('returns check history sorted descending', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
        },
      });

      ddbMock.on(QueryCommand).resolves({
        Items: [
          {
            PK: 'MONITOR#mon-1',
            SK: 'CHECK#2026-11-23T12:05:00.000Z',
            status: 'UP',
            statusCode: 200,
            latencyMs: 120,
          },
          {
            PK: 'MONITOR#mon-1',
            SK: 'CHECK#2026-11-23T12:00:00.000Z',
            status: 'UP',
            statusCode: 200,
            latencyMs: 140,
          },
        ],
      });

      const event = createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' });
      const response = await getChecksHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.count).toBe(2);
      expect(body.checks[0].latencyMs).toBe(120);
    });

    it('supports >100 limit, from/to SK range, and cursor pagination in get-checks', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'MONITOR#mon-1',
          monitorId: 'mon-1',
        },
      });

      const lastKey = { PK: 'MONITOR#mon-1', SK: 'CHECK#2026-11-15T10:00:00.000Z' };
      ddbMock.on(QueryCommand).resolves({
        Items: [
          {
            PK: 'MONITOR#mon-1',
            SK: 'CHECK#2026-11-23T12:05:00.000Z',
            checkId: 'c1',
            status: 'UP',
            latencyMs: 95,
          },
        ],
        LastEvaluatedKey: lastKey,
      });

      const tenDaysAgo = new Date(Date.now() - 10 * 86400_000).toISOString();
      const nowIso = new Date().toISOString();
      const event = createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, {
        limit: '500',
        from: tenDaysAgo,
        to: nowIso,
      });
      const response = await getChecksHandler(event);
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.nextCursor).toBeTruthy();

      const queryCall = ddbMock.commandCalls(QueryCommand)[0].args[0].input;
      expect(queryCall.Limit).toBe(500);
      expect(queryCall.KeyConditionExpression).toBe('PK = :pk AND SK BETWEEN :skFrom AND :skTo');
      expect(queryCall.ExpressionAttributeValues?.[':skFrom']).toBe(`CHECK#${tenDaysAgo}`);

      const page2 = await getChecksHandler(
        createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, {
          cursor: body.nextCursor,
        })
      );
      expect(page2.statusCode).toBe(200);
      const queryCall2 = ddbMock.commandCalls(QueryCommand)[1].args[0].input;
      expect(queryCall2.ExclusiveStartKey).toEqual(lastKey);
    });

    it('rejects cross-monitor tampered cursor or invalid date range with 400', async () => {
      const badCursor = Buffer.from(
        JSON.stringify({ PK: 'MONITOR#mon-other', SK: 'CHECK#2026-11-01T00:00:00.000Z' })
      ).toString('base64url');
      const resBadCursor = await getChecksHandler(
        createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, { cursor: badCursor })
      );
      expect(resBadCursor.statusCode).toBe(400);

      const resBadRange = await getChecksHandler(
        createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, {
          from: '2026-11-20T00:00:00.000Z',
          to: '2026-11-10T00:00:00.000Z',
        })
      );
      expect(resBadRange.statusCode).toBe(400);
    });

    it('clamps user-facing queries to the last 30 days and returns empty when window is older than 30 days', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: { PK: `TENANT#${tenantId}`, SK: 'MONITOR#mon-1', monitorId: 'mon-1' },
      });
      ddbMock.on(QueryCommand).resolves({ Items: [] });

      const fortyFiveDaysAgo = new Date(Date.now() - 45 * 86400_000).toISOString();
      const fortyDaysAgo = new Date(Date.now() - 40 * 86400_000).toISOString();
      const thirtyDaysAgoMs = Date.now() - 30 * 86400_000;

      // 1. Requesting from 45 days ago clamps lower bound to ~30 days ago
      const clampedRes = await getChecksHandler(
        createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, {
          from: fortyFiveDaysAgo,
        })
      );
      expect(clampedRes.statusCode).toBe(200);
      const querySkFrom = String(
        ddbMock.commandCalls(QueryCommand)[0].args[0].input.ExpressionAttributeValues?.[':skFrom']
      ).replace('CHECK#', '');
      expect(Date.parse(querySkFrom)).toBeGreaterThanOrEqual(thirtyDaysAgoMs - 5000);

      // 2. Requesting entirely before 30 days returns empty immediately without querying checks
      const preQueryCount = ddbMock.commandCalls(QueryCommand).length;
      const oldRes = await getChecksHandler(
        createEvent('GET', '/v1/monitors/mon-1/checks', undefined, { monitorId: 'mon-1' }, {
          from: fortyFiveDaysAgo,
          to: fortyDaysAgo,
        })
      );
      expect(oldRes.statusCode).toBe(200);
      expect(JSON.parse(oldRes.body!).count).toBe(0);
      expect(ddbMock.commandCalls(QueryCommand).length).toBe(preQueryCount);
    });
  });

  describe('get-account and probe-now handlers', () => {
    it('returns account profile, limits, quota usage, and SES verification state from GET /v1/account', async () => {
      ddbMock.on(QueryCommand).resolves({ Count: 2 });
      sesMock.on(GetAccountCommand).resolves({ ProductionAccessEnabled: false });
      sesMock.on(GetEmailIdentityCommand).resolves({
        VerifiedForSendingStatus: false,
        VerificationStatus: 'PENDING',
      });

      const event = createEvent('GET', '/v1/account');
      const response = await getAccountHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.profile.plan).toBe('free');
      expect(body.limits.maxMonitors).toBe(5);
      expect(body.usage).toEqual({
        monitorsCount: 2,
        manualProbesUsedToday: 0,
        manualProbesRemaining: 5,
      });
      expect(body.emailVerification).toEqual({
        sandboxMode: true,
        verified: false,
        status: 'PENDING',
      });
    });

    it('triggers SES identity creation via POST /v1/account/verify-email', async () => {
      sesMock.on(GetAccountCommand).resolves({ ProductionAccessEnabled: false });
      sesMock
        .on(GetEmailIdentityCommand)
        .rejects(new NotFoundException({ message: 'Not found', $metadata: {} }));
      sesMock.on(CreateEmailIdentityCommand).resolves({
        VerifiedForSendingStatus: false,
      });

      const event = createEvent('POST', '/v1/account/verify-email');
      const response = await verifyEmailHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.email).toBe('tenant@example.com');
      expect(body.sandboxMode).toBe(true);
      expect(body.verified).toBe(false);
      expect(body.status).toBe('PENDING');
      expect(body.verificationSent).toBe(true);
      expect(sesMock.commandCalls(CreateEmailIdentityCommand).length).toBe(1);
    });

    it('runs synchronous health check and consumes manual probe quota in POST /v1/monitors/{id}/probe', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'OK' })
      );

      ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'MONITOR#mon-1' } }).resolves({
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: `MONITOR#mon-1`,
          monitorId: 'mon-1',
          name: 'Main Site',
          url: 'https://example.com/health',
          timeoutMs: 4000,
          method: 'GET',
          currentStatus: 'PENDING',
        },
      });
      ddbMock.on(PutCommand).resolves({});
      ddbMock.on(UpdateCommand).resolves({});

      const event = createEvent('POST', '/v1/monitors/mon-1/probe', undefined, { monitorId: 'mon-1' });
      const response = await probeNowHandler(event);

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.currentStatus).toBe('UP');
      expect(body.manualProbesUsedToday).toBe(1);
      expect(body.manualProbesRemaining).toBe(4);
    });
  });

  describe('incidents and alerts handlers', () => {
    it('lists tenant incidents sorted newest first', async () => {
      ddbMock.on(QueryCommand).resolves({
        Items: [
          {
            PK: `TENANT#${tenantId}`,
            SK: 'INCIDENT#INC-OLD',
            incidentId: 'INC-OLD',
            monitorId: 'mon-1',
            status: 'RESOLVED',
            startedAt: '2026-11-25T10:00:00.000Z',
          },
          {
            PK: `TENANT#${tenantId}`,
            SK: 'INCIDENT#INC-NEW',
            incidentId: 'INC-NEW',
            monitorId: 'mon-2',
            status: 'ACTIVE',
            startedAt: '2026-11-26T12:00:00.000Z',
          },
        ],
      });

      const response = await listIncidentsHandler(createEvent('GET', '/incidents'));
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.count).toBe(2);
      expect(body.incidents[0].incidentId).toBe('INC-NEW');
      expect(body.incidents[0].PK).toBeUndefined();
    });

    it('acknowledges and resolves incidents via PATCH /incidents/{incidentId}', async () => {
      ddbMock
        .on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'INCIDENT#INC-123' } })
        .resolves({
          Item: {
            PK: `TENANT#${tenantId}`,
            SK: 'INCIDENT#INC-123',
            incidentId: 'INC-123',
            monitorId: 'mon-1',
            status: 'ACTIVE',
            startedAt: '2026-11-26T10:00:00.000Z',
          },
        });
      ddbMock.on(UpdateCommand).resolves({});

      const response = await updateIncidentHandler(
        createEvent('PATCH', '/incidents/INC-123', { status: 'RESOLVED' }, { incidentId: 'INC-123' })
      );
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.status).toBe('RESOLVED');
      expect(body.resolvedAt).toBeDefined();
      expect(body.durationSeconds).toBeGreaterThanOrEqual(1);
    });

    it('returns tenant alert delivery logs via GET /alerts', async () => {
      ddbMock.on(QueryCommand).resolves({
        Items: [
          {
            PK: `TENANT#${tenantId}`,
            SK: 'ALERT#2026-11-26T12:00:00.000Z#alt-1',
            alertId: 'alt-1',
            monitorId: 'mon-1',
            monitorName: 'API',
            channel: 'SQS -> SES',
            trigger: 'UP -> DOWN (HTTP 503)',
            state: 'DELIVERED',
            deliveryMs: 185,
            timestamp: '2026-11-26T12:00:00.000Z',
          },
        ],
      });

      const response = await listAlertsHandler(createEvent('GET', '/alerts'));
      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body!);
      expect(body.count).toBe(1);
      expect(body.alerts[0].alertId).toBe('alt-1');
    });

    it('supports from/to date range and nextCursor across incidents and alerts', async () => {
      const tenDaysAgo = new Date(Date.now() - 10 * 86400_000).toISOString();
      const nowIso = new Date().toISOString();
      const incLastKey = { PK: `TENANT#${tenantId}`, SK: 'INCIDENT#INC-9' };
      ddbMock.on(QueryCommand).resolves({ Items: [], LastEvaluatedKey: incLastKey });

      const incRes = await listIncidentsHandler(
        createEvent('GET', '/incidents', undefined, undefined, {
          limit: '400',
          from: tenDaysAgo,
          to: nowIso,
        })
      );
      expect(incRes.statusCode).toBe(200);
      const incBody = JSON.parse(incRes.body!);
      expect(incBody.nextCursor).toBeTruthy();
      const incQuery = ddbMock.commandCalls(QueryCommand)[0].args[0].input;
      expect(incQuery.Limit).toBe(400);
      expect(incQuery.FilterExpression).toBe('startedAt BETWEEN :from AND :to');

      const alertLastKey = { PK: `TENANT#${tenantId}`, SK: 'ALERT#2026-11-15T00:00:00.000Z#alt-9' };
      ddbMock.on(QueryCommand).resolves({ Items: [], LastEvaluatedKey: alertLastKey });

      const alertRes = await listAlertsHandler(
        createEvent('GET', '/alerts', undefined, undefined, {
          limit: '1500',
          from: tenDaysAgo,
          to: nowIso,
        })
      );
      expect(alertRes.statusCode).toBe(200);
      const alertBody = JSON.parse(alertRes.body!);
      expect(alertBody.nextCursor).toBeTruthy();
      const alertQuery = ddbMock.commandCalls(QueryCommand)[1].args[0].input;
      expect(alertQuery.Limit).toBe(1000);
      expect(alertQuery.KeyConditionExpression).toBe('PK = :pk AND SK BETWEEN :skFrom AND :skTo');
    });
  });
});
