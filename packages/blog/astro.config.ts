import { copyFile } from 'node:fs/promises';
import sitemap from '@astrojs/sitemap';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import { BASE_URL } from './src/libs/const.ts';
import { markdownItProcessor } from './src/libs/markdown/processor.ts';

const isListingPage = (page: string) =>
  /^\/category\/|\/page\/\d+\/$/.test(new URL(page).pathname);

/**
 * robots.txt とフィードテストが参照する /sitemap.xml を、
 * @astrojs/sitemap が出力する sitemap-index.xml の複製として用意する。
 */
const sitemapIndexAlias = (): AstroIntegration => ({
  name: 'sitemap-index-alias',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      await copyFile(
        new URL('sitemap-index.xml', dir),
        new URL('sitemap.xml', dir)
      );
    },
  },
});

export default defineConfig({
  site: BASE_URL,
  outDir: './out',
  trailingSlash: 'always',
  // 書いたとおりの詳細度のままスコープを付け、親から渡したクラスで子の見た目を上書きできるようにする
  scopedStyleStrategy: 'where',
  build: {
    // CSS は全体でも圧縮後 5KB 未満なので、描画を止める往復をなくすことを優先する
    inlineStylesheets: 'always',
  },
  prefetch: { prefetchAll: true },
  markdown: {
    processor: markdownItProcessor(),
  },
  image: {
    service: { entrypoint: './src/libs/imageService.ts' },
    layout: 'constrained',
  },
  integrations: [
    sitemap({
      changefreq: 'monthly',
      filter: (page) => !isListingPage(page),
    }),
    sitemapIndexAlias(),
  ],
});
