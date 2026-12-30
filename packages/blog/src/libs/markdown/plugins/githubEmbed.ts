import crypto from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import type { MarkdownIt, Token } from 'markdown-it';
import { DATA_ROOT } from '../../projectRoot.ts';
import { escapeHtml } from '../escapeHtml.ts';
import prism from '../prism.ts';

const TOKEN_TYPE = 'github_embed';
const PERMALINK =
  /^https:\/\/github\.com\/(?<owner>[^/]+)\/(?<repo>[^/]+)\/blob\/(?<ref>[^/]+)\/(?<path>[^#?]+)/i;
const LINE_RANGE = /#L(\d+)(?:C\d+)?(?:-L(\d+)(?:C\d+)?)?$/;

const CACHE_DIR = join(DATA_ROOT, '_caches', 'github');

type GitHubSource = {
  lines: string[];
  language: string;
  path: string;
  owner: string;
  repo: string;
};

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  cjs: 'javascript',
  cs: 'csharp',
  html: 'markup',
  js: 'javascript',
  kt: 'kotlin',
  kts: 'kotlin',
  md: 'markdown',
  mjs: 'javascript',
  mts: 'typescript',
  rb: 'ruby',
  sh: 'bash',
  svg: 'markup',
  ts: 'typescript',
  xml: 'xml-doc',
  yml: 'yaml',
};

const detectLanguage = (path: string): string => {
  const extension = extname(path).slice(1).toLowerCase();
  return LANGUAGE_BY_EXTENSION[extension] ?? extension;
};

const cacheFilePath = (permalink: string): string => {
  const hash = crypto.createHash('sha256').update(permalink).digest('hex');
  return join(CACHE_DIR, `${hash}.json`);
};

const readCache = async (
  permalink: string
): Promise<GitHubSource | undefined> => {
  try {
    return JSON.parse(
      await readFile(cacheFilePath(permalink), 'utf-8')
    ) as GitHubSource;
  } catch {
    // まだないときと、ほかの記事の変換が書き込んでいる途中のときは、取得し直す
    return undefined;
  }
};

const writeCache = async (permalink: string, source: GitHubSource) => {
  const filePath = cacheFilePath(permalink);
  try {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(source, null, 2));
  } catch (error) {
    console.warn(`[github-embed] cannot cache "${permalink}":`, error);
  }
};

const fetchSource = async (permalink: string): Promise<GitHubSource> => {
  const { owner, repo, ref, path } = permalink.match(PERMALINK)!.groups!;
  const response = await fetch(
    `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${path}`
  );
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return {
    lines: (await response.text()).split(/\r?\n/),
    language: detectLanguage(path),
    path,
    owner,
    repo,
  };
};

const loadSource = async (permalink: string): Promise<GitHubSource> => {
  const cached = await readCache(permalink);
  if (cached) {
    return cached;
  }

  const source = await fetchSource(permalink);
  await writeCache(permalink, source);
  return source;
};

const renderLink = (permalink: string) =>
  `<a href="${escapeHtml(permalink)}">${escapeHtml(permalink)}</a>`;

const renderCodeBlock = (permalink: string, source: GitHubSource) => {
  const { lines, owner, repo, path } = source;
  const range = permalink.match(LINE_RANGE);
  const start = Number(range?.[1] ?? 1);
  const end = Number(range?.[2] ?? range?.[1] ?? lines.length);

  const code = lines.slice(start - 1, end).join('\n');
  const language = source.language.toLowerCase();
  const grammar = prism.languages[language];
  const highlighted = grammar
    ? prism.highlight(code, grammar, language)
    : escapeHtml(code);

  const lineNumbers = Array.from(
    { length: end - start + 1 },
    (_, index) => `<span>${start + index}</span>`
  ).join('\n');
  const lineLabel =
    start === end ? `Line ${start}` : `Lines ${start} to ${end}`;

  return `<div class="github-code-block">
  <div class="header">
    <div class="github-logo-area"><img src="/github-mark-white.svg" alt="GitHubのMark" class="github-logo" /></div>
    <p class="link-area"><a href="${escapeHtml(permalink)}">${escapeHtml(`${owner}/${repo}/${path}`)}</a></p>
    <p class="details-area">${range ? lineLabel : ''}</p>
  </div>
  <div class="code-area">
    <div class="line-numbers"  onScroll='this.nextElementSibling.scrollTop=this.scrollTop'>${lineNumbers}</div>
    <code class="language-${grammar ? language : 'plaintext'}" onScroll='this.previousElementSibling.scrollTop=this.scrollTop'>${highlighted}</code>
  </div>
</div>`;
};

/** 段落の文字列が GitHub のパーマリンク 1 つだけなら、そのリンクの文字列の位置を返す。 */
const findSolePermalink = (children: Token[]): number | undefined => {
  const texts = children.filter(({ type }) => type === 'text');
  const index = children.indexOf(texts[0]);
  const isSoleLink =
    texts.length === 1 &&
    children[index - 1]?.type === 'link_open' &&
    children[index + 1]?.type === 'link_close';

  return isSoleLink && PERMALINK.test(texts[0].content) ? index : undefined;
};

/**
 * GitHub のパーマリンクだけの段落を、そのコードの埋め込みに置き換えるプラグイン。
 * コードの取得は非同期なので、変換の前に loadGitHubEmbeds を呼ぶ。
 */
export const githubEmbedPlugin = (md: MarkdownIt) => {
  md.core.ruler.push(TOKEN_TYPE, (state) => {
    for (const { children } of state.tokens) {
      const textIndex = findSolePermalink(children ?? []);
      if (!children || textIndex === undefined) {
        continue;
      }
      const embed = new state.Token(TOKEN_TYPE, '', 0);
      embed.content = children[textIndex].content;
      // link_open、text、link_close の 3 つを置き換える
      children.splice(textIndex - 1, 3, embed);
    }
  });

  md.renderer.rules[TOKEN_TYPE] = (tokens, index) => {
    const { content, meta } = tokens[index];
    return meta?.source
      ? renderCodeBlock(content, meta.source as GitHubSource)
      : renderLink(content);
  };
};

/** 埋め込むコードを読み込む。取得できなければ、ただのリンクとして表示する。 */
export const loadGitHubEmbeds = async (tokens: Token[]) => {
  const embeds = tokens
    .flatMap(({ children }) => children ?? [])
    .filter(({ type }) => type === TOKEN_TYPE);

  await Promise.all(
    embeds.map(async (embed) => {
      try {
        embed.meta = { source: await loadSource(embed.content) };
      } catch (error) {
        console.warn(`[github-embed] skip "${embed.content}":`, error);
      }
    })
  );
};
