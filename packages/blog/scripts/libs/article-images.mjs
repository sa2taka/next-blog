import MarkdownIt from 'markdown-it';
import imsize from 'markdown-it-imsize';

const parser = new MarkdownIt({ html: true }).use(imsize);

const LOCAL_IMAGE_PATH = /^\.\.\/_images\/(.+)$/;
// build-public-image.mjs が公開する拡張子
const PUBLISHED_EXTENSION = /\.(gif|png|jpg)$/;
const WINDOWS_UNSAFE_CHARACTER = /[<>:"|?*\\]/;

/** build-public-image.mjs が書き出す WebP のファイル名 */
export const toWebpFileName = (fileName) =>
  fileName.replace(/\.[^.]+$/, '.webp');

/** 本文では URL として書かれているので、実際のファイル名に戻す */
const toLocalFileName = (src) => {
  const encodedName = src.match(LOCAL_IMAGE_PATH)?.[1];
  return encodedName && decodeURIComponent(encodedName).normalize();
};

/**
 * 記事の Markdown で使われている画像を、書かれている順に返す。
 * _data/_images の画像には、そのファイル名を fileName に入れる。
 * @param {string} body
 * @returns {{ src: string; alt: string; fileName?: string }[]}
 */
export const collectArticleImages = (body) =>
  parser
    .parse(body, {})
    .flatMap((token) => token.children ?? [])
    .filter((token) => token.type === 'image')
    .map((token) => {
      const src = token.attrGet('src') ?? '';
      return {
        src,
        alt: parser.renderer.renderInlineAsText(token.children ?? [], {}, {}),
        fileName: toLocalFileName(src),
      };
    });

/**
 * そのままでは正しく公開されない、または読者に伝わらない画像の問題点を返す。
 * @param {{ src: string; alt: string; fileName?: string }} image
 * @param {string[]} existingFileNames _data/_images にあるファイル名
 * @returns {string[]}
 */
export const findImageProblems = ({ alt, fileName }, existingFileNames) => {
  const problems = [];
  if (!alt.trim()) {
    problems.push('代替テキストがない');
  }
  if (!fileName) {
    problems.push('_data/_images の外にあり、圧縮も WebP への変換もされない');
    return problems;
  }

  if (!existingFileNames.includes(fileName)) {
    problems.push('_data/_images にファイルがない');
  }
  if (!PUBLISHED_EXTENSION.test(fileName)) {
    problems.push('拡張子が .png / .jpg / .gif ではないので公開されない');
  }
  if (WINDOWS_UNSAFE_CHARACTER.test(fileName)) {
    problems.push('Windows で使えない文字がファイル名にある');
  }
  const conflicting = existingFileNames.filter(
    (name) =>
      name !== fileName && toWebpFileName(name) === toWebpFileName(fileName)
  );
  if (conflicting.length > 0) {
    problems.push(`${conflicting.join(', ')} と WebP のファイル名が重なる`);
  }
  return problems;
};
