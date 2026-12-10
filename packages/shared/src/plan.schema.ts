import { z } from 'zod';

export const PlanTierSchema = z.enum(['free', 'paid', 'team']);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export interface PlanLimits {
  tier: PlanTier;
  label: string;
  maxMonitors: number;
  allowedIntervalsMinutes: readonly number[];
  maxDailyManualProbes: number;
  maxAlertEmailsPerMonitor: number;
  supportsTeams: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    tier: 'free',
    label: 'Free',
    maxMonitors: 5,
    allowedIntervalsMinutes: [30, 60],
    maxDailyManualProbes: 5,
    maxAlertEmailsPerMonitor: 1,
    supportsTeams: false,
  },
  paid: {
    tier: 'paid',
    label: 'Pro',
    maxMonitors: 25,
    allowedIntervalsMinutes: [1, 5, 15, 30, 60],
    maxDailyManualProbes: 100,
    maxAlertEmailsPerMonitor: 5,
    supportsTeams: false,
  },
  team: {
    tier: 'team',
    label: 'Team',
    maxMonitors: 100,
    allowedIntervalsMinutes: [1, 5, 15, 30, 60],
    maxDailyManualProbes: 500,
    maxAlertEmailsPerMonitor: 15,
    supportsTeams: true,
  },
};

export const TenantProfileSchema = z.object({
  tenantId: z.string().min(1),
  email: z.string().email().optional(),
  plan: PlanTierSchema.default('free'),
  teamId: z.string().min(1).optional(),
  billingProvider: z.string().optional(),
  externalCustomerId: z.string().optional(),
  manualProbesUsedToday: z.number().int().min(0).default(0),
  manualProbesResetDate: z.string(),
  monitorsCount: z.number().int().min(0).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type TenantProfile = z.infer<typeof TenantProfileSchema>;
