import path from 'node:path';

import { PLAN_DEFINITIONS } from '@documenso/lib/constants/plans';
import { teamHasPlanFeature } from '@documenso/lib/server-only/plans/assert-plan';
import { assignPlan } from '@documenso/lib/server-only/plans/manage-plans';
import { createApiToken } from '@documenso/lib/server-only/public-api/create-api-token';
import { updateRecipientNextReminder } from '@documenso/lib/server-only/recipient/update-recipient-next-reminder';
import { getTeamSettings } from '@documenso/lib/server-only/team/get-team-settings';
import { createWebhook } from '@documenso/lib/server-only/webhooks/create-webhook';
import { currentMonthlyPeriod } from '@documenso/lib/universal/monthly-period';
import { prisma } from '@documenso/prisma';
import { seedPendingDocument } from '@documenso/prisma/seed/documents';
import { seedBlankTemplate } from '@documenso/prisma/seed/templates';
import { seedUser } from '@documenso/prisma/seed/users';
import { expect, type Page, test } from '@playwright/test';
import { OrganisationMemberRole, RecipientRole } from '@prisma/client';

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from '../fixtures/authentication';

/**
 * Installing the plans changes the free one for everybody, so these tests need a database of their own.
 * The application and the tests must be started with NEXT_PUBLIC_PLANS_ENABLED=true.
 */
test.skip(process.env.NEXT_PUBLIC_PLANS_ENABLED !== 'true', 'The plans are not enabled');
test.describe.configure({ mode: 'serial' });

const EXAMPLE_PDF = path.join(__dirname, '../../../../assets/example.pdf');
const LIMIT = { code: 'LIMIT_EXCEEDED' };

const setPlan = async (organisationId: string, claimId: string) => assignPlan({ organisationId, claimId });

const setDocumentCount = async (organisationId: string, documentCount: number) =>
  prisma.organisationMonthlyStat.upsert({
    where: { organisationId_period: { organisationId, period: currentMonthlyPeriod() } },
    update: { documentCount },
    create: { id: `test_${organisationId}`, organisationId, period: currentMonthlyPeriod(), documentCount },
  });

const upload = async (page: Page) => {
  await page.locator('input[type=file]').first().setInputFiles(EXAMPLE_PDF);
};

const toast = (page: Page, text: string) => page.getByText(text, { exact: true }).first();

// An address for each test keeps them out of one shared rate limit budget.
test.beforeEach(async ({ page }) => {
  const byte = () => Math.floor(Math.random() * 256);

  await page.context().setExtraHTTPHeaders({ 'x-forwarded-for': `10.${byte()}.${byte()}.${byte()}` });
});

test('[PLANS]: an administrator installs the plans once', async ({ page }) => {
  // Return to the claims of a new database.
  await prisma.subscriptionClaim.update({ where: { id: 'individual' }, data: { name: 'Individual' } });
  await prisma.subscriptionClaim.update({ where: { id: 'free' }, data: { name: 'Free', documentQuota: null } });

  const { user: admin, organisation: adminOrganisation } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser();

  await apiSignin({ page, email: admin.email, redirectPath: '/admin/claims' });
  await page.getByRole('button', { name: 'Install the plans' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Install the plans' }).click();
  await expect(toast(page, 'Plans installed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Install the plans' })).toHaveCount(0);

  // The offers of Documenso are kept, but not listed.
  await expect(page.getByRole('cell', { name: 'Institution', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Platform', exact: true })).toHaveCount(0);
  expect(await prisma.subscriptionClaim.count({ where: { id: 'platform' } })).toBe(1);

  const claims = await prisma.subscriptionClaim.findMany({
    where: { id: { in: PLAN_DEFINITIONS.map(({ id }) => id) } },
  });

  expect(claims.map(({ name }) => name).sort()).toEqual(['Entreprise', 'Gratuit', 'Institution', 'Pro']);

  const getClaim = async (id: string) => prisma.organisationClaim.findFirstOrThrow({ where: { organisation: { id } } });

  expect(await getClaim(organisation.id)).toMatchObject({ documentQuota: 3, originalSubscriptionClaimId: 'free' });
  expect(await getClaim(adminOrganisation.id)).toMatchObject({
    documentQuota: null,
    memberCount: 0,
    originalSubscriptionClaimId: 'enterprise',
  });
});

test('[PLANS]: the free plan stops new documents, not the signature of the ones sent', async ({ page, browser }) => {
  const { user, organisation, team } = await seedUser();

  await setDocumentCount(organisation.id, 2);
  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/documents` });

  // The third document is accepted.
  await upload(page);
  await page.waitForURL(/\/documents\/envelope_.+\/edit/);

  // The fourth is refused.
  await page.goto(`/t/${team.url}/documents`);
  await upload(page);
  await expect(toast(page, 'Fair use limit exceeded')).toBeVisible();
  await expect(page.getByText(/Your organi[sz]ation has exceeded a fair use limit/)).toBeVisible();
  expect(await prisma.envelope.count({ where: { teamId: team.id } })).toBe(1);

  await page.goto(`/o/${organisation.url}/settings/plan`);
  await expect(page.getByTestId('plan-name')).toHaveText('Gratuit');
  await expect(page.getByTestId('plan-usage')).toContainText('3 of 3');

  // Someone can still sign a document sent before.
  const { user: signer } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [signer]);
  const recipient = document.recipients[0];

  await prisma.field.deleteMany({ where: { recipientId: recipient.id } });
  await prisma.recipient.update({ where: { id: recipient.id }, data: { role: RecipientRole.APPROVER } });

  const signerPage = await browser.newPage();

  await signerPage.goto(`/sign/${recipient.token}`);
  await signerPage.getByRole('button', { name: 'Approve' }).first().click();
  await signerPage.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await signerPage.waitForURL(`/sign/${recipient.token}/complete`);
  await signerPage.close();
});

test('[PLANS]: a free account cannot start again with another organisation', async ({ page }) => {
  const { user, organisation } = await seedUser();

  await setDocumentCount(organisation.id, 1);
  await apiSignin({ page, email: user.email, redirectPath: '/settings/organisations?action=add-organisation' });

  await page.getByLabel(/Organi[sz]ation Name/).fill('Second');
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
  await expect(toast(page, 'Plan limit reached')).toBeVisible();

  await page.goto(`/o/${organisation.url}/settings/general`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('textbox').fill(`delete ${organisation.name}`);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(/^This organi[sz]ation cannot be deleted yet$/).first()).toBeVisible();

  expect(await prisma.organisation.count({ where: { ownerUserId: user.id } })).toBe(1);
});

test('[PLANS]: the features and the numbers follow the plan', async ({ page, request }) => {
  const { user, organisation, team } = await seedUser();

  const invite = async (count: number) => {
    const response = await page.context().request.post('/api/trpc/organisation.member.invite.createMany', {
      headers: { ...WEBAPP_ORIGIN_HEADERS, 'content-type': 'application/json' },
      data: JSON.stringify({
        json: {
          organisationId: organisation.id,
          invitations: Array.from({ length: count }, (_, index) => ({
            email: `${index}-${user.email}`,
            organisationRole: OrganisationMemberRole.MEMBER,
          })),
        },
      }),
    });

    return response.ok() ? 'OK' : (await response.json()).error.json.data.appError.code;
  };

  const createToken = async () =>
    createApiToken({ userId: user.id, teamId: team.id, tokenName: 'Test', expiresIn: null });

  const createHook = async () =>
    createWebhook({
      webhookUrl: 'https://example.com',
      eventTriggers: ['DOCUMENT_SENT'],
      secret: null,
      enabled: true,
      userId: user.id,
      teamId: team.id,
    });

  await apiSignin({ page, email: user.email, redirectPath: `/t/${team.url}/templates` });

  // Free.
  expect(await invite(1)).toBe(LIMIT.code);
  await expect(createToken()).rejects.toMatchObject(LIMIT);
  await expect(createHook()).rejects.toMatchObject(LIMIT);
  await seedBlankTemplate(user, team.id);

  await page.goto(`/t/${team.url}/templates`);
  await upload(page);
  await expect(toast(page, 'Plan limit reached')).toBeVisible();

  await page.goto(`/t/${team.url}/settings/tokens`);
  await expect(page.getByTestId('plan-feature-notice-allowApi')).toBeVisible();
  await expect(page.getByRole('button', { name: /create/i })).toHaveCount(0);

  for (const url of [`/o/${organisation.url}/settings/branding`, `/t/${team.url}/settings/branding`]) {
    await page.goto(url);
    await expect(page.getByTestId('plan-feature-notice-allowCustomBranding')).toBeVisible();
  }

  // Entreprise: ten members with the owner, five teams, the API and the logo.
  await setPlan(organisation.id, 'team');
  expect(await invite(10)).toBe(LIMIT.code);
  expect(await invite(9)).toBe('OK');
  await createHook();

  await prisma.organisationGlobalSettings.updateMany({
    where: { organisation: { id: organisation.id } },
    data: { brandingEnabled: true },
  });

  const { token } = await createToken();
  const callApi = async () => request.get('/api/v1/documents', { headers: { Authorization: `Bearer ${token}` } });

  expect((await callApi()).status()).toBe(200);
  expect((await getTeamSettings({ teamId: team.id })).brandingEnabled).toBe(true);

  await page.goto(`/t/${team.url}/templates`);
  await upload(page);
  await page.waitForURL(/\/templates\/envelope_.+\/edit/);

  // Back to free: nothing is deleted, but the features stop.
  await setPlan(organisation.id, 'free');
  expect((await callApi()).status()).toBeGreaterThanOrEqual(400);
  expect((await getTeamSettings({ teamId: team.id })).brandingEnabled).toBe(false);
  expect(await teamHasPlanFeature(team.id, 'allowApi')).toBe(false);
  expect(await prisma.webhook.count({ where: { teamId: team.id } })).toBe(1);
});

test('[PLANS]: reminders are only scheduled by a plan which includes them', async () => {
  const { user, organisation, team } = await seedUser();
  const { user: signer } = await seedUser();
  const document = await seedPendingDocument(user, team.id, [signer]);
  const recipientId = document.recipients[0].id;

  const schedule = async () => {
    await updateRecipientNextReminder({
      recipientId,
      envelopeId: document.id,
      sentAt: new Date(),
      lastReminderSentAt: null,
      reminderSettings: { sendAfter: { unit: 'day', amount: 1 }, repeatEvery: { unit: 'day', amount: 1 } },
    });

    return (await prisma.recipient.findUniqueOrThrow({ where: { id: recipientId } })).nextReminderAt;
  };

  expect(await schedule()).toBeNull();

  await setPlan(organisation.id, 'individual');
  expect(await schedule()).not.toBeNull();
});

test('[PLANS]: an administrator activates a plan for a customer', async ({ page }) => {
  const { user: admin } = await seedUser({ isAdmin: true });
  const { organisation } = await seedUser();

  await apiSignin({ page, email: admin.email, redirectPath: `/admin/organisations/${organisation.id}` });

  const section = page.getByTestId('admin-organisation-plan');

  await section.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Pro', exact: true }).click();
  await section.getByRole('button', { name: 'Activate the plan' }).click();
  await expect(toast(page, 'Plan activated')).toBeVisible();

  expect(
    await prisma.organisationClaim.findFirstOrThrow({ where: { organisation: { id: organisation.id } } }),
  ).toMatchObject({ documentQuota: 50, memberCount: 1, originalSubscriptionClaimId: 'individual' });
});

test('[PLANS]: a company sees a short menu until an administrator gives it the full one', async ({ page, browser }) => {
  const { user: admin } = await seedUser({ isAdmin: true });
  const { user, organisation, team } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: `/o/${organisation.url}/settings/general` });

  const sidebar = page.getByTestId('unified-settings-sidebar');
  const link = (path: string) => sidebar.locator(`a[href="${path}"]`);

  await expect(link(`/t/${team.url}/settings/public-profile`)).toBeVisible();
  await expect(link(`/t/${team.url}/settings/members`)).toHaveCount(0);
  await expect(link(`/t/${team.url}/settings/webhooks`)).toHaveCount(0);

  // A page left out of the menu still opens, with the team menu.
  await page.goto(`/t/${team.url}/settings/members`);
  await expect(link(`/t/${team.url}/settings/members`)).toBeVisible();

  // The connection to other software comes with the plan.
  await setPlan(organisation.id, 'team');
  await page.goto(`/t/${team.url}/settings/webhooks`);
  await expect(link(`/t/${team.url}/settings/webhooks`)).toBeVisible();
  await expect(link(`/t/${team.url}/settings/members`)).toHaveCount(0);

  const adminPage = await browser.newPage();

  await apiSignin({ page: adminPage, email: admin.email, redirectPath: `/admin/organisations/${organisation.id}` });
  await adminPage.getByRole('switch', { name: 'Show all settings menus' }).click();
  await expect(toast(adminPage, 'All menus are shown')).toBeVisible();
  await expect(adminPage.getByRole('switch', { name: 'Show all settings menus' })).toBeChecked();
  await adminPage.close();

  await page.goto(`/o/${organisation.url}/settings/general`);
  await expect(link(`/t/${team.url}/settings/members`)).toBeVisible();

  // Another plan keeps the choice of the administrator.
  await setPlan(organisation.id, 'free');
  await page.reload();
  await expect(link(`/t/${team.url}/settings/members`)).toBeVisible();
  await expect(link(`/t/${team.url}/settings/webhooks`)).toBeVisible();
});
