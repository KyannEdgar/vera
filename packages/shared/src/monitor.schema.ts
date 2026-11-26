import { z } from 'zod';
import { DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS } from './constants.js';

export const MonitorStatusSchema = z.enum(['UP', 'DOWN', 'PENDING']);
export type MonitorStatus = z.infer<typeof MonitorStatusSchema>;

export const HttpMethodSchema = z.enum(['GET', 'HEAD']);
export type HttpMethod = z.infer<typeof HttpMethodSchema>;

export const FailureThresholdSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(5),
]);
export type FailureThreshold = z.infer<typeof FailureThresholdSchema>;

const MonitorFieldsBase = {
  name: z.string().min(1).max(100),
  url: z
    .string()
    .url()
    .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
      message: 'URL must start with http:// or https://',
    }),
  intervalMinutes: z.union([
    z.literal(1),
    z.literal(5),
    z.literal(15),
    z.literal(30),
    z.literal(60),
  ]),
  timeoutMs: z.number().int().min(1000).max(MAX_TIMEOUT_MS),
  method: HttpMethodSchema,
  alertEnabled: z.boolean(),
  alertEmails: z.array(z.string().email()).max(15),
  failureThreshold: FailureThresholdSchema,
  slowThresholdMs: z.number().int().min(100).max(10000),
};

const SLOW_LESS_THAN_TIMEOUT_MESSAGE =
  'Slow response threshold must be lower than request timeout.';

export const CreateMonitorInputSchema = z
  .object({
    name: MonitorFieldsBase.name,
    url: MonitorFieldsBase.url,
    intervalMinutes: MonitorFieldsBase.intervalMinutes,
    timeoutMs: MonitorFieldsBase.timeoutMs.default(DEFAULT_TIMEOUT_MS),
    method: MonitorFieldsBase.method.default('GET'),
    alertEnabled: MonitorFieldsBase.alertEnabled.default(true),
    alertEmails: MonitorFieldsBase.alertEmails.default([]),
    failureThreshold: MonitorFieldsBase.failureThreshold.default(2),
    slowThresholdMs: MonitorFieldsBase.slowThresholdMs.default(400),
  })
  .refine((data) => data.slowThresholdMs < data.timeoutMs, {
    message: SLOW_LESS_THAN_TIMEOUT_MESSAGE,
    path: ['slowThresholdMs'],
  });
export type CreateMonitorInput = z.infer<typeof CreateMonitorInputSchema>;

export const UpdateMonitorInputSchema = z
  .object(MonitorFieldsBase)
  .partial()
  .refine(
    (data) =>
      data.slowThresholdMs === undefined ||
      data.timeoutMs === undefined ||
      data.slowThresholdMs < data.timeoutMs,
    {
      message: SLOW_LESS_THAN_TIMEOUT_MESSAGE,
      path: ['slowThresholdMs'],
    }
  );
export type UpdateMonitorInput = z.infer<typeof UpdateMonitorInputSchema>;

export const MonitorRecordSchema = z.object({
  tenantId: z.string().uuid(),
  monitorId: z.string(),
  name: z.string(),
  url: z.string().url(),
  intervalMinutes: z.number(),
  timeoutMs: z.number(),
  method: HttpMethodSchema,
  currentStatus: MonitorStatusSchema,
  alertEnabled: z.boolean().default(true),
  alertEmails: z.array(z.string().email()).max(15).default([]),
  ownerEmail: z.string().email().optional(),
  failureThreshold: FailureThresholdSchema.default(2),
  slowThresholdMs: z.number().int().min(100).max(10000).default(400),
  consecutiveFailures: z.number().int().min(0).default(0),
  activeIncidentId: z.string().optional(),
  lastCheckTimestamp: z.string().datetime().optional(),
  lastStatusCode: z.number().optional(),
  lastLatencyMs: z.number().optional(),
  lastTiming: z
    .object({
      dnsMs: z.number().int().min(0),
      tcpMs: z.number().int().min(0),
      tlsMs: z.number().int().min(0),
      ttfbMs: z.number().int().min(0),
    })
    .optional(),
  lastTls: z
    .object({
      issuer: z.string(),
      validDaysRemaining: z.number().int(),
      validTo: z.string(),
      tlsVersion: z.string(),
      alpn: z.string(),
      healthy: z.boolean(),
    })
    .optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type MonitorRecord = z.infer<typeof MonitorRecordSchema>;
