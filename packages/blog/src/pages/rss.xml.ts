import rss, { type RSSFeedItem } from '@astrojs/rss';
import { bodyExcerpt } from '@blog/libs/bodyExcerpt';
import { BLOG_DESCRIPTION, BLOG_TITLE } from '@blog/libs/const';
import { getPosts, getTils, type Post, type Til } from '@blog/libs/content';
import type { APIRoute } from 'astro';

const postItem = (post: Post) => ({
  title: post.data.title,
  description: post.data.description ?? undefined,
  link: `/post/${post.id}`,
  pubDate: post.data.createdAt,
  categories: ['Post'],
});

const tilItem = (til: Til) => ({
  title: til.data.title,
  description: bodyExcerpt(til.rendered?.html ?? ''),
  link: `/til/${til.id}`,
  pubDate: til.data.createdAt,
  categories: ['TIL'],
});

export const GET: APIRoute = async (context) => {
  const [posts, tils] = await Promise.all([getPosts(), getTils()]);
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
