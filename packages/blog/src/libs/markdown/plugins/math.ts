// @ts-expect-error
import mathSyntax from '@iktakahiro/markdown-it-katex';
import { renderToString } from 'katex';
import type { MarkdownIt } from 'markdown-it';

/**
 * $…$ と $$…$$ で書いた数式を KaTeX の HTML に変換するプラグイン。
 *
 * KaTeX の HTML と CSS は、同じ版でないと表示が崩れる。
 * mathSyntax が同梱する katex は古いので、記法の解釈だけを任せ、
 * 描画には BaseLayout.astro が CSS を読み込むのと同じ katex を使う。
 */
export const mathPlugin = (md: MarkdownIt) => {
  md.use(mathSyntax);

  md.renderer.rules.math_inline = (tokens, idx) =>
    renderToString(tokens[idx].content);

  md.renderer.rules.math_block = (tokens, idx) =>
    `<p class="katex-block">${renderToString(tokens[idx].content, { displayMode: true })}</p>\n`;
};
