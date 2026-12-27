import { z } from 'zod';

/** Used when a number is written the way people dial it locally. */
const GUINEA_COUNTRY_CODE = '224';

const GUINEA_LOCAL_NUMBER = /^6\d{8}$/;
const E164_NUMBER = /^\+[1-9]\d{7,14}$/;

/**
 * Converts a typed phone number to the international E.164 format.
 *
 * A number without a country code is only accepted when it is a Guinean mobile
 * number. Any other one is ambiguous, and a wrong guess would send a contract to a stranger.
 */
export const normalizePhoneNumber = (value: string): string | null => {
  const compact = value.trim().replace(/[\s().\-\u00A0\u202F]/g, '');

  if (GUINEA_LOCAL_NUMBER.test(compact)) {
    return `+${GUINEA_COUNTRY_CODE}${compact}`;
  }

  let international = compact;

  if (compact.startsWith('00')) {
    international = `+${compact.slice(2)}`;
  } else if (compact.startsWith(GUINEA_COUNTRY_CODE)) {
    international = `+${compact}`;
  }

  if (!E164_NUMBER.test(international)) {
    return null;
  }

  // A Guinean number has nine digits, so catch a missing or an extra one.
  if (international.startsWith(`+${GUINEA_COUNTRY_CODE}`) && !/^\+224\d{9}$/.test(international)) {
    return null;
  }

  return international;
};

/**
 * Accepts an empty string, which removes the number, or any valid number, which is normalized.
 */
export const createRecipientPhoneSchema = (message = 'Invalid phone number') =>
  z
    .string()
    .max(40, message)
    .transform((value, ctx) => {
      if (value.trim() === '') {
        return '';
      }

      const phone = normalizePhoneNumber(value);

      if (!phone) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });

        return z.NEVER;
      }

      return phone;
    });

export const ZRecipientPhoneSchema = createRecipientPhoneSchema();

export const formatPhoneNumber = (phone: string) =>
  phone.replace(/^\+224(\d{3})(\d{2})(\d{2})(\d{2})$/, '+224 $1 $2 $3 $4');

/**
 * What identifies a recipient in a list: an email, or a phone number for people without one.
 */
export const getRecipientContact = (recipient: { email: string; name: string; phone?: string | null }) =>
  recipient.email || (recipient.phone ? formatPhoneNumber(recipient.phone) : '') || recipient.name;

/**
 * The letter shown in the avatar of a recipient. A phone number has none, so use the name.
 */
export const getRecipientInitial = (recipient: { email: string; name: string }) =>
  (recipient.email || recipient.name || '#').slice(0, 1).toUpperCase();

/**
 * An email often tells who the person is, a phone number does not, so the name goes with it.
 */
export const getRecipientLabel = (recipient: { email: string; name: string; phone?: string | null }) =>
  !recipient.email && recipient.phone && recipient.name
    ? `${recipient.name} · ${formatPhoneNumber(recipient.phone)}`
    : getRecipientContact(recipient);

/**
 * Opens WhatsApp with the message already written. Without a phone number, WhatsApp asks for the contact.
 */
export const createWhatsAppLink = ({ phone, text }: { phone?: string | null; text: string }) =>
  `https://wa.me/${phone ? phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(text)}`;
