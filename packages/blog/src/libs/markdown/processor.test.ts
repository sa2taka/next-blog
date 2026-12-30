import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { test } from 'node:test';
import { markdownItProcessor } from './processor.ts';

const render = async (content: string) => {
  const renderer = await markdownItProcessor().createRenderer({});
  return renderer.render(content);
};

test('when a heading is written with #, should render it as h2', async () => {
  const { code } = await render('# はじめに');

  assert.equal(code, '<h2 id="はじめに">はじめに</h2>\n');
});

test('when a heading contains code and a link, should list its plain text', async () => {
  const { metadata } = await render('## `mock-fs` の[使い方](https://a.test/)');

  assert.deepEqual(metadata.headings, [
    {
      depth: 3,
      slug: 'mock-fs の[使い方](https://a.test/)',
      text: 'mock-fs の使い方',
    },
  ]);
});

test('when a code block contains #, should not list it as a heading', async () => {
  const { metadata } = await render('```sh\n# comment\n```');

  assert.deepEqual(metadata.headings, []);
});

test('when the code of a GitHub permalink cannot be fetched, should keep the link', async (t) => {
  const permalink = 'https://github.com/owner/repo/blob/main/missing.ts#L1';
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async () => {
    return new Response(null, { status: 404 });
  });

  const { code } = await render(permalink);

  assert.equal(code, `<p><a href="${permalink}">${permalink}</a></p>\n`);
});

test('when a GitHub permalink is written within a sentence, should not embed its code', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => {
    return new Response('code');
  });

  await render('実装は https://github.com/owner/repo/blob/main/a.ts にある');

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('when the code of a GitHub permalink cannot be cached, should still embed it', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async () => new Response('const a = 1;'));
  const mkdirMock = t.mock.method(fs, 'mkdir', async () => {
    throw new Error('read-only');
  });
  syncBuiltinESMExports();
  t.after(() => {
    mkdirMock.mock.restore();
    syncBuiltinESMExports();
  });

  const { code } = await render(
    'https://github.com/owner/repo/blob/main/uncacheable.txt'
  );

  assert.match(code, /<div class="github-code-block">[^]*const a = 1;/);
});
