import { assignPlan } from '@documenso/lib/server-only/plans/manage-plans';

import { adminProcedure } from '../trpc';
import {
  ZAssignOrganisationPlanRequestSchema,
  ZAssignOrganisationPlanResponseSchema,
} from './assign-organisation-plan.types';

export const assignOrganisationPlanRoute = adminProcedure
  .input(ZAssignOrganisationPlanRequestSchema)
  .output(ZAssignOrganisationPlanResponseSchema)
  .mutation(async ({ input, ctx }) => {
    ctx.logger.info({ input });

    await assignPlan(input);
  });
