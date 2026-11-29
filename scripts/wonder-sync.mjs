#!/usr/bin/env node
/**
 * Wonder Origins layer sync.
 *
 * Reads wonder/layers.json and writes one Data Library manifest per layer to
 * src/library/entries/<id>.json, keeps the import lines in
 * src/library/catalog.js in file-name order, and gives each new switchable
 * entry the next share token in src/library/ledger.json (append-only).
 *
 *   npm run wonder:sync           write
 *   npm run wonder:sync -- --check  fail if anything is out of date
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const registry = JSON.parse(read('wonder/layers.json'));
const problems = [];
const writes = [];

function manifestFor(layer) {
  const { file, ...rest } = layer;
  const entry = {
    id: rest.id,
    kind: rest.kind,
    family: rest.family,
    title: rest.title,
    provider: rest.provider,
    description: rest.description,
    ...(rest.icon ? { icon: rest.icon } : {}),
    maintainer: rest.maintainer ?? registry.maintainer,
    coverage: rest.coverage,
    source:
      rest.kind === 'dataset' && file
        ? {
            format: 'geojson',
            url: new URL(file, registry.rawBase).href,
            fetch: 'browser-direct',
            cacheSeconds: 3600,
            ...(rest.source ?? {}),
          }
        : rest.source,
    ...(rest.display ? { display: rest.display } : {}),
    ...(rest.imagery ? { imagery: rest.imagery } : {}),
    licence: rest.licence,
    attribution: rest.attribution,
    status: 'community',
    reviewed: rest.reviewed ?? registry.reviewed,
  };
  if (
    rest.kind === 'dataset' &&
    file &&
    !fs.existsSync(path.join(ROOT, 'wonder', file))
  )
    problems.push(`${rest.id}: wonder/${file} is missing`);
  return entry;
}

const camel = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

// 1. Entry files.
for (const layer of registry.layers) {
  if (!/^wonder-[a-z0-9-]{1,41}$/.test(layer.id))
    problems.push(`${layer.id}: Wonder ids start with "wonder-"`);
  const target = `src/library/entries/${layer.id}.json`;
  const text = JSON.stringify(manifestFor(layer), null, 2) + '\n';
  const current = fs.existsSync(path.join(ROOT, target)) ? read(target) : null;
  if (current !== text) writes.push([target, text]);
}

// 2. Catalog imports, kept in file-name order.
let catalog = read('src/library/catalog.js');
const importRe =
  /^import (\w+) from '\.\/entries\/([a-z0-9-]+)\.json' with \{ type: 'json' \};$/gm;
const imports = new Map(
  [...catalog.matchAll(importRe)].map((m) => [m[2], m[1]]),
);
for (const layer of registry.layers)
  if (!imports.has(layer.id)) imports.set(layer.id, camel(layer.id));
const ids = [...imports.keys()].sort();
const importBlock = ids
  .map(
    (id) =>
      `import ${imports.get(id)} from './entries/${id}.json' with { type: 'json' };`,
  )
  .join('\n');
const firstImport = catalog.search(importRe);
importRe.lastIndex = 0;
const all = [...catalog.matchAll(importRe)];
const last = all[all.length - 1];
const end = last.index + last[0].length;
let next = catalog.slice(0, firstImport) + importBlock + catalog.slice(end);
next = next.replace(
  /export const LIBRARY_MANIFESTS = Object\.freeze\(\[\n([\s\S]*?)\n\]\);/,
  () =>
    `export const LIBRARY_MANIFESTS = Object.freeze([\n${ids
      .map((id) => `  ${imports.get(id)},`)
      .join('\n')}\n]);`,
);
if (next !== catalog) writes.push(['src/library/catalog.js', next]);

// 3. Ledger tokens (append-only).
const ledgerText = read('src/library/ledger.json');
const ledger = JSON.parse(ledgerText);
let changed = false;
for (const layer of registry.layers) {
  if (!['dataset', 'tiles'].includes(layer.kind)) continue;
  if (ledger.some(([id]) => id === layer.id)) continue;
  const used = ledger.map(([, t]) => Number.parseInt(t, 36));
  const token = (Math.max(-1, ...used) + 1).toString(36).padStart(2, '0');
  ledger.push([layer.id, token]);
  changed = true;
}
if (changed) {
  const body = ledger
    .map((row) => `  ${JSON.stringify(row).replace(',', ', ')}`)
    .join(',\n');
  writes.push(['src/library/ledger.json', `[\n${body}\n]\n`]);
}

// 4. Package boundaries: a group that owns the catalog's entries owns new ones.
const boundariesPath = 'scripts/package-boundaries.json';
const boundariesText = read(boundariesPath);
const boundaries = JSON.parse(boundariesText);
let boundariesChanged = false;
for (const group of Object.values(boundaries)) {
  if (!group || !Array.isArray(group.modules)) continue;
  if (!group.modules.includes('src/library/catalog.js')) continue;
  for (const layer of registry.layers) {
    const module = `src/library/entries/${layer.id}.json`;
    if (!group.modules.includes(module)) {
      group.modules.push(module);
      boundariesChanged = true;
    }
  }
}
if (boundariesChanged)
  writes.push([boundariesPath, JSON.stringify(boundaries, null, 2) + '\n']);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
if (check) {
  if (writes.length) {
    console.error(
      `Wonder layers out of date: ${writes.map(([p]) => p).join(', ')}. Run npm run wonder:sync.`,
    );
    process.exit(1);
  }
  console.log(`Wonder layers in sync: ${registry.layers.length} layers.`);
} else {
  for (const [p, text] of writes) fs.writeFileSync(path.join(ROOT, p), text);
  // Keep the boundaries file in the repo's formatting and DATA_SOURCES.md in step.
  execFileSync(
    process.execPath,
    ['node_modules/prettier/bin/prettier.cjs', '--write', boundariesPath],
    { cwd: ROOT, stdio: 'ignore' },
  );
  execFileSync(process.execPath, ['scripts/library.mjs', 'docs'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  console.log(
    `Wonder sync: ${writes.length} file(s) written for ${registry.layers.length} layers.`,
  );
}
