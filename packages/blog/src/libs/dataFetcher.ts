import {
  Category,
  categorySchema,
  Post,
  postSchema,
  Til,
  tilSchema,
} from '@blog/types/entry';

import * as path from 'path';
import { readFile } from 'fs/promises';
import { glob } from 'glob';
import { DATA_ROOT } from '@blog/libs/projectRoot';

const isProduction = process.env.NODE_ENV === 'production';

const extractHeaderRegexp = /-{3,}\r?\n([\s\S]*?)\r?\n-{3,}/;

const categoryMemorized: Record<string, Category | undefined> = {};

class ParseError extends Error {
  static {
    this.prototype.name = 'ParseError';
  }
}

const extractHeader = (data: string): string | undefined => {
  return extractHeaderRegexp.exec(data)?.[1];
};

const extractBody = (data: string): string | undefined => {
  return data.replace(extractHeaderRegexp, '');
};

const getSlug = (filePath: string): string => {
  return path.basename(filePath, '.md');
};

const parseHeader = async (
  data: string,
  convert: (key: string, value: string) => Promise<any>
): Promise<object> => {
  const header = extractHeader(data);
  if (!header) {
    throw new ParseError();
  }
  const lines = header.split(/\r?\n/);

  const result: any = {};

  let key = '';
  let value = '';
  for (const line of lines) {
    const index = line.indexOf(':');
    if (index > 0) {
      if (key) {
        result[key] = await convert(key, value);
      }
      key = line.slice(0, index).trim();
      value = line.slice(index + 1).trim();
    } else if (line.startsWith('  ')) {
      value += line.trim();
    }
  }

  if (key) {
    result[key] = await convert(key, value);
  }

  return result;
};

const convertCategoryKeyValue = async (key: string, value: string) => {
  if (key === 'sort') {
    return Number(value);
  }

  return value;
};
const parseCategory = async (slug: string, data: string): Promise<Category> => {
  const header = await parseHeader(data, convertCategoryKeyValue);
  return categorySchema.parse({ slug, ...header });
};

const convertPostKeyValue = async (key: string, value: string) => {
  if (key === 'createdAt' || key === 'updatedAt') {
    return new Date(value).getTime();
  }

  if (key === 'public' || key === 'latex') {
    return value === 'true';
  }

  if (key === 'category') {
    return fetchCategory(value);
  }

  if (key === 'tags') {
    return value.split(',').filter((s) => s);
  }

  return value;
};
const convertTilKeyValue = async (key: string, value: string) => {
  if (key === 'createdAt' || key === 'updatedAt') {
    return new Date(value).getTime();
  }

  return value;
};
const parsePost = async (slug: string, data: string): Promise<Post> => {
  const header = await parseHeader(data, convertPostKeyValue);
  return postSchema.parse({ slug, ...header, body: extractBody(data) });
};
const parseTil = async (slug: string, data: string): Promise<Til> => {
  const header = await parseHeader(data, convertTilKeyValue);
  return tilSchema.parse({ slug, ...header, body: extractBody(data) });
};

/**
 * ディレクトリ内の Markdown をファイル名の降順で返す。
 * 公開日や sort が同じもの同士は、この順で一覧に並ぶ。
 */
const listMarkdownFiles = async (directory: string): Promise<string[]> => {
  const fileNames = await glob('*.md', {
    cwd: path.join(DATA_ROOT, directory),
  });
  return fileNames.toSorted().toReversed();
};

export async function fetchCategory(slug: string): Promise<Category> {
  const memorized = categoryMemorized[slug];
  if (memorized) {
    return memorized;
  }
  const categoryFilePath = path.join(DATA_ROOT, '_categories', `${slug}.md`);

  const file = await readFile(categoryFilePath);

  return parseCategory(slug, file?.toString())
    .then((c) => {
      if (isProduction) {
        categoryMemorized[slug] = c;
      }
      return c;
    })
    .catch((e) => {
      throw new ParseError(
        `[Parse Error]: category "${categoryFilePath}" cannot parse.`,
        { cause: e }
      );
    });
}

export async function fetchCategories(): Promise<Category[]> {
  const categoryFilePaths = await listMarkdownFiles('_categories');

  return (
    await Promise.all(categoryFilePaths.map(getSlug).map(fetchCategory))
  ).toSorted((a, b) => a.sort - b.sort);
}

export async function fetchPost(slug: string): Promise<Post> {
  const postFilePath = path.join(DATA_ROOT, '_posts', `${slug}.md`);

  const file = await readFile(postFilePath);

  if (!file || !file?.toString()) {
    throw new ParseError(`[Parse Error]: post "${postFilePath}" cannot parse.`);
  }

  return parsePost(getSlug(postFilePath), file?.toString()).catch((e) => {
    throw new ParseError(
      `[Parse Error]: post "${postFilePath}" cannot parse.`,
      { cause: e }
    );
  });
}

export async function fetchAllPost(): Promise<Post[]> {
  const postFilePaths = await listMarkdownFiles('_posts');

  return (await Promise.all(postFilePaths.map(getSlug).map(fetchPost)))
    .filter((p) => !isProduction || p.public)
    .toSorted((a, b) => {
      return b.createdAt - a.createdAt;
    });
}

export async function fetchPosts(page: number, limit: number): Promise<Post[]> {
  const posts = await fetchAllPost();
  return posts
    .toSorted((a, b) => {
      return b.createdAt - a.createdAt;
    })
    .slice(page * limit, (page + 1) * limit);
}

export async function fetchPostsCount(): Promise<number> {
  return (await fetchAllPost()).length;
}

export async function fetchPostInCategory(
  categorySlug: string,
  page: number,
  limit: number
): Promise<Post[]> {
  const posts = await fetchAllPost();

  const categoryPosts = posts.filter((p) => p.category.slug === categorySlug);

  return categoryPosts
    .toSorted((a, b) => {
      return b.createdAt - a.createdAt;
    })
    .slice(page * limit, (page + 1) * limit);
}

export async function fetchPostsCountInCategory(
  categorySlug: string
): Promise<number> {
  const posts = await fetchAllPost();

  return posts.filter((p) => p.category.slug === categorySlug).length;
}

export async function fetchTil(slug: string): Promise<Til> {
  const tilFilePath = path.join(DATA_ROOT, '_til', `${slug}.md`);

  const file = await readFile(tilFilePath);

  if (!file || !file?.toString()) {
    throw new ParseError(`[Parse Error]: post "${tilFilePath}" cannot parse.`);
  }

  return parseTil(getSlug(tilFilePath), file?.toString()).catch((e) => {
    throw new ParseError(`[Parse Error]: til "${tilFilePath}" cannot parse.`, {
      cause: e,
    });
  });
}

export async function fetchAllTil(): Promise<Til[]> {
  const tilFilePaths = await listMarkdownFiles('_til');

  return (await Promise.all(tilFilePaths.map(getSlug).map(fetchTil))).toSorted(
    (a, b) => {
      return b.createdAt - a.createdAt;
    }
  );
}

export async function fetchTils(page: number, limit: number): Promise<Til[]> {
  const posts = await fetchAllTil();
  return posts
    .toSorted((a, b) => {
      return b.createdAt - a.createdAt;
    })
    .slice(page * limit, (page + 1) * limit);
}

export async function fetchTilsCount(): Promise<number> {
  return (await fetchAllTil()).length;
}

export type CategoryWithCount = {
  element: Category;
  count: number;
};

export async function fetchCategoriesWithCount(): Promise<CategoryWithCount[]> {
  const categories = await fetchCategories();
  const categoriesWithCount = await Promise.all(
    categories.map(async (category) => ({
      element: category,
      count: await fetchPostsCountInCategory(category.slug),
    }))
  );

  return categoriesWithCount.filter(({ count }) => count > 0);
}
