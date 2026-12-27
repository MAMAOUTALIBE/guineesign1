import { describe, expect, it } from 'vitest';

import {
  createWhatsAppLink,
  formatPhoneNumber,
  getRecipientInitial,
  getRecipientLabel,
  normalizePhoneNumber,
  ZRecipientPhoneSchema,
} from './phone';

describe('normalizePhoneNumber', () => {
  it.each([
    ['622123456', '+224622123456'],
    ['622 12 34 56', '+224622123456'],
    ['622-12-34-56', '+224622123456'],
    ['224622123456', '+224622123456'],
    ['+224 622 12 34 56', '+224622123456'],
    ['00224622123456', '+224622123456'],
    ['+33 6 12 34 56 78', '+33612345678'],
    ['+221 77 123 45 67', '+221771234567'],
  ])('converts %s', (value, expected) => {
    expect(normalizePhoneNumber(value)).toBe(expected);
  });

  it.each([
    '62212345',
    '6221234567',
    '0612345678',
    '33612345678',
    '+22462212345',
    '+2246221234567',
    'abc',
    '+',
  ])('refuses %s', (value) => {
    expect(normalizePhoneNumber(value)).toBeNull();
  });
});

describe('ZRecipientPhoneSchema', () => {
  it('keeps an empty value so the number can be removed', () => {
    expect(ZRecipientPhoneSchema.parse('  ')).toBe('');
  });

  it('reports an invalid number', () => {
    expect(ZRecipientPhoneSchema.safeParse('123').success).toBe(false);
  });
});

describe('createWhatsAppLink', () => {
  it('escapes the message', () => {
    expect(createWhatsAppLink({ phone: '+224622123456', text: 'Prêt & signé ? https://a.b/sign/x' })).toBe(
      'https://wa.me/224622123456?text=Pr%C3%AAt%20%26%20sign%C3%A9%20%3F%20https%3A%2F%2Fa.b%2Fsign%2Fx',
    );
  });

  it('lets the sender choose the contact without a number', () => {
    expect(createWhatsAppLink({ text: 'a' })).toBe('https://wa.me/?text=a');
  });
});

it('formats a Guinean number', () => {
  expect(formatPhoneNumber('+224622123456')).toBe('+224 622 12 34 56');
  expect(formatPhoneNumber('+33612345678')).toBe('+33612345678');
});

describe('getRecipientLabel and getRecipientInitial', () => {
  it.each([
    [{ email: 'awa@example.com', name: 'Awa', phone: '+224622123456' }, 'awa@example.com', 'A'],
    [{ email: '', name: 'Binta', phone: '+224622123456' }, 'Binta · +224 622 12 34 56', 'B'],
    [{ email: '', name: '', phone: '+224622123456' }, '+224 622 12 34 56', '#'],
    [{ email: '', name: 'Binta', phone: null }, 'Binta', 'B'],
  ])('describes %o', (recipient, label, initial) => {
    expect(getRecipientLabel(recipient)).toBe(label);
    expect(getRecipientInitial(recipient)).toBe(initial);
  });
});
