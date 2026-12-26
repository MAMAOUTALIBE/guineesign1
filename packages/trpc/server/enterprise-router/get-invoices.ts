import { featureNotIncludedError } from '@documenso/lib/errors/feature-not-included';
import type Stripe from 'stripe';

import { authenticatedProcedure } from '../trpc';
import { ZGetInvoicesRequestSchema } from './get-invoices.types';

export const getInvoicesRoute = authenticatedProcedure
  .input(ZGetInvoicesRequestSchema)
  .query(
    async (): Promise<
      | Pick<
          Stripe.Invoice,
          'id' | 'status' | 'created' | 'currency' | 'total' | 'hosted_invoice_url' | 'invoice_pdf'
        >[]
      | null
    > => {
      throw featureNotIncludedError('Billing');
    },
  );
