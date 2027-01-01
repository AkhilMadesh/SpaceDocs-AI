import { test, expect } from '@playwright/test';

const EMAIL = process.env.E2E_EMAIL ?? '';
const PASSWORD = process.env.E2E_PASSWORD ?? '';
const hasAccount = Boolean(EMAIL && PASSWORD);

async function signIn(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: /Sign in/ }).click();
  await page.waitForURL('**/dashboard**');
}

test.describe('account', () => {
  test.skip(!hasAccount, 'Set E2E_EMAIL and E2E_PASSWORD to run these tests.');

  test('login opens the dashboard', async ({ page }) => {
    await signIn(page);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('a wrong password shows a friendly error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(EMAIL);
    await page.getByLabel('Password', { exact: true }).fill('definitely-wrong-password');
    await page.getByRole('button', { name: /Sign in/ }).click();
    await expect(page.getByRole('alert')).toContainText(/not correct|Too many tries/);
  });

  test('a new account can sign up', async ({ page }) => {
    const unique = `e2e-${Date.now()}@example.com`;
    await page.goto('/signup');
    await page.getByLabel('Full name').fill('E2E Tester');
    await page.getByLabel('Email').fill(unique);
    await page.getByLabel('Password').fill('test-pass-1234');
    await page.getByRole('button', { name: 'Create account' }).click();
    // With email confirmation on, the page shows "Check your email".
    // Without it, the user goes to the dashboard.
    await expect(page.getByText(/Check your email|Overview|Welcome/).first()).toBeVisible();
  });

  test('the dashboard redirects to login when signed out', async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/dashboard');
    await page.waitForURL('**/login**');
    await expect(page).toHaveURL(/\/login/);
    await context.close();
  });
});
