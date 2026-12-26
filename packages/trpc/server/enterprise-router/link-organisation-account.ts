import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';

import { procedure } from '../trpc';
import {
  ZLinkOrganisationAccountRequestSchema,
  ZLinkOrganisationAccountResponseSchema,
} from './link-organisation-account.types';

export const linkOrganisationAccountRoute = procedure
  .input(ZLinkOrganisationAccountRequestSchema)
  .output(ZLinkOrganisationAccountResponseSchema)
  .mutation(async () => {
    throw featureNotIncludedError('Organisation single sign-on');
  });
