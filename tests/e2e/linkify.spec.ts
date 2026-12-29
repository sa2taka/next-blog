import { expect, test } from '@playwright/test';

test('when a bare domain is written in an article, should link to it', async ({
  page,
}) => {
  await page.goto('/post/diver-osint-ctf-2026-writeup/');

  await expect(page.getByRole('link', { name: 'gtfsrt.io' })).toHaveAttribute(
    'href',
    'http://gtfsrt.io'
  );
});

test('when a URL is followed by full-width punctuation, should end the link before it', async ({
  page,
}) => {
  await page.goto('/post/hello-deno/');

  await expect(
    page.locator('a[href="https://github.com/nodejs/node-chakracore"]')
  ).toBeVisible();
});
