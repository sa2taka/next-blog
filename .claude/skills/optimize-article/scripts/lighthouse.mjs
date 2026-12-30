#!/usr/bin/env node
// ビルド済みの packages/blog/out を配信し、記事を Lighthouse のモバイルとデスクトップで測る。
// 使い方: node .claude/skills/optimize-article/scripts/lighthouse.mjs <記事の slug>

import { execSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const REPOSITORY_ROOT = path.join(import.meta.dirname, '../../../..');
const OUT_ROOT = path.join(REPOSITORY_ROOT, 'packages/blog/out');
const CATEGORIES = 'performance,accessibility,best-practices,seo';
const FORM_FACTOR_OPTIONS = { mobile: '', desktop: '--preset=desktop' };

const findFreePort = async () => {
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  return port;
};

const startServer = async () => {
  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serve = path.join(REPOSITORY_ROOT, 'node_modules/serve/build/main.js');
  const server = spawn(process.execPath, [serve, OUT_ROOT, '-l', `${port}`], {
    stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 50; attempt++) {
    const isReady = await fetch(baseUrl).then(
      ({ ok }) => ok,
      () => false
    );
    if (isReady) {
      return { server, baseUrl };
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  server.kill();
  throw new Error('packages/blog/out を配信できない');
};

const measure = (url, formFactorOption, workDirectory) => {
  const reportPath = path.join(workDirectory, 'report.json');
  fs.rmSync(reportPath, { force: true });
  try {
    execSync(
      [
        `npx --yes lighthouse@13 ${url}`,
        `--only-categories=${CATEGORIES} ${formFactorOption}`,
        `--output=json --output-path="${reportPath}"`,
        '--chrome-flags="--headless=new" --quiet',
      ].join(' '),
      { stdio: ['ignore', 'ignore', 'pipe'] }
    );
  } catch (error) {
    // Windows では、レポートを書いた後の一時フォルダの削除に失敗して異常終了することがある
    if (!fs.existsSync(reportPath)) {
      throw error;
    }
  }
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf-8'));
  if (report.runtimeError) {
    const { code, message } = report.runtimeError;
    throw new Error(`測定できない(${code}): ${message}`);
  }
  return report;
};

/** 100 点に届かなかった項目について、減点の原因になった監査を返す */
const findFailedAudits = ({ categories, audits }) =>
  Object.values(categories)
    .filter(({ score }) => score < 1)
    .flatMap(({ id: categoryId, auditRefs }) =>
      auditRefs
        .filter(({ weight }) => weight > 0)
        .map(({ id }) => ({ categoryId, ...audits[id] }))
        .filter(({ score }) => score !== null && score < 1)
    );

const describeFailedAudit = ({
  categoryId,
  id,
  title,
  displayValue = '',
  details,
}) => {
  const places = (details?.items ?? [])
    .map(
      ({ node, url, description, issueType }) =>
        node?.selector ?? url ?? description ?? issueType
    )
    .filter(Boolean)
    .slice(0, 5);
  return [
    `  [${categoryId}] ${id}: ${title} ${displayValue}`,
    ...places.map((place) => `      ${place}`),
  ].join('\n');
};

const slug = process.argv[2];
const pagePath = ['post', 'til']
  .map((section) => `/${section}/${slug}/`)
  .find((candidate) =>
    fs.existsSync(path.join(OUT_ROOT, candidate, 'index.html'))
  );
if (!pagePath) {
  console.error(
    slug
      ? `ビルド結果にない記事: ${slug}(下書きは yarn build --mode development でビルドする)`
      : '記事の slug を指定する'
  );
  process.exit(1);
}

const workDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'lighthouse-'));
const { server, baseUrl } = await startServer();
try {
  for (const [formFactor, option] of Object.entries(FORM_FACTOR_OPTIONS)) {
    const report = measure(`${baseUrl}${pagePath}`, option, workDirectory);
    const scores = Object.values(report.categories)
      .map(({ id, score }) => `${id} ${Math.round(score * 100)}`)
      .join(' / ');
    console.log(`${formFactor}: ${scores}`);
    findFailedAudits(report).forEach((audit) =>
      console.log(describeFailedAudit(audit))
    );
  }
} finally {
  server.kill();
  fs.rmSync(workDirectory, { recursive: true, force: true });
}
