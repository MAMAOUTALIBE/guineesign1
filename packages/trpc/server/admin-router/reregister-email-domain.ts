import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { adminProcedure } from '../trpc';
import {
  ZReregisterEmailDomainRequestSchema,
  ZReregisterEmailDomainResponseSchema,
} from './reregister-email-domain.types';

export const reregisterEmailDomainRoute = adminProcedure
  .input(ZReregisterEmailDomainRequestSchema)
  .output(ZReregisterEmailDomainResponseSchema)
  .mutation(async () => {
    throw featureNotIncludedError('Email domains');
  });
