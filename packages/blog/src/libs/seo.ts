import type { BreadcrumbsList } from './breadcrumbsGenerator';
import { AUTHOR, BASE_URL } from './const';
import { DEFAULT_OG_IMAGE, DEFAULT_TWITTER_IMAGE } from './ogImage';

type ArticleEntry = {
  title: string;
  createdAt: Date;
  updatedAt: Date;
};

export const blogPostingJsonLd = (
  entry: ArticleEntry,
  path: string,
  ogImage = DEFAULT_OG_IMAGE
) => ({
  '@context': 'https://schema.org',
  '@type': 'BlogPosting',
  mainEntityOfPage: {
    '@type': 'WebPage',
    '@id': new URL(path, BASE_URL).toString(),
  },
  headline: entry.title,
  image: [ogImage],
  datePublished: entry.createdAt.toISOString(),
  dateModified: entry.updatedAt.toISOString(),
  author: {
    '@type': 'Person',
    name: AUTHOR,
  },
  publisher: {
    '@type': 'Organization',
    name: 'sa2taka',
    logo: {
      '@type': 'ImageObject',
      url: DEFAULT_TWITTER_IMAGE,
    },
  },
});

export const breadcrumbListJsonLd = (list: BreadcrumbsList) => ({
  '@context': 'http://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: list.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    item: {
      '@id': item.href,
      '@type': 'ListItem',
      name: item.text,
      item: `${BASE_URL}${item.href}`,
    },
  })),
});
