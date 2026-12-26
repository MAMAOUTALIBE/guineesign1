import { prisma } from '@documenso/prisma';
import { SubscriptionStatus } from '@prisma/client';

import { AppError, AppErrorCode } from '../errors/app-error';
import { buildTeamWhereQuery } from '../utils/teams';
import { buildTeamLimits } from './build-team-limits';

type GetTeamLimitsOptions = {
  userId: number;
  teamId: number;
};

export const getTeamLimits = async ({ userId, teamId }: GetTeamLimitsOptions) => {
  const team = await prisma.team.findFirst({
    where: buildTeamWhereQuery({ teamId, userId }),
    select: {
      organisation: {
        select: {
          subscription: { select: { status: true } },
          organisationClaim: true,
        },
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Team not found' });
  }

  const { organisationClaim, subscription } = team.organisation;

  return buildTeamLimits({
    claim: organisationClaim,
    isRestricted: subscription?.status === SubscriptionStatus.INACTIVE,
  });
};
