import { IS_BILLING_ENABLED } from '@documenso/lib/constants/app';
import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';
import { createOrganisation } from '@documenso/lib/server-only/organisation/create-organisation';
import { assertCanCreateFreeOrganisation } from '@documenso/lib/server-only/plans/assert-plan';
import { getSubscriptionClaim } from '@documenso/lib/server-only/subscription/get-subscription-claim';
import { INTERNAL_CLAIM_ID } from '@documenso/lib/types/subscription';
import { OrganisationType } from '@prisma/client';
import { authenticatedProcedure } from '../trpc';
import { ZCreateOrganisationRequestSchema, ZCreateOrganisationResponseSchema } from './create-organisation.types';

export const createOrganisationRoute = authenticatedProcedure
  // .meta(createOrganisationMeta)
  .input(ZCreateOrganisationRequestSchema)
  .output(ZCreateOrganisationResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { name, priceId } = input;
    const { user } = ctx;

    ctx.logger.info({
      input: {
        priceId,
      },
    });

    if (IS_BILLING_ENABLED()) {
      throw featureNotIncludedError('Billing');
    }

    await assertCanCreateFreeOrganisation(user.id);

    const freeSubscriptionClaim = await getSubscriptionClaim(INTERNAL_CLAIM_ID.FREE);

    await createOrganisation({
      userId: user.id,
      name,
      type: OrganisationType.ORGANISATION,
      claim: freeSubscriptionClaim,
    });

    return {
      paymentRequired: false,
    };
  });
