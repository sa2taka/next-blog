import type { MarkdownIt } from 'markdown-it';
import { escapeHtml } from '@blog/libs/escapeHtml';

const YOUTUBE_IFRAME_TAG =
  /<iframe\b[^>]*\ssrc="https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]+)[^>]*>/g;
const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';

const previewDocument = (videoId: string) => `<style>
body { margin: 0; }
a { display: grid; place-items: center; height: 100vh; background: #000; }
img { grid-area: 1 / 1; width: min(100vw, 100vh * 16 / 9); aspect-ratio: 16 / 9; object-fit: cover; }
svg { grid-area: 1 / 1; z-index: 1; width: 68px; }
</style>
<a href="${PLAYER_ORIGIN}/embed/${videoId}?autoplay=1" aria-label="動画を再生">
<img src="https://i.ytimg.com/vi/${videoId}/hqdefault.jpg" alt="">
<svg viewBox="0 0 68 48" aria-hidden="true"><rect width="68" height="48" rx="12" fill="#f00"/><path d="M27 14v20l18-10z" fill="#fff"/></svg>
</a>`;

/**
 * allow の許可先をプレイヤーの origin に固定する。
 * 省略時の許可先は srcdoc の文書(親ページの origin)なので、遷移後のプレイヤーでは自動再生などが使えない。
 */
const allowPlayerOrigin = (iframeTag: string) =>
  iframeTag.replace(/\sallow="([^"]*)"/, (_, allow: string) => {
    const features = allow
      .split(';')
      .map((feature) => feature.trim())
      .filter(Boolean);
    return ` allow="${features.map((feature) => `${feature} ${PLAYER_ORIGIN}`).join('; ')}"`;
  });

/**
 * YouTube の埋め込みを、サムネイルを押すまでプレイヤーを読み込まない形に変えるプラグイン。
 *
 * プレイヤーは再生前から第三者 Cookie を書き込み、数百 KB の JS を読み込む。
 * srcdoc 内のリンクは同じ iframe の中で遷移するので、JS なしで置き換えられる。
 */
export const youtubePreviewPlugin = (md: MarkdownIt) => {
  const defaultHtmlBlockRender =
    md.renderer.rules.html_block ||
    function (tokens, idx) {
      return tokens[idx].content;
    };

  md.renderer.rules.html_block = (...args) =>
    defaultHtmlBlockRender(...args).replace(
      YOUTUBE_IFRAME_TAG,
      (iframeTag, videoId: string) =>
        allowPlayerOrigin(iframeTag).replace(
          /^<iframe/,
          `<iframe srcdoc="${escapeHtml(previewDocument(videoId))}"`
        )
    );
};
