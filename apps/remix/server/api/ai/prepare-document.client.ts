import { formatPath } from '@documenso/lib/constants/app';
import { AppErrorCode } from '@documenso/lib/errors/app-error';
import type { TAssistantProposal } from '@documenso/lib/types/assistant-proposal';
import { z } from 'zod';

import { type TPrepareDocumentRequest, ZPrepareDocumentResponseSchema } from './prepare-document.types';

export class PrepareDocumentError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = 'PrepareDocumentError';
  }
}

const ZErrorResponseSchema = z.object({ code: z.string() });

/**
 * Asks the assistant to prepare a document. Nothing is saved: the answer is a proposal to review.
 */
export const requestDocumentPreparation = async (
  request: TPrepareDocumentRequest,
  signal: AbortSignal,
): Promise<TAssistantProposal> => {
  const response = await fetch(formatPath('/api/ai/prepare-document'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    // The rate limit of the platform answers before the route, without one of our codes.
    if (response.status === 429) {
      throw new PrepareDocumentError(AppErrorCode.TOO_MANY_REQUESTS);
    }

    const error = ZErrorResponseSchema.safeParse(body);

    throw new PrepareDocumentError(error.success ? error.data.code : AppErrorCode.UNKNOWN_ERROR);
  }

  return ZPrepareDocumentResponseSchema.parse(body).proposal;
};
