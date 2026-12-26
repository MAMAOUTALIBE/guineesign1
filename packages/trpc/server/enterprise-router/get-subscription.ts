import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';
import type { BillingPlans, BillingSubscription } from '@documenso/lib/types/billing';

import { authenticatedProcedure } from '../trpc';
import { ZGetSubscriptionRequestSchema } from './get-subscription.types';

export const getSubscriptionRoute = authenticatedProcedure
  .input(ZGetSubscriptionRequestSchema)
  .query(async (): Promise<{ subscription: BillingSubscription | null; plans: BillingPlans }> => {
    throw featureNotIncludedError('Billing');
  });
