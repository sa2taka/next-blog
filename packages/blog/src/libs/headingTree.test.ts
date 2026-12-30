import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupHeadings } from './headingTree.ts';

const heading = (depth: number, text: string) => ({ depth, slug: text, text });

test('when h3 follows h2, should put it under the h2', () => {
  const h2 = heading(2, '準備');
  const h3 = heading(3, 'インストール');

  assert.deepEqual(groupHeadings([h2, h3]), [
    { heading: h2, subheadings: [h3] },
  ]);
});

test('when an article starts with h3, should list it on its own', () => {
  const h3 = heading(3, '前置き');
  const h2 = heading(2, '本題');

  assert.deepEqual(groupHeadings([h3, h2]), [
    { heading: h3, subheadings: [] },
    { heading: h2, subheadings: [] },
  ]);
});

test('when h4 appears, should leave it out', () => {
  const h2 = heading(2, '本題');

  assert.deepEqual(groupHeadings([h2, heading(4, '補足')]), [
    { heading: h2, subheadings: [] },
  ]);
});

test('when an article starts with several h3, should list each on its own', () => {
  const first = heading(3, '前置き');
  const second = heading(3, '注意');

  assert.deepEqual(groupHeadings([first, second]), [
    { heading: first, subheadings: [] },
    { heading: second, subheadings: [] },
  ]);
});
