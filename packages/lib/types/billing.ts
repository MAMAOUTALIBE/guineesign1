import type { Subscription } from '@prisma/client';
import type Stripe from 'stripe';

import type { INTERNAL_CLAIM_ID } from './subscription';

/**
 * Shapes the billing screens expect. Billing is not included in this edition, so no route
 * ever returns them.
 */
export type BillingPlanPrice = {
  id: string;
  friendlyPrice: string;
  isVisibleInApp: boolean;
  product: {
    name: string;
    description: string | null;
    features?: { name?: string | null }[];
  };
};

export type BillingPlan = {
  id: string;
  name: string;
  monthlyPrice?: BillingPlanPrice;
  yearlyPrice?: BillingPlanPrice;
};

export type BillingPlans = Record<INTERNAL_CLAIM_ID, BillingPlan>;

export type BillingSubscription = {
  organisationSubscription: Subscription;
  stripeSubscription: Stripe.Subscription;
};
