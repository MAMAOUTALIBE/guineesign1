import { prisma } from '@documenso/prisma';
import { EnvelopeType, OrganisationMemberInviteStatus, type Prisma } from '@prisma/client';

import { ARE_PLANS_ENABLED, isPlanFeatureEnabled, TEMPLATES_WITHOUT_PLAN } from '../../constants/plans';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { type ClaimFlagKey, INTERNAL_CLAIM_ID } from '../../types/subscription';
import { currentMonthlyPeriod } from '../../universal/monthly-period';

const getClaim = async (organisation: Prisma.OrganisationWhereInput) => {
  const claim = await prisma.organisationClaim.findFirst({ where: { organisation } });

  if (!claim) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation claim not found' });
  }

  return claim;
};

const limitError = (message: string) => new AppError(AppErrorCode.LIMIT_EXCEEDED, { message, statusCode: 403 });

/** Whether the plan of the organisation which owns the team includes the feature. */
export const teamHasPlanFeature = async (teamId: number, flag: ClaimFlagKey) => {
  if (!ARE_PLANS_ENABLED()) {
    return true;
  }

  const claim = await getClaim({ teams: { some: { id: teamId } } });

  return isPlanFeatureEnabled(claim.flags, flag);
};

export const assertTeamPlanFeature = async (teamId: number, flag: ClaimFlagKey) => {
  if (!(await teamHasPlanFeature(teamId, flag))) {
    throw limitError('Your plan does not include this feature.');
  }
};

export const assertOrganisationPlanFeature = async (organisationId: string, flag: ClaimFlagKey) => {
  if (!ARE_PLANS_ENABLED()) {
    return;
  }

  const claim = await getClaim({ id: organisationId });

  if (!isPlanFeatureEnabled(claim.flags, flag)) {
    throw limitError('Your plan does not include this feature.');
  }
};

type AssertMemberSlotsOptions = {
  organisationId: string;
  /** How many people are about to be added. */
  count: number;
  /** Pending invitations take a slot when inviting, but not when one of them is accepted. */
  includePendingInvites: boolean;
};

export const assertMemberSlots = async ({ organisationId, count, includePendingInvites }: AssertMemberSlotsOptions) => {
  if (!ARE_PLANS_ENABLED() || count === 0) {
    return;
  }

  const { memberCount } = await getClaim({ id: organisationId });

  // 0 means unlimited.
  if (memberCount === 0) {
    return;
  }

  const [members, invites] = await Promise.all([
    prisma.organisationMember.count({ where: { organisationId } }),
    includePendingInvites
      ? prisma.organisationMemberInvite.count({
          where: { organisationId, status: OrganisationMemberInviteStatus.PENDING },
        })
      : 0,
  ]);

  if (members + invites + count > memberCount) {
    throw limitError('You have reached the maximum number of members for your plan.');
  }
};

export const assertTemplateSlot = async (organisationId: string) => {
  if (!ARE_PLANS_ENABLED()) {
    return;
  }

  const claim = await getClaim({ id: organisationId });

  if (isPlanFeatureEnabled(claim.flags, 'unlimitedTemplates')) {
    return;
  }

  const templates = await prisma.envelope.count({
    where: { type: EnvelopeType.TEMPLATE, deletedAt: null, team: { organisationId } },
  });

  if (templates >= TEMPLATES_WITHOUT_PLAN) {
    throw new AppError('TEMPLATE_LIMIT_EXCEEDED', {
      message: 'You have reached the maximum number of templates for your plan.',
      statusCode: 403,
    });
  }
};

/** A second free organisation would give its owner a second monthly allowance. */
export const assertCanCreateFreeOrganisation = async (userId: number) => {
  if (!ARE_PLANS_ENABLED()) {
    return;
  }

  const freeOrganisations = await prisma.organisation.count({
    where: {
      ownerUserId: userId,
      organisationClaim: { originalSubscriptionClaimId: INTERNAL_CLAIM_ID.FREE },
    },
  });

  if (freeOrganisations > 0) {
    throw limitError('You can only own one free organisation.');
  }
};

/** Deleting a used free organisation, then creating another one, would also reset the monthly allowance. */
export const assertCanDeleteOrganisation = async (organisationId: string) => {
  if (!ARE_PLANS_ENABLED()) {
    return;
  }

  const claim = await getClaim({ id: organisationId });

  if (claim.originalSubscriptionClaimId !== INTERNAL_CLAIM_ID.FREE) {
    return;
  }

  const usage = await prisma.organisationMonthlyStat.findFirst({
    where: { organisationId, period: currentMonthlyPeriod(), documentCount: { gt: 0 } },
    select: { id: true },
  });

  if (usage) {
    throw limitError('A free organisation which created documents this month can only be deleted next month.');
  }
};
