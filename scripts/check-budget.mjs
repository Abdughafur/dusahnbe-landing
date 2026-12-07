#!/usr/bin/env node
/**
 * First-load budget check (runs after `vite build`).
 * Counts what a desktop visitor downloads before the first scroll:
 *   index.html + the JS/CSS it references + the Onest/Inter woff2 subsets for Tajik and Latin
 *   + the hero poster + the larger of the two hero 1280 videos.
 * Uncompressed sizes, so the result is an upper bound. Fails the build above the budget.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const manifest = JSON.parse(
  readFileSync(new URL('../src/generated/media.manifest.json', import.meta.url), 'utf8'),
);
const budget = manifest.budgets?.firstLoadBytes ?? 4_000_000;

const size = (file) => (existsSync(file) ? statSync(file).size : 0);
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const rows = [['index.html', size(join(dist, 'index.html'))]];

// JS + CSS referenced by the page
for (const [, path] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)) {
  rows.push([path, size(join(dist, path))]);
}

// the fonts the first screen actually uses (unicode-range picks latin + cyrillic + cyrillic-ext)
const css = rows
  .filter(([path]) => path.endsWith('.css'))
  .map(([path]) => readFileSync(join(dist, path), 'utf8'))
  .join('\n');
const fonts = new Set(
  [
    ...css.matchAll(
      /\/(assets\/(?:onest|inter)-(?:latin|cyrillic|cyrillic-ext)-wght-normal-[^)"']+\.woff2)/g,
    ),
  ].map((m) => m[1]),
);
for (const path of fonts) rows.push([path, size(join(dist, path))]);

// hero media
const hero = Object.entries(manifest.clips).find(([, clip]) => clip.hero);
if (hero) {
  const [id, clip] = hero;
  rows.push([clip.poster.slice(1), size(join(dist, clip.poster))]);
  const videos = [clip.sources['1280'].webm, clip.sources['1280'].mp4].map((src) => [
    src.slice(1),
    size(join(dist, src)),
  ]);
  rows.push(videos.sort((a, b) => b[1] - a[1])[0] ?? [`media/${id}`, 0]);
}

const total = rows.reduce((sum, [, bytes]) => sum + bytes, 0);
const kb = (bytes) => `${(bytes / 1024).toFixed(1).padStart(8)} KB`;
console.log('\nFirst load (uncompressed, desktop):');
for (const [path, bytes] of rows) console.log(`${kb(bytes)}  ${path}`);
console.log(`${kb(total)}  total  (budget ${(budget / 1e6).toFixed(1)} MB)`);

if (total > budget) {
  console.error(
    `✗ first load is ${(total / 1e6).toFixed(2)} MB, over the ${(budget / 1e6).toFixed(1)} MB budget`,
  );
  process.exit(1);
}
console.log('✓ first-load budget met\n');
