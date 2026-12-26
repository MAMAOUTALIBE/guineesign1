import type { OrganisationClaim } from '@prisma/client';

import { NO_USAGE, type TeamLimits, UNLIMITED_USAGE } from './types';

type BuildTeamLimitsOptions = {
  claim: Pick<OrganisationClaim, 'envelopeItemCount' | 'envelopeContentCount' | 'envelopeContentImageCount'>;
  isRestricted?: boolean;
};

export const buildTeamLimits = ({ claim, isRestricted = false }: BuildTeamLimitsOptions): TeamLimits => {
  const usage = isRestricted ? NO_USAGE : UNLIMITED_USAGE;

  return {
    quota: usage,
    remaining: usage,
    maximumEnvelopeItemCount: isRestricted ? 0 : claim.envelopeItemCount,
    maximumEnvelopeContentCount: claim.envelopeContentCount,
    maximumEnvelopeContentImageCount: claim.envelopeContentImageCount,
  };
};
