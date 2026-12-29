import { readFileSync } from 'fs';
import sizeOf from 'image-size';
import { DATA_ROOT } from '@blog/libs/projectRoot';
import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import { join } from 'path';
import fetchSync from 'sync-fetch';

/**
 * 特定のルールの画像をwebpとともにpictureタグに変換するプラグイン。
 */
export const webpConvertPlugin = (md: MarkdownIt) => {
  const imgRender =
    md.renderer.rules.image ||
    function (tokens, idx, options, _, self) {
      return self.renderToken(tokens, idx, options);
    };
  md.renderer.rules.image = (...[tokens, idx, options, env, self]) => {
    const origin = tokens[idx];
    const originSrc = tokens[idx].attrs?.filter(
      (elm) => elm[0] === 'src'
    )[0]?.[1];
    if (!originSrc) {
      return imgRender(tokens, idx, options, env, self);
    }

    const m = originSrc.match(/^\.\.\/_images\/.+$/gi);
    if (!m) {
      return imgRender(tokens, idx, options, env, self);
    }

    const imgSrc = originSrc.replace('../_images/', '/images/');
    const webpSrc = imgSrc.replace(/\.[^.]+$/, '.webp');
    origin.attrs &&
      (origin.attrs = origin.attrs
        ?.filter((elm) => elm[0] !== 'src')
        .concat([['src', imgSrc]]));
    const imgTag = imgRender(tokens, idx, options, env, self);
    // NOTE: markdown-it-imsize fills img width and height.
    const width = imgTag.match(/width="(\d+)"/)?.[1];
    const height = imgTag.match(/height="(\d+)"/)?.[1];

    const webpTag =
      width && height
        ? `<source srcset="${webpSrc}" type="image/webp" width="${width}" height="${height}"/>`
        : `<source srcset="${webpSrc}" type="image/webp"/>`;
    return `<picture>${webpTag}${imgTag}</picture>`;
  };
};

/**
 * srcがローカルなら _data/_imagesから、そうではない場合はfetchして、画像バイト列を取得する。
 * webpConvertPluginの後でuseすること。
 */
const fetchImageBuffer = (src: string): Uint8Array => {
  if (src.startsWith('../_images')) {
    const fileName = decodeURIComponent(
      src.replace('../_images/', '').normalize()
    );
    const path = join(DATA_ROOT, '_images', fileName);
    return readFileSync(path);
  } else {
    return new Uint8Array(fetchSync(src).arrayBuffer());
  }
};

/**
 * 画像のサイズを返す。取得できない場合(ローカルに存在しない等)はundefined。
 */
const measureImage = (src: string) => {
  try {
    return sizeOf(Buffer.from(fetchImageBuffer(src)));
  } catch (e) {
    console.warn(`[image-size] skip "${src}": ${(e as Error).message}`);
    return undefined;
  }
};

// markdown.css の .post-body img の max-width / max-height と揃える
const MAX_DISPLAY_WIDTH = 800;
const MAX_DISPLAY_HEIGHT = 640;

/**
 * 縦横比を保ったまま表示上限に収めたサイズを返す。
 * 読み込み前からブラウザが正しい高さを確保できるよう、属性には実際の表示サイズを書く。
 */
const toDisplaySize = ({
  width,
  height,
}: {
  width: number;
  height: number;
}) => {
  const scale = Math.min(
    1,
    MAX_DISPLAY_WIDTH / width,
    MAX_DISPLAY_HEIGHT / height
  );
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
};

/**
 * 記事で指定されたサイズ、なければ画像を実測したサイズから、表示サイズを決める。
 */
const resolveDisplaySize = (image: Token) => {
  const width = Number(image.attrGet('width'));
  const height = Number(image.attrGet('height'));
  const size =
    width && height
      ? { width, height }
      : measureImage(image.attrGet('src') as string);

  return size && toDisplaySize(size);
};

/**
 * 画像系のタグにwidthとheightを追加するプラグイン。
 */
export const imageSizeRenderPlugin = (md: MarkdownIt) => {
  const defaultRender =
    md.renderer.rules.image ||
    function (tokens, idx, options, _, self) {
      return self.renderToken(tokens, idx, options);
    };

  md.renderer.rules.image = (...[tokens, idx, options, env, self]) => {
    const size = resolveDisplaySize(tokens[idx]);
    if (size) {
      tokens[idx].attrSet('width', size.width.toString());
      tokens[idx].attrSet('height', size.height.toString());
      tokens[idx].attrSet('loading', 'lazy');
    }
    return defaultRender(tokens, idx, options, env, self);
  };
};
