import { describe, it, expect, beforeEach } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import {
  SchedulerClient,
  CreateScheduleCommand,
  UpdateScheduleCommand,
  DeleteScheduleCommand,
  ResourceNotFoundException,
} from '@aws-sdk/client-scheduler';
import {
  SchedulerRepository,
  getScheduleName,
  formatRateExpression,
} from '../../src/repositories/scheduler.repo.js';

describe('SchedulerRepository Unit Tests', () => {
  const schedulerMock = mockClient(SchedulerClient);
  let repo: SchedulerRepository;

  beforeEach(() => {
    schedulerMock.reset();
    repo = new SchedulerRepository(new SchedulerClient({}));
  });

  describe('helper functions', () => {
    it('formats rate expressions correctly', () => {
      expect(formatRateExpression(1)).toBe('rate(1 minute)');
      expect(formatRateExpression(5)).toBe('rate(5 minutes)');
      expect(formatRateExpression(15)).toBe('rate(15 minutes)');
      expect(formatRateExpression(60)).toBe('rate(60 minutes)');
    });

    it('generates valid schedule name conforming to AWS limits', () => {
      const name = getScheduleName('custom-uuid-1234');
      expect(name).toBe('mon_custom-uuid-1234');
      expect(name.length).toBeLessThanOrEqual(64);
      expect(/^[0-9a-zA-Z-_.]+$/.test(name)).toBe(true);
    });
  });

  describe('createSchedule', () => {
    it('sends CreateScheduleCommand with flexible time window and retry limit 0', async () => {
      schedulerMock.on(CreateScheduleCommand).resolves({});

      await repo.createSchedule({
        tenantId: 'tenant-123',
        monitorId: 'mon-456',
        url: 'https://example.com/api',
        intervalMinutes: 5,
        timeoutMs: 5000,
        method: 'GET',
        groupName: 'vera-monitors-dev',
        targetArn: 'arn:aws:lambda:us-east-1:123456789012:function:health-check-worker',
        executionRoleArn: 'arn:aws:iam::123456789012:role/scheduler-role',
      });

      const calls = schedulerMock.commandCalls(CreateScheduleCommand);
      expect(calls.length).toBe(1);

      const input = calls[0].args[0].input;
      expect(input.Name).toBe('mon_mon-456');
      expect(input.GroupName).toBe('vera-monitors-dev');
      expect(input.ScheduleExpression).toBe('rate(5 minutes)');
      expect(input.FlexibleTimeWindow).toEqual({
        Mode: 'FLEXIBLE',
        MaximumWindowInMinutes: 1,
      });
      expect(input.Target?.RetryPolicy?.MaximumRetryAttempts).toBe(0);

      const parsedPayload = JSON.parse(input.Target?.Input as string);
      expect(parsedPayload).toEqual({
        tenantId: 'tenant-123',
        monitorId: 'mon-456',
        url: 'https://example.com/api',
        timeoutMs: 5000,
        method: 'GET',
      });
    });
  });

  describe('updateSchedule', () => {
    it('sends UpdateScheduleCommand with updated interval and payload', async () => {
      schedulerMock.on(UpdateScheduleCommand).resolves({});

      await repo.updateSchedule({
        tenantId: 'tenant-123',
        monitorId: 'mon-456',
        url: 'https://example.com/new-api',
        intervalMinutes: 15,
        timeoutMs: 8000,
        method: 'HEAD',
        groupName: 'vera-monitors-dev',
        targetArn: 'arn:aws:lambda:us-east-1:123456789012:function:health-check-worker',
        executionRoleArn: 'arn:aws:iam::123456789012:role/scheduler-role',
      });

      const calls = schedulerMock.commandCalls(UpdateScheduleCommand);
      expect(calls.length).toBe(1);

      const input = calls[0].args[0].input;
      expect(input.ScheduleExpression).toBe('rate(15 minutes)');
      const parsedPayload = JSON.parse(input.Target?.Input as string);
      expect(parsedPayload.url).toBe('https://example.com/new-api');
      expect(parsedPayload.method).toBe('HEAD');
    });
  });

  describe('deleteSchedule', () => {
    it('sends DeleteScheduleCommand for the target monitor', async () => {
      schedulerMock.on(DeleteScheduleCommand).resolves({});

      await repo.deleteSchedule('mon-456', 'vera-monitors-dev');

      const calls = schedulerMock.commandCalls(DeleteScheduleCommand);
      expect(calls.length).toBe(1);
      expect(calls[0].args[0].input.Name).toBe('mon_mon-456');
    });

    it('gracefully handles ResourceNotFoundException during delete', async () => {
      schedulerMock.on(DeleteScheduleCommand).rejects(
        new ResourceNotFoundException({
          message: 'Schedule not found',
          Message: 'Schedule not found',
          $metadata: {},
        })
      );

      // Should not throw
      await expect(repo.deleteSchedule('nonexistent-mon', 'vera-monitors-dev')).resolves.not.toThrow();
    });
  });
});
