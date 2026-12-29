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

test('til detail page presents the note as an article', async ({ page }) => {
  await page.goto('/til/2025-05-06-diff-on-github/');

  await expect(
    page
      .getByRole('article')
      .getByRole('heading', { name: 'GitHubのmarkdownでdiffを表示する' })
  ).toBeVisible();
});
