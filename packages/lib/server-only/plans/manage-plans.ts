import { prisma } from '@documenso/prisma';
import { Role } from '@prisma/client';

import { PLAN_DEFINITIONS } from '../../constants/plans';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { INTERNAL_CLAIM_ID, type TClaimFlags } from '../../types/subscription';
import { createOrganisationClaimUpsertData } from '../organisation/create-organisation';
import { getSubscriptionClaim } from '../subscription/get-subscription-claim';

const PRO_PLAN = PLAN_DEFINITIONS.find(({ id }) => id === INTERNAL_CLAIM_ID.INDIVIDUAL);

export const arePlansInstalled = async () => {
  const count = await prisma.subscriptionClaim.count({
    where: { id: INTERNAL_CLAIM_ID.INDIVIDUAL, name: PRO_PLAN?.name },
  });

  return count > 0;
};

/**
 * Write the plans in the database, then apply the free one to the organisations which already have it.
 * The organisations owned by an administrator are given the plan without limits.
 */
export const installPlans = async () => {
  if (await arePlansInstalled()) {
    throw new AppError(AppErrorCode.ALREADY_EXISTS, { message: 'The plans are already installed' });
  }

  await prisma.$transaction(async (tx) => {
    for (const { id, ...plan } of PLAN_DEFINITIONS) {
      const data = {
        ...plan,
        recipientCount: 0,
        envelopeContentCount: 0,
        envelopeContentImageCount: 0,
        documentRateLimits: [],
        emailRateLimits: [],
        emailQuota: null,
        apiRateLimits: [],
        apiQuota: null,
      };

      await tx.subscriptionClaim.upsert({
        where: { id },
        update: data,
        create: { id, locked: true, ...data },
      });
    }

    const [free, institution] = await Promise.all([
      tx.subscriptionClaim.findUniqueOrThrow({ where: { id: INTERNAL_CLAIM_ID.FREE } }),
      tx.subscriptionClaim.findUniqueOrThrow({ where: { id: INTERNAL_CLAIM_ID.ENTERPRISE } }),
    ]);

    const { emailTransportId: _free, ...freeLimits } = createOrganisationClaimUpsertData(free);
    const { emailTransportId: _institution, ...institutionLimits } = createOrganisationClaimUpsertData(institution);

    // Administrators first, so their organisations are no longer on the free plan for the second update.
    await tx.organisationClaim.updateMany({
      where: {
        originalSubscriptionClaimId: INTERNAL_CLAIM_ID.FREE,
        organisation: { owner: { roles: { has: Role.ADMIN } } },
      },
      data: { ...institutionLimits, originalSubscriptionClaimId: institution.id },
    });

    await tx.organisationClaim.updateMany({
      where: { originalSubscriptionClaimId: INTERNAL_CLAIM_ID.FREE },
      data: freeLimits,
    });
  });
};

const keepFullSettingsMenu = (flags: TClaimFlags, previousFlags: TClaimFlags): TClaimFlags =>
  previousFlags.fullSettingsMenu ? { ...flags, fullSettingsMenu: true } : flags;

type AssignPlanOptions = {
  organisationId: string;
  claimId: string;
};

/**
 * Replace the limits and the features of an organisation with those of a plan.
 *
 * The full settings menu is given to an organisation, not to a plan, so it is kept.
 */
export const assignPlan = async ({ organisationId, claimId }: AssignPlanOptions) => {
  const [claim, organisation] = await Promise.all([
    getSubscriptionClaim(claimId),
    prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { organisationClaim: { select: { id: true, emailTransportId: true, flags: true } } },
    }),
  ]);

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
  }

  const limits = createOrganisationClaimUpsertData(claim);

  await prisma.organisationClaim.update({
    where: { id: organisation.organisationClaim.id },
    data: {
      ...limits,
      flags: keepFullSettingsMenu(limits.flags, organisation.organisationClaim.flags),
      emailTransportId: limits.emailTransportId ?? organisation.organisationClaim.emailTransportId,
      originalSubscriptionClaimId: claimId,
    },
  });
};

type SetFullSettingsMenuOptions = {
  organisationId: string;
  isEnabled: boolean;
};

/** Show every settings menu to an organisation, or go back to the short list. */
export const setFullSettingsMenu = async ({ organisationId, isEnabled }: SetFullSettingsMenuOptions) => {
  const claim = await prisma.organisationClaim.findFirst({
    where: { organisation: { id: organisationId } },
    select: { id: true, flags: true },
  });

  if (!claim) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
  }

  await prisma.organisationClaim.update({
    where: { id: claim.id },
    data: { flags: { ...claim.flags, fullSettingsMenu: isEnabled } },
  });
};
