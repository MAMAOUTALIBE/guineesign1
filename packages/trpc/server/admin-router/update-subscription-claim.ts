import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { jobsClient } from '@documenso/lib/jobs/client';
import type { TClaimFlags } from '@documenso/lib/types/subscription';
import { prisma } from '@documenso/prisma';

import { adminProcedure } from '../trpc';
import {
  ZUpdateSubscriptionClaimRequestSchema,
  ZUpdateSubscriptionClaimResponseSchema,
} from './update-subscription-claim.types';

export const updateSubscriptionClaimRoute = adminProcedure
  .input(ZUpdateSubscriptionClaimRequestSchema)
  .output(ZUpdateSubscriptionClaimResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { id, data, backportEmailTransport, backportLimits } = input;

    ctx.logger.info({
      input,
    });

    const existingClaim = await prisma.subscriptionClaim.findUnique({
      where: { id },
    });

    if (!existingClaim) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Subscription claim not found' });
    }

    const newlyEnabledFlags = getNewTruthyFlags(existingClaim.flags, data.flags);

    await prisma.subscriptionClaim.update({
      where: {
        id,
      },
      data,
    });

    if (backportEmailTransport) {
      await prisma.organisationClaim.updateMany({
        where: { originalSubscriptionClaimId: id },
        data: { emailTransportId: data.emailTransportId ?? null },
      });
    }

    if (backportLimits) {
      const { name: _name, emailTransportId: _emailTransportId, ...limits } = data;

      // The full settings menu is given to an organisation, not to a plan, so it is kept.
      const claimsWithFullMenu = await prisma.organisationClaim.findMany({
        where: { originalSubscriptionClaimId: id, flags: { path: ['fullSettingsMenu'], equals: true } },
        select: { id: true },
      });

      const fullMenuIds = claimsWithFullMenu.map((claim) => claim.id);

      await prisma.$transaction([
        prisma.organisationClaim.updateMany({
          where: { originalSubscriptionClaimId: id, id: { notIn: fullMenuIds } },
          data: limits,
        }),
        prisma.organisationClaim.updateMany({
          where: { id: { in: fullMenuIds } },
          data: { ...limits, flags: { ...limits.flags, fullSettingsMenu: true } },
        }),
      ]);
    }

    if (Object.keys(newlyEnabledFlags).length > 0) {
      await jobsClient.triggerJob({
        name: 'internal.backport-subscription-claims',
        payload: {
          subscriptionClaimId: id,
          flags: newlyEnabledFlags,
        },
      });
    }
  });

function getNewTruthyFlags(a: Partial<TClaimFlags>, b: Partial<TClaimFlags>) {
  const flags: { [key in keyof TClaimFlags]?: true } = {};

  for (const key in b) {
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
    const typedKey = key as keyof TClaimFlags;

    if (b[typedKey] === true && a[typedKey] !== true) {
      flags[typedKey] = true;
    }
  }

  return flags;
}
