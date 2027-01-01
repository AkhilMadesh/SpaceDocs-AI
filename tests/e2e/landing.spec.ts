import { test, expect } from '@playwright/test';

test('landing page loads and the theme switch changes the theme', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('work with documents');

  const before = await page.locator('html').getAttribute('data-theme');
  await page.getByRole('switch').first().click();
  const after = await page.locator('html').getAttribute('data-theme');
  expect(after).not.toBe(before);
});

test('signup shows a friendly error for a bad email', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('Password').fill('123456');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText('valid email');
});
