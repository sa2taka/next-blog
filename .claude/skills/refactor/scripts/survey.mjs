#!/usr/bin/env node
// リファクタリングの下見。何も書き換えない。依存パッケージなし、Node 22 以上で動く。
//
//   node survey.mjs [対象パス] [--since "12 months ago"] [--top 15]
//   node survey.mjs [対象パス] --map moves.json [--depth 2]
//
// --base <リビジョン> を付けると、それより後のコミットを数えない。リファクタリングの
// 途中で測るとき、自分のコミットを「変更の実績」に混ぜないため。
//
// --map は移動案の試算。{"今のパス": "新しいパス"} をリポジトリ直下からのパスで書く。
// ファイルでもディレクトリでもよく、長く一致したものを優先する。
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const SOURCE_EXTENSIONS =
  /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|go|rs|java|kt|kts|scala|swift|cs|fs|php|dart|ex|exs|c|cc|cpp|h|hpp|m|mm)$/;
const IMPORTING_EXTENSIONS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/;
const GENERATED =
  /(?:^|\/)(?:node_modules|dist|build|out|vendor|__generated__)\/|\.(?:min|generated|gen)\.|\.d\.ts$/;
// 一括置換や整形のコミットは「一緒に変わった」証拠にならない
const MAX_FILES_PER_COMMIT = 30;
const MIN_COMMITS_TOGETHER = 3;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    since: { type: 'string', default: '12 months ago' },
    top: { type: 'string', default: '15' },
    map: { type: 'string' },
    depth: { type: 'string' },
    base: { type: 'string' },
  },
});
const top = Number(options.top);

const git = (args, cwd) =>
  execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1024 ** 3,
  });

const root = git(['rev-parse', '--show-toplevel'], process.cwd()).trim();
const target = toPosix(
  path.relative(root, path.resolve(positionals[0] ?? '.'))
);
const inTarget = (file) =>
  target === '' || file === target || file.startsWith(`${target}/`);

const allFiles = git(
  ['ls-files', '--cached', '--others', '--exclude-standard'],
  root
)
  .split('\n')
  .filter((file) => file && existsSync(path.join(root, file)));
const sourceFiles = allFiles.filter(
  (file) => SOURCE_EXTENSIONS.test(file) && !GENERATED.test(file)
);
const targetFiles = new Set(sourceFiles.filter(inTarget));
const commits = readCommits(options.since);

if (options.map) {
  reportMovePlan(JSON.parse(readFileSync(options.map, 'utf8')));
} else {
  reportScope();
  reportHotspots();
  reportCoChanges();
  reportImports();
}

// ---- 履歴 ----

/** 新しい順に読み、改名をたどって今のパスに揃えた、コミットごとの対象ファイルを返す。 */
function readCommits(since) {
  const log = git(
    [
      'log',
      `--since=${since}`,
      '--no-merges',
      '-M',
      '--name-status',
      '--format=format:%x00%H',
    ],
    root
  );
  const ownCommits = new Set(
    options.base
      ? git(['rev-list', `${options.base}..HEAD`], root).split('\n')
      : []
  );
  const currentPaths = new Map();
  const currentPath = (file) => currentPaths.get(file) ?? file;
  return log
    .split('\0')
    .slice(1)
    .map((block) => {
      const [hash, ...lines] = block.split('\n').filter(Boolean);
      const files = new Set();
      const renames = [];
      for (const line of lines) {
        const [status, before, after] = line.split('\t');
        files.add(currentPath(after ?? before));
        if (status.startsWith('R')) renames.push([before, currentPath(after)]);
      }
      for (const [before, now] of renames) currentPaths.set(before, now);
      return {
        files: [...files].filter((file) => targetFiles.has(file)),
        isBulk: files.size > MAX_FILES_PER_COMMIT,
        isOwn: ownCommits.has(hash),
      };
    })
    .filter(({ files, isOwn }) => files.length > 0 && !isOwn);
}

// ---- 報告 ----

function reportScope() {
  console.log(
    `対象: ${target || '(リポジトリ全体)'} / ソース ${targetFiles.size} ファイル / ${options.since} 以降の ${commits.length} コミット`
  );
  if (git(['rev-parse', '--is-shallow-repository'], root).trim() === 'true') {
    console.log(
      '注意: shallow clone なので履歴が途中で切れている。下の回数は実際より少ない。'
    );
  }
}

function reportHotspots() {
  const commitCounts = countCommits();
  const rows = [...targetFiles]
    .filter((file) => !isTest(file))
    .map((file) => ({
      file,
      count: commitCounts.get(file) ?? 0,
      lines: countLines(file),
    }))
    .toSorted((a, b) => b.count * b.lines - a.count * a.lines)
    .filter(({ count }) => count > 0);
  printSection(
    'よく変わって大きいファイル(変更回数 × 行数の順)',
    rows,
    ({ file, count, lines }) => `${count} 回  ${lines} 行  ${file}`
  );
}

function reportCoChanges() {
  const commitCounts = countCommits();
  const together = new Map();
  for (const { files } of commits.filter(({ isBulk }) => !isBulk)) {
    const sorted = files.toSorted();
    sorted.forEach((a, index) => {
      for (const b of sorted.slice(index + 1)) {
        if (
          path.posix.dirname(a) === path.posix.dirname(b) ||
          isTest(a) ||
          isTest(b)
        )
          continue;
        const key = `${a}\t${b}`;
        together.set(key, (together.get(key) ?? 0) + 1);
      }
    });
  }
  const rows = [...together]
    .filter(([, count]) => count >= MIN_COMMITS_TOGETHER)
    .map(([key, count]) => {
      const [a, b] = key.split('\t');
      const ratio = count / Math.min(commitCounts.get(a), commitCounts.get(b));
      return { a, b, count, ratio };
    })
    .toSorted((x, y) => y.count * y.ratio - x.count * x.ratio);
  printSection(
    '別のディレクトリにあるのに一緒に変わる組',
    rows,
    ({ a, b, count, ratio }) =>
      `${count} 回(少ない側の ${Math.round(ratio * 100)}%)  ${a}  <->  ${b}`
  );
}

function reportImports() {
  const edges = readAllImports();
  if (edges.size === 0) {
    console.log(
      '\n## import\n  JS/TS 系のファイルがないので調べていない。言語ごとの道具は references/tools.md を見る。'
    );
    return;
  }
  const valueGraph = new Map(
    [...edges].map(([file, imports]) => [
      file,
      imports.filter(({ typeOnly }) => !typeOnly).map(({ to }) => to),
    ])
  );
  const fullGraph = new Map(
    [...edges].map(([file, imports]) => [file, imports.map(({ to }) => to)])
  );

  const valueCycles = findCycles(valueGraph);
  const inValueCycle = new Set(valueCycles.flat());
  const typeCycles = findCycles(fullGraph).filter(
    (cycle) => !cycle.every((file) => inValueCycle.has(file))
  );
  printSection(
    '循環参照',
    [
      ...valueCycles.map((cycle) => ({ cycle })),
      ...typeCycles.map((cycle) => ({ cycle, note: '(型だけの辺を含む)' })),
    ],
    ({ cycle, note = '' }) => `${[...cycle, cycle[0]].join(' -> ')}${note}`
  );

  printDirectoryCycles(edges, (file) => file);

  const importers = new Map();
  for (const [from, tos] of fullGraph) {
    if (isTest(from)) continue;
    for (const to of tos) importers.set(to, (importers.get(to) ?? 0) + 1);
  }
  printSection(
    '多くのファイルから使われている',
    [...importers].filter(([, count]) => count >= 3).toSorted(byCount),
    ([file, count]) => `${count} ファイルから  ${file}`
  );
  printSection(
    '多くのファイルを使っている',
    [...fullGraph]
      .map(([file, tos]) => [file, tos.length])
      .filter(([file, count]) => count >= 5 && !isTest(file))
      .toSorted(byCount),
    ([file, count]) => `${count} ファイルを  ${file}`
  );
}

/** 過去のコミットを移動後の構成で数え直し、1 コミットが触るディレクトリの数を比べる。 */
function reportMovePlan(moves) {
  const rules = Object.entries(moves)
    .map(([from, to]) => [trimSlash(from), trimSlash(to)])
    .toSorted(([a], [b]) => b.length - a.length);
  const moved = (file) => {
    const rule = rules.find(
      ([from]) => file === from || file.startsWith(`${from}/`)
    );
    if (!rule) return file;
    const [from, to] = rule;
    return to + file.slice(from.length);
  };
  const unused = rules.filter(
    ([from]) =>
      !allFiles.some((file) => file === from || file.startsWith(`${from}/`))
  );
  printSection('どのファイルにも一致しない移動元', unused, ([from]) => from);
  const byDestination = Map.groupBy(allFiles, moved);
  printSection(
    '移動先がぶつかるファイル',
    [...byDestination].filter(([, from]) => from.length > 1),
    ([to, from]) => `${from.join(', ')} -> ${to}`
  );

  const samples = commits
    .filter(({ files, isBulk }) => files.length >= 2 && !isBulk)
    .map(({ files }) => files);
  console.log(
    `\n## 移動案の試算(2 ファイル以上を変えた ${samples.length} コミットで比較)`
  );
  for (const { label, place } of [
    { label: '今', place: (file) => file },
    { label: '移動後', place: moved },
  ]) {
    const directoriesOf = (list) =>
      Map.groupBy(list, (file) => directoryUnit(place(file)));
    const average =
      samples.reduce((sum, list) => sum + directoriesOf(list).size, 0) /
      (samples.length || 1);
    const all = directoriesOf([...targetFiles]);
    const largest = Math.max(
      0,
      ...[...all.values()].map(({ length }) => length)
    );
    console.log(
      `  ${label}: 1 コミットが触るディレクトリは平均 ${average.toFixed(2)} 個 / ディレクトリ ${all.size} 個、最大 ${largest} ファイル`
    );
  }
  console.log(
    '  1 か所に詰め込めば平均は必ず下がる。最大ファイル数と合わせて読む。'
  );
  printDirectoryCycles(readAllImports(), moved);
}

/**
 * ファイルに循環がなくても、ディレクトリでまとめると循環することがある。
 * 親子どうしは 1 つのまとまりの中の話なので数えない。
 */
function printDirectoryCycles(edges, place) {
  const graph = new Map();
  for (const [from, imports] of edges) {
    if (isTest(from)) continue;
    const unit = directoryUnit(place(from));
    const destinations = imports.map(({ to }) => directoryUnit(place(to)));
    const others = destinations.filter(
      (destination) => !isSameOrNested(destination, unit)
    );
    graph.set(unit, [...new Set([...(graph.get(unit) ?? []), ...others])]);
  }
  printSection('ディレクトリどうしの循環', findCycles(graph), (cycle) =>
    [...cycle, cycle[0]].join(' -> ')
  );
}

// ---- import の解析 ----

function readAllImports() {
  const files = [...targetFiles].filter((file) =>
    IMPORTING_EXTENSIONS.test(file)
  );
  return new Map(files.map((file) => [file, readImports(file)]));
}

function readImports(file) {
  const code = readFileSync(path.join(root, file), 'utf8').replace(
    /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm,
    ''
  );
  const pattern =
    /\b(?:import|export)\s+(type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?['"]([^'"]+)['"]|\b(?:import|require)\(\s*['"]([^'"]+)['"]/g;
  const typeOnlyByPath = new Map();
  for (const [, type, from, dynamic] of code.matchAll(pattern)) {
    const to = resolveImport(file, from ?? dynamic);
    if (to && to !== file)
      typeOnlyByPath.set(to, Boolean(type) && (typeOnlyByPath.get(to) ?? true));
  }
  return [...typeOnlyByPath].map(([to, typeOnly]) => ({ to, typeOnly }));
}

function resolveImport(from, specifier) {
  const bases = specifier.startsWith('.')
    ? [path.posix.join(path.posix.dirname(from), specifier)]
    : resolveAlias(from, specifier);
  for (const base of bases) {
    const stem = base.replace(/\.([cm]?)jsx?$/, '');
    const candidates = [
      base,
      ...[base, stem].flatMap((name) =>
        ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'].map(
          (extension) => name + extension
        )
      ),
      ...['ts', 'tsx', 'js', 'jsx', 'mjs'].map(
        (extension) => `${base}/index.${extension}`
      ),
    ];
    const found = candidates.find((candidate) => targetFiles.has(candidate));
    if (found) return found;
  }
  return undefined;
}

function resolveAlias(from, specifier) {
  const { directory, paths } = findPathAliases(path.posix.dirname(from));
  return Object.entries(paths).flatMap(([pattern, destinations]) => {
    const [prefix, suffix] = pattern.split('*');
    const matches =
      suffix === undefined
        ? specifier === pattern
        : specifier.startsWith(prefix) && specifier.endsWith(suffix);
    if (!matches) return [];
    const middle =
      suffix === undefined
        ? ''
        : specifier.slice(prefix.length, specifier.length - suffix.length);
    return destinations.map((destination) =>
      path.posix.join(directory, destination.replace('*', middle))
    );
  });
}

/** いちばん近い tsconfig / jsconfig の paths。extends はたどらない。 */
function findPathAliases(directory) {
  findPathAliases.cache ??= new Map();
  const { cache } = findPathAliases;
  if (!cache.has(directory)) cache.set(directory, load());
  return cache.get(directory);

  function load() {
    for (const name of ['tsconfig.json', 'jsconfig.json']) {
      const file = path.join(root, directory, name);
      if (!existsSync(file)) continue;
      const { baseUrl = '.', paths } =
        parseJsonc(readFileSync(file, 'utf8')).compilerOptions ?? {};
      if (paths)
        return { directory: path.posix.join(directory, baseUrl), paths };
    }
    return directory === '.'
      ? { directory, paths: {} }
      : findPathAliases(path.posix.dirname(directory));
  }
}

function parseJsonc(text) {
  const withoutComments = text.replace(
    /("(?:\\.|[^"\\])*")|\/\/.*|\/\*[\s\S]*?\*\//g,
    (_, string) => string ?? ''
  );
  try {
    return JSON.parse(withoutComments.replace(/,(\s*[}\]])/g, '$1'));
  } catch {
    return {};
  }
}

// ---- 循環の検出 ----

/** まだ報告していないファイル(ディレクトリ)を通る、最短の循環を 1 つずつ返す。 */
function findCycles(graph) {
  const reported = new Set();
  const cycles = [];
  for (const start of graph.keys()) {
    if (reported.has(start)) continue;
    const cycle = shortestCycle(graph, start);
    if (!cycle) continue;
    cycles.push(cycle);
    for (const file of cycle) reported.add(file);
  }
  return cycles;
}

function shortestCycle(graph, start) {
  const previous = new Map();
  const queue = [start];
  for (const file of queue) {
    for (const next of graph.get(file) ?? []) {
      if (next === start) return trace(file);
      if (previous.has(next)) continue;
      previous.set(next, file);
      queue.push(next);
    }
  }
  return undefined;

  function trace(last) {
    const files = [];
    for (let file = last; file !== start; file = previous.get(file))
      files.unshift(file);
    return [start, ...files];
  }
}

// ---- 小さな道具 ----

function countCommits() {
  const counts = new Map();
  for (const file of commits.flatMap(({ files }) => files))
    counts.set(file, (counts.get(file) ?? 0) + 1);
  return counts;
}

function directoryUnit(file) {
  const directory = path.posix.dirname(file);
  if (!options.depth) return directory;
  return directory
    .split('/')
    .slice(0, (target ? target.split('/').length : 0) + Number(options.depth))
    .join('/');
}

function isSameOrNested(a, b) {
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
}

function printSection(title, rows, format) {
  console.log(`\n## ${title}`);
  if (rows.length === 0) console.log('  なし');
  for (const row of rows.slice(0, top)) console.log(`  ${format(row)}`);
  if (rows.length > top)
    console.log(`  ほか ${rows.length - top} 件(--top で増やせる)`);
}

function countLines(file) {
  const absolute = path.join(root, file);
  return statSync(absolute).isFile()
    ? readFileSync(absolute, 'utf8').trimEnd().split('\n').length
    : 0;
}

function isTest(file) {
  return /(?:^|\/)(?:__tests__|tests?|spec)\/|[._-](?:test|spec)\.[^/]+$|(?:^|\/)test_[^/]+\.py$/.test(
    file
  );
}

function byCount([, a], [, b]) {
  return b - a;
}

function toPosix(file) {
  return file.split(path.sep).join('/');
}

function trimSlash(file) {
  return file.replace(/^\.\//, '').replace(/\/$/, '');
}
