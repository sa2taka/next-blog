import type { Category, Post, Til } from '@blog/libs/content';

export type Breadcrumb = { text: string; href: string };

const home: Breadcrumb = { text: 'ホーム', href: '/' };

export const categoryListBreadcrumbs = (): Breadcrumb[] => [
  home,
  { text: 'カテゴリ一覧', href: '/category/' },
];

export const categoryBreadcrumbs = (category: Category): Breadcrumb[] => [
  ...categoryListBreadcrumbs(),
  { text: category.data.name, href: `/category/${category.id}/` },
];

export const postBreadcrumbs = (
  post: Post,
  category: Category
): Breadcrumb[] => [
  ...categoryBreadcrumbs(category),
  { text: post.data.title, href: `/post/${post.id}/` },
];

export const tilListBreadcrumbs = (): Breadcrumb[] => [
  home,
  { text: 'TIL', href: '/til/' },
];

export const tilBreadcrumbs = (til: Til): Breadcrumb[] => [
  ...tilListBreadcrumbs(),
  { text: til.data.title, href: `/til/${til.id}/` },
];
