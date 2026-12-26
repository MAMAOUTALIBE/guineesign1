import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { authenticatedProcedure } from '../trpc';
import { ZCreateSubscriptionRequestSchema } from './create-subscription.types';

export const createSubscriptionRoute = authenticatedProcedure
  .input(ZCreateSubscriptionRequestSchema)
  .mutation(async (): Promise<{ redirectUrl: string }> => {
    throw featureNotIncludedError('Billing');
  });
