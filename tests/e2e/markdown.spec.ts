import { expect, test } from '@playwright/test';

test('a code block in a language without highlighting shows HTML tags as text', async ({
  page,
}) => {
  await page.goto('/post/vscode-extension-by-ai-and-new-vscode-introduce/');

  await expect(
    page.locator('code').filter({ hasText: '# 開発の上で' })
  ).toContainText('自己閉じタグ（<img />）全体を選択します');
});

test('an image reserves its display height before it loads', async ({
  page,
}) => {
  // 応答を返さず、読み込み中のままにする
  await page.route('**/images/**', () => {});
  await page.goto('/til/2025-05-06-diff-on-github/', {
    waitUntil: 'domcontentloaded',
  });

  const box = await page.getByAltText(/diffのコードブロック/).boundingBox();

  expect(box?.height).toBe(91);
});

test('an image taller than the display limit keeps its aspect ratio', async ({
  page,
}) => {
  await page.goto('/post/2025-look-back/');
  const tallImage = page.locator('.post-body img[height="640"]').first();
  await tallImage.scrollIntoViewIfNeeded();
  await expect(tallImage).toHaveJSProperty('complete', true);

  const { displayed, natural } = await tallImage.evaluate(
    (img: HTMLImageElement) => ({
      displayed: img.clientWidth / img.clientHeight,
      natural: img.naturalWidth / img.naturalHeight,
    })
  );

  expect(displayed).toBeCloseTo(natural, 2);
});
