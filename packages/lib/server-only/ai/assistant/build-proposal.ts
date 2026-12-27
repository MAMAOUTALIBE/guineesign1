import { FieldType, RecipientRole } from '@prisma/client';

import type {
  TAssistantField,
  TAssistantNotice,
  TAssistantProposal,
  TAssistantRecipient,
} from '../../../types/assistant-proposal';
import { normalizePhoneNumber } from '../../../utils/phone';
import { zEmail } from '../../../utils/zod';
import type { Box, DocumentLine } from './document-lines';
import { doBoxesOverlap, type PlacedField, placeField } from './place-field';
import type { TAssistantAnswer } from './prompt';

const MAX_RECIPIENTS = 20;
const MAX_FIELDS = 60;
const MAX_REMARKS = 5;

type BuildProposalOptions = {
  answer: TAssistantAnswer;
  lines: DocumentLine[];
  instruction: string;
  existingRecipients: TAssistantRecipient[];
  /** Fields already on the document, in percentages of the page. */
  existingFields: (Box & { envelopeItemId: string; page: number })[];
};

const normalizeText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const toLettersAndDigits = (text: string) => normalizeText(text).replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Turns the answer of the model into something safe to show and apply.
 *
 * A wrong contact would send a contract to a stranger, so each contact must be written in the document
 * or in the request of the user.
 */
export const buildAssistantProposal = ({
  answer,
  lines,
  instruction,
  existingRecipients,
  existingFields,
}: BuildProposalOptions): TAssistantProposal => {
  const notices = new Set<TAssistantNotice>();

  const sources = [...lines.map((line) => line.text), instruction];
  const sourceText = normalizeText(sources.join('\n'));
  const sourceLetters = toLettersAndDigits(sources.join('\n'));
  // Kept apart, so that digits of two lines never form a number.
  const sourceDigits = sources.map((source) => source.replace(/\D/g, ''));

  const readEmail = (value: string) => {
    const email = value.trim().toLowerCase();

    if (!email) {
      return '';
    }

    const emails = sourceText.match(/[^\s<>()[\],;:"]+@[^\s<>()[\],;:"]+/g) ?? [];
    const isWritten = emails.some((found) => found.replace(/\.+$/, '') === email);

    if (!isWritten || !zEmail().safeParse(email).success) {
      notices.add('UNVERIFIED_DETAILS_REMOVED');
      return '';
    }

    return email;
  };

  const readPhone = (value: string) => {
    if (!value.trim()) {
      return '';
    }

    const phone = normalizePhoneNumber(value);
    // The country code may have been added by the model, so compare the local part.
    const localDigits = phone?.replace(/^\+224/, '').replace(/\D/g, '');

    if (!phone || !localDigits || !sourceDigits.some((digits) => digits.includes(localDigits))) {
      notices.add('UNVERIFIED_DETAILS_REMOVED');
      return '';
    }

    return phone;
  };

  const readName = (value: string) => {
    const name = value.trim().slice(0, 255);

    if (name && !sourceLetters.includes(toLettersAndDigits(name))) {
      notices.add('UNVERIFIED_DETAILS_REMOVED');
      return '';
    }

    return name;
  };

  const recipients = [...existingRecipients];

  // The model may list someone who is already there, so its keys can point to another recipient.
  const recipientKeys = new Map(existingRecipients.map((recipient) => [recipient.key, recipient.key]));

  for (const suggested of answer.recipients.slice(0, MAX_RECIPIENTS)) {
    const recipient: TAssistantRecipient = {
      key: `new-${recipients.length + 1}`,
      id: null,
      name: readName(suggested.name),
      email: readEmail(suggested.email),
      phone: readPhone(suggested.phone),
      role: suggested.role,
    };

    const knownRecipient = recipients.find(
      (known) =>
        (recipient.email && known.email.toLowerCase() === recipient.email) ||
        (recipient.phone && known.phone === recipient.phone) ||
        (recipient.name && normalizeText(known.name) === normalizeText(recipient.name)),
    );

    recipientKeys.set(suggested.key, knownRecipient?.key ?? recipient.key);

    if (!knownRecipient) {
      recipients.push(recipient);
    }
  }

  const fields: TAssistantField[] = [];
  const placedFields: PlacedField[] = [];

  for (const suggested of answer.fields.slice(0, MAX_FIELDS)) {
    const recipientKey = recipientKeys.get(suggested.recipientKey.trim());
    const recipient = recipients.find((r) => r.key === recipientKey);

    const canHaveFields = recipient?.role === RecipientRole.SIGNER || recipient?.role === RecipientRole.APPROVER;

    const placement = canHaveFields
      ? placeField({
          anchorId: suggested.anchor.replace(/[[\]\s]/g, ''),
          type: suggested.type,
          lines,
          placedFields,
        })
      : null;

    if (!recipient || !placement) {
      notices.add('FIELDS_NOT_PLACED');
      continue;
    }

    const { field, pageWidth, pageHeight, isUncertain } = placement;

    const position = {
      x: (field.x / pageWidth) * 100,
      y: (field.y / pageHeight) * 100,
      width: (field.width / pageWidth) * 100,
      height: (field.height / pageHeight) * 100,
    };

    // The user already placed something there, which is not a problem to report.
    const isAlreadyCovered = existingFields.some(
      (existing) =>
        existing.envelopeItemId === field.envelopeItemId &&
        existing.page === field.page &&
        doBoxesOverlap(existing, position),
    );

    if (isAlreadyCovered) {
      continue;
    }

    if (isUncertain) {
      notices.add('FIELD_POSITIONS_TO_CHECK');
    }

    placedFields.push(field);

    fields.push({
      envelopeItemId: field.envelopeItemId,
      recipientKey: recipient.key,
      type: suggested.type,
      page: field.page,
      positionX: position.x,
      positionY: position.y,
      width: position.width,
      height: position.height,
    });
  }

  const hasSignerWithoutSignature = recipients.some(
    (recipient) =>
      recipient.id === null &&
      recipient.role === RecipientRole.SIGNER &&
      !fields.some((field) => field.recipientKey === recipient.key && field.type === FieldType.SIGNATURE),
  );

  if (hasSignerWithoutSignature) {
    notices.add('SIGNER_WITHOUT_SIGNATURE');
  }

  return {
    recipients,
    fields,
    subject: answer.subject.replace(/\s+/g, ' ').trim().slice(0, 200),
    message: answer.message.trim().slice(0, 2000),
    remarks: answer.remarks
      .map((remark) => remark.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, MAX_REMARKS),
    notices: [...notices],
  };
};
