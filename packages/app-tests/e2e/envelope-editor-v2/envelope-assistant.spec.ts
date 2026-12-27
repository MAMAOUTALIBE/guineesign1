import { createServer, type Server } from 'node:http';
import { prisma } from '@documenso/prisma';
import { seedBlankDocument } from '@documenso/prisma/seed/documents';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, type Page, test } from '@playwright/test';
import { FieldType } from '@prisma/client';

import { apiSignin } from '../fixtures/authentication';

/**
 * These tests answer in place of Groq, so they never spend its quota. The application must be started with
 * GROQ_API_KEY=test and GROQ_BASE_URL=http://localhost:3999, and the tests with the same GROQ_BASE_URL.
 */
const GROQ_BASE_URL = process.env.GROQ_BASE_URL ?? '';

test.skip(!GROQ_BASE_URL.startsWith('http://localhost:'), 'The application does not use the fake AI provider');
test.describe.configure({ mode: 'serial' });

type FakeAnswer = { status: number; answer?: unknown };

let server: Server;
let nextAnswer: FakeAnswer;
let prompts: string[] = [];

test.beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk;
    });

    req.on('end', () => {
      prompts.push(body);

      // The line of the example PDF where people sign.
      const signatureLine = body.match(/(L\d+): Signature/)?.[1] ?? '';
      const content = JSON.stringify(nextAnswer.answer ?? null).replaceAll('SIGNATURE_LINE', signatureLine);

      res.writeHead(nextAnswer.status, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify(
          nextAnswer.status === 200
            ? {
                id: 'fake',
                created: 0,
                model: 'fake',
                choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
                usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
              }
            : { error: { message: 'Refused by the fake provider', type: 'fake' } },
        ),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(Number(new URL(GROQ_BASE_URL).port), resolve));
});

test.beforeEach(() => {
  prompts = [];
});

test.afterAll(() => {
  server?.close();
});

const openEditor = async (page: Page) => {
  const { user, team } = await seedUser();
  const envelope = await seedBlankDocument(user, team.id, { internalVersion: 2 });

  await apiSignin({
    page,
    email: user.email,
    redirectPath: `/t/${team.url}/documents/${envelope.id}/edit`,
  });

  return envelope;
};

test('[ASSISTANT]: prepares a document once the user has agreed and reviewed', async ({ page }) => {
  const envelope = await openEditor(page);

  nextAnswer = {
    status: 200,
    answer: {
      recipients: [
        { key: 'R1', name: 'Mamadou Bah', email: '', phone: '622 12 34 56', role: 'SIGNER' },
        { key: 'R2', name: 'Fatou Camara', email: 'invented@example.com', phone: '', role: 'CC' },
      ],
      fields: [{ anchor: 'SIGNATURE_LINE', type: 'SIGNATURE', recipientKey: 'R1' }],
      subject: 'Document to sign',
      message: 'Hello, please sign this document.',
      remarks: ['The start date is missing.'],
    },
  };

  await page.getByTestId('assistant-open-button').click();

  // Nothing leaves the platform before the team agrees.
  await expect(page.getByText('an AI provider in the United States')).toBeVisible();
  expect(prompts).toHaveLength(0);
  await page.getByRole('button', { name: 'Enable the assistant' }).click();

  await page.getByLabel('Your request (optional)').fill('Mamadou Bah signs, 622 12 34 56. Copy to Fatou Camara.');
  await page.getByRole('button', { name: 'Get suggestions' }).click();

  const recipients = page.getByTestId('assistant-recipient');

  await expect(recipients).toHaveCount(2);
  await expect(recipients.nth(0)).toContainText('+224 622 12 34 56');
  await expect(recipients.nth(0)).toContainText('1 signature');
  await expect(recipients.nth(1)).not.toContainText('invented@example.com');
  await expect(page.getByTestId('assistant-points')).toContainText('The start date is missing.');

  // A proposal is not saved until it is accepted.
  expect(await prisma.field.count({ where: { envelopeId: envelope.id } })).toBe(0);

  await recipients.nth(1).getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Add to the document' }).click();
  await expect(page.getByText('Document prepared', { exact: true }).first()).toBeVisible();

  const saved = await prisma.envelope.findUniqueOrThrow({
    where: { id: envelope.id },
    include: { recipients: true, fields: true, documentMeta: true },
  });

  expect(saved.status).toBe('DRAFT');
  expect(saved.recipients).toHaveLength(1);
  expect(saved.recipients[0]).toMatchObject({ name: 'Mamadou Bah', phone: '+224622123456', email: '' });
  expect(saved.fields).toHaveLength(1);
  expect(saved.fields[0]).toMatchObject({ type: FieldType.SIGNATURE, recipientId: saved.recipients[0].id, page: 1 });
  expect(saved.documentMeta).toMatchObject({ subject: 'Document to sign' });

  // The editor shows what was saved, and saving again must not lose it.
  await expect(page.getByTestId('signer-phone-input').first()).toHaveValue('+224622123456');
  await page.getByTestId('envelope-editor-step-addFields').click();
  await expect(page.getByText('1 Field')).toBeVisible();
  await page.waitForTimeout(2500);

  expect(await prisma.field.count({ where: { envelopeId: envelope.id } })).toBe(1);
  expect(await prisma.recipient.count({ where: { envelopeId: envelope.id } })).toBe(1);
});

test('[ASSISTANT]: explains a limit and changes nothing', async ({ page }) => {
  const envelope = await openEditor(page);

  nextAnswer = { status: 429 };

  await page.getByTestId('assistant-open-button').click();
  await page.getByRole('button', { name: 'Enable the assistant' }).click();
  await page.getByRole('button', { name: 'Get suggestions' }).click();

  await expect(page.getByText('The assistant has reached its limit.')).toBeVisible();
  expect(prompts).toHaveLength(1);
  expect(await prisma.field.count({ where: { envelopeId: envelope.id } })).toBe(0);
});

test('[ASSISTANT]: refuses the document of another team', async ({ page }) => {
  const { user, team } = await seedUser();
  const otherDocument = await seedBlankDocument(user, team.id, { internalVersion: 2 });

  const ownDocument = await openEditor(page);

  await prisma.teamGlobalSettings.updateMany({
    where: { team: { id: ownDocument.teamId } },
    data: { aiFeaturesEnabled: true },
  });

  const status = await page.evaluate(
    async (body) =>
      (
        await fetch('/api/ai/prepare-document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      ).status,
    { envelopeId: otherDocument.id, teamId: ownDocument.teamId, instruction: '' },
  );

  expect(status).toBe(404);
  expect(prompts).toHaveLength(0);
});
