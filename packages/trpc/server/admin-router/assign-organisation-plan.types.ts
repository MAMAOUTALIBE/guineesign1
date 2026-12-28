import { z } from 'zod';

export const ZAssignOrganisationPlanRequestSchema = z.object({
  organisationId: z.string(),
  claimId: z.string(),
});

export const ZAssignOrganisationPlanResponseSchema = z.void();
