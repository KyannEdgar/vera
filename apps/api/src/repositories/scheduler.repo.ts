import {
  SchedulerClient,
  CreateScheduleCommand,
  UpdateScheduleCommand,
  DeleteScheduleCommand,
  GetScheduleCommand,
  ResourceNotFoundException,
} from '@aws-sdk/client-scheduler';
import { logger } from '../lib/logger.js';
import { tracer } from '../lib/tracer.js';

const client = tracer.captureAWSv3Client(new SchedulerClient({}));

export interface ScheduleTargetConfig {
  tenantId: string;
  monitorId: string;
  url: string;
  timeoutMs: number;
  method: 'GET' | 'HEAD';
}

export interface CreateMonitorScheduleParams {
  tenantId: string;
  monitorId: string;
  url: string;
  intervalMinutes: number;
  timeoutMs: number;
  method: 'GET' | 'HEAD';
  groupName: string;
  targetArn: string;
  executionRoleArn: string;
}

export interface UpdateMonitorScheduleParams {
  monitorId: string;
  tenantId: string;
  url: string;
  intervalMinutes: number;
  timeoutMs: number;
  method: 'GET' | 'HEAD';
  groupName: string;
  targetArn: string;
  executionRoleArn: string;
}

/**
 * Format schedule name to stay within AWS 64-char limit:
 * mon_<monitorId>
 */
export const getScheduleName = (monitorId: string): string => {
  return `mon_${monitorId.replace(/[^a-zA-Z0-9-_.]/g, '')}`.slice(0, 64);
};

export const formatRateExpression = (intervalMinutes: number): string => {
  return intervalMinutes === 1 ? 'rate(1 minute)' : `rate(${intervalMinutes} minutes)`;
};

export class SchedulerRepository {
  private client: SchedulerClient;

  constructor(schedulerClient: SchedulerClient = client) {
    this.client = schedulerClient;
  }

  async createSchedule(params: CreateMonitorScheduleParams): Promise<void> {
    const {
      tenantId,
      monitorId,
      url,
      intervalMinutes,
      timeoutMs,
      method,
      groupName,
      targetArn,
      executionRoleArn,
    } = params;

    const name = getScheduleName(monitorId);
    const scheduleExpression = formatRateExpression(intervalMinutes);

    const targetPayload: ScheduleTargetConfig = {
      tenantId,
      monitorId,
      url,
      timeoutMs,
      method,
    };

    logger.info('Creating EventBridge schedule', {
      name,
      groupName,
      scheduleExpression,
      monitorId,
    });

    await this.client.send(
      new CreateScheduleCommand({
        Name: name,
        GroupName: groupName,
        ScheduleExpression: scheduleExpression,
        FlexibleTimeWindow: {
          Mode: 'FLEXIBLE',
          MaximumWindowInMinutes: 1,
        },
        Target: {
          Arn: targetArn,
          RoleArn: executionRoleArn,
          Input: JSON.stringify(targetPayload),
          RetryPolicy: {
            MaximumRetryAttempts: 0,
          },
        },
        State: 'ENABLED',
        Description: `Recurring health check for monitor ${monitorId}`,
      })
    );
  }

  async updateSchedule(params: UpdateMonitorScheduleParams): Promise<void> {
    const {
      monitorId,
      tenantId,
      url,
      intervalMinutes,
      timeoutMs,
      method,
      groupName,
      targetArn,
      executionRoleArn,
    } = params;

    const name = getScheduleName(monitorId);
    const scheduleExpression = formatRateExpression(intervalMinutes);

    const targetPayload: ScheduleTargetConfig = {
      tenantId,
      monitorId,
      url,
      timeoutMs,
      method,
    };

    logger.info('Updating EventBridge schedule', {
      name,
      groupName,
      scheduleExpression,
      monitorId,
    });

    await this.client.send(
      new UpdateScheduleCommand({
        Name: name,
        GroupName: groupName,
        ScheduleExpression: scheduleExpression,
        FlexibleTimeWindow: {
          Mode: 'FLEXIBLE',
          MaximumWindowInMinutes: 1,
        },
        Target: {
          Arn: targetArn,
          RoleArn: executionRoleArn,
          Input: JSON.stringify(targetPayload),
          RetryPolicy: {
            MaximumRetryAttempts: 0,
          },
        },
        State: 'ENABLED',
      })
    );
  }

  async deleteSchedule(monitorId: string, groupName: string): Promise<void> {
    const name = getScheduleName(monitorId);

    logger.info('Deleting EventBridge schedule', { name, groupName, monitorId });

    try {
      await this.client.send(
        new DeleteScheduleCommand({
          Name: name,
          GroupName: groupName,
        })
      );
    } catch (err) {
      if (err instanceof ResourceNotFoundException || (err as { name?: string }).name === 'ResourceNotFoundException') {
        logger.warn('Schedule already deleted or does not exist', { name, groupName });
        return;
      }
      throw err;
    }
  }

  async getSchedule(monitorId: string, groupName: string) {
    const name = getScheduleName(monitorId);
    return await this.client.send(
      new GetScheduleCommand({
        Name: name,
        GroupName: groupName,
      })
    );
  }
}
