/**
 * Vite config. Two small HTML plugins:
 *  - landingHtml: pre-renders the Tajik texts into index.html (no empty page before JS, good for SEO)
 *    and expands every `data-clip` / `data-scrub` placeholder into its media layers from the media
 *    manifest, so the runtime never has to import the manifest.
 *  - preloadDisplayFont (build only): preloads the hashed Onest woff2 files the hero needs.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import compression from 'vite-plugin-compression';

type Dict = { [key: string]: string | Dict };

interface LoopClip {
  kind: 'loop';
  poster: string;
  poster640: string;
  placeholder: string;
}
interface ScrubClip {
  kind: 'scrub';
  frames: number;
  fps: number;
  pattern: Record<'640' | '1280', string>;
  poster: string;
  poster640: string;
  placeholder: string;
}
interface Manifest {
  clips: Record<string, LoopClip | ScrubClip>;
}

const root = fileURLToPath(new URL('.', import.meta.url));
const manifestPath = `${root}src/generated/media.manifest.json`;
const dictPath = `${root}src/i18n/tg.json`;

const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, '&quot;');

function lookup(dict: Dict, key: string): string {
  let node: string | Dict | undefined = dict;
  for (const part of key.split('.')) node = typeof node === 'object' ? node[part] : undefined;
  if (typeof node !== 'string') throw new Error(`[landing-html] missing i18n key "${key}"`);
  return node;
}

function attr(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

function setAttr(tag: string, name: string, value: string): string {
  const pattern = new RegExp(`(\\s${name}=")[^"]*(")`);
  if (pattern.test(tag)) return tag.replace(pattern, `$1${escapeAttr(value)}$2`);
  return tag.replace(/\s*(\/?)>$/, ` ${name}="${escapeAttr(value)}"$1>`);
}

function renderI18n(html: string, dict: Dict): string {
  // <el data-i18n="key"></el>  →  text
  html = html.replace(
    /(<([a-z][a-z0-9]*)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>)\s*(<\/\2\s*>)/gi,
    (_m, open: string, _tag: string, key: string, close: string) =>
      open + escapeText(lookup(dict, key)) + close,
  );
  // data-i18n-attr="name:key|name:key"
  html = html.replace(
    /<[a-z][a-z0-9]*\b[^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/gi,
    (tag: string, spec: string) => {
      for (const pair of spec.split('|')) {
        const [name, key] = pair.split(':');
        if (name && key) tag = setAttr(tag, name, lookup(dict, key));
      }
      return tag;
    },
  );
  // data-i18n-list: "A · B" → links (same markup as renderList in src/i18n/i18n.ts)
  html = html.replace(
    /(<([a-z][a-z0-9]*)\b[^>]*\sdata-i18n-list="([^"]+)"[^>]*>)\s*(<\/\2\s*>)/gi,
    (_m, open: string, _tag: string, key: string, close: string) => {
      const targets = (attr(open, 'data-targets') ?? '').split(',');
      const links = lookup(dict, key)
        .split(' · ')
        .map((label, i) => `<a href="#${targets[i] ?? ''}">${escapeText(label)}</a>`)
        .join('<span aria-hidden="true">·</span>');
      return open + links + close;
    },
  );
  return html;
}

function posterImages(clip: LoopClip | ScrubClip, sizes: string, priority: boolean): string {
  const loading = priority ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"';
  return (
    `<img class="media__ph" src="${clip.placeholder}" alt="" aria-hidden="true" width="32" height="18">` +
    `<img class="media__poster" src="${clip.poster}" srcset="${clip.poster640} 640w, ${clip.poster} 1280w" ` +
    `sizes="${escapeAttr(sizes)}" alt="" aria-hidden="true" width="1280" height="720" decoding="async" ${loading}>`
  );
}

function renderMedia(html: string, manifest: Manifest): string {
  const clipOf = (id: string) => {
    const clip = manifest.clips[id];
    if (!clip)
      throw new Error(`[landing-html] clip "${id}" is not in the media manifest — run npm run media`);
    return clip;
  };

  html = html.replace(/<div\b[^>]*\sdata-clip="([^"]+)"[^>]*>\s*<\/div>/g, (tag: string, id: string) => {
    const open = tag.slice(0, tag.indexOf('>') + 1);
    const clip = clipOf(id);
    const priority = attr(open, 'data-priority') === 'high';
    const sizes = attr(open, 'data-sizes') ?? '100vw';
    const video =
      `<video class="media__video" muted playsinline loop disablepictureinpicture disableremoteplayback ` +
      `preload="${priority ? 'auto' : 'none'}"${priority ? ' autoplay' : ''} aria-hidden="true" tabindex="-1"></video>`;
    return `${open}${posterImages(clip, sizes, priority)}${video}</div>`;
  });

  html = html.replace(/<div\b[^>]*\sdata-scrub="([^"]+)"[^>]*>\s*<\/div>/g, (tag: string, id: string) => {
    let open = tag.slice(0, tag.indexOf('>') + 1);
    const clip = clipOf(id);
    if (clip.kind !== 'scrub') throw new Error(`[landing-html] "${id}" is not a scrub clip`);
    open = setAttr(open, 'data-frames', String(clip.frames));
    open = setAttr(open, 'data-fps', String(clip.fps));
    open = setAttr(open, 'data-pattern', clip.pattern['1280'].replace('/1280/', '/{size}/'));
    return `${open}${posterImages(clip, '100vw', false)}<canvas class="scrub__canvas" aria-hidden="true"></canvas></div>`;
  });
  return html;
}

function landingHtml(): Plugin {
  return {
    name: 'landing-html',
    configureServer(server) {
      // re-render when the texts or the manifest change
      server.watcher.add([manifestPath, dictPath]);
      server.watcher.on('change', (file) => {
        if (file === manifestPath || file === dictPath) server.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!existsSync(manifestPath)) {
          throw new Error('[landing-html] src/generated/media.manifest.json is missing — run npm run media');
        }
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Manifest;
        const dict = JSON.parse(readFileSync(dictPath, 'utf8')) as Dict;
        html = renderMedia(renderI18n(html, dict), manifest);

        const hero = Object.values(manifest.clips).find((clip) => 'hero' in clip && clip.hero);
        const preload = hero
          ? `<link rel="preload" as="image" href="${hero.poster}" imagesrcset="${hero.poster640} 640w, ${hero.poster} 1280w" imagesizes="100vw" fetchpriority="high">`
          : '';
        return html.replace('<!--landing:preload-->', preload);
      },
    },
  };
}

/** Preload the Onest subsets used by the first screen (latin for DUSHANBE, cyrillic for the copy). */
function preloadDisplayFont(): Plugin {
  return {
    name: 'preload-display-font',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((file) =>
          /onest-(latin|cyrillic)-wght-normal-[^/]+\.woff2$/.test(file),
        );
        return files.map((file) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${file}`, crossorigin: '' },
          injectTo: 'head' as const,
        }));
      },
    },
  };
}

export default defineConfig({
  plugins: [
    landingHtml(),
    preloadDisplayFont(),
    compression({
      algorithm: 'brotliCompress',
      ext: '.br',
      threshold: 1024,
      filter: /\.(js|mjs|json|css|html|svg)$/i,
    }),
  ],
  build: {
    target: 'es2022',
    cssTarget: ['chrome111', 'safari16.4', 'firefox115'],
    assetsInlineLimit: 0,
    reportCompressedSize: false,
  },
  server: {
    watch: { ignored: ['**/media-src/**', '**/media-tmp/**', '**/media-check/**'] },
  },
});
