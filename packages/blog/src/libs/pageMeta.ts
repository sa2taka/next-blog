import { DEFAULT_OG_IMAGE_ALT } from './ogImage';

export interface PageMeta {
  title?: string;
  description?: string;
  ogTitle?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  twitterCard?: 'summary' | 'summary_large_image';
  noindex?: boolean;
  article?: {
    publishedTime: string;
    modifiedTime: string;
  };
  jsonLd?: object;
  katex?: boolean;
}

type ArticleEntry = {
  title: string;
  createdAt: Date;
  updatedAt: Date;
};

export const articlePageMeta = (
  entry: ArticleEntry,
  description: string,
  ogImage: string | undefined
): PageMeta => ({
  title: entry.title,
  description,
  ogTitle: entry.title,
  ogType: 'article',
  // 記事固有の画像がないときは既定値に任せ、X には正方形の既定画像を出す
  ogImage,
  ogImageAlt: ogImage ? `${entry.title} の OGP 画像` : DEFAULT_OG_IMAGE_ALT,
  twitterCard: ogImage ? 'summary_large_image' : 'summary',
  article: {
    publishedTime: entry.createdAt.toISOString(),
    modifiedTime: entry.updatedAt.toISOString(),
  },
});
