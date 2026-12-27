import { FieldType, RecipientRole } from '@prisma/client';
import { z } from 'zod';

export const ASSISTANT_FIELD_TYPES = [
  FieldType.SIGNATURE,
  FieldType.INITIALS,
  FieldType.NAME,
  FieldType.EMAIL,
  FieldType.DATE,
  FieldType.TEXT,
  FieldType.NUMBER,
] as const;

export const ASSISTANT_RECIPIENT_ROLES = [
  RecipientRole.SIGNER,
  RecipientRole.APPROVER,
  RecipientRole.VIEWER,
  RecipientRole.CC,
] as const;

export const ASSISTANT_INSTRUCTION_MAX_LENGTH = 1000;

/**
 * What the code found while checking the answer of the model. The interface has a sentence for each one.
 */
export const ZAssistantNoticeSchema = z.enum([
  'PARTIALLY_READ',
  'UNREADABLE_PAGES',
  'UNVERIFIED_DETAILS_REMOVED',
  'SIGNER_WITHOUT_SIGNATURE',
  'FIELDS_NOT_PLACED',
  'FIELD_POSITIONS_TO_CHECK',
]);

export type TAssistantNotice = z.infer<typeof ZAssistantNoticeSchema>;

export const ZAssistantRecipientSchema = z.object({
  key: z.string(),
  /** Set when the recipient is already on the document. */
  id: z.number().nullable(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  role: z.nativeEnum(RecipientRole),
});

export type TAssistantRecipient = z.infer<typeof ZAssistantRecipientSchema>;

export const ZAssistantFieldSchema = z.object({
  envelopeItemId: z.string(),
  recipientKey: z.string(),
  type: z.enum(ASSISTANT_FIELD_TYPES),
  page: z.number(),
  positionX: z.number(),
  positionY: z.number(),
  width: z.number(),
  height: z.number(),
});

export type TAssistantField = z.infer<typeof ZAssistantFieldSchema>;

/**
 * What the assistant suggests. Nothing is saved until the user accepts it.
 */
export const ZAssistantProposalSchema = z.object({
  recipients: ZAssistantRecipientSchema.array(),
  fields: ZAssistantFieldSchema.array(),
  subject: z.string(),
  message: z.string(),
  remarks: z.string().array(),
  notices: ZAssistantNoticeSchema.array(),
});

export type TAssistantProposal = z.infer<typeof ZAssistantProposalSchema>;
