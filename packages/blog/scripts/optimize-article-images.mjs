#!/usr/bin/env node

import fs from 'fs';
import os from 'os';
import path from 'path';

import {
  collectArticleImages,
  findImageProblems,
  toWebpFileName,
} from './libs/article-images.mjs';
import { convertImage } from './libs/convert-image.mjs';
import {
  containsMetadata,
  describeSize,
  optimizeImage,
} from './libs/optimize-image.mjs';

const DATA_ROOT = path.join(import.meta.dirname, '../../../_data');
const IMAGE_ROOT = path.join(DATA_ROOT, '_images');
const PUBLISHED_ROOT = path.join(import.meta.dirname, '../public/images');

// これより効果が小さいときは、画質を落としてまで置き換えない
const MIN_REDUCTION_RATIO = 0.1;

const findArticlePath = (slug) =>
  ['_posts', '_til']
    .map((directory) => path.join(DATA_ROOT, directory, `${slug}.md`))
    .find((articlePath) => fs.existsSync(articlePath));

const toKB = (bytes) => `${Math.round(bytes / 1024)}KB`;

/** 多くのブラウザが実際に読み込む WebP のサイズ */
const measurePublishedBytes = async (image) =>
  (await convertImage(image)).webpImage.length;

const planImage = async (fileName) => {
  const original = fs.readFileSync(path.join(IMAGE_ROOT, fileName));
  const originalBytes = await measurePublishedBytes(original);
  const unchanged = { fileName, note: `変更なし ${toKB(originalBytes)}` };

  const optimized = await optimizeImage(original);
  if (!optimized) {
    return unchanged;
  }

  const optimizedBytes = await measurePublishedBytes(optimized);
  const removesMetadata = await containsMetadata(original);
  const isMuchSmaller =
    optimizedBytes <= originalBytes * (1 - MIN_REDUCTION_RATIO);
  if (!removesMetadata && !isMuchSmaller) {
    return unchanged;
  }

  const [before, after] = await Promise.all(
    [original, optimized].map(describeSize)
  );
  const reason = removesMetadata ? '(メタデータを削除)' : '';
  return {
    fileName,
    note: `${before} ${toKB(originalBytes)} → ${after} ${toKB(optimizedBytes)}${reason}`,
    original,
    optimized,
  };
};

const replaceImage = ({ fileName, original, optimized }, backupRoot) => {
  fs.writeFileSync(path.join(backupRoot, fileName), original);
  fs.writeFileSync(path.join(IMAGE_ROOT, fileName), optimized);

  // build-public-image.mjs は生成済みの画像を作り直さない
  for (const published of [fileName, toWebpFileName(fileName)]) {
    fs.rmSync(path.join(PUBLISHED_ROOT, published), { force: true });
  }
};

const args = process.argv.slice(2);
const shouldWrite = args.includes('--write');
const slug = args.find((arg) => !arg.startsWith('--'));
const articlePath = slug && findArticlePath(slug);
if (!articlePath) {
  console.error(
    slug
      ? `記事が見つからない: ${slug}`
      : '使い方: yarn optimize-images <記事の slug> [--write]'
  );
  process.exit(1);
}

const images = collectArticleImages(fs.readFileSync(articlePath, 'utf-8'));
const existingFileNames = fs
  .readdirSync(IMAGE_ROOT)
  .map((name) => name.normalize());

const problems = images.flatMap((image) =>
  findImageProblems(image, existingFileNames).map(
    (problem) => `${image.fileName ?? image.src}: ${problem}`
  )
);

const existingImages = [
  ...new Set(images.map(({ fileName }) => fileName)),
].filter((fileName) => existingFileNames.includes(fileName));
const plans = [];
for (const fileName of existingImages) {
  const plan = await planImage(fileName);
  console.log(`${plan.fileName}: ${plan.note}`);
  plans.push(plan);
}

const replacements = plans.filter(({ optimized }) => optimized);
if (shouldWrite && replacements.length > 0) {
  const backupRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'article-images-'));
  replacements.forEach((plan) => replaceImage(plan, backupRoot));
  console.log(
    `\n${replacements.length} 枚を置き換えた。元の画像: ${backupRoot}`
  );
} else if (replacements.length > 0) {
  console.log(
    `\n${replacements.length} 枚を置き換えられる。--write を付けると置き換える`
  );
}

if (problems.length > 0) {
  console.error(`\n直す必要があるもの:\n${problems.join('\n')}`);
  process.exit(1);
}
