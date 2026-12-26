/**
 * Usage limits of this edition. Monthly quotas and rate limits are enforced separately by
 * `assertOrganisationRatesAndLimits`, so the values here only stop work when an organisation
 * is restricted.
 */
export type UsageLimits = {
  documents: number;
  recipients: number;
  directTemplates: number;
};

export type TeamLimits = {
  quota: UsageLimits;
  remaining: UsageLimits;
  maximumEnvelopeItemCount: number;
  maximumEnvelopeContentCount: number;
  maximumEnvelopeContentImageCount: number;
};

export const UNLIMITED_USAGE: UsageLimits = {
  documents: Number.POSITIVE_INFINITY,
  recipients: Number.POSITIVE_INFINITY,
  directTemplates: Number.POSITIVE_INFINITY,
};

export const NO_USAGE: UsageLimits = {
  documents: 0,
  recipients: 0,
  directTemplates: 0,
};
