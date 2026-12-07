#!/usr/bin/env node
/**
 * Media pipeline: media.config.json -> public/media/*, src/generated/media.manifest.json, media-check/*.jpg
 *
 * Usage:
 *   node scripts/prepare-media.mjs            # build what changed
 *   node scripts/prepare-media.mjs --force    # rebuild everything
 *   node scripts/prepare-media.mjs --only=hero-sunset,night-city
 *
 * Needs ffmpeg + ffprobe on PATH (libx264, libvpx-vp9). WebP is written with sharp,
 * because many ffmpeg builds ship without libwebp.
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fss from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = path.join(ROOT, 'media.config.json');
const OUT_DIR = path.join(ROOT, 'public', 'media');
const CHECK_DIR = path.join(ROOT, 'media-check');
const TMP_DIR = path.join(ROOT, 'media-tmp');
const MANIFEST_PATH = path.join(ROOT, 'src', 'generated', 'media.manifest.json');
const CACHE_PATH = path.join(TMP_DIR, 'cache.json');

const PIPELINE_VERSION = 4; // bump to invalidate every cached clip
const FPS = 30;
const XFADE = 0.5;
const SCRUB_FPS = 12;

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const ONLY = (args.find((a) => a.startsWith('--only=')) ?? '')
  .replace('--only=', '')
  .split(',')
  .filter(Boolean);

const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
const { budgets } = config;

// ---------------------------------------------------------------- helpers

function run(cmd, argv) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) =>
      code === 0
        ? resolve(out)
        : reject(new Error(`${cmd} exited ${code}\n${argv.join(' ')}\n${err.slice(-2000)}`)),
    );
  });
}

const ffmpeg = (argv) => run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv]);

async function probeDuration(file) {
  const out = await run('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    file,
  ]);
  return Math.round(parseFloat(out) * 1000) / 1000;
}

const size = (file) => fss.statSync(file).size;
const mb = (bytes) => `${(bytes / 1e6).toFixed(2)} MB`;
const rel = (p) => path.relative(ROOT, p);

async function pool(items, limit, worker) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await worker(queue.shift());
  });
  await Promise.all(runners);
}

function clipHash(clip) {
  return crypto
    .createHash('sha1')
    .update(JSON.stringify({ clip, preset: config.cropPresets[clip.crop], budgets, PIPELINE_VERSION }))
    .digest('hex')
    .slice(0, 12);
}

/** Crop + scale chain that removes the watermark area (see brief §0). */
function baseFilter(clip, width = 1280) {
  const preset = config.cropPresets[clip.crop];
  if (!preset) throw new Error(`Unknown crop preset "${clip.crop}" for ${clip.id}`);
  const height = Math.round((width * 9) / 16 / 2) * 2;
  const chain = [preset, `scale=${width}:${height}:flags=lanczos`];
  // the rotated sources are enlarged 1.43x: a light unsharp keeps them from looking mushy
  if (clip.crop === 'rotated' && width >= 1280) chain.push('unsharp=5:5:0.4');
  chain.push(`fps=${FPS}`, 'setsar=1', 'format=yuv420p');
  return chain.join(',');
}

// ---------------------------------------------------------------- stage 1: master

/** Near-lossless 1280 master with crop, scale and the loop treatment applied. */
async function makeMaster(clip, file) {
  const dur = clip.out - clip.in;
  const base = baseFilter(clip, 1280);
  let graph;
  if (clip.kind === 'scrub') {
    graph = `[0:v]${base}[v]`;
  } else if (clip.loop === 'boomerang') {
    graph =
      `[0:v]${base},split=2[a][b];` +
      `[b]reverse,trim=start_frame=1,setpts=PTS-STARTPTS[r];` +
      `[a][r]concat=n=2:v=1:a=0,trim=end_frame=${Math.round(dur * FPS) * 2 - 2}[v]`;
  } else {
    // seamless crossfade loop: out(t) = clip(t + F); the last F seconds dissolve clip-end into clip-start,
    // so the final frame is clip(F - 1/fps) and the first frame is clip(F)
    const offset = (dur - 2 * XFADE - 1 / FPS).toFixed(3);
    graph =
      `[0:v]${base},split=2[a][b];` +
      `[a]trim=start=${XFADE},setpts=PTS-STARTPTS[a1];` +
      `[b]trim=end=${XFADE},setpts=PTS-STARTPTS[b1];` +
      `[a1][b1]xfade=transition=fade:duration=${XFADE}:offset=${offset}[v]`;
  }
  await ffmpeg([
    '-ss',
    String(clip.in),
    '-t',
    String(dur),
    '-i',
    path.join(ROOT, config.sources[clip.source]),
    '-filter_complex',
    graph,
    '-map',
    '[v]',
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '8',
    '-pix_fmt',
    'yuv420p',
    file,
  ]);
}

// ---------------------------------------------------------------- stage 2: encodes

/**
 * Encode with the brief's CRF. If that exceeds the budget (dense foliage, city lights), keep the CRF
 * but cap the bitrate at what the budget allows (capped CRF / constrained quality), tightening the cap
 * until the file fits. Quality only drops in the scenes that need it, instead of across the whole clip.
 */
async function encodeWithinBudget({ master, out, width, codec, crf, budget, duration, maxSteps = 4 }) {
  const vf = `scale=${width}:-2:flags=lanczos,format=yuv420p`;
  let capKbps = null;
  for (let step = 0; step <= maxSteps; step++) {
    const codecArgs =
      codec === 'h264'
        ? [
            '-c:v',
            'libx264',
            '-preset',
            'slow',
            '-crf',
            String(crf),
            '-profile:v',
            'high',
            '-movflags',
            '+faststart',
            ...(capKbps ? ['-maxrate', `${capKbps}k`, '-bufsize', `${capKbps * 2}k`] : []),
          ]
        : [
            '-c:v',
            'libvpx-vp9',
            '-crf',
            String(crf),
            '-b:v',
            capKbps ? `${capKbps}k` : '0',
            '-row-mt',
            '1',
            '-deadline',
            'good',
            '-cpu-used',
            '2',
          ];
    await ffmpeg([
      '-i',
      master,
      '-vf',
      vf,
      '-r',
      String(FPS),
      '-an',
      '-pix_fmt',
      'yuv420p',
      ...codecArgs,
      out,
    ]);
    const bytes = size(out);
    if (bytes <= budget) return { bytes, crf, capKbps, ok: true };
    // bits the budget allows per second, with headroom for container overhead; tighten on each miss
    const allowed = Math.floor(((budget * 8) / duration / 1000) * 0.92);
    capKbps = capKbps ? Math.floor(capKbps * Math.min(0.9, budget / bytes)) : allowed;
  }
  return { bytes: size(out), crf, capKbps, ok: false };
}

async function stillFrom(master, atSeconds = 0) {
  const tmp = path.join(os.tmpdir(), `still-${crypto.randomUUID()}.png`);
  await ffmpeg(['-ss', String(atSeconds), '-i', master, '-frames:v', '1', tmp]);
  const buf = await fs.readFile(tmp);
  await fs.rm(tmp, { force: true });
  return buf;
}

async function writePosters(clip, png) {
  const poster = path.join(OUT_DIR, `${clip.id}-poster.webp`);
  const poster640 = path.join(OUT_DIR, `${clip.id}-poster-640.webp`);
  await sharp(png).webp({ quality: 70 }).toFile(poster);
  await sharp(png).resize(640).webp({ quality: 70 }).toFile(poster640);
  const tiny = await sharp(png).resize(32).blur(0.8).webp({ quality: 40 }).toBuffer();
  return {
    poster: `/media/${path.basename(poster)}`,
    poster640: `/media/${path.basename(poster640)}`,
    placeholder: `data:image/webp;base64,${tiny.toString('base64')}`,
    posterBytes: size(poster),
    poster640Bytes: size(poster640),
  };
}

/** Grid of frames (6 per row) for the visual watermark / rotation / crossfade check. */
async function contactSheet(input, out, { fps = 2, frameCount = 0, scrubFps = SCRUB_FPS } = {}) {
  const cols = 6;
  const isPattern = input.includes('%03d');
  const sampleFps = isPattern ? 3 : fps;
  const frames = isPattern
    ? Math.ceil((frameCount / scrubFps) * sampleFps)
    : Math.ceil((await probeDuration(input)) * fps);
  const rows = Math.max(1, Math.ceil(frames / cols));
  const inputArgs = isPattern ? ['-framerate', String(scrubFps), '-i', input] : ['-i', input];
  await ffmpeg([
    ...inputArgs,
    '-vf',
    `fps=${sampleFps},scale=320:180,tile=${cols}x${rows}:padding=4:margin=4:color=0x202020`,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    out,
  ]);
}

// ---------------------------------------------------------------- per-clip processing

async function processLoop(clip, master, report) {
  const isHero = Boolean(clip.hero);
  const big = isHero ? budgets.heroBytes : budgets.loop1280Bytes;
  const small = budgets.loop640Bytes;
  const files = {
    mp4: path.join(OUT_DIR, `${clip.id}-1280.mp4`),
    webm: path.join(OUT_DIR, `${clip.id}-1280.webm`),
    mp4s: path.join(OUT_DIR, `${clip.id}-640.mp4`),
    webms: path.join(OUT_DIR, `${clip.id}-640.webm`),
  };
  const duration = await probeDuration(master);
  const [mp4, webm, mp4s, webms] = await Promise.all([
    encodeWithinBudget({
      master,
      out: files.mp4,
      width: 1280,
      codec: 'h264',
      crf: 26,
      budget: big,
      duration,
    }),
    encodeWithinBudget({
      master,
      out: files.webm,
      width: 1280,
      codec: 'vp9',
      crf: 34,
      budget: big,
      duration,
    }),
    encodeWithinBudget({
      master,
      out: files.mp4s,
      width: 640,
      codec: 'h264',
      crf: 28,
      budget: small,
      duration,
    }),
    encodeWithinBudget({
      master,
      out: files.webms,
      width: 640,
      codec: 'vp9',
      crf: 36,
      budget: small,
      duration,
    }),
  ]);
  for (const [name, r, budget] of [
    ['1280.mp4', mp4, big],
    ['1280.webm', webm, big],
    ['640.mp4', mp4s, small],
    ['640.webm', webms, small],
  ]) {
    if (!r.ok) report.failures.push(`${clip.id}-${name}: ${mb(r.bytes)} > budget ${mb(budget)}`);
  }
  const posters = await writePosters(clip, await stillFrom(master, 0));
  await contactSheet(files.mp4, path.join(CHECK_DIR, `${clip.id}.jpg`));
  return {
    kind: 'loop',
    hero: isHero,
    duration: await probeDuration(files.mp4),
    width: 1280,
    height: 720,
    sources: {
      1280: { webm: `/media/${clip.id}-1280.webm`, mp4: `/media/${clip.id}-1280.mp4` },
      640: { webm: `/media/${clip.id}-640.webm`, mp4: `/media/${clip.id}-640.mp4` },
    },
    ...posters,
    bytes: { '1280.mp4': mp4.bytes, '1280.webm': webm.bytes, '640.mp4': mp4s.bytes, '640.webm': webms.bytes },
    capKbps: {
      '1280.mp4': mp4.capKbps,
      '1280.webm': webm.capKbps,
      '640.mp4': mp4s.capKbps,
      '640.webm': webms.capKbps,
    },
  };
}

async function writeFrameSet(pngDir, outDir, width, quality) {
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });
  const pngs = fss
    .readdirSync(pngDir)
    .filter((f) => f.endsWith('.png'))
    .sort();
  let total = 0;
  await pool(pngs, 8, async (f) => {
    const out = path.join(outDir, f.replace('.png', '.webp'));
    const img = sharp(path.join(pngDir, f));
    await (width === 1280 ? img : img.resize(width)).webp({ quality, effort: 5 }).toFile(out);
    total += size(out);
  });
  return { count: pngs.length, bytes: total };
}

async function processScrub(clip, master, report) {
  const pngDir = path.join(TMP_DIR, `${clip.id}-png`);
  await fs.rm(pngDir, { recursive: true, force: true });
  await fs.mkdir(pngDir, { recursive: true });
  const scrubFps = clip.scrubFps ?? SCRUB_FPS;
  await ffmpeg(['-i', master, '-vf', `fps=${scrubFps}`, path.join(pngDir, 'frame-%03d.png')]);

  const dir1280 = path.join(OUT_DIR, clip.id, '1280');
  const dir640 = path.join(OUT_DIR, clip.id, '640');
  let quality = 65;
  let set1280 = await writeFrameSet(pngDir, dir1280, 1280, quality);
  while (set1280.bytes > budgets.scrubSetBytes && quality > 50) {
    quality -= 5;
    set1280 = await writeFrameSet(pngDir, dir1280, 1280, quality);
  }
  if (set1280.bytes > budgets.scrubSetBytes)
    report.failures.push(
      `${clip.id} 1280 frames: ${mb(set1280.bytes)} > budget ${mb(budgets.scrubSetBytes)}`,
    );
  const set640 = await writeFrameSet(pngDir, dir640, 640, quality);
  if (set640.bytes > budgets.scrubSetBytes)
    report.failures.push(`${clip.id} 640 frames: ${mb(set640.bytes)} > budget ${mb(budgets.scrubSetBytes)}`);

  const frames = { count: set1280.count, fps: scrubFps, width: 1280, height: 720, quality };
  await fs.writeFile(path.join(OUT_DIR, clip.id, 'frames.json'), JSON.stringify(frames, null, 2));
  const posters = await writePosters(clip, await fs.readFile(path.join(pngDir, 'frame-001.png')));
  await contactSheet(path.join(pngDir, 'frame-%03d.png'), path.join(CHECK_DIR, `${clip.id}.jpg`), {
    frameCount: set1280.count,
    scrubFps,
  });
  await fs.rm(pngDir, { recursive: true, force: true });
  return {
    kind: 'scrub',
    duration: Math.round((set1280.count / scrubFps) * 1000) / 1000,
    width: 1280,
    height: 720,
    frames: set1280.count,
    fps: scrubFps,
    pattern: { 1280: `/media/${clip.id}/1280/frame-{n}.webp`, 640: `/media/${clip.id}/640/frame-{n}.webp` },
    ...posters,
    bytes: { 1280: set1280.bytes, 640: set640.bytes },
    quality,
  };
}

function checkBudgets(clip, e, rep) {
  if (e.kind === 'scrub') {
    for (const [k, v] of Object.entries(e.bytes))
      if (v > budgets.scrubSetBytes)
        rep.failures.push(`${clip.id} ${k} frames: ${mb(v)} > ${mb(budgets.scrubSetBytes)}`);
    return;
  }
  const big = clip.hero ? budgets.heroBytes : budgets.loop1280Bytes;
  for (const [k, v] of Object.entries(e.bytes)) {
    const budget = k.startsWith('640') ? budgets.loop640Bytes : big;
    if (v > budget) rep.failures.push(`${clip.id}-${k}: ${mb(v)} > ${mb(budget)}`);
  }
}

const summary = (e) =>
  Object.entries(e.bytes)
    .map(([k, v]) => `${k} ${mb(v)}`)
    .join(' · ');

// ---------------------------------------------------------------- main

await Promise.all(
  [OUT_DIR, CHECK_DIR, TMP_DIR, path.dirname(MANIFEST_PATH)].map((d) => fs.mkdir(d, { recursive: true })),
);

for (const [key, src] of Object.entries(config.sources)) {
  if (!fss.existsSync(path.join(ROOT, src))) throw new Error(`Source ${key} missing: ${src}`);
}
const ids = new Set();
for (const clip of config.clips) {
  if (ids.has(clip.id)) throw new Error(`Duplicate clip id ${clip.id}`);
  ids.add(clip.id);
  if (!(clip.out > clip.in)) throw new Error(`${clip.id}: out must be > in`);
}

const cache = fss.existsSync(CACHE_PATH) ? JSON.parse(fss.readFileSync(CACHE_PATH, 'utf8')) : {};
const prev = fss.existsSync(MANIFEST_PATH)
  ? JSON.parse(fss.readFileSync(MANIFEST_PATH, 'utf8'))
  : { clips: {} };
const manifest = { generatedAt: new Date().toISOString(), clips: {} };
const report = { failures: [], built: [], skipped: [] };

const t0 = Date.now();
await pool(config.clips, 2, async (clip) => {
  const hash = clipHash(clip);
  const wanted = ONLY.length ? ONLY.includes(clip.id) : true;
  const fresh = cache[clip.id] === hash;
  if (!wanted || (!FORCE && fresh && prev.clips[clip.id])) {
    if (prev.clips[clip.id]) {
      manifest.clips[clip.id] = prev.clips[clip.id];
      checkBudgets(clip, manifest.clips[clip.id], report);
    }
    report.skipped.push(clip.id);
    return;
  }
  const started = Date.now();
  const master = path.join(TMP_DIR, `${clip.id}-master.mp4`);
  await makeMaster(clip, master);
  const entry =
    clip.kind === 'scrub'
      ? await processScrub(clip, master, report)
      : await processLoop(clip, master, report);
  await fs.rm(master, { force: true });
  manifest.clips[clip.id] = entry;
  cache[clip.id] = hash;
  report.built.push(clip.id);
  console.log(`✓ ${clip.id.padEnd(18)} ${((Date.now() - started) / 1000).toFixed(1)}s  ${summary(entry)}`);
});

// keep config order in the manifest
manifest.clips = Object.fromEntries(
  config.clips.filter((c) => manifest.clips[c.id]).map((c) => [c.id, manifest.clips[c.id]]),
);
manifest.budgets = budgets;
await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
await fs.writeFile(CACHE_PATH, JSON.stringify(cache, null, 2));

// every published video must be silent: fail if any file carries an audio stream
const videoFiles = (await fs.readdir(OUT_DIR)).filter((f) => /\.(mp4|webm)$/.test(f));
await pool(videoFiles, 8, async (file) => {
  const streams = await run('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'a',
    '-show_entries',
    'stream=index',
    '-of',
    'csv=p=0',
    path.join(OUT_DIR, file),
  ]);
  if (String(streams).trim()) report.failures.push(`${file}: has an audio stream`);
});
console.log(
  `audio check: ${videoFiles.length} videos, ${report.failures.some((f) => f.includes('audio')) ? 'AUDIO FOUND' : 'all silent'}`,
);

const total = Object.values(manifest.clips).reduce(
  (s, e) => s + Object.values(e.bytes).reduce((a, b) => a + b, 0),
  0,
);
console.log(
  `\nbuilt ${report.built.length}, cached ${report.skipped.length} in ${((Date.now() - t0) / 1000).toFixed(0)}s`,
);
console.log(`media total (all variants): ${mb(total)}`);
console.log(`manifest → ${rel(MANIFEST_PATH)}, contact sheets → ${rel(CHECK_DIR)}/`);

if (report.failures.length) {
  console.error('\n✗ Budget check failed:\n  ' + report.failures.join('\n  '));
  process.exit(1);
}
console.log('✓ all media budgets met');
