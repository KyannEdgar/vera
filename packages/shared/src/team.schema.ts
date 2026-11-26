import { z } from 'zod';
import { PlanTierSchema } from './plan.schema.js';

export const TeamRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER']);
export type TeamRole = z.infer<typeof TeamRoleSchema>;

export const TeamSchema = z.object({
  teamId: z.string().min(1),
  name: z.string().min(1).max(80),
  ownerTenantId: z.string().min(1),
  plan: PlanTierSchema.default('team'),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type Team = z.infer<typeof TeamSchema>;

export const TeamMemberSchema = z.object({
  teamId: z.string().min(1),
  tenantId: z.string().min(1),
  email: z.string().email(),
  role: TeamRoleSchema,
  joinedAt: z.string().datetime(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;
