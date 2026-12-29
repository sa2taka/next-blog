import { execFile } from 'child_process';
import gifsicle from 'gifsicle';
import sharp from 'sharp';

// markdown.css の .post-body img と image.ts の MAX_DISPLAY_* に揃える
const DISPLAY_LIMIT = { width: 800, height: 640 };
const HIGH_DENSITY_LIMIT = {
  width: DISPLAY_LIMIT.width * 2,
  height: DISPLAY_LIMIT.height * 2,
};

const MAX_GIF_BYTES = 200 * 1024 * 1024;

const runGifsicle = (gif, args) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      gifsicle,
      args,
      { encoding: 'buffer', maxBuffer: MAX_GIF_BYTES },
      (error, stdout) => (error ? reject(error) : resolve(stdout))
    );
    child.stdin.end(gif);
  });

/**
 * GIF は WebP にすると画面録画で数倍に膨らむので、GIF のまま縮める。
 * 高解像度の画面でも文字が読めることを確かめたうえで、表示サイズまで落としている。
 */
const optimizeGif = (gif) =>
  runGifsicle(gif, [
    '-O3',
    '--lossy=80',
    '--no-warnings',
    '--resize-fit',
    `${DISPLAY_LIMIT.width}x${DISPLAY_LIMIT.height}`,
  ]);

const encoders = {
  jpeg: (image) => image.jpeg({ quality: 90, mozjpeg: true }),
  png: (image) => image.png({ compressionLevel: 9 }),
};

const exceedsHighDensity = ({ width, height }) =>
  width > HIGH_DENSITY_LIMIT.width || height > HIGH_DENSITY_LIMIT.height;

/** 撮影場所などが入りうるメタデータを持つか */
const hasEmbeddedMetadata = ({ exif, xmp, iptc }) =>
  Boolean(exif ?? xmp ?? iptc);

/**
 * 記事に載せる画像を、表示に必要な大きさまで縮める。直すところがなければ undefined を返す。
 * PNG と JPEG に埋め込まれた撮影場所などのメタデータは、公開リポジトリに残さないよう取り除く。
 * @param {Buffer} image
 * @returns {Promise<Buffer | undefined>}
 */
export const optimizeImage = async (image) => {
  const metadata = await sharp(image).metadata();

  if (metadata.format === 'gif') {
    return optimizeGif(image);
  }

  const encode = encoders[metadata.format];
  if (!encode) {
    return undefined;
  }
  if (!exceedsHighDensity(metadata) && !hasEmbeddedMetadata(metadata)) {
    return undefined;
  }

  const shrunk = sharp(image)
    .autoOrient()
    .resize({ ...HIGH_DENSITY_LIMIT, fit: 'inside', withoutEnlargement: true });
  return encode(shrunk).toBuffer();
};

/**
 * @param {Buffer} image
 * @returns {Promise<string>} 1600x900 のような表記
 */
export const describeSize = async (image) => {
  const { width, height } = await sharp(image).metadata();
  return `${width}x${height}`;
};

/**
 * @param {Buffer} image
 * @returns {Promise<boolean>}
 */
export const containsMetadata = async (image) =>
  hasEmbeddedMetadata(await sharp(image).metadata());
