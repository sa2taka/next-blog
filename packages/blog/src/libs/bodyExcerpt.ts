import { convert } from 'html-to-text';

const EXCERPT_LENGTH = 200;

/**
 * 記事本文の HTML の先頭を、タグを除いた 1 行の文章として返す。
 */
export const bodyExcerpt = (html: string): string => {
  const text = convert(html, {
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
