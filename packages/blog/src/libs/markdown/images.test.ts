import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { type TestContext, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { markdownItProcessor } from './processor.ts';

type ImageFile = { name: string; width: number; height: number };

const createArticle = async (t: TestContext, images: ImageFile[]) => {
  const root = await mkdtemp(path.join(tmpdir(), 'article-'));
  t.after(() => rm(root, { recursive: true }));
  await mkdir(path.join(root, '_images'));
  for (const { name, width, height } of images) {
    await writeFile(
      path.join(root, '_images', name),
      await sharp({ create: { width, height, channels: 3, background: 'red' } })
        .png()
        .toBuffer()
    );
  }
  return pathToFileURL(path.join(root, '_posts', 'article.md'));
};

const render = async (content: string, fileURL?: URL) => {
  const renderer = await markdownItProcessor().createRenderer({});
  return renderer.render(content, { fileURL });
};

/** Astro が画像に置き換える指定を取り出す */
const parseAstroImage = (html: string) =>
  JSON.parse(
    html.match(/__ASTRO_IMAGE_="([^"]+)"/)![1].replaceAll('&quot;', '"')
  ) as { src: string; width: number; height: number; widths: number[] };

test('when an image is larger than the display limit, should show it within the limit', async (t) => {
  const article = await createArticle(t, [
    { name: 'large.png', width: 1600, height: 900 },
  ]);

  const { code } = await render('![図](../_images/large.png)', article);

  const { width, height } = parseAstroImage(code);
  assert.deepEqual({ width, height }, { width: 800, height: 450 });
});

test('when an article specifies the size of an image, should use that size', async (t) => {
  const article = await createArticle(t, [
    { name: 'figure.png', width: 600, height: 300 },
  ]);

  const { code } = await render(
    '![図](../_images/figure.png =200x100)',
    article
  );

  const { width, height } = parseAstroImage(code);
  assert.deepEqual({ width, height }, { width: 200, height: 100 });
});

test('when the specified size has another aspect ratio, should keep the ratio of the image', async (t) => {
  const article = await createArticle(t, [
    { name: 'figure.png', width: 600, height: 400 },
  ]);

  const { code } = await render(
    '![図](../_images/figure.png =300x100)',
    article
  );

  const { width, height } = parseAstroImage(code);
  assert.deepEqual({ width, height }, { width: 300, height: 200 });
});

test('when an image is shown smaller than its file, should offer its original width', async (t) => {
  const article = await createArticle(t, [
    { name: 'figure.png', width: 400, height: 200 },
  ]);

  const { code } = await render(
    '![図](../_images/figure.png =300x150)',
    article
  );

  assert.deepEqual(parseAstroImage(code).widths, [300, 400]);
});

test('when an image file has a Japanese name, should ask Astro for the actual file name', async (t) => {
  const article = await createArticle(t, [
    { name: '設定.png', width: 10, height: 10 },
  ]);

  const { metadata } = await render('![図](../_images/設定.png)', article);

  assert.deepEqual(metadata.localImagePaths, ['../_images/設定.png']);
});

test('when the alt text contains quotes, should keep it as the alt attribute', async (t) => {
  const article = await createArticle(t, [
    { name: 'a.png', width: 10, height: 10 },
  ]);

  const { code } = await render('![<b> と `"x"`](../_images/a.png)', article);

  assert.match(code, /alt="&lt;b&gt; と &quot;x&quot;"/);
});

test('when an image file does not exist, should fail with its path', async (t) => {
  const article = await createArticle(t, []);

  await assert.rejects(
    render('![図](../_images/missing.png)', article),
    /missing\.png/
  );
});

test('when an external image cannot be measured, should still show the image', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, { status: 404 });
  });

  const { code } = await render('![図](https://example.com/a.png)');

  assert.equal(code, '<p><img src="https://example.com/a.png" alt="図"></p>\n');
});
