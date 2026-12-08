# Dushanbe — cinematic landing

A bilingual (Tajik / English) scroll-driven landing page about Dushanbe, built from four source
videos. Vite + TypeScript, SASS, GSAP (ScrollTrigger, SplitText, CustomEase) and Lenis.

[Live website](https://dushanbe-cinematic.dependablegrebe9.chatgpt.site) ·
[Source code](https://github.com/eshonovff/dusahnbe)

## Гирифтани код / Quick start

Барои гирифтани source code тугмаи **Code → Download ZIP**-ро пахш кунед ё репозиторияро clone кунед:

```bash
git clone https://github.com/eshonovff/dusahnbe.git
cd dusahnbe
npm ci
npm run dev
```

Open the local URL printed by Vite. The processed videos, posters and animation frames are included
in `public/media/`, so you can run and build the website immediately. The original source videos
are only needed if you want to regenerate the media.

## Requirements

- Node.js 20.19+ or 22.12+ (a supported version matching Vite's requirements)
- `ffmpeg` and `ffprobe` on `PATH`, built with libx264 and libvpx-vp9 (only for `npm run media`)

## Install

```bash
npm install
```

## Prepare the media

Put the source videos in `media-src/` as `v1.mp4 … v4.mp4` (see `media.config.json`), then:

```bash
npm run media                 # builds only what changed (cache: media-tmp/cache.json)
npm run media -- --force      # rebuild everything
npm run media -- --only=hero-sunset,night-city
```

For each clip in `media.config.json` the script:

- cuts the time range;
- crops the bottom (`bottom` preset) to remove watermarks, or turns the vertical sources upright (`rotated`);
- removes audio;
- makes a seamless loop (crossfade or boomerang);
- encodes WebM (VP9) and MP4 (H.264) at 1280 and 640 px;
- writes WebP posters and a blurred 32 px placeholder;
- for `scrub` clips, exports a WebP frame sequence.

Output goes to `public/media/`. The manifest goes to `src/generated/media.manifest.json`. A contact
sheet for every clip goes to `media-check/`: open them after any time-code change to check for
watermarks and cuts.

The script fails (exit 1) if a budget in `media.config.json` is exceeded or if any video has an audio
stream:

| What                             | Budget   |
| -------------------------------- | -------- |
| hero loop, 1280                  | ≤ 3 MB   |
| other loops, 1280                | ≤ 2 MB   |
| loops, 640                       | ≤ 0.8 MB |
| one scrub frame set              | ≤ 6 MB   |
| first load (checked after build) | ≤ 4 MB   |

When a clip doesn't fit at the target CRF, the encoder keeps the CRF and caps the bitrate instead of
lowering the quality across the board.

## Develop

```bash
npm run dev
```

`index.html` is pre-rendered by a small Vite plugin (`vite.config.ts`). It:

- writes the Tajik texts from `src/i18n/tg.json`;
- expands every `data-clip` / `data-scrub` placeholder into its poster, placeholder and video/canvas
  layers, using the manifest.

Edit the texts in `src/i18n/tg.json` and `src/i18n/en.json`. Both files must have the same keys: the
TypeScript build checks this.

## Build

```bash
npm run build     # tsc → vite build → first-load budget check
npm run preview
npm run lint
npm run format
```

`dist/` contains hashed assets in `dist/assets/` (with `.br` brotli copies) and the media in
`dist/media/`.

## Deploy (Nginx)

Hashed assets can be cached forever. Media files keep their names, so give them a long but finite
lifetime (bump the file names or purge the CDN if you re-encode). `index.html` must always be
revalidated.

```nginx
server {
    listen 443 ssl http2;
    server_name dushanbe.example;
    root /var/www/dushanbe/dist;

    # pre-compressed .br files written by the build (needs ngx_brotli)
    brotli_static on;
    gzip_static on;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;

    location = /index.html {
        add_header Cache-Control "no-cache";
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    location /media/ {
        add_header Cache-Control "public, max-age=2592000";
        # videos are requested with Range headers; nginx serves them natively
        types {
            video/webm webm;
            video/mp4  mp4;
            image/webp webp;
        }
        try_files $uri =404;
    }

    location / {
        try_files $uri /index.html;
    }
}
```

Without `ngx_brotli`, remove `brotli_static on;`. Gzip still applies. `public/_headers` has the same
cache rules for Netlify / Cloudflare Pages.

## Notes

- **Fonts.** The brief's Unbounded and Manrope have no Ғ Ӣ Қ Ӯ Ҳ Ҷ. The page uses **Onest** (display)
  and **Inter** (body), both checked to include every Tajik letter. Both are self-hosted through
  Fontsource.
- **Reduced motion.** No pinning, smooth scroll, cursor or autoplay. Videos show their poster with a
  play button, and text fades in.
- **Footage.** The source videos belong to their authors. The footer credits them. Remove
  `footer.credit` from both i18n files and the `<p class="site-footer__credit">` in `index.html`
  only if your licence allows uncredited use.
