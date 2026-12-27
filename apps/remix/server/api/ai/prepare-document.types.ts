import { ASSISTANT_INSTRUCTION_MAX_LENGTH, ZAssistantProposalSchema } from '@documenso/lib/types/assistant-proposal';
import { z } from 'zod';

export const ZPrepareDocumentRequestSchema = z.object({
  envelopeId: z.string().min(1).describe('The ID of the draft document to prepare.'),
  teamId: z.number().describe('The ID of the team the document belongs to.'),
  instruction: z.string().trim().max(ASSISTANT_INSTRUCTION_MAX_LENGTH).describe('What the user asks for.'),
});

export type TPrepareDocumentRequest = z.infer<typeof ZPrepareDocumentRequestSchema>;

export const ZPrepareDocumentResponseSchema = z.object({
  proposal: ZAssistantProposalSchema,
});

export type TPrepareDocumentResponse = z.infer<typeof ZPrepareDocumentResponseSchema>;
