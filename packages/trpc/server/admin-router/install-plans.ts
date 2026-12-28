import { installPlans } from '@documenso/lib/server-only/plans/manage-plans';

import { adminProcedure } from '../trpc';
import { ZInstallPlansRequestSchema, ZInstallPlansResponseSchema } from './install-plans.types';

export const installPlansRoute = adminProcedure
  .input(ZInstallPlansRequestSchema)
  .output(ZInstallPlansResponseSchema)
  .mutation(async () => {
    await installPlans();
  });
