import assert from 'node:assert/strict';
import { test } from 'node:test';

import { collectArticleImages, findImageProblems } from './article-images.mjs';

test('when an article has a local image, should return its file name and alt text', () => {
  const body = '本文\n\n![設定画面](../_images/設定.png)\n';

  assert.deepEqual(collectArticleImages(body), [
    {
      src: `../_images/${encodeURIComponent('設定')}.png`,
      alt: '設定画面',
      fileName: '設定.png',
    },
  ]);
});

test('when an external image URL is not valid UTF-8, should return it as written', () => {
  const body = '![図](https://example.com/%83%65.png)';

  assert.deepEqual(collectArticleImages(body), [
    { src: 'https://example.com/%83%65.png', alt: '図', fileName: undefined },
  ]);
});

test('when the alt text contains inline code, should keep the code in the alt text', () => {
  const body = '![引数は`...args`](../_images/args.png)';

  assert.equal(collectArticleImages(body)[0].alt, '引数は...args');
});

test('when an image has a display size, should return the file name without the size', () => {
  const body = '![図](../_images/figure.png =340x162)';

  assert.equal(collectArticleImages(body)[0].fileName, 'figure.png');
});

test('when image syntax appears in a code block, should ignore it', () => {
  const body = '```markdown\n![例](../_images/example.png)\n```\n';

  assert.deepEqual(collectArticleImages(body), []);
});

test('when an image is publishable, should report no problems', () => {
  const image = { src: '../_images/a.png', alt: '図', fileName: 'a.png' };

  assert.deepEqual(findImageProblems(image, ['a.png', 'b.png']), []);
});

const problemCases = [
  {
    condition: 'the alt text is empty',
    image: { src: '../_images/a.png', alt: '', fileName: 'a.png' },
    existing: ['a.png'],
    expected: /代替テキスト/,
  },
  {
    condition: 'the image is hosted elsewhere',
    image: { src: 'https://example.com/a.png', alt: '図' },
    existing: [],
    expected: /_images の外/,
  },
  {
    condition: 'the file does not exist',
    image: { src: '../_images/a.png', alt: '図', fileName: 'a.png' },
    existing: [],
    expected: /ファイルがない/,
  },
  {
    condition: 'the extension is not published by the build',
    image: { src: '../_images/a.jpeg', alt: '図', fileName: 'a.jpeg' },
    existing: ['a.jpeg'],
    expected: /公開されない/,
  },
  {
    condition: 'the extension is in upper case',
    image: { src: '../_images/a.PNG', alt: '図', fileName: 'a.PNG' },
    existing: ['a.PNG'],
    expected: /公開されない/,
  },
  {
    condition: 'the file name contains a colon',
    image: { src: '../_images/a:b.png', alt: '図', fileName: 'a:b.png' },
    existing: ['a:b.png'],
    expected: /Windows/,
  },
  {
    condition: 'another image would produce the same WebP',
    image: { src: '../_images/a.png', alt: '図', fileName: 'a.png' },
    existing: ['a.png', 'a.gif'],
    expected: /a\.gif と WebP/,
  },
];

for (const { condition, image, existing, expected } of problemCases) {
  test(`when ${condition}, should report only that problem`, () => {
    const problems = findImageProblems(image, existing);

    assert.equal(problems.length, 1);
    assert.match(problems[0], expected);
  });
}
