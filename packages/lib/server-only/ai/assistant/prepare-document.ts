import { PDF } from '@libpdf/core';
import { DocumentStatus, EnvelopeType } from '@prisma/client';
import { APICallError, generateObject, NoObjectGeneratedError, RetryError } from 'ai';

import { AppError, AppErrorCode } from '../../../errors/app-error';
import type { TAssistantNotice, TAssistantProposal } from '../../../types/assistant-proposal';
import { getFileServerSide } from '../../../universal/upload/get-file.server';
import { env } from '../../../utils/env';
import { getEnvelopeById } from '../../envelope/get-envelope-by-id';
import { getAssistantModel } from '../groq';
import { buildAssistantProposal } from './build-proposal';
import { formatDocumentForModel, getDocumentLines } from './document-lines';
import { ASSISTANT_SYSTEM_PROMPT, ZAssistantAnswerSchema } from './prompt';

/** About 3,000 tokens. The free plan of Groq allows 8,000 per minute, the answer included. */
const DEFAULT_MAX_DOCUMENT_LENGTH = 9000;
const MAX_OUTPUT_TOKENS = 3000;
const TIMEOUT_MS = 45_000;

const getMaxDocumentLength = () => Number(env('GROQ_ASSISTANT_MAX_CHARS')) || DEFAULT_MAX_DOCUMENT_LENGTH;

export type PrepareDocumentOptions = {
  envelopeId: string;
  userId: number;
  teamId: number;
  /** What the user asks for in their own words. */
  instruction: string;
};

export const prepareDocument = async ({ envelopeId, userId, teamId, instruction }: PrepareDocumentOptions) => {
  const envelope = await getEnvelopeById({
    id: {
      type: 'envelopeId',
      id: envelopeId,
    },
    userId,
    teamId,
    type: EnvelopeType.DOCUMENT,
  });

  if (envelope.status !== DocumentStatus.DRAFT) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'The assistant only prepares draft documents',
    });
  }

  const documentNotices = new Set<TAssistantNotice>();
  const pagesToRead: Parameters<typeof getDocumentLines>[0] = [];

  for (const item of envelope.envelopeItems) {
    const pdf = await PDF.load(new Uint8Array(await getFileServerSide(item.documentData)));

    for (const page of pdf.getPages()) {
      const pageText = page.extractText();
      const hasText = pageText.text.trim().length > 0;

      // The positions of the text on a rotated page do not match what the user sees.
      if (!hasText || page.rotation !== 0) {
        documentNotices.add('UNREADABLE_PAGES');
        continue;
      }

      pagesToRead.push({
        envelopeItemId: item.id,
        page: page.index + 1,
        width: page.width,
        height: page.height,
        lines: pageText.lines,
      });
    }
  }

  const lines = getDocumentLines(pagesToRead);

  if (lines.length === 0) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'The document has no readable text',
    });
  }

  const { text, isPartial } = formatDocumentForModel(lines, getMaxDocumentLength());

  if (isPartial) {
    documentNotices.add('PARTIALLY_READ');
  }

  // A new document starts with an empty recipient, which the suggestions replace.
  const existingRecipients = envelope.recipients
    .filter((recipient) => recipient.name || recipient.email || recipient.phone)
    .map((recipient, index) => ({
      key: `E${index + 1}`,
      id: recipient.id,
      name: recipient.name,
      email: recipient.email,
      phone: recipient.phone ?? '',
      role: recipient.role,
    }));

  const { answer, usage } = await askModel(
    [
      `Title: ${envelope.title}`,
      `Request of the sender: ${instruction || '(none)'}`,
      `People already on the document: ${
        existingRecipients
          .map(({ key, name, email, phone, role }) => `${key} = ${name || email || phone} (${role})`)
          .join('; ') || '(none)'
      }`,
      `<document>\n${text}\n</document>`,
    ].join('\n\n'),
  );

  const proposal = buildAssistantProposal({
    answer,
    lines,
    instruction,
    existingRecipients,
    existingFields: envelope.fields.map((field) => ({
      envelopeItemId: field.envelopeItemId,
      page: field.page,
      x: Number(field.positionX),
      y: Number(field.positionY),
      width: Number(field.width),
      height: Number(field.height),
    })),
  });

  return {
    proposal: {
      ...proposal,
      notices: [...documentNotices, ...proposal.notices],
    } satisfies TAssistantProposal,
    usage,
  };
};

const askModel = async (prompt: string) => {
  try {
    const result = await generateObject({
      model: getAssistantModel(),
      schema: ZAssistantAnswerSchema,
      system: ASSISTANT_SYSTEM_PROMPT,
      prompt,
      temperature: 0.2,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      // The limits are per minute, so an immediate retry would only use up another request.
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      providerOptions: {
        groq: {
          reasoningEffort: 'low',
          strictJsonSchema: true,
        },
      },
    });

    return { answer: result.object, usage: result.usage };
  } catch (err) {
    throw toAppError(err);
  }
};

/**
 * The message of the provider can quote the document, so it is not passed on.
 */
const toAppError = (err: unknown) => {
  const error = RetryError.isInstance(err) ? err.lastError : err;

  if (APICallError.isInstance(error)) {
    // Groq answers 413 when a single request is over the limit of tokens per minute.
    if (error.statusCode === 429 || error.statusCode === 413) {
      return new AppError(AppErrorCode.TOO_MANY_REQUESTS, { message: 'The limit of the AI provider is reached' });
    }

    if (error.statusCode === 401 || error.statusCode === 403) {
      return new AppError(AppErrorCode.NOT_SETUP, { message: 'The AI provider refused the API key' });
    }

    return new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: `The AI provider answered with status ${error.statusCode ?? 'unknown'}`,
    });
  }

  if (NoObjectGeneratedError.isInstance(error)) {
    return new AppError(AppErrorCode.UNKNOWN_ERROR, { message: 'The answer of the AI provider was not usable' });
  }

  return new AppError(AppErrorCode.UNKNOWN_ERROR, { message: 'The AI provider did not answer' });
};
