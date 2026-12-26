import type { SubscriptionClaim } from '@prisma/client';
import { DEFAULT_ENVELOPE_CONTENT_COUNT, DEFAULT_ENVELOPE_CONTENT_IMAGE_COUNT } from '../constants/envelope-content';

export const generateDefaultSubscriptionClaim = (): Omit<
  SubscriptionClaim,
  'id' | 'organisation' | 'createdAt' | 'updatedAt' | 'originalSubscriptionClaimId'
> => {
  return {
    name: '',
    teamCount: 1,
    memberCount: 1,
    envelopeItemCount: 5,
    // 0 means unlimited.
    recipientCount: 0,
    envelopeContentCount: DEFAULT_ENVELOPE_CONTENT_COUNT,
    envelopeContentImageCount: DEFAULT_ENVELOPE_CONTENT_IMAGE_COUNT,
    locked: false,
    flags: {},

    documentRateLimits: [],
    documentQuota: null,
    emailRateLimits: [],
    emailQuota: null,
    apiRateLimits: [],
    apiQuota: null,
    emailTransportId: null,
  };
};
