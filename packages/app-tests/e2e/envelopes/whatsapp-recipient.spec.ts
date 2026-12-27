import { prisma } from '@documenso/prisma';
import { seedTemplate } from '@documenso/prisma/seed/templates';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, type Page, test } from '@playwright/test';
import { DocumentStatus, FieldType, ReadStatus } from '@prisma/client';

import { apiSeedPendingDocument } from '../fixtures/api-seeds';
import { apiSignin } from '../fixtures/authentication';
import {
  clickAddMyselfButton,
  clickEnvelopeEditorStep,
  getRecipientEmailInputs,
  getRecipientNameInputs,
  openDocumentEnvelopeEditor,
  placeFieldOnCanvas,
} from '../fixtures/envelope-editor';
import {
  clickSigningField,
  completeSigning,
  expectFieldsInDatabase,
  openSigningPage,
  setupTypedSignature,
} from '../fixtures/envelope-signing';

const getWhatsAppLinks = (page: Page) => page.locator('a[href^="https://wa.me/"]');

const readWhatsAppLink = async (page: Page, index = 0) => {
  const url = new URL((await getWhatsAppLinks(page).nth(index).getAttribute('href')) ?? '');

  return { number: url.pathname.slice(1), text: url.searchParams.get('text') ?? '' };
};

test('[WHATSAPP]: a recipient with only a phone number receives, signs and downloads the document', async ({
  page,
  browser,
}) => {
  const surface = await openDocumentEnvelopeEditor(page);

  await clickAddMyselfButton(surface.root);
  await getRecipientEmailInputs(page).first().fill('');
  await getRecipientNameInputs(page).first().fill('Aissatou Diallo');

  const phoneInput = page.getByTestId('signer-phone-input').first();

  // A number that belongs to no known country must not be guessed.
  await phoneInput.fill('12345');
  await phoneInput.blur();
  await expect(page.getByText('Use a Guinean number, or add the country code (+33…)')).toBeVisible();

  await phoneInput.fill('622 12 34 56');
  await phoneInput.blur();
  await expect(phoneInput).toHaveValue('+224622123456');

  await expect
    .poll(async () => await prisma.recipient.findFirst({ where: { envelopeId: surface.envelopeId } }))
    .toMatchObject({ email: '', name: 'Aissatou Diallo', phone: '+224622123456' });

  await clickEnvelopeEditorStep(page, 'addFields');
  await placeFieldOnCanvas(page, 'Signature', { x: 120, y: 140 });
  await expect(page.getByText('1 Field')).toBeVisible();
  await clickEnvelopeEditorStep(page, 'upload');

  await page.locator('button[title="Send Envelope"]').click();
  await page.getByRole('button', { name: 'Generate Links' }).click();
  await page.waitForURL(/\/documents\/envelope_[^/]+$/);

  const recipient = await prisma.recipient.findFirstOrThrow({
    where: { envelopeId: surface.envelopeId },
    include: { fields: true, envelope: true },
  });

  const invitation = await readWhatsAppLink(page);

  expect(invitation.number).toBe('224622123456');
  expect(invitation.text).toContain('Hello Aissatou Diallo,');
  expect(invitation.text).toContain(recipient.envelope.title);
  expect(invitation.text.split('\n').filter((line) => line.endsWith(`/sign/${recipient.token}`))).toHaveLength(1);

  // The preview WhatsApp builds must not count as the recipient opening the document.
  const signingPath = `/sign/${recipient.token}`;
  const preview = await page.request.get(signingPath, { headers: { 'User-Agent': 'WhatsApp/2.23.20.0' } });
  expect(preview.ok()).toBeTruthy();

  const findRecipient = async () => await prisma.recipient.findFirstOrThrow({ where: { id: recipient.id } });
  expect((await findRecipient()).readStatus).toBe(ReadStatus.NOT_OPENED);

  const recipientContext = await browser.newContext();
  const recipientPage = await recipientContext.newPage();
  const canvas = await openSigningPage(recipientPage, signingPath);
  expect((await findRecipient()).readStatus).toBe(ReadStatus.OPENED);

  await setupTypedSignature(recipientPage);
  await clickSigningField(canvas, recipient.fields[0]);
  await expectFieldsInDatabase([{ fieldId: recipient.fields[0].id, inserted: true }]);
  await completeSigning(recipientPage);
  await recipientPage.waitForURL(/\/complete$/);

  await expect
    .poll(async () => (await prisma.envelope.findFirstOrThrow({ where: { id: surface.envelopeId } })).status, {
      timeout: 60_000,
    })
    .toBe(DocumentStatus.COMPLETED);

  // No email is promised to somebody who has none.
  await recipientPage.reload();
  await expect(recipientPage.getByText('Everyone has signed! Download your copy below and keep it.')).toBeVisible();
  await expect(recipientPage.getByRole('button', { name: 'Download' }).first()).toBeVisible();
  await recipientContext.close();

  await page.reload();
  await expect(page.getByTitle('Send the signed document by WhatsApp')).toBeVisible();

  const completed = await readWhatsAppLink(page);
  expect(completed.number).toBe('224622123456');
  expect(completed.text).toContain(`/sign/${recipient.token}/complete`);
});

test('[WHATSAPP]: only offers the recipient whose turn it is, and works without a number', async ({
  page,
  request,
}) => {
  const { envelope, user, team, distributeResult } = await apiSeedPendingDocument(request, {
    title: 'Sequential document',
    meta: { signingOrder: 'SEQUENTIAL' },
    recipients: [
      { email: `first-${Date.now()}@test.documenso.com`, name: 'First', signingOrder: 1 },
      { email: `second-${Date.now()}@test.documenso.com`, name: 'Second', signingOrder: 2 },
    ],
  });

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents/${envelope.id}` });

  await expect(getWhatsAppLinks(page)).toHaveCount(1);

  const link = await readWhatsAppLink(page);
  const first = distributeResult.recipients.find((recipient) => recipient.name === 'First');

  // WhatsApp asks for the contact when there is no number.
  expect(link.number).toBe('');
  expect(link.text).toContain(`/sign/${first?.token}`);
});

test('[WHATSAPP]: a template can be sent to a phone number', async ({ page }) => {
  const { user, team } = await seedUser();
  const template = await seedTemplate({ title: 'Template by WhatsApp', userId: user.id, teamId: team.id });
  const envelopeItem = await prisma.envelopeItem.findFirstOrThrow({ where: { envelopeId: template.id } });

  await prisma.field.create({
    data: {
      envelopeId: template.id,
      envelopeItemId: envelopeItem.id,
      recipientId: template.recipients[0].id,
      type: FieldType.SIGNATURE,
      page: 1,
      positionX: 5,
      positionY: 10,
      width: 20,
      height: 5,
      customText: '',
      inserted: false,
    },
  });

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/templates` });

  await page.getByRole('button', { name: 'Use Template' }).click();
  await page.getByRole('textbox', { name: 'Email' }).first().fill('');
  await page.getByRole('textbox', { name: 'WhatsApp number' }).first().fill('+33 6 12 34 56 78');
  await page.locator('#distributeDocument').click();
  await page.getByRole('button', { name: 'Create and send' }).click();
  await page.waitForURL(/\/documents\/envelope_[^/]+$/);

  expect((await readWhatsAppLink(page)).number).toBe('33612345678');

  const envelopeId = new URL(page.url()).pathname.split('/').pop();
  const recipient = await prisma.recipient.findFirstOrThrow({ where: { envelopeId } });
  expect(recipient).toMatchObject({ email: '', phone: '+33612345678' });
});
