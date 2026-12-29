import { convert } from 'html-to-text';
import { markdown } from '@blog/libs/markdown';

const EXCERPT_LENGTH = 200;

/**
 * 記事本文の先頭を、Markdown や HTML の記法を除いた 1 行の文章として返す。
 */
export const bodyExcerpt = (body: string): string => {
  const text = convert(markdown.render(body), {
    wordwrap: false,
    selectors: [
      { selector: 'a', options: { ignoreHref: true } },
      { selector: 'img', format: 'skip' },
      ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((selector) => ({
        selector,
        options: { uppercase: false },
      })),
    ],
  })
    .replace(/\s+/g, ' ')
    .trim();

  return text.length > EXCERPT_LENGTH
    ? `${text.slice(0, EXCERPT_LENGTH)}...`
    : text;
};
