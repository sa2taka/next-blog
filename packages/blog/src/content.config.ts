import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** _data 直下のディレクトリにある Markdown。ファイル名をそのまま id(URL の slug)にする。 */
const markdownIn = (directory: string) =>
  glob({
    base: `../../_data/${directory}`,
    pattern: '*.md',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  });

const posts = defineCollection({
  loader: markdownIn('_posts'),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      description: z.string().nullable(),
      category: reference('categories'),
      public: z.boolean(),
      latex: z.boolean(),
      createdAt: z.date(),
      updatedAt: z.date(),
      ogImage: image().optional(),
    }),
});

const tils = defineCollection({
  loader: markdownIn('_til'),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      category: z.string().min(1),
      createdAt: z.date(),
      updatedAt: z.date(),
      ogImage: image().optional(),
    }),
});

const categories = defineCollection({
  loader: markdownIn('_categories'),
  schema: z.object({
    name: z.string().min(1),
    sort: z.number().nonnegative(),
  }),
});

export const collections = { posts, tils, categories };
