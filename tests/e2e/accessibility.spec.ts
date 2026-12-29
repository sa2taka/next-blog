import { expect, test } from '@playwright/test';

test('post list pagination names the arrow link to the next page', async ({
  page,
}) => {
  await page.goto('/');

  await page.getByRole('link', { name: '次のページ' }).first().click();

  await expect(page).toHaveURL(/\/page\/2\/?$/);
});

test('post list pagination names the arrow link to the previous page', async ({
  page,
}) => {
  await page.goto('/page/2/');

  await page.getByRole('link', { name: '前のページ' }).first().click();

  await expect(page).toHaveURL(/\/page\/1\/?$/);
});
