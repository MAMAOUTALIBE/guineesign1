import { PDF } from '@libpdf/core';
import { DocumentStatus, EnvelopeType } from '@prisma/client';

import { AppError, AppErrorCode } from '../../../errors/app-error';
import type { TAssistantNotice, TAssistantProposal } from '../../../types/assistant-proposal';
import { getFileServerSide } from '../../../universal/upload/get-file.server';
import { env } from '../../../utils/env';
import { getEnvelopeById } from '../../envelope/get-envelope-by-id';
import { askAssistantModel } from '../ask-assistant-model';
import { buildAssistantProposal } from './build-proposal';
import { formatDocumentForModel, getDocumentLines } from './document-lines';
import { ASSISTANT_SYSTEM_PROMPT, ZAssistantAnswerSchema } from './prompt';

/** About 3,000 tokens. The free plan of Groq allows 8,000 per minute, the answer included. */
const DEFAULT_MAX_DOCUMENT_LENGTH = 9000;
const MAX_OUTPUT_TOKENS = 3000;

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

  const { answer, usage } = await askAssistantModel({
    schema: ZAssistantAnswerSchema,
    system: ASSISTANT_SYSTEM_PROMPT,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    prompt: [
      `Title: ${envelope.title}`,
      `Request of the sender: ${instruction || '(none)'}`,
      `People already on the document: ${
        existingRecipients
          .map(({ key, name, email, phone, role }) => `${key} = ${name || email || phone} (${role})`)
          .join('; ') || '(none)'
      }`,
      `<document>\n${text}\n</document>`,
    ].join('\n\n'),
  });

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
