import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { prisma } from '@documenso/prisma';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, type Page, test } from '@playwright/test';
import { DocumentStatus, FieldType } from '@prisma/client';

import { apiSeedPendingDocument } from '../fixtures/api-seeds';
import { apiSignin } from '../fixtures/authentication';

const OUT = process.env.GS1_OUT as string;
const MAIL = 'http://localhost:9000/api/v1/mailbox';

test.use({ locale: 'fr-FR', viewport: { width: 1440, height: 1000 } });

const makePdf = async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]);
  const lines = [
    'CONTRAT DE PRESTATION - DOCUMENT FICTIF',
    'Entre Société Exemple Conakry et Mme Test Deux.',
    'Objet : essai technique, sans aucune valeur juridique.',
  ];
  lines.forEach((text, i) => page.drawText(text, { x: 50, y: 780 - i * 26, size: 13, font }));
  return Buffer.from(await pdf.save());
};

const mails = async (box: string) =>
  (await (await fetch(`${MAIL}/${box}`)).json()) as { id: string; subject: string }[];

const waitMails = async (box: string, count: number) => {
  await expect.poll(async () => (await mails(box)).length, { timeout: 30_000 }).toBe(count);
  return mails(box);
};

const sign = async (page: Page, url: string, name: string, y: number) => {
  await page.goto(url);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.locator('img[data-page-number]').first()).toBeVisible({ timeout: 30_000 });
  const canvas = page.locator('.konva-container canvas').first();
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('signature-pad-dialog-button').click();
  await page.getByRole('tab', { name: 'Saisir' }).click();
  await page.getByTestId('signature-pad-type-input').fill(name);
  await page.getByRole('button', { name: 'Suivant' }).click();
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error('canvas');
  }
  await canvas.click({ position: { x: box.width * 0.2, y: box.height * (y + 0.03) } });
  // En français, 0 suit la forme singulière : la traduction d'origine affichait « 1 Champ Restant ».
  await expect(page.getByText('0 Champ Restant').first()).toBeVisible({ timeout: 15_000 });
  const token = url.split('/').pop() as string;
  await expect
    .poll(() => prisma.field.count({ where: { recipient: { token }, inserted: true } }), { timeout: 15_000 })
    .toBe(1);
  await page.screenshot({ path: path.join(OUT, `signature-${name.split(' ').pop()}.png`) });
  await page.getByRole('button', { name: 'Compléter' }).click();
  await page.getByRole('button', { name: 'Signer', exact: true }).click();
  await page.waitForURL(/\/complete$/);
};

test('parcours fictif FR : deux signataires successifs, e-mails, PDF scellé', async ({ page, request }) => {
  const id = Date.now().toString(36);
  const boxes = [`un-${id}`, `deux-${id}`];

  const { envelope, distributeResult, token } = await apiSeedPendingDocument(request, {
    title: 'Contrat fictif GuinéeSign1',
    pdfFile: { name: 'contrat-fictif.pdf', data: await makePdf() },
    meta: { language: 'fr', signingOrder: 'SEQUENTIAL', timezone: 'Africa/Conakry' },
    recipients: [
      { email: `${boxes[0]}@example.test`, name: 'M. Test Un', signingOrder: 1 },
      { email: `${boxes[1]}@example.test`, name: 'Mme Test Deux', signingOrder: 2 },
    ],
    fieldsPerRecipient: [0.4, 0.6].map((y) => [
      { type: FieldType.SIGNATURE, page: 1, positionX: 10, positionY: y * 100, width: 20, height: 6 },
    ]),
  });

  const first = await waitMails(boxes[0], 1);
  // Ordre séquentiel : le second signataire ne doit rien recevoir avant la première signature.
  expect(await mails(boxes[1])).toHaveLength(0);

  const urls = distributeResult.recipients.map((r) => `/sign/${r.token}`);
  await sign(page, urls[0], 'Test Un', 0.4);
  const second = await waitMails(boxes[1], 1);
  await sign(page, urls[1], 'Test Deux', 0.6);

  await expect
    .poll(async () => (await prisma.envelope.findUniqueOrThrow({ where: { id: envelope.id } })).status, {
      timeout: 30_000,
    })
    .toBe(DocumentStatus.COMPLETED);

  const last = await waitMails(boxes[1], 2);
  console.log('SUJETS', JSON.stringify([first, second, last].map((l) => l.map((m) => m.subject))));

  const html = (await (await fetch(`${MAIL}/${boxes[0]}/${first[0].id}`)).json()).body.html as string;
  fs.writeFileSync(path.join(OUT, 'email.html'), html);
  expect(html).toContain('GuinéeSign1');
  expect(html).not.toContain('2261 Market Street');
  await page.setContent(html);
  await expect(page.getByText('Ce document a été envoyé via GuinéeSign1.', { exact: true })).toBeVisible();
  await page.screenshot({ path: path.join(OUT, 'email.png'), fullPage: true });

  const res = await request.get(`/api/v2-beta/envelope/item/${envelope.envelopeItems[0].id}/download?version=signed`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.ok(), await res.text().catch(() => '')).toBeTruthy();
  const pdf = await res.body();
  expect(pdf.toString('latin1')).toContain('/ByteRange');
  fs.writeFileSync(path.join(OUT, 'signe.pdf'), pdf);
});

test('le français est la langue par défaut, même avec un navigateur en anglais', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();

  for (const name of ['signin', 'signup', 'forgot-password', 'source-code']) {
    await page.goto(`/${name}`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page).toHaveTitle(/GuinéeSign1$/);
    await expect(page.getByRole('link', { name: 'À propos' })).toHaveAttribute('href', '/source-code');
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  }

  // « À propos » mène à la page qui annonce la licence et le code source.
  await page.goto('/source-code');
  await expect(page.getByRole('heading', { name: 'Licence et code source' })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/signin');
  await page.screenshot({ path: path.join(OUT, 'signin-mobile.png'), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await context.close();
});

test('un compte connecté voit la marque et le lien vers le code source', async ({ page }) => {
  const { user, team } = await seedUser();

  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents` });
    await expect(page.getByRole('img', { name: 'GuinéeSign1' }).first()).toBeVisible();
    await page.screenshot({ path: path.join(OUT, `documents-${theme}.png`) });
  }

  // Le lien est discret, en bas de page, mais la licence impose de le garder.
  await expect(page.getByRole('link', { name: 'À propos' })).toHaveAttribute('href', '/source-code');
  await page.getByTestId('menu-switcher').click();
  await expect(page.getByRole('menuitem', { name: 'À propos' })).toHaveCount(0);
});
