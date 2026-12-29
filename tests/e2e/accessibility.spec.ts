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

test('footnote back link is at least 24px square', async ({ page }) => {
  await page.goto('/til/2024-10-31-epistemic-curiosity/');

  const box = await page.locator('.footnote-backref').first().boundingBox();

  expect(box?.width).toBeGreaterThanOrEqual(24);
  expect(box?.height).toBeGreaterThanOrEqual(24);
});

test('breadcrumb link is at least 24px tall', async ({ page }) => {
  await page.goto('/post/auto-ready-to-review-on-actions/');

  const box = await page
    .locator('.breadcrumbs')
    .getByRole('link', { name: 'カテゴリ一覧' })
    .boundingBox();

  expect(box?.height).toBeGreaterThanOrEqual(24);
});

test('til description is plain text without markup from the note', async ({
  page,
}) => {
  await page.goto('/til/2025-02-02-get-comment-eslint/');

  const description = page.locator('meta[name="description"]');

  await expect(description).toHaveAttribute(
    'content',
    /^useEffect に必ずコメント/
  );
  await expect(description).not.toHaveAttribute('content', /[<`]/);
});
