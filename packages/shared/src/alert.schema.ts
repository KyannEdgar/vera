import { z } from 'zod';
import { MonitorStatusSchema } from './monitor.schema.js';

export const AlertTypeSchema = z.enum(['OUTAGE_DETECTED', 'OUTAGE_RESOLVED']);
export type AlertType = z.infer<typeof AlertTypeSchema>;

export const AlertEventSchema = z.object({
  alertId: z.string().uuid(),
  type: AlertTypeSchema,
  tenantId: z.string().uuid(),
  monitorId: z.string(),
  monitorName: z.string(),
  url: z.string().url(),
  previousStatus: MonitorStatusSchema,
  currentStatus: MonitorStatusSchema,
  statusCode: z.number().int().optional(),
  latencyMs: z.number().int().optional(),
  errorReason: z.string().optional(),
  recipientEmails: z.array(z.string().email()).optional(),
  consecutiveFailures: z.number().int().optional(),
  timestamp: z.string().datetime(),
});
export type AlertEvent = z.infer<typeof AlertEventSchema>;
