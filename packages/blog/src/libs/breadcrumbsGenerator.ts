import type { Category, Post, Til } from '@blog/libs/content';

export interface BreadcrumbsItem {
  disabled: boolean;
  exact: boolean;
  href: string;
  link: boolean;
  text: string;
}

export type BreadcrumbsList = BreadcrumbsItem[];

export const topPageItem: BreadcrumbsItem = {
  disabled: false,
  exact: true,
  link: true,
  text: 'ホーム',
  href: '/',
};

export const generateCategoriesItem = () => {
  return {
    disabled: false,
    exact: true,
    link: true,
    text: 'カテゴリ一覧',
    href: '/category',
  };
};

export const generateTilItem = () => {
  return {
    disabled: false,
    exact: true,
    link: true,
    text: 'TIL',
    href: '/til',
  };
};

export const generateCategoriesBreadcrumbsList = () => {
  const item = generateCategoriesItem();
  item.disabled = true;
  return [topPageItem, item];
};

export const generateCategoryBreadcrumbsList = (category: Category) => {
  const list: BreadcrumbsList = [topPageItem, generateCategoriesItem()];
  const categoryItem: BreadcrumbsItem = {
    disabled: true,
    exact: true,
    link: true,
    text: category.data.name,
    href: `/category/${category.id}/1`,
  };
  list.push(categoryItem);

  return list;
};

export const generatePostBreadcrumbsList = (post: Post, category: Category) => {
  const list: BreadcrumbsList = generateCategoryBreadcrumbsList(category);
  list[list.length - 1].disabled = false;

  const postItem: BreadcrumbsItem = {
    disabled: true,
    exact: true,
    link: true,
    text: post.data.title,
    href: `/post/${post.id}`,
  };
  list.push(postItem);

  return list;
};

export const generateTilsBreadcrumbsList = () => {
  const item = generateTilItem();
  item.disabled = true;
  return [topPageItem, item];
};

export const generateTilBreadcrumbsList = (til: Til) => {
  const list: BreadcrumbsList = [topPageItem, generateTilItem()];
  const categoryItem: BreadcrumbsItem = {
    disabled: true,
    exact: true,
    link: true,
    text: til.data.title,
    href: `/til/${til.id}`,
  };
  list.push(categoryItem);

  return list;
};
