import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { authenticatedProcedure } from '../trpc';
import { ZSyncSubscriptionRequestSchema, ZSyncSubscriptionResponseSchema } from './sync-subscription.types';

export const syncSubscriptionRoute = authenticatedProcedure
  .input(ZSyncSubscriptionRequestSchema)
  .output(ZSyncSubscriptionResponseSchema)
  .mutation(async () => {
    throw featureNotIncludedError('Billing');
  });
