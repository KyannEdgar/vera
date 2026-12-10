import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses';
import { SchedulerClient, DeleteScheduleCommand } from '@aws-sdk/client-scheduler';
import type { SQSEvent } from 'aws-lambda';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]),
}));

import { executeHealthCheck } from '../../src/handlers/workers/health-check.js';
import { handler as alertConsumerHandler } from '../../src/handlers/workers/alert-consumer.js';

describe('health-check consecutive failure threshold & alert recipients', () => {
  const ddbMock = mockClient(DynamoDBDocumentClient);
  const sqsMock = mockClient(SQSClient);
  const sesMock = mockClient(SESClient);
  const schedulerMock = mockClient(SchedulerClient);

  const tenantId = '11111111-2222-3333-4444-555555555555';
  const monitorId = 'mon-threshold';

  beforeEach(() => {
    ddbMock.reset();
    sqsMock.reset();
    sesMock.reset();
    schedulerMock.reset();
    process.env.TABLE_NAME = 'VeraTestTable';
    process.env.ALERT_QUEUE_URL = 'https://sqs.ap-southeast-1.amazonaws.com/123456789012/alerts';
    process.env.ALERT_FROM_EMAIL = 'alerts@vera.dev';
    process.env.DASHBOARD_URL = 'https://vera.app';
    process.env.STAGE = 'dev';
    delete process.env.SCHEDULE_GROUP_NAME;
    delete process.env.SEND_REAL_EMAILS;

    ddbMock.on(PutCommand).resolves({});
    ddbMock.on(UpdateCommand).resolves({});
    sqsMock.on(SendMessageCommand).resolves({ MessageId: 'sqs-1' });
    sesMock.on(SendEmailCommand).resolves({ MessageId: 'ses-1' });
    schedulerMock.on(DeleteScheduleCommand).resolves({});
  });

  it('requires N consecutive failures before flipping to DOWN and enqueuing OUTAGE_DETECTED', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
    });
    vi.stubGlobal('fetch', mockFetch);

    // 1st failure: threshold = 2, consecutiveFailures = 0 -> stays UP, no alert
    ddbMock.on(GetCommand).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: `MONITOR#${monitorId}`,
        name: 'Checkout API',
        currentStatus: 'UP',
        failureThreshold: 2,
        consecutiveFailures: 0,
        alertEnabled: true,
        alertEmails: [],
        ownerEmail: 'owner@acme.dev',
      },
    });

    const first = await executeHealthCheck({
      tenantId,
      monitorId,
      url: 'https://checkout.acme.dev/health',
    });

    expect(first.currentStatus).toBe('UP');
    expect(first.consecutiveFailures).toBe(1);
    expect(first.alertQueued).toBe(false);
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);

    // 2nd consecutive failure: consecutiveFailures becomes 2 -> flips to DOWN and queues alert with ownerEmail fallback
    ddbMock.on(GetCommand).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: `MONITOR#${monitorId}`,
        name: 'Checkout API',
        currentStatus: 'UP',
        failureThreshold: 2,
        consecutiveFailures: 1,
        alertEnabled: true,
        alertEmails: [],
        ownerEmail: 'owner@acme.dev',
      },
    });

    const second = await executeHealthCheck({
      tenantId,
      monitorId,
      url: 'https://checkout.acme.dev/health',
    });

    expect(second.currentStatus).toBe('DOWN');
    expect(second.consecutiveFailures).toBe(2);
    expect(second.alertQueued).toBe(true);
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(1);

    const payload = JSON.parse(sqsMock.commandCalls(SendMessageCommand)[0].args[0].input.MessageBody!);
    expect(payload.type).toBe('OUTAGE_DETECTED');
    expect(payload.recipientEmails).toEqual(['owner@acme.dev']);
    expect(payload.consecutiveFailures).toBe(2);

    const expectedTtl = Math.floor(Date.now() / 1000) + 60 * 86400;
    expect(first.checkRecord.ttl).toBeGreaterThanOrEqual(expectedTtl - 10);
    expect(first.checkRecord.ttl).toBeLessThanOrEqual(expectedTtl + 10);
  });

  it('suppresses email alert when alertEnabled is false while still marking monitor DOWN', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: 'Error' })
    );

    ddbMock.on(GetCommand).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: `MONITOR#${monitorId}`,
        name: 'Silent Probe',
        currentStatus: 'UP',
        failureThreshold: 1,
        consecutiveFailures: 0,
        alertEnabled: false,
        ownerEmail: 'owner@acme.dev',
      },
    });

    const res = await executeHealthCheck({
      tenantId,
      monitorId,
      url: 'https://silent.acme.dev/health',
    });

    expect(res.currentStatus).toBe('DOWN');
    expect(res.alertQueued).toBe(false);
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);
  });

  it('dispatches SES email to custom recipientEmails with monitor dashboard deep-link', async () => {
    process.env.SEND_REAL_EMAILS = 'true';

    const sqsEvent: SQSEvent = {
      Records: [
        {
          messageId: 'msg-1',
          receiptHandle: 'rcpt-1',
          md5OfBody: 'md5',
          eventSource: 'aws:sqs',
          eventSourceARN: 'arn:aws:sqs:ap-southeast-1:123:alerts',
          awsRegion: 'ap-southeast-1',
          attributes: {} as any,
          messageAttributes: {},
          body: JSON.stringify({
            alertId: '22222222-2222-3333-4444-555555555555',
            type: 'OUTAGE_DETECTED',
            tenantId,
            monitorId,
            monitorName: 'Checkout API',
            url: 'https://checkout.acme.dev/health',
            previousStatus: 'UP',
            currentStatus: 'DOWN',
            statusCode: 503,
            latencyMs: 312,
            errorReason: 'HTTP 503 Service Unavailable',
            recipientEmails: ['oncall@acme.dev', 'sre@acme.dev'],
            consecutiveFailures: 3,
            timestamp: '2026-11-26T12:00:00.000Z',
          }),
        },
      ],
    };

    const res = await alertConsumerHandler(sqsEvent);
    expect(res.batchItemFailures).toEqual([]);
    expect(sesMock.commandCalls(SendEmailCommand).length).toBe(1);

    const sesInput = sesMock.commandCalls(SendEmailCommand)[0].args[0].input;
    expect(sesInput.Source).toBe('Vera <alerts@vera.dev>');
    expect(sesInput.Destination?.ToAddresses).toEqual(['oncall@acme.dev', 'sre@acme.dev']);
    expect(sesInput.Message?.Body?.Text?.Data).toContain('https://vera.app/dashboard?monitorId=mon-threshold');
    expect(sesInput.Message?.Body?.Text?.Data).toContain('3 consecutive failed check(s)');
  });

  it('resolves tenant profile email when monitor lacks alertEmails and ownerEmail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 502, statusText: 'Bad Gateway' })
    );

    ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: `MONITOR#${monitorId}` } }).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: `MONITOR#${monitorId}`,
        name: 'Legacy Monitor',
        currentStatus: 'UP',
        failureThreshold: 1,
        consecutiveFailures: 0,
        alertEnabled: true,
        alertEmails: [],
      },
    });
    ddbMock.on(GetCommand, { Key: { PK: `TENANT#${tenantId}`, SK: 'PROFILE' } }).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: 'PROFILE',
        email: 'kyannedgar04@gmail.com',
      },
    });

    const res = await executeHealthCheck({
      tenantId,
      monitorId,
      url: 'https://legacy.acme.dev/health',
    });

    expect(res.alertQueued).toBe(true);
    const payload = JSON.parse(sqsMock.commandCalls(SendMessageCommand)[0].args[0].input.MessageBody!);
    expect(payload.recipientEmails).toEqual(['kyannedgar04@gmail.com']);
  });

  it('marks alert delivery FAILED (never falls back to sender email) when recipientEmails is empty', async () => {
    process.env.SEND_REAL_EMAILS = 'true';

    const sqsEvent: SQSEvent = {
      Records: [
        {
          messageId: 'msg-no-rcpt',
          receiptHandle: 'rcpt-1',
          md5OfBody: 'md5',
          eventSource: 'aws:sqs',
          eventSourceARN: 'arn:aws:sqs:ap-southeast-1:123:alerts',
          awsRegion: 'ap-southeast-1',
          attributes: {} as any,
          messageAttributes: {},
          body: JSON.stringify({
            alertId: '33333333-2222-3333-4444-555555555555',
            type: 'OUTAGE_DETECTED',
            tenantId,
            monitorId,
            monitorName: 'No Email Monitor',
            url: 'https://noemail.acme.dev/health',
            previousStatus: 'UP',
            currentStatus: 'DOWN',
            timestamp: '2026-11-26T12:00:00.000Z',
          }),
        },
      ],
    };

    const res = await alertConsumerHandler(sqsEvent);
    expect(res.batchItemFailures).toEqual([]);
    expect(sesMock.commandCalls(SendEmailCommand).length).toBe(0);
    const putCalls = ddbMock.commandCalls(PutCommand);
    expect(putCalls.length).toBe(1);
    expect(putCalls[0].args[0].input.Item?.state).toBe('FAILED');
    expect(putCalls[0].args[0].input.Item?.errorReason).toBe('No recipient email configured');
  });

  it('records FAILED delivery with SES error reason when SES rejects email', async () => {
    process.env.SEND_REAL_EMAILS = 'true';
    sesMock.on(SendEmailCommand).rejects(new Error('Email address is not verified.'));

    const sqsEvent: SQSEvent = {
      Records: [
        {
          messageId: 'msg-ses-fail',
          receiptHandle: 'rcpt-2',
          md5OfBody: 'md5',
          eventSource: 'aws:sqs',
          eventSourceARN: 'arn:aws:sqs:ap-southeast-1:123:alerts',
          awsRegion: 'ap-southeast-1',
          attributes: {} as any,
          messageAttributes: {},
          body: JSON.stringify({
            alertId: '44444444-2222-3333-4444-555555555555',
            type: 'OUTAGE_DETECTED',
            tenantId,
            monitorId,
            monitorName: 'Sandbox Rejection Monitor',
            url: 'https://sandbox.acme.dev/health',
            previousStatus: 'UP',
            currentStatus: 'DOWN',
            recipientEmails: ['unverified@gmail.com'],
            timestamp: '2026-11-26T12:00:00.000Z',
          }),
        },
      ],
    };

    const res = await alertConsumerHandler(sqsEvent);
    expect(res.batchItemFailures).toEqual([{ itemIdentifier: 'msg-ses-fail' }]);
    const putCalls = ddbMock.commandCalls(PutCommand);
    expect(putCalls.length).toBe(1);
    expect(putCalls[0].args[0].input.Item?.state).toBe('FAILED');
    expect(putCalls[0].args[0].input.Item?.errorReason).toContain('Email address is not verified.');
  });

  it('does not fall back to localhost link when DASHBOARD_URL is unset in deployed runtime', async () => {
    process.env.SEND_REAL_EMAILS = 'true';
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'vera-alert-consumer';
    delete process.env.DASHBOARD_URL;

    const sqsEvent: SQSEvent = {
      Records: [
        {
          messageId: 'msg-no-localhost',
          receiptHandle: 'rcpt-3',
          md5OfBody: 'md5',
          eventSource: 'aws:sqs',
          eventSourceARN: 'arn:aws:sqs:ap-southeast-1:123:alerts',
          awsRegion: 'ap-southeast-1',
          attributes: {} as any,
          messageAttributes: {},
          body: JSON.stringify({
            alertId: '55555555-2222-3333-4444-555555555555',
            type: 'OUTAGE_DETECTED',
            tenantId,
            monitorId,
            monitorName: 'Prod API',
            url: 'https://api.acme.dev/health',
            previousStatus: 'UP',
            currentStatus: 'DOWN',
            recipientEmails: ['ops@acme.dev'],
            timestamp: '2026-11-26T12:00:00.000Z',
          }),
        },
      ],
    };

    const res = await alertConsumerHandler(sqsEvent);
    expect(res.batchItemFailures).toEqual([]);
    const emailInput = sesMock.commandCalls(SendEmailCommand)[0].args[0].input;
    const textBody = emailInput.Message?.Body?.Text?.Data || '';
    const htmlBody = emailInput.Message?.Body?.Html?.Data || '';
    expect(textBody).not.toContain('localhost:3000');
    expect(htmlBody).not.toContain('localhost:3000');

    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  });

  it('aborts probe and cleans up schedule when monitor does not exist in DynamoDB', async () => {
    process.env.SCHEDULE_GROUP_NAME = 'vera-monitors-test';
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
    vi.stubGlobal('fetch', mockFetch);

    ddbMock.on(GetCommand).resolves({ Item: undefined });

    const res = await executeHealthCheck({
      tenantId,
      monitorId: 'deleted-mon',
      url: 'https://deleted.acme.dev/health',
    });

    expect(res.abortedDeleted).toBe(true);
    expect(res.alertQueued).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(ddbMock.commandCalls(PutCommand).length).toBe(0);
    expect(ddbMock.commandCalls(UpdateCommand).length).toBe(0);
    expect(schedulerMock.commandCalls(DeleteScheduleCommand).length).toBe(1);
  });

  it('prevents ghost monitor resurrection when UpdateCommand hits ConditionalCheckFailedException', async () => {
    process.env.SCHEDULE_GROUP_NAME = 'vera-monitors-test';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503, statusText: 'Unavailable' })
    );

    ddbMock.on(GetCommand).resolves({
      Item: {
        PK: `TENANT#${tenantId}`,
        SK: `MONITOR#${monitorId}`,
        name: 'Raced Monitor',
        url: 'https://raced.acme.dev/health',
        currentStatus: 'UP',
        failureThreshold: 1,
        consecutiveFailures: 0,
        alertEnabled: true,
      },
    });
    const condErr = new Error('The conditional request failed');
    condErr.name = 'ConditionalCheckFailedException';
    ddbMock.on(UpdateCommand).rejects(condErr);

    const res = await executeHealthCheck({
      tenantId,
      monitorId,
      url: 'https://raced.acme.dev/health',
    });

    expect(res.abortedDeleted).toBe(true);
    expect(res.alertQueued).toBe(false);
    expect(sqsMock.commandCalls(SendMessageCommand).length).toBe(0);
    expect(schedulerMock.commandCalls(DeleteScheduleCommand).length).toBe(1);

    const updateInput = ddbMock.commandCalls(UpdateCommand)[0].args[0].input;
    expect(updateInput.ConditionExpression).toBe('attribute_exists(PK)');
  });
});
