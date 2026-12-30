import rss, { type RSSFeedItem } from '@astrojs/rss';
import { bodyExcerpt } from '@blog/libs/bodyExcerpt';
import { BLOG_DESCRIPTION, BLOG_TITLE } from '@blog/libs/const';
import { fetchAllPost, fetchAllTil } from '@blog/libs/dataFetcher';
import type { Post, Til } from '@blog/types/entry';
import type { APIRoute } from 'astro';

const postItem = (post: Post) => ({
  title: post.title,
  description: post.description,
  link: `/post/${post.slug}`,
  pubDate: new Date(post.createdAt),
  categories: ['Post'],
});

const tilItem = (til: Til) => ({
  title: til.title,
  description: bodyExcerpt(til.body),
  link: `/til/${til.slug}`,
  pubDate: new Date(til.createdAt),
  categories: ['TIL'],
});

export const GET: APIRoute = async (context) => {
  const [posts, tils] = await Promise.all([fetchAllPost(), fetchAllTil()]);
  const items: RSSFeedItem[] = [
    ...posts.map(postItem),
    ...tils.map(tilItem),
  ].toSorted((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  return rss({
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    site: context.site!,
    items,
    customData: '<language>ja</language>',
    // 購読者のリーダーは URL で既読を見分けるので、配信済みの URL から変えない
    trailingSlash: false,
  });
};
