import { PDF, StandardFonts } from '@libpdf/core';
import { FieldType, RecipientRole } from '@prisma/client';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildAssistantProposal } from './build-proposal';
import { type DocumentLine, formatDocumentForModel, getDocumentLines } from './document-lines';
import type { TAssistantAnswer } from './prompt';

const ITEM_ID = 'envelope_item_1';

/** Each entry is a text with its position from the top left corner of an A4 page. */
const createLines = async (texts: [x: number, y: number, text: string][]) => {
  const pdf = PDF.create();
  const page = pdf.addPage({ size: 'a4' });

  for (const [x, y, text] of texts) {
    page.drawText(text, { x, y: page.height - y, size: 11, font: StandardFonts.Helvetica });
  }

  const loaded = await PDF.load(await pdf.save());

  return getDocumentLines(
    loaded.getPages().map((p) => ({
      ...p.extractText(),
      envelopeItemId: ITEM_ID,
      page: p.index + 1,
    })),
  );
};

const createAnswer = (answer: Partial<TAssistantAnswer>): TAssistantAnswer => ({
  recipients: [],
  fields: [],
  subject: '',
  message: '',
  remarks: [],
  ...answer,
});

const build = (lines: DocumentLine[], answer: Partial<TAssistantAnswer>, instruction = '') =>
  buildAssistantProposal({
    answer: createAnswer(answer),
    lines,
    instruction,
    existingRecipients: [],
    existingFields: [],
  });

const findLine = (lines: DocumentLine[], text: string) => {
  const line = lines.find((l) => l.text.includes(text));

  if (!line) {
    throw new Error(`No line with "${text}" in ${lines.map((l) => l.text).join(' | ')}`);
  }

  return line;
};

const signer = (key: string, name: string, contact: { email?: string; phone?: string } = {}) => ({
  key,
  name,
  email: contact.email ?? '',
  phone: contact.phone ?? '',
  role: RecipientRole.SIGNER,
});

let contract: DocumentLine[];

beforeAll(async () => {
  contract = await createLines([
    [70, 80, 'CONTRAT DE TRAVAIL'],
    [70, 120, 'Entre la société Kaloum Services, représentée par Mme Aïssatou Diallo,'],
    [70, 136, 'aissatou@kaloum.example, et M. Mamadou Bah, téléphone 622 12 34 56.'],
    [70, 200, 'Adresse : ______________________ Ville : ____________'],
    [70, 560, "L'employeur"],
    [340, 560, 'Le salarié'],
    [70, 660, 'Fait à Conakry, le ______________'],
  ]);
});

describe('getDocumentLines', () => {
  it('separates two signature blocks on the same row', () => {
    expect(findLine(contract, "L'employeur").text).toBe("L'employeur");
    expect(findLine(contract, 'Le salarié').x).toBeCloseTo(340, 0);
  });

  it('gives an ID and a position to each blank', () => {
    const line = findLine(contract, 'Adresse');

    expect(line.text).toBe(`Adresse : [${line.blanks[0].id}] Ville : [${line.blanks[1].id}]`);
    expect(line.blanks[0].x).toBeGreaterThan(110);
    expect(line.blanks[1].x).toBeGreaterThan(line.blanks[0].x + line.blanks[0].width);
  });
});

describe('formatDocumentForModel', () => {
  it('sends a short document in full', () => {
    const { text, isPartial } = formatDocumentForModel(contract, 5000);

    expect(isPartial).toBe(false);
    expect(text).toContain('CONTRAT DE TRAVAIL');
  });

  it('keeps the signatures of a long document within the limit', async () => {
    const lines = await createLines([
      ...Array.from({ length: 40 }, (_, i): [number, number, string] => [70, 60 + i * 14, `Clause sans objet ${i}`]),
      [70, 700, 'Signature du bailleur'],
    ]);

    const { text, isPartial } = formatDocumentForModel(lines, 400);

    expect(isPartial).toBe(true);
    expect(text.length).toBeLessThan(500);
    expect(text).toContain('Signature du bailleur');
    expect(text).toContain('(...)');
  });
});

describe('buildAssistantProposal', () => {
  it('places each signature under the right name', () => {
    const { fields, recipients, notices } = build(contract, {
      recipients: [
        signer('R1', 'Aïssatou Diallo', { email: 'Aissatou@Kaloum.example' }),
        signer('R2', 'Mamadou Bah', { phone: '+224622123456' }),
      ],
      fields: [
        { anchor: findLine(contract, "L'employeur").id, type: FieldType.SIGNATURE, recipientKey: 'R1' },
        { anchor: findLine(contract, 'Le salarié').id, type: FieldType.SIGNATURE, recipientKey: 'R2' },
        { anchor: findLine(contract, 'Fait à').blanks[0].id, type: FieldType.DATE, recipientKey: 'R2' },
      ],
    });

    expect(recipients).toMatchObject([
      { name: 'Aïssatou Diallo', email: 'aissatou@kaloum.example' },
      { name: 'Mamadou Bah', phone: '+224622123456' },
    ]);

    expect(notices).toEqual([]);

    const [employer, employee, date] = fields;

    expect(employer.positionX).toBeCloseTo((70 / 595) * 100, 0);
    expect(employee.positionX).toBeCloseTo((340 / 595) * 100, 0);
    expect(employer.positionY).toBeGreaterThan((560 / 842) * 100);
    expect(employer.positionY + employer.height).toBeLessThan((650 / 842) * 100);
    expect(employer.recipientKey).toBe(recipients[0].key);

    // The date sits on its line, not under it.
    expect(date.positionY + date.height).toBeCloseTo((664 / 842) * 100, 0);
  });

  it('removes a contact or a name which is written nowhere', () => {
    const { recipients, notices } = build(contract, {
      recipients: [
        signer('R1', 'Aïssatou Diallo', { email: 'aissatou.diallo@kaloum.example', phone: '622 99 99 99' }),
        signer('R2', 'Fatou Camara'),
      ],
    });

    expect(recipients).toMatchObject([
      { name: 'Aïssatou Diallo', email: '', phone: '' },
      { name: '', email: '' },
    ]);
    expect(notices).toContain('UNVERIFIED_DETAILS_REMOVED');
  });

  it('refuses part of an email', () => {
    const { recipients } = build(contract, {
      recipients: [signer('R1', 'Aïssatou Diallo', { email: 'satou@kaloum.example' })],
    });

    expect(recipients[0].email).toBe('');
  });

  it('accepts a contact given in the request', () => {
    const { recipients, notices } = build(
      contract,
      { recipients: [signer('R1', 'Fatou Camara', { phone: '620 00 11 22' })] },
      'Fatou Camara signe aussi, son numéro est le 620 00 11 22',
    );

    expect(recipients).toMatchObject([{ name: 'Fatou Camara', phone: '+224620001122' }]);
    expect(notices).toEqual(['SIGNER_WITHOUT_SIGNATURE']);
  });

  it('does not add someone twice', () => {
    const { recipients, fields } = buildAssistantProposal({
      answer: createAnswer({
        recipients: [signer('R1', 'mamadou bah')],
        fields: [{ anchor: findLine(contract, 'Le salarié').id, type: FieldType.SIGNATURE, recipientKey: 'R1' }],
      }),
      lines: contract,
      instruction: '',
      existingRecipients: [{ key: 'E1', id: 7, name: 'Mamadou Bah', email: '', phone: '', role: RecipientRole.SIGNER }],
      existingFields: [],
    });

    expect(recipients).toHaveLength(1);
    expect(fields).toMatchObject([{ recipientKey: 'E1' }]);
  });

  it('leaves out a field where the document already has one', () => {
    const line = findLine(contract, 'Le salarié');

    const { fields, notices } = buildAssistantProposal({
      answer: createAnswer({
        recipients: [],
        fields: [{ anchor: line.id, type: FieldType.SIGNATURE, recipientKey: 'E1' }],
      }),
      lines: contract,
      instruction: '',
      existingRecipients: [{ key: 'E1', id: 7, name: 'Mamadou Bah', email: '', phone: '', role: RecipientRole.SIGNER }],
      existingFields: [{ envelopeItemId: ITEM_ID, page: 1, x: 58, y: 67, width: 20, height: 5 }],
    });

    expect(fields).toEqual([]);
    expect(notices).toEqual([]);
  });

  it('never stacks two fields and reports what it could not place', () => {
    const line = findLine(contract, 'Le salarié');

    const { fields, notices } = build(contract, {
      recipients: [signer('R1', 'Mamadou Bah')],
      fields: [
        { anchor: line.id, type: FieldType.SIGNATURE, recipientKey: 'R1' },
        { anchor: line.id, type: FieldType.DATE, recipientKey: 'R1' },
        { anchor: 'L999', type: FieldType.TEXT, recipientKey: 'R1' },
        { anchor: line.id, type: FieldType.TEXT, recipientKey: 'R9' },
      ],
    });

    expect(fields).toHaveLength(2);
    expect(fields[1].positionY).toBeGreaterThanOrEqual(fields[0].positionY + fields[0].height);
    expect(notices).toEqual(expect.arrayContaining(['FIELDS_NOT_PLACED', 'FIELD_POSITIONS_TO_CHECK']));
  });

  it('gives no field to someone who only receives a copy', () => {
    const { fields } = build(contract, {
      recipients: [{ ...signer('R1', 'Mamadou Bah'), role: RecipientRole.CC }],
      fields: [{ anchor: findLine(contract, 'Le salarié').id, type: FieldType.SIGNATURE, recipientKey: 'R1' }],
    });

    expect(fields).toEqual([]);
  });
});
