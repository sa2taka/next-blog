import type { MarkdownHeading } from 'astro';
import type { MarkdownIt, Token } from 'markdown-it';

const HEADING_TAG = /^h([1-6])$/;

const toHeadingId = (inline: Token) => inline.content.replaceAll('`', '');

const toPlainText = (inline: Token) =>
  (inline.children ?? [])
    .filter(({ type }) => type === 'text' || type === 'code_inline')
    .map(({ content }) => content)
    .join('');

/**
 * 見出しのレベルを 1 つ下げ、見出しの文字列を id にするプラグイン。
 *
 * h1 は記事のタイトルだけに使うので、Markdown の # は h2 にする。
 */
export const headingPlugin = (md: MarkdownIt) => {
  md.core.ruler.push('article_heading', ({ tokens }) => {
    tokens.forEach((token, index) => {
      if (token.type !== 'heading_open' && token.type !== 'heading_close') {
        return;
      }
      token.tag = token.tag.replace(
        HEADING_TAG,
        (_, level: string) => `h${Math.min(Number(level) + 1, 6)}`
      );
      if (token.type === 'heading_open') {
        token.attrSet('id', toHeadingId(tokens[index + 1]));
      }
    });
  });
};

/** 目次に使う見出しを、本文に出てくる順に返す。 */
export const collectHeadings = (tokens: Token[]): MarkdownHeading[] =>
  tokens.flatMap((token, index) =>
    token.type === 'heading_open'
      ? {
          depth: Number(token.tag.match(HEADING_TAG)?.[1]),
          slug: toHeadingId(tokens[index + 1]),
          text: toPlainText(tokens[index + 1]),
        }
      : []
  );
