import { z } from 'zod';
import { MonitorStatusSchema } from './monitor.schema.js';

export const TimingBreakdownSchema = z.object({
  dnsMs: z.number().int().min(0),
  tcpMs: z.number().int().min(0),
  tlsMs: z.number().int().min(0),
  ttfbMs: z.number().int().min(0),
});
export type TimingBreakdown = z.infer<typeof TimingBreakdownSchema>;

export const TlsInspectionSchema = z.object({
  issuer: z.string(),
  validDaysRemaining: z.number().int(),
  validTo: z.string(),
  tlsVersion: z.string(),
  alpn: z.string(),
  healthy: z.boolean(),
});
export type TlsInspection = z.infer<typeof TlsInspectionSchema>;

export const CheckLogRecordSchema = z.object({
  checkId: z.string(),
  monitorId: z.string(),
  tenantId: z.string().uuid(),
  timestamp: z.string().datetime(),
  status: MonitorStatusSchema,
  statusCode: z.number().int().optional(),
  latencyMs: z.number().int(),
  errorReason: z.string().optional(),
  timing: TimingBreakdownSchema.optional(),
  tls: TlsInspectionSchema.optional(),
  ttl: z.number().int(),
});
export type CheckLogRecord = z.infer<typeof CheckLogRecordSchema>;

export const IncidentStatusSchema = z.enum(['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED']);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;

export const IncidentSeveritySchema = z.enum(['CRITICAL', 'DEGRADED']);
export type IncidentSeverity = z.infer<typeof IncidentSeveritySchema>;

export const IncidentRecordSchema = z.object({
  incidentId: z.string(),
  monitorId: z.string(),
  monitorName: z.string().optional(),
  tenantId: z.string(),
  severity: IncidentSeveritySchema.default('CRITICAL'),
  status: IncidentStatusSchema.default('ACTIVE'),
  startedAt: z.string().datetime(),
  acknowledgedAt: z.string().datetime().optional(),
  resolvedAt: z.string().datetime().optional(),
  durationSeconds: z.number().optional(),
  httpCode: z.number().int().nullable().optional(),
  rootCause: z.string().optional(),
  region: z.string().default('ap-southeast-1'),
});
export type IncidentRecord = z.infer<typeof IncidentRecordSchema>;

export const AlertDeliveryRecordSchema = z.object({
  alertId: z.string(),
  tenantId: z.string(),
  monitorId: z.string(),
  monitorName: z.string(),
  channel: z.enum(['SQS -> SES', 'SQS -> Webhook']).default('SQS -> SES'),
  queueMessageId: z.string().optional(),
  recipientEmails: z.array(z.string()).default([]),
  trigger: z.string(),
  state: z.enum(['DELIVERED', 'SIMULATED', 'FAILED']),
  errorReason: z.string().optional(),
  deliveryMs: z.number().int().min(0),
  timestamp: z.string().datetime(),
});
export type AlertDeliveryRecord = z.infer<typeof AlertDeliveryRecordSchema>;
