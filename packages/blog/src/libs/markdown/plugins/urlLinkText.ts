import type { MarkdownIt } from 'markdown-it';
import { escapeHtml } from '@blog/libs/escapeHtml';

const URL_SCHEME = /^https?:\/\//i;

/**
 * URL をそのまま文字列にしたリンクを、スキームを省いて表示するプラグイン。
 *
 * Lighthouse の link-text 監査は、完全な URL を文字列にしたリンクを説明不足と判定する。
 */
export const urlLinkTextPlugin = (md: MarkdownIt) => {
  const defaultTextRender =
    md.renderer.rules.text ||
    function (tokens, idx) {
      return escapeHtml(tokens[idx].content);
    };

  md.renderer.rules.text = (...[tokens, idx, options, env, self]) => {
    const text = defaultTextRender(tokens, idx, options, env, self);
    const isWholeLinkText =
      tokens[idx - 1]?.type === 'link_open' &&
      tokens[idx + 1]?.type === 'link_close';

    return isWholeLinkText ? text.replace(URL_SCHEME, '') : text;
  };
};
