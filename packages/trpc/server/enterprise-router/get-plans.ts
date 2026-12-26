import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';
import type { BillingPlans } from '@documenso/lib/types/billing';

import { authenticatedProcedure } from '../trpc';

export const getPlansRoute = authenticatedProcedure.query(
  async (): Promise<{ plans: BillingPlans; canCreateFreeOrganisation: boolean }> => {
    throw featureNotIncludedError('Billing');
  },
);
