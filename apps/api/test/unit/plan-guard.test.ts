import { describe, it, expect, beforeEach } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { TenantProfile } from '@vera/shared';
import {
  PlanLimitError,
  consumeManualProbeQuota,
  enforceMonitorCreationLimits,
  enforceMonitorUpdateLimits,
  getOrCreateTenantProfile,
} from '../../src/lib/plan-guard.js';

describe('plan-guard', () => {
  const ddbMock = mockClient(DynamoDBDocumentClient);
  const tableName = 'TestVeraTable';
  const tenantId = '11111111-2222-3333-4444-555555555555';

  beforeEach(() => {
    ddbMock.reset();
  });

  it('lazily creates a free tier profile when none exists in DynamoDB', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });
    ddbMock.on(PutCommand).resolves({});

    const now = new Date('2026-11-26T10:00:00.000Z');
    const profile = await getOrCreateTenantProfile(
      ddbMock as unknown as DynamoDBDocumentClient,
      tableName,
      tenantId,
      'alice@example.com',
      now
    );

    expect(profile.plan).toBe('free');
    expect(profile.email).toBe('alice@example.com');
    expect(profile.manualProbesUsedToday).toBe(0);
    expect(profile.manualProbesResetDate).toBe('2026-11-26');
    expect(ddbMock.commandCalls(PutCommand).length).toBe(1);
  });

  it('enforces free tier interval (30m min), monitor cap (5), and email cap (1)', () => {
    const freeProfile: TenantProfile = {
      tenantId,
      email: 'free@example.com',
      plan: 'free',
      manualProbesUsedToday: 0,
      manualProbesResetDate: '2026-11-26',
      createdAt: '2026-11-26T00:00:00.000Z',
      updatedAt: '2026-11-26T00:00:00.000Z',
    };

    expect(() =>
      enforceMonitorCreationLimits(freeProfile, 4, { intervalMinutes: 30, alertEmails: ['a@b.com'] })
    ).not.toThrow();

    expect(() =>
      enforceMonitorCreationLimits(freeProfile, 5, { intervalMinutes: 30 })
    ).toThrowError(PlanLimitError);

    expect(() =>
      enforceMonitorCreationLimits(freeProfile, 0, { intervalMinutes: 5 })
    ).toThrowError(/Check interval of 5 minute/);

    expect(() =>
      enforceMonitorCreationLimits(freeProfile, 0, {
        intervalMinutes: 30,
        alertEmails: ['a@b.com', 'c@d.com'],
      })
    ).toThrowError(/allows up to 1 alert email/);
  });

  it('allows 1-minute intervals and higher limits on paid and team plans', () => {
    const paidProfile: TenantProfile = {
      tenantId,
      plan: 'paid',
      manualProbesUsedToday: 0,
      manualProbesResetDate: '2026-11-26',
      createdAt: '2026-11-26T00:00:00.000Z',
      updatedAt: '2026-11-26T00:00:00.000Z',
    };

    expect(() =>
      enforceMonitorCreationLimits(paidProfile, 20, {
        intervalMinutes: 1,
        alertEmails: ['a@x.com', 'b@x.com', 'c@x.com'],
      })
    ).not.toThrow();

    expect(() =>
      enforceMonitorUpdateLimits(paidProfile, { intervalMinutes: 1 })
    ).not.toThrow();
  });

  it('consumes manual probe quota atomically and rejects once daily cap reached', async () => {
    ddbMock.on(UpdateCommand).resolves({});
    const now = new Date('2026-11-26T12:00:00.000Z');

    const profile: TenantProfile = {
      tenantId,
      plan: 'free',
      manualProbesUsedToday: 4,
      manualProbesResetDate: '2026-11-26',
      createdAt: '2026-11-26T00:00:00.000Z',
      updatedAt: '2026-11-26T00:00:00.000Z',
    };

    const res = await consumeManualProbeQuota(
      ddbMock as unknown as DynamoDBDocumentClient,
      tableName,
      profile,
      now
    );
    expect(res).toEqual({ usedToday: 5, remaining: 0, limit: 5, resetDate: '2026-11-26' });

    const exhaustedProfile: TenantProfile = { ...profile, manualProbesUsedToday: 5 };
    await expect(
      consumeManualProbeQuota(
        ddbMock as unknown as DynamoDBDocumentClient,
        tableName,
        exhaustedProfile,
        now
      )
    ).rejects.toThrowError(/Daily manual probe limit reached/);
  });

  it('resets daily manual probe counter when UTC date rolls over', async () => {
    ddbMock.on(UpdateCommand).resolves({});
    const tomorrow = new Date('2026-11-27T00:05:00.000Z');

    const yesterdayProfile: TenantProfile = {
      tenantId,
      plan: 'free',
      manualProbesUsedToday: 5,
      manualProbesResetDate: '2026-11-26',
      createdAt: '2026-11-26T00:00:00.000Z',
      updatedAt: '2026-11-26T00:00:00.000Z',
    };

    const res = await consumeManualProbeQuota(
      ddbMock as unknown as DynamoDBDocumentClient,
      tableName,
      yesterdayProfile,
      tomorrow
    );
    expect(res).toEqual({ usedToday: 1, remaining: 4, limit: 5, resetDate: '2026-11-27' });
  });
});
