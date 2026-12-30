import { type CollectionEntry, getCollection } from 'astro:content';

export type Post = CollectionEntry<'posts'>;
export type Til = CollectionEntry<'tils'>;
export type Category = CollectionEntry<'categories'>;

// 下書き(public: false)は、astro dev と astro build --mode development でだけ見せる
const showsDrafts = import.meta.env.MODE !== 'production';

// 公開日や sort が同じもの同士の並び
const byFileNameDescending = (
  a: Post | Til | Category,
  b: Post | Til | Category
) => (a.filePath! < b.filePath! ? 1 : -1);

const newestFirst = (a: Post | Til, b: Post | Til) =>
  b.data.createdAt.getTime() - a.data.createdAt.getTime() ||
  byFileNameDescending(a, b);

export const getPosts = async (): Promise<Post[]> =>
  (
    await getCollection('posts', ({ data }) => showsDrafts || data.public)
  ).toSorted(newestFirst);

export const getTils = async (): Promise<Til[]> =>
  (await getCollection('tils')).toSorted(newestFirst);

export type CategoryWithPosts = {
  category: Category;
  posts: Post[];
};

/** 記事が 1 つ以上あるカテゴリを、sort の順に返す。 */
export const getCategoriesWithPosts = async (): Promise<
  CategoryWithPosts[]
> => {
  const [categories, posts] = await Promise.all([
    getCollection('categories'),
    getPosts(),
  ]);

  return categories
    .toSorted((a, b) => a.data.sort - b.data.sort || byFileNameDescending(a, b))
    .map((category) => ({
      category,
      posts: posts.filter(({ data }) => data.category.id === category.id),
    }))
    .filter(({ posts: categoryPosts }) => categoryPosts.length > 0);
};
