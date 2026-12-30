import { expect, test } from '@playwright/test';

test('a bare URL is linked without showing its scheme', async ({ page }) => {
  await page.goto('/post/nuxt-js-json-ld/');

  await expect(
    page.getByRole('link', { name: 'schema.org/Recipe', exact: true })
  ).toHaveAttribute('href', 'https://schema.org/Recipe');
});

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
  await page.route('**/_astro/*.webp', () => {});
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

test('a YouTube embed loads the player only after the thumbnail is clicked', async ({
  page,
}) => {
  const playerRequests: string[] = [];
  await page.route('https://i.ytimg.com/**', (route) => route.abort());
  await page.route('https://www.youtube**/**', (route) => {
    playerRequests.push(route.request().url());
    return route.fulfill({ contentType: 'text/html', body: 'player' });
  });
  await page.goto('/post/user-vs-user/');
  const embed = page.frameLocator('iframe[title="YouTube video player"]');
  const playLink = embed.getByRole('link', { name: '動画を再生' });
  await expect(playLink).toBeVisible();
  expect(playerRequests).toEqual([]);

  await playLink.click();

  await expect(embed.getByText('player')).toBeVisible();
  expect(playerRequests).toEqual([
    'https://www.youtube-nocookie.com/embed/hWjcoajXRVg?autoplay=1',
  ]);
});

test('a YouTube player opened from the thumbnail is allowed to autoplay', async ({
  page,
}) => {
  await page.route('https://i.ytimg.com/**', (route) => route.abort());
  await page.route('https://www.youtube**/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<script>
        document.write('autoplay: ' + document.featurePolicy.allowsFeature('autoplay'));
      </script>`,
    })
  );
  await page.goto('/post/user-vs-user/');
  const embed = page.frameLocator('iframe[title="YouTube video player"]');

  await embed.getByRole('link', { name: '動画を再生' }).click();

  await expect(embed.getByText('autoplay: true')).toBeVisible();
});

test('when letters directly follow an inline formula, should render the formula', async ({
  page,
}) => {
  await page.goto('/post/digital-signature-alrgorithm/');

  // 原稿は「$p$: $L$bitの長さの素数。モジュラ（$\bmod p$）として利用される」
  const item = page
    .getByRole('listitem')
    .filter({ hasText: 'bitの長さの素数。モジュラ' });

  await expect(item.getByRole('math')).toHaveCount(3);
});

test('when a display formula directly follows a list item, should render the formula', async ({
  page,
}) => {
  await page.goto('/post/rsa-public-key-cryptosystem/');

  await expect(
    page.getByRole('math').filter({ hasText: 'D(E(M))' })
  ).toHaveCount(1);
});

test('when blank lines separate list items, should space a nested list like its siblings', async ({
  page,
}) => {
  await page.goto('/post/design-prevent-worst-case/');
  const gapBetween = async (upper: string, lower: string) => {
    const upperBox = await page.getByText(upper, { exact: true }).boundingBox();
    const lowerBox = await page.getByText(lower, { exact: true }).boundingBox();
    if (!upperBox || !lowerBox) throw new Error('list item is not visible');
    return lowerBox.y - (upperBox.y + upperBox.height);
  };

  const parentToChild = await gapBetween(
    '機能的リスクの例',
    '申請が承認されず、誰にもアサインされないまま放置される'
  );
  const childToChild = await gapBetween(
    '申請が承認されず、誰にもアサインされないまま放置される',
    '担当者が二重にアサインされる'
  );

  expect(parentToChild).toBeCloseTo(childToChild, 0);
});
