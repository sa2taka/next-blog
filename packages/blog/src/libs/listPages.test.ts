import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listPageUrl, placeUnderPageDirectory } from './listPages.ts';

test('when linking to the first page, should use the URL of the list', () => {
  assert.equal(listPageUrl('/til/', 1), '/til/');
});

test('when linking to a later page, should put its number under page/', () => {
  assert.equal(listPageUrl('/category/git/', 2), '/category/git/page/2/');
});

test('when a list has several pages, should output them at the linked URLs', () => {
  const paths = [
    { params: { slug: 'git', page: undefined } },
    { params: { slug: 'git', page: '2' } },
  ];

  assert.deepEqual(
    placeUnderPageDirectory(paths).map(({ params }) => params),
    [
      { slug: 'git', page: undefined },
      { slug: 'git', page: 'page/2' },
    ]
  );
});
