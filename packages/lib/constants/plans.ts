import { type ClaimFlagKey, INTERNAL_CLAIM_ID, type TClaimFlags } from '../types/subscription';
import { env } from '../utils/env';

/**
 * Whether the limits and the features of the plans are enforced.
 *
 * This is separate from `NEXT_PUBLIC_FEATURE_BILLING_ENABLED`, which turns on the billing module of
 * Documenso. That module needs a commercial licence and is not part of this edition.
 */
export const ARE_PLANS_ENABLED = () => env('NEXT_PUBLIC_PLANS_ENABLED') === 'true';

/** How many templates an organisation can keep without the `unlimitedTemplates` flag. */
export const TEMPLATES_WITHOUT_PLAN = 1;

/** Commercial offers of Documenso. They stay in the database, but are not listed with the plans. */
export const UNLISTED_CLAIM_IDS: string[] = [INTERNAL_CLAIM_ID.EARLY_ADOPTER, INTERNAL_CLAIM_ID.PLATFORM];

export const isPlanFeatureEnabled = (flags: TClaimFlags | null | undefined, flag: ClaimFlagKey) =>
  !ARE_PLANS_ENABLED() || flags?.[flag] === true;

type PlanDefinition = {
  id: INTERNAL_CLAIM_ID;
  name: string;
  /** `null` is unlimited. */
  documentQuota: number | null;
  /** `0` is unlimited. */
  memberCount: number;
  /** `0` is unlimited. */
  teamCount: number;
  envelopeItemCount: number;
  flags: TClaimFlags;
};

/**
 * The starting values of the plans. An administrator can change them afterwards in the subscription claims.
 *
 * The identifiers already exist in the database, and a new account is given the `free` one.
 */
export const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    id: INTERNAL_CLAIM_ID.FREE,
    name: 'Gratuit',
    documentQuota: 3,
    memberCount: 1,
    teamCount: 1,
    envelopeItemCount: 5,
    flags: {},
  },
  {
    id: INTERNAL_CLAIM_ID.INDIVIDUAL,
    name: 'Pro',
    documentQuota: 50,
    memberCount: 1,
    teamCount: 1,
    envelopeItemCount: 5,
    flags: { unlimitedTemplates: true, signingReminders: true },
  },
  {
    id: INTERNAL_CLAIM_ID.TEAM,
    name: 'Entreprise',
    documentQuota: 300,
    memberCount: 10,
    teamCount: 5,
    envelopeItemCount: 5,
    flags: { unlimitedTemplates: true, signingReminders: true, allowCustomBranding: true, allowApi: true },
  },
  {
    id: INTERNAL_CLAIM_ID.ENTERPRISE,
    name: 'Institution',
    documentQuota: null,
    memberCount: 0,
    teamCount: 0,
    envelopeItemCount: 10,
    flags: { unlimitedTemplates: true, signingReminders: true, allowCustomBranding: true, allowApi: true },
  },
];
