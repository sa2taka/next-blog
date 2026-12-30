import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageMetadata, inferRemoteSize } from 'astro/assets/utils';
import type { Token } from 'markdown-it';

type Size = { width: number; height: number };

/** 記事の画像を表示する大きさの上限。markdown.css の .post-body img と揃える。 */
export const DISPLAY_LIMIT: Size = { width: 800, height: 640 };

const WEBP_QUALITY = 70;

const COMMON_WIDTHS = [640, 1200];

const RELATIVE_PATH = /^\.{1,2}\//;

/** 縦横比を保ったまま、表示の上限に収める。 */
const toDisplaySize = ({ width, height }: Size): Size => {
  const scale = Math.min(
    1,
    DISPLAY_LIMIT.width / width,
    DISPLAY_LIMIT.height / height
  );
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
};

/** ![alt](src =幅x高さ) で指定された大きさ */
const findSpecifiedSize = (image: Token): Size | undefined => {
  const width = Number(image.attrGet('width'));
  const height = Number(image.attrGet('height'));
  return width && height ? { width, height } : undefined;
};

const measureLocalImage = async (src: string, articleUrl: URL) =>
  imageMetadata(
    await readFile(resolve(dirname(fileURLToPath(articleUrl)), src)),
    src
  );

const measureRemoteImage = async (src: string) => {
  try {
    return await inferRemoteSize(src);
  } catch (error) {
    console.warn(`[image-size] skip "${src}":`, error);
    return undefined;
  }
};

/** 指定された幅を、画像の縦横比のまま使う。比の違う大きさを Astro に渡すと、画像の端が切り落とされる。 */
const fitSpecifiedWidth = (specified: Size, original: Size): Size => ({
  width: specified.width,
  height: (specified.width * original.height) / original.width,
});

/** ブラウザに選ばせる画像の幅。高解像度の画面向けに、表示の 2 倍か、それに足りなければ元の幅まで用意する。 */
const toCandidateWidths = (displayWidth: number, originalWidth: number) =>
  [
    ...new Set([
      ...COMMON_WIDTHS,
      displayWidth,
      Math.min(displayWidth * 2, originalWidth),
    ]),
  ]
    .filter((width) => width <= originalWidth)
    .toSorted((a, b) => a - b);

/**
 * 記事と同じリポジトリにある画像を、Astro の画像最適化に渡す。
 * __ASTRO_IMAGE_ 属性は、ページを描画するときに Astro が src や srcset に置き換える。
 */
const prepareLocalImage = async (
  image: Token,
  src: string,
  articleUrl: URL
) => {
  const original = await measureLocalImage(src, articleUrl);
  const specified = findSpecifiedSize(image);
  const size = specified ? fitSpecifiedWidth(specified, original) : original;
  const displaySize = toDisplaySize(size);
  const options = {
    src,
    ...displaySize,
    widths: toCandidateWidths(displaySize.width, original.width),
    quality: WEBP_QUALITY,
  };
  const replacedByAstro = new Set(['src', 'width', 'height']);

  image.attrs = [
    ['__ASTRO_IMAGE_', JSON.stringify(options)],
    ...(image.attrs ?? []).filter(([name]) => !replacedByAstro.has(name)),
  ];
};

/** 読み込む前から正しい高さを確保できるように、表示する大きさを書く。 */
const prepareRemoteImage = async (image: Token, src: string) => {
  const size = findSpecifiedSize(image) ?? (await measureRemoteImage(src));
  if (!size) {
    return;
  }
  const { width, height } = toDisplaySize(size);
  image.attrSet('width', String(width));
  image.attrSet('height', String(height));
  image.attrSet('loading', 'lazy');
};

/**
 * 本文の画像の表示サイズを決める。
 * @returns Astro に最適化させる画像の、記事からの相対パス
 */
export const prepareImages = async (
  tokens: Token[],
  articleUrl: URL | undefined
): Promise<string[]> => {
  const images = tokens
    .flatMap(({ children }) => children ?? [])
    .filter(({ type }) => type === 'image')
    .map((image) => ({
      image,
      src: String(image.attrGet('src') ?? ''),
    }));

  const localImagePaths = await Promise.all(
    images.map(async ({ image, src }) => {
      if (!articleUrl || !RELATIVE_PATH.test(src)) {
        await prepareRemoteImage(image, src);
        return [];
      }
      // markdown-it が URL として符号化しているので、ファイル名に戻す
      const path = decodeURIComponent(src).normalize();
      await prepareLocalImage(image, path, articleUrl);
      return [path];
    })
  );
  return [...new Set(localImagePaths.flat())];
};
