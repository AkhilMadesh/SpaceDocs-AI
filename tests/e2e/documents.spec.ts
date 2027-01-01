import { test, expect } from '@playwright/test';
import path from 'node:path';

const EMAIL = process.env.E2E_EMAIL ?? '';
const PASSWORD = process.env.E2E_PASSWORD ?? '';
const hasAccount = Boolean(EMAIL && PASSWORD);

test.describe('upload and chat', () => {
  test.skip(!hasAccount, 'Set E2E_EMAIL and E2E_PASSWORD to run these tests.');

  test('upload a TXT file, see it ready, then delete it', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: /Sign in/ }).click();
    await page.waitForURL('**/dashboard**');

    const fileName = `e2e-note-${Date.now()}.txt`;
    await page.goto('/dashboard/documents');
    await page.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'text/plain',
      buffer: Buffer.from('SpaceDocs AI end to end test document. The sky is blue.'),
    });

    await expect(page.getByText(fileName).first()).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText('Ready').first()).toBeVisible({ timeout: 60_000 });

    // Delete it again, with the confirm dialog.
    await page.getByRole('button', { name: `Delete ${fileName}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete document' }).click();
    await expect(page.getByText(fileName)).toHaveCount(0, { timeout: 20_000 });
  });

  test('chat sends a question and shows an answer', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: /Sign in/ }).click();
    await page.waitForURL('**/dashboard**');

    await page.goto('/dashboard/chat');
    await page.getByLabel('Ask a question').fill('Reply with one short sentence about space.');
    await page.getByRole('button', { name: 'Send message' }).click();

    // The answer streams into the message log.
    await expect(page.getByRole('log')).toContainText(/AI said:/, { timeout: 60_000 });
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
});

// Keeps the fixture path helper referenced for future binary fixtures.
export const fixturesDir = path.join(__dirname, 'fixtures');
