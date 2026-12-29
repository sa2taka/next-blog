import { expect, test } from '@playwright/test';

test('a code block in a language without highlighting shows HTML tags as text', async ({
  page,
}) => {
  await page.goto('/post/vscode-extension-by-ai-and-new-vscode-introduce/');

  await expect(
    page.locator('code').filter({ hasText: '# 開発の上で' })
  ).toContainText('自己閉じタグ（<img />）全体を選択します');
});
