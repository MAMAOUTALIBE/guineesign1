import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { authenticatedProcedure } from '../trpc';
import { ZManageSubscriptionRequestSchema } from './manage-subscription.types';

export const manageSubscriptionRoute = authenticatedProcedure
  .input(ZManageSubscriptionRequestSchema)
  .mutation(async (): Promise<{ redirectUrl: string }> => {
    throw featureNotIncludedError('Billing');
  });
