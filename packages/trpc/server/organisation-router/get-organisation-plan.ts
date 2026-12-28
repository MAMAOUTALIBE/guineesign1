import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@documenso/lib/constants/organisations';
import { isPlanFeatureEnabled, TEMPLATES_WITHOUT_PLAN } from '@documenso/lib/constants/plans';
import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { currentMonthlyPeriod } from '@documenso/lib/universal/monthly-period';
import { normalizeCapacityLimit } from '@documenso/lib/universal/quota-usage';
import { buildOrganisationWhereQuery } from '@documenso/lib/utils/organisations';
import { prisma } from '@documenso/prisma';
import { EnvelopeType } from '@prisma/client';

import { authenticatedProcedure } from '../trpc';
import { ZGetOrganisationPlanRequestSchema, ZGetOrganisationPlanResponseSchema } from './get-organisation-plan.types';

export const getOrganisationPlanRoute = authenticatedProcedure
  .input(ZGetOrganisationPlanRequestSchema)
  .output(ZGetOrganisationPlanResponseSchema)
  .query(async ({ input, ctx }) => {
    const { organisationId } = input;

    const organisation = await prisma.organisation.findFirst({
      where: buildOrganisationWhereQuery({
        organisationId,
        userId: ctx.user.id,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
      include: {
        organisationClaim: true,
        monthlyStats: { where: { period: currentMonthlyPeriod() } },
        _count: { select: { members: true, teams: true } },
      },
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Organisation not found' });
    }

    const claim = organisation.organisationClaim;

    const [plan, templates] = await Promise.all([
      claim.originalSubscriptionClaimId
        ? prisma.subscriptionClaim.findUnique({
            where: { id: claim.originalSubscriptionClaimId },
            select: { name: true },
          })
        : null,
      prisma.envelope.count({
        where: { type: EnvelopeType.TEMPLATE, deletedAt: null, team: { organisationId } },
      }),
    ]);

    const documentsUsed = organisation.monthlyStats[0]?.documentCount ?? 0;

    return {
      name: plan?.name ?? null,
      documents: {
        // Refused attempts are counted too, so the number can go past the limit.
        used: claim.documentQuota === null ? documentsUsed : Math.min(documentsUsed, claim.documentQuota),
        limit: claim.documentQuota,
      },
      members: { used: organisation._count.members, limit: normalizeCapacityLimit(claim.memberCount) },
      teams: { used: organisation._count.teams, limit: normalizeCapacityLimit(claim.teamCount) },
      templates: {
        used: templates,
        limit: isPlanFeatureEnabled(claim.flags, 'unlimitedTemplates') ? null : TEMPLATES_WITHOUT_PLAN,
      },
      flags: claim.flags,
    };
  });
