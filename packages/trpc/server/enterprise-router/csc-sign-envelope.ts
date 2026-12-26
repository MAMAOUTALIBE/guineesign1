import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { procedure } from '../trpc';
import { ZCscSignEnvelopeRequestSchema, ZCscSignEnvelopeResponseSchema } from './csc-sign-envelope.types';

export const cscSignEnvelopeRoute = procedure
  .input(ZCscSignEnvelopeRequestSchema)
  .output(ZCscSignEnvelopeResponseSchema)
  .mutation(async () => {
    throw featureNotIncludedError('Signing through a trust service provider');
  });
