import { ZClaimFlagsSchema } from '@documenso/lib/types/subscription';
import { z } from 'zod';

export const ZGetOrganisationPlanRequestSchema = z.object({
  organisationId: z.string(),
});

const ZUsageSchema = z.object({
  used: z.number(),
  /** `null` is unlimited. */
  limit: z.number().nullable(),
});

export const ZGetOrganisationPlanResponseSchema = z.object({
  name: z.string().nullable(),
  documents: ZUsageSchema,
  members: ZUsageSchema,
  teams: ZUsageSchema,
  templates: ZUsageSchema,
  flags: ZClaimFlagsSchema,
});

export type TGetOrganisationPlanResponse = z.infer<typeof ZGetOrganisationPlanResponseSchema>;
