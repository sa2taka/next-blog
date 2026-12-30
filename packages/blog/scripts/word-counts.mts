import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseFrontmatter } from 'astro/markdown';
import { markdown } from '../src/libs/markdown/markdownIt.ts';
import { DATA_ROOT } from '../src/libs/projectRoot.ts';

type Frontmatter = {
  title: string;
  category: string;
  createdAt: Date;
  public?: boolean;
};

const readArticles = async (directory: string, type: string) => {
  const root = path.join(DATA_ROOT, directory);
  const fileNames = await readdir(root);
  return Promise.all(
    fileNames.map(async (fileName) => {
      const { frontmatter, content } = parseFrontmatter(
        await readFile(path.join(root, fileName), 'utf-8')
      );
      return { ...(frontmatter as Frontmatter), body: content, type };
    })
  );
};

type CountResult = {
  words: number;
  chars: number;
  sections: number;
  wordsPerSection: number;
  charsPerSection: number;
};

const segmenterJaWork = new Intl.Segmenter('ja', { granularity: 'word' });
const segmenterJaChar = new Intl.Segmenter('ja', { granularity: 'grapheme' });

const count = (text: string): CountResult => {
  const parsed = markdown.parse(text, {});

  let words = 0;
  let chars = 0;
  let sections = 1;
  let wordsListBySections: number[] = [0];
  let charsListBySections: number[] = [0];

  let countEnable = true;
  for (const token of parsed) {
    if (token.type === 'blockquote_open') {
      countEnable = false;
    }

    if (token.type === 'blockquote_close') {
      countEnable = true;
    }

    if (token.type === 'fence') {
      continue;
    }

    if (token.type === 'heading_open' && token.level === 0) {
      sections++;
      wordsListBySections.push(0);
      charsListBySections.push(0);
    }

    const contentWords = Array.from(
      segmenterJaWork.segment(token.content)
    ).length;
    const contentChars = Array.from(
      segmenterJaChar.segment(token.content)
    ).length;

    if (countEnable) {
      words += contentWords;
      chars += contentChars;
      wordsListBySections[sections - 1] += contentWords;
      charsListBySections[sections - 1] += contentChars;
    }
  }

  return {
    words,
    chars,
    sections,
    wordsPerSection: Math.round(
      wordsListBySections.reduce((a, b) => a + b, 0) / sections
    ),
    charsPerSection: Math.round(
      charsListBySections.reduce((a, b) => a + b, 0) / sections
    ),
  };
};

const articles = [
  ...(await readArticles('_posts', 'post')).filter((post) => post.public),
  ...(await readArticles('_til', 'til')),
].toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

const tsvLines = articles.map(({ title, type, category, createdAt, body }) => {
  const { words, chars, sections, wordsPerSection, charsPerSection } =
    count(body);
  return `${title}\t${type}\t${category}\t${createdAt.toISOString()}\t${words}\t${chars}\t${sections}\t${wordsPerSection}\t${charsPerSection}`;
});

const tsvContent = `Created\tType\tCategory\tCreatedAtd\tWords\tChars\tSections\tWordsPerSection\tCharsPerSection\n${tsvLines.join('\n')}`;

console.log(tsvContent);
