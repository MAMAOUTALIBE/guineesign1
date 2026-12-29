import { createServer, type Server } from 'node:http';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, type Page, test } from '@playwright/test';

import { apiSignin } from '../fixtures/authentication';

/**
 * These tests answer in place of Groq, like `envelope-assistant.spec.ts`. The application must be started
 * with GROQ_API_KEY=test and GROQ_BASE_URL=http://localhost:3999, and the tests with the same GROQ_BASE_URL.
 */
const GROQ_BASE_URL = process.env.GROQ_BASE_URL ?? '';

test.skip(!GROQ_BASE_URL.startsWith('http://localhost:'), 'The application does not use the fake AI provider');
test.describe.configure({ mode: 'serial' });

type FakeAnswer = { status: number; answer?: { isAnswered: boolean; answer: string; sheetIds: string[] } };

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

      res.writeHead(nextAnswer.status, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify(
          nextAnswer.status === 200
            ? {
                id: 'fake',
                created: 0,
                model: 'fake',
                choices: [
                  {
                    index: 0,
                    message: { role: 'assistant', content: JSON.stringify(nextAnswer.answer) },
                    finish_reason: 'stop',
                  },
                ],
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

test.afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const openHelp = async (page: Page) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email });
  await page.getByRole('link', { name: 'Help', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Help', level: 1 })).toBeVisible();

  return user;
};

const ask = async (page: Page, question: string) => {
  await page.getByLabel('Your question').fill(question);
  await page.getByRole('button', { name: 'Find an answer' }).click();
};

test('[HELP]: answers from the sheets and links to the one it used', async ({ page }) => {
  const user = await openHelp(page);

  nextAnswer = {
    status: 200,
    answer: {
      isAnswered: true,
      answer: 'Oui.\\nAu moment de l’envoi, choisissez « WhatsApp ou lien ».\\n- La plateforme n’envoie pas de SMS.',
      sheetIds: ['envoyer-par-whatsapp', 'fiche-inventee'],
    },
  };

  await ask(page, 'Je peux envoyer par WhatsApp ?');

  const result = page.getByTestId('help-result');

  await expect(result).toContainText('choisissez « WhatsApp ou lien »');
  await expect(result).not.toContainText('\\n');
  await expect(result.locator('a[href^="/help/"]')).toHaveCount(1);

  // The notes come from the sheet, without the one already in the answer.
  await expect(page.getByTestId('help-notes')).toContainText('Chaque lien est personnel.');
  await expect(result.getByText('La plateforme n’envoie pas de SMS.')).toHaveCount(1);

  // Only the question and the sheets leave the platform.
  expect(prompts).toHaveLength(1);
  expect(prompts[0]).toContain('Je peux envoyer par WhatsApp ?');
  expect(prompts[0]).toContain('[envoyer-par-whatsapp]');
  expect(prompts[0]).not.toContain(user.email);

  await result.getByRole('link', { name: 'Envoyer un document à signer par WhatsApp' }).click();

  await expect(
    page.getByRole('heading', { name: 'Envoyer un document à signer par WhatsApp', level: 1 }),
  ).toBeVisible();
});

test('[HELP]: finds the sheet when the model does not name it', async ({ page }) => {
  await openHelp(page);

  nextAnswer = {
    status: 200,
    answer: {
      isAnswered: true,
      answer: '1. Cliquez sur « Créer un dossier ».\n2. Répétez l’étape 1 pour chaque client.',
      sheetIds: [],
    },
  };

  await ask(page, 'Ranger mes documents par client');

  const result = page.getByTestId('help-result');

  await expect(result).toContainText('Répétez l’étape 1');
  await expect(result.getByRole('link', { name: 'Classer ses documents dans des dossiers' })).toBeVisible();
});

test('[HELP]: does not display an invented or missing answer', async ({ page }) => {
  await openHelp(page);

  const result = page.getByTestId('help-result');

  const unusableAnswers = [
    { isAnswered: false, answer: '', sheetIds: [] },
    { isAnswered: true, answer: 'Le prix est de 250000 GNF.', sheetIds: ['envoyer-un-document'] },
    { isAnswered: true, answer: 'Cliquez sur « Payer ».', sheetIds: ['envoyer-un-document'] },
    { isAnswered: true, answer: 'Oui, sans problème.', sheetIds: ['fiche-inventee'] },
    { isAnswered: true, answer: 'Oui, sans aucun problème.', sheetIds: [] },
  ];

  for (const answer of unusableAnswers) {
    nextAnswer = { status: 200, answer };

    const response = page.waitForResponse('**/api/help');
    await ask(page, 'Combien coûte l’envoi d’un document ?');
    await response;

    await expect(result).toContainText('Our help does not answer this question.');
    await expect(page.getByTestId('help-notes')).toBeHidden();
    await expect(result).not.toContainText(answer.answer || 'GNF');
  }
});

test('[HELP]: lists the sheets when the AI provider fails', async ({ page }) => {
  await openHelp(page);

  nextAnswer = { status: 429 };

  await ask(page, 'J’ai oublié mon mot de passe');

  const result = page.getByTestId('help-result');

  await expect(result).toContainText('These articles should help you:');
  await expect(result.getByRole('link', { name: 'Mot de passe oublié ou à changer' })).toBeVisible();
});

test('[HELP]: does not call the AI provider when no sheet matches', async ({ page }) => {
  await openHelp(page);

  await ask(page, 'xyzzy');

  await expect(page.getByTestId('help-result')).toContainText('Our help does not answer this question.');
  expect(prompts).toHaveLength(0);
});

test('[HELP]: needs an account', async ({ page, request }) => {
  await page.goto('/help');
  await expect(page).toHaveURL(/\/signin/);

  const response = await request.post('/api/help', {
    data: { question: 'Comment signer ?' },
    headers: { origin: new URL(page.url()).origin },
  });

  expect(response.status()).toBe(401);
  expect(prompts).toHaveLength(0);
});
