import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  PLAN_LIMITS,
  PlanTierSchema,
  type PlanLimits,
  type PlanTier,
  type TenantProfile,
} from '@vera/shared';

export class PlanLimitError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = 'PlanLimitError';
    this.statusCode = statusCode;
  }
}

export function getTodayUtcDateString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getPlanLimits(plan: PlanTier): PlanLimits {
  return PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
}

export function getEffectiveManualProbesUsedToday(
  profile: Pick<TenantProfile, 'manualProbesUsedToday' | 'manualProbesResetDate'>,
  now: Date = new Date()
): number {
  const today = getTodayUtcDateString(now);
  return profile.manualProbesResetDate === today ? profile.manualProbesUsedToday : 0;
}

function normalizeProfileItem(
  item: Record<string, unknown>,
  tenantId: string,
  fallbackEmail?: string
): TenantProfile {
  const parsedPlan = PlanTierSchema.safeParse(item.plan);
  const plan: PlanTier = parsedPlan.success ? parsedPlan.data : 'free';
  const today = getTodayUtcDateString();
  const nowIso = new Date().toISOString();

  return {
    tenantId,
    email: typeof item.email === 'string' && item.email ? item.email : fallbackEmail,
    plan,
    teamId: typeof item.teamId === 'string' ? item.teamId : undefined,
    billingProvider: typeof item.billingProvider === 'string' ? item.billingProvider : undefined,
    externalCustomerId:
      typeof item.externalCustomerId === 'string' ? item.externalCustomerId : undefined,
    manualProbesUsedToday:
      typeof item.manualProbesUsedToday === 'number' && item.manualProbesUsedToday >= 0
        ? item.manualProbesUsedToday
        : 0,
    manualProbesResetDate:
      typeof item.manualProbesResetDate === 'string' && item.manualProbesResetDate
        ? item.manualProbesResetDate
        : today,
    ...(typeof item.monitorsCount === 'number' && item.monitorsCount >= 0
      ? { monitorsCount: item.monitorsCount }
      : {}),
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : nowIso,
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : nowIso,
  };
}

function isConditionalCheckFailed(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: string }).name === 'ConditionalCheckFailedException'
  );
}

export async function getOrCreateTenantProfile(
  docClient: DynamoDBDocumentClient,
  tableName: string,
  tenantId: string,
  email?: string,
  now: Date = new Date()
): Promise<TenantProfile> {
  const existing = await docClient.send(
    new GetCommand({
      TableName: tableName,
      Key: {
        PK: `TENANT#${tenantId}`,
        SK: 'PROFILE',
      },
    })
  );

  if (existing.Item) {
    const normalized = normalizeProfileItem(existing.Item, tenantId, email);
    if (email && existing.Item.email !== email) {
      const updatedAt = now.toISOString();
      try {
        await docClient.send(
          new UpdateCommand({
            TableName: tableName,
            Key: {
              PK: `TENANT#${tenantId}`,
              SK: 'PROFILE',
            },
            UpdateExpression: 'SET email = :email, updatedAt = :now',
            ExpressionAttributeValues: {
              ':email': email,
              ':now': updatedAt,
            },
          })
        );
      } catch {
        // Non-fatal if concurrent read/update occurs in local/mock scenarios
      }
      return { ...normalized, email, updatedAt };
    }
    return normalized;
  }

  const nowIso = now.toISOString();
  const today = getTodayUtcDateString(now);

  const profile: TenantProfile = {
    tenantId,
    ...(email ? { email } : {}),
    plan: 'free',
    manualProbesUsedToday: 0,
    manualProbesResetDate: today,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await docClient.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          PK: `TENANT#${tenantId}`,
          SK: 'PROFILE',
          ...profile,
        },
        ConditionExpression: 'attribute_not_exists(PK)',
      })
    );
    return profile;
  } catch (err) {
    if (isConditionalCheckFailed(err)) {
      const retry = await docClient.send(
        new GetCommand({
          TableName: tableName,
          Key: {
            PK: `TENANT#${tenantId}`,
            SK: 'PROFILE',
          },
        })
      );
      if (retry.Item) {
        return normalizeProfileItem(retry.Item, tenantId, email);
      }
    }
    throw err;
  }
}

export function enforceMonitorCreationLimits(
  profile: TenantProfile,
  currentMonitorCount: number,
  input: { intervalMinutes: number; alertEmails?: string[] }
): void {
  const limits = getPlanLimits(profile.plan);

  if (currentMonitorCount >= limits.maxMonitors) {
    throw new PlanLimitError(
      `${limits.label} tier limit reached. You can register a maximum of ${limits.maxMonitors} monitors.`,
      403
    );
  }

  enforceMonitorFieldLimits(limits, input);
}

export function enforceMonitorUpdateLimits(
  profile: TenantProfile,
  updates: { intervalMinutes?: number; alertEmails?: string[] }
): void {
  const limits = getPlanLimits(profile.plan);
  enforceMonitorFieldLimits(limits, updates);
}

function enforceMonitorFieldLimits(
  limits: PlanLimits,
  input: { intervalMinutes?: number; alertEmails?: string[] }
): void {
  if (
    input.intervalMinutes !== undefined &&
    !limits.allowedIntervalsMinutes.includes(input.intervalMinutes)
  ) {
    const minInterval = Math.min(...limits.allowedIntervalsMinutes);
    throw new PlanLimitError(
      `Check interval of ${input.intervalMinutes} minute(s) is not included in the ${limits.label} tier (minimum ${minInterval} min).`,
      403
    );
  }

  if (input.alertEmails !== undefined && input.alertEmails.length > limits.maxAlertEmailsPerMonitor) {
    throw new PlanLimitError(
      `${limits.label} tier allows up to ${limits.maxAlertEmailsPerMonitor} alert email recipient(s) per monitor.`,
      403
    );
  }
}

export interface ManualProbeQuotaResult {
  usedToday: number;
  remaining: number;
  limit: number;
  resetDate: string;
}

export async function consumeManualProbeQuota(
  docClient: DynamoDBDocumentClient,
  tableName: string,
  profile: TenantProfile,
  now: Date = new Date()
): Promise<ManualProbeQuotaResult> {
  const limits = getPlanLimits(profile.plan);
  const today = getTodayUtcDateString(now);
  const nowIso = now.toISOString();

  const tryConsume = async (currentProfile: TenantProfile): Promise<ManualProbeQuotaResult> => {
    const isNewDay = currentProfile.manualProbesResetDate !== today;
    const usedBefore = isNewDay ? 0 : currentProfile.manualProbesUsedToday;

    if (usedBefore >= limits.maxDailyManualProbes) {
      throw new PlanLimitError(
        `Daily manual probe limit reached (${limits.maxDailyManualProbes}/${limits.maxDailyManualProbes} used on ${limits.label} plan). Resets at 00:00 UTC.`,
        429
      );
    }

    if (isNewDay) {
      await docClient.send(
        new UpdateCommand({
          TableName: tableName,
          Key: {
            PK: `TENANT#${currentProfile.tenantId}`,
            SK: 'PROFILE',
          },
          UpdateExpression:
            'SET manualProbesUsedToday = :one, manualProbesResetDate = :today, updatedAt = :now',
          ConditionExpression:
            'attribute_not_exists(manualProbesResetDate) OR manualProbesResetDate <> :today',
          ExpressionAttributeValues: {
            ':one': 1,
            ':today': today,
            ':now': nowIso,
          },
        })
      );
      return {
        usedToday: 1,
        remaining: Math.max(0, limits.maxDailyManualProbes - 1),
        limit: limits.maxDailyManualProbes,
        resetDate: today,
      };
    }

    await docClient.send(
      new UpdateCommand({
        TableName: tableName,
        Key: {
          PK: `TENANT#${currentProfile.tenantId}`,
          SK: 'PROFILE',
        },
        UpdateExpression:
          'SET manualProbesUsedToday = if_not_exists(manualProbesUsedToday, :zero) + :one, manualProbesResetDate = :today, updatedAt = :now',
        ConditionExpression:
          'attribute_not_exists(manualProbesUsedToday) OR manualProbesUsedToday < :max',
        ExpressionAttributeValues: {
          ':zero': 0,
          ':one': 1,
          ':max': limits.maxDailyManualProbes,
          ':today': today,
          ':now': nowIso,
        },
      })
    );

    const nextUsed = usedBefore + 1;
    return {
      usedToday: nextUsed,
      remaining: Math.max(0, limits.maxDailyManualProbes - nextUsed),
      limit: limits.maxDailyManualProbes,
      resetDate: today,
    };
  };

  try {
    return await tryConsume(profile);
  } catch (err) {
    if (isConditionalCheckFailed(err)) {
      const latest = await getOrCreateTenantProfile(
        docClient,
        tableName,
        profile.tenantId,
        profile.email,
        now
      );
      return await tryConsume(latest);
    }
    throw err;
  }
}
