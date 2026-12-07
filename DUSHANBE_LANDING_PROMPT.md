# Agent prompt: "DUSHANBE" — bilingual motion landing page

You are a senior creative frontend engineer. Build a production-quality, cinematic, scroll-driven landing page about the city of Dushanbe (capital of Tajikistan), built from 4 source videos. The site is **bilingual: Tajik (default) and English**. Work through the phases below in order and do not skip the verification steps.

---

## 0. Source videos: what they are (already analysed)

Put the 4 source files into `media-src/` and rename them like this:

| New name | Original file | Size / length | Content |
|---|---|---|---|
| `v1.mp4` | `DUSHANBE_4K__душанбе__таджикистан__dushanbe__tajikistan.mp4` | 1280×720, 153 s, horizontal | Aerial: national flag by day, sunset over a lake and the main avenue, landmarks at dusk, city at night |
| `v2.mp4` | `_Гулҳои_Душанбе__DUSHANBE_TAJIKISTAN_4K_2026.mp4` | 1280×720, 193 s, horizontal | Spring: aerial sunrise, then ground level — tulips, fountains, Ismoil Somoni monument, avenues, green bus, blossoming trees |
| `v3.mp4` | `5aaa6493-…mp4` | 720×1280, 25 s | Aerial of new high-rise districts. **Stored as portrait but the picture is landscape turned on its side** |
| `v4.mp4` | `c8122f20-…mp4` | 720×1280, 46 s | Aerial: new stadium (top-down, interior, time-lapse night→day) and a large palace with a green dome. **Same problem: landscape picture turned on its side** |

Facts already established — rely on them, but verify visually:

1. **Rotation.** `v3` and `v4` must be rotated **90° counter-clockwise** (`transpose=2`). After that they are 1280×720 and upright (sky on top). `transpose=1` is the wrong direction.
2. **The real resolution is 720p**, even though some filenames say "4K". Never upscale beyond 1280×720 for full-screen use. Don't add fake sharpness.
3. **All audio must be dropped** (`-an`).
4. **Watermarks must be removed completely. Nothing may be visible on the site.** The author's name is not shown in the footer either.
   - `v1`, `v2`: an Instagram and YouTube logo plus the text "BOBONAZAROV_FB / Firdavs Bobonazarov" in the **bottom-left corner**, roughly at x 50–250, y 640–695 (in 1280×720). `v2` also has "Director / Music by …" credits at the **bottom right** during the first and last ~15 s.
   - `v3`, `v4` (after rotation): a round green "a" logo with the text "Abdullo Media" **at the bottom centre**, roughly at x 580–800, y 505–625. The position differs slightly between the two videos.
5. Scene cuts found with `select='gt(scene,0.3)'` — don't put a clip across a cut:
   - v1: 30.6, 45.6, 104.5, 113.1, 121.5
   - v2: 22.1, 24.5, 27.0, 34.0, 36.4, 41.2, 45.9, 50.7, 56.6, 62.5, 65.7, 74.1, 76.7, 80.4, 86.0, 90.8, 95.5, 101.2, 105.3, 111.1, 116.3, 121.4, 131.4, 136.2, 141.0, 146.7, 151.7, 154.8, 160.4, 166.1, 170.6, 175.3, 179.8, 187.3
   - v3: 5.6, 7.7, 14.3
   - v4: 9.8, 24.9, 30.4

### Watermark removal method (crop — clean, no smudges)

Never use `delogo` or blur in the middle of the frame: it leaves a visible smear. Crop instead:

- **v1 / v2 (watermark at the bottom):** keep the part above the watermark at 16:9, then scale back:
  `crop=1128:634:76:0,scale=1280:720:flags=lanczos` (a 1.13× enlargement, barely noticeable).
- **v3 / v4 (logo at the bottom centre after rotation):** keep the 16:9 area above the logo:
  `transpose=2,crop=896:504:192:0,scale=1280:720:flags=lanczos,unsharp=5:5:0.4`
  This is a 1.43× enlargement, so it's softer. Use these clips **in framed or partly covered sections** (cards, clip-path reveals, sections with a dark overlay), not as a bare full-screen hero.
- After cropping, **check every clip**: extract 1 frame per second, tile them into a contact sheet and look at it. If any watermark or credit pixels remain anywhere (including in crossfades), adjust the crop's y/height or move the clip's start/end. Don't continue until all sheets are clean.

---

## 1. Clips to cut (approximate time codes — fine-tune ±1–2 s after looking at frames)

| id | Source | In → Out (s) | What it shows | Where it goes |
|---|---|---|---|---|
| `hero-sunset` | v1 | 14 → 24 | Sunset over the lake and the main avenue | Hero |
| `flag-day` | v1 | 1 → 9 | National flag by day, green park | Numbers section |
| `avenue-dusk` | v1 | 31 → 40 | Drone along the avenue at sunset | Evening chapter |
| `landmark-tower` | v1 | 60 → 68 | Ornamental tower at dusk | Evening chapter |
| `night-avenue` | v1 | 97 → 104 | Avenue with streams of light at night | Night chapter |
| `night-flag` | v1 | 114 → 120 | The flag at night | Outro |
| `night-colors` | v1 | 122 → 130 | Buildings lit in the flag's colours, fountains | Night chapter |
| `night-city` | v1 | 138 → 150 | The whole city at night | Night chapter (**scroll-scrub**) |
| `morning-aerial` | v2 | 1 → 8 | Sunrise over the city from above | Morning chapter |
| `lake-morning` | v2 | 12 → 20 | Lake, palace and ferris wheel, mountains | Morning chapter |
| `somoni-tulips` | v2 | 27.5 → 33.5 | Ismoil Somoni monument with tulips | Spring gallery |
| `fountain-towers` | v2 | 36.6 → 41 | Fountain and glass towers | Spring gallery |
| `tulip-avenue` | v2 | 41.4 → 45.7 | Avenue, cars, tulips | Spring gallery |
| `green-bus` | v2 | 95.7 → 101 | Green city bus and tulips | Spring gallery |
| `tulip-carpet` | v2 | 121.6 → 131 | Carpet of tulips under blossoming trees | Spring gallery |
| `blossom` | v2 | 146.9 → 151.5 | Pink blossom close-up | Spring gallery |
| `city-modern` | v3 | 15 → 24 | New high-rise districts | New city chapter |
| `palace-dusk` | v4 | 10.2 → 18 | Palace with a green dome at dusk | New city chapter |
| `stadium-top` | v4 | 0.3 → 9.5 | Stadium from directly above | Stadium chapter |
| `stadium-timelapse` | v4 | 30.6 → 45.5 | Inside the stadium, night → day time-lapse | Stadium chapter (**scroll-scrub**) |

For each clip, check the first, middle and last frame. If a clip catches a crossfade, shorten it.

---

## 2. Media pipeline (`scripts/prepare-media.mjs`, Node + ffmpeg)

Write a script that reads a manifest `media.config.json` (id, source, in, out, crop preset, kind) and produces into `public/media/`:

For each regular clip (`kind: "loop"`):
- `{id}-1280.mp4` — H.264, `-crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart -an`, 30 fps
- `{id}-1280.webm` — VP9, `-crf 34 -b:v 0 -row-mt 1 -an`
- `{id}-640.mp4` — mobile and gallery cards, `-crf 28`
- `{id}-poster.webp` — the first frame, quality 70, plus a 32-px-wide blurred version encoded as base64 for an instant placeholder
- A smooth loop: add a 0.5 s crossfade from the end into the start (`xfade`) or play the clip forwards and backwards. Choose whichever looks better for each clip.

For scroll-scrub clips (`kind: "scrub"`: `night-city`, `stadium-timelapse`):
- Use an **image sequence on `<canvas>`**, not video seeking (video seeking stutters on iOS Safari).
- Export 12 fps → ~120–180 frames, `frame-%03d.webp`, 1280 px wide, quality 65; and a 640-px set for mobile.
- Write `frames.json` with the frame count.

Budgets (the script fails if they are exceeded): hero ≤ 3 MB, every other loop ≤ 2 MB (1280) and ≤ 0.8 MB (640), each scrub frame set ≤ 6 MB, first load (HTML + CSS + JS + fonts + hero) ≤ 4 MB.

At the end, generate `media.manifest.json` (paths, sizes, durations, poster placeholders) that the site imports, and a contact sheet per clip in `media-check/` for the visual check from section 0.

---

## 3. Technology

- **Vite + TypeScript (vanilla, no framework).** A one-page motion site doesn't need React. It's lighter and gives GSAP full control.
- **SASS (Dart Sass, `@use` / `@forward` modules only, no `@import`).**
- **GSAP 3.13+** (all plugins are free): `ScrollTrigger`, `SplitText`, `CustomEase`. Register plugins once.
- **Lenis** for smooth scrolling, synced with GSAP: `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker.add(t => lenis.raf(t * 1000))`, `gsap.ticker.lagSmoothing(0)`.
- **Fonts, self-hosted through Fontsource:** `@fontsource-variable/unbounded` (display) and `@fontsource-variable/inter` (body). **Tajik needs the letters Ғ ғ Ӣ ӣ Қ қ Ӯ ӯ Ҳ ҳ Ҷ ҷ.** Render the test string `ҒӢҚӮҲҶ ғӣқӯҳҷ — Душанбе` in both fonts. If any glyph falls back, switch the display font to one that has them (e.g. `Manrope`, `Onest`, `Montserrat`, checked the same way). Use `font-display: swap` and preload the display font.
- Prettier + ESLint, `vite-plugin-compression` (brotli), no other dependencies without a reason.
- Deploy as static files (`dist/`), suitable for Nginx or Cloudflare Pages: long cache for `/media/` and hashed assets.

### Structure

```
src/
  main.ts                 // bootstrap: i18n, lenis, gsap, sections
  i18n/
    tg.json  en.json      // all texts (below)
    i18n.ts               // data-i18n binding, switcher, localStorage, <html lang>
  core/
    smooth-scroll.ts      // Lenis + ScrollTrigger sync
    media.ts              // lazy video loading, IntersectionObserver play/pause
    frame-scrubber.ts     // canvas image-sequence scrub
    reduced-motion.ts
    cursor.ts
  sections/
    preloader.ts hero.ts manifesto.ts numbers.ts morning.ts
    spring.ts newcity.ts stadium.ts evening.ts night.ts outro.ts
  styles/
    abstracts/ _tokens.scss _mixins.scss _functions.scss _index.scss
    base/      _reset.scss _typography.scss _root.scss
    components/ _button.scss _lang-switch.scss _cursor.scss _video.scss _nav.scss _progress.scss
    sections/  _hero.scss _manifesto.scss _numbers.scss _chapter.scss _spring.scss _night.scss _outro.scss
    main.scss
index.html
```

### Design tokens (`_tokens.scss`)

- Colours: `--ink: #0b0b0d`, `--paper: #f4efe6`, `--gold: #e8b04b` (sunset), `--rose: #e36b6b` (tulips), `--leaf: #3f8f5a`, `--night: #0d1530`, `--muted: rgba(244,239,230,.62)`. The three flag colours (red `#cc0000`, white, green `#006600`) only as a thin accent line, never as backgrounds.
- Each chapter sets its own `--bg` / `--fg`. GSAP animates those CSS variables when a chapter becomes active (morning gold → spring white/pink → modern grey → evening orange-violet → night navy).
- Type: display with `clamp()`, e.g. h1 `clamp(4rem, 17vw, 18rem)` in Unbounded 800 with tight tracking `-0.04em`; body Inter 400, `clamp(1rem, 1.1vw, 1.25rem)`, line-height 1.6.
- Spacing scale 4/8/12/16/24/32/48/64/96/128, `$breakpoints: (sm: 480px, md: 768px, lg: 1024px, xl: 1440px)`, with a `respond($bp)` mixin.
- Mixins: `respond`, `fluid($min, $max)`, `cover-media`, `visually-hidden`, `grain-overlay`, `focus-ring`.
- A subtle film-grain overlay (an SVG noise data-URI, opacity ~0.06) and a vignette over the videos make the softer 720p footage look intentional.

---

## 4. Page structure, animation and texts

Every visible string comes from `tg.json` / `en.json` through `data-i18n` keys. Tajik is the default (`<html lang="tg">`). The switcher **ТҶ / EN** sits top-right. Switching language: SplitText lines fade out and back in (0.4 s), `ScrollTrigger.refresh()` runs afterwards, and the choice is saved in `localStorage`. Also set `<title>`, `meta description` and `og:` tags per language.

The texts below are final. Copy them exactly.

### 0. Preloader
- Big letters D-U-S-H-A-N-B-E appear one by one (SplitText chars, stagger 0.06, from `yPercent: 110`) and a counter runs 0 → 100 (it follows the real loading of the hero poster, video `canplay` and fonts).
- At 100 the panel lifts away with `clip-path: inset(0 0 100% 0)` and the hero video scales from 1.15 → 1.
- `preloader.label` — TJ: «Шаҳр бедор мешавад…» · EN: "The city is waking up…"

### 1. Hero — `hero-sunset` (full screen, autoplay loop)
- Video with a dark gradient from the bottom. Huge «DUSHANBE» across the full width (the same word in both languages). Letters rise in with SplitText.
- On scroll, the title moves at half speed (parallax), the video scales 1 → 1.12 and darkens.
- `hero.kicker` — TJ: «Пойтахти Тоҷикистон» · EN: "Capital of Tajikistan"
- `hero.title` — "DUSHANBE"
- `hero.subtitle` — TJ: «Шаҳре, ки бо офтоб бедор мешавад ва бо чароғҳо хоб меравад» · EN: "A city that wakes with the sun and falls asleep in lights"
- `hero.scroll` — TJ: «Ба поён ҳаракат кунед» · EN: "Scroll to explore"
- `nav.links` — TJ: «Субҳ · Баҳор · Шаҳри нав · Шом · Шаб» · EN: "Morning · Spring · New city · Evening · Night"

### 2. Manifesto (pinned text, no video, background `--paper`, text `--ink`)
- Pin ~150 vh. Each word goes from opacity 0.15 → 1 with the scroll (`scrub: true`, SplitText words).
- `manifesto.text` — TJ: «Номи Душанбе аз бозоре омадааст, ки ҳар рӯзи душанбе дар ин ҷо барпо мешуд. Деҳаи хурди назди дарё дар зарфи як аср ба шаҳри боғҳо, фаввораҳо, хиёбонҳои васеъ ва чароғҳои шабона табдил ёфт.» · EN: "Dushanbe takes its name from a market held here every Monday. In one century, a small village by the river grew into a city of gardens, fountains, wide avenues and glowing nights."

### 3. Numbers — `flag-day` video in the background with a 60% dark overlay
- Four large numbers count up (`gsap.to` with `snap` / `innerText`) when the section enters.
- `numbers.1.value` "165" · `numbers.1.unit` TJ «м» EN "m" · `numbers.1.label` — TJ: «баландии сутуни парчами давлатӣ» · EN: "height of the national flagpole"
- `numbers.2.value` "1924" · `numbers.2.label` — TJ: «соли пойтахт шудани Душанбе» · EN: "the year Dushanbe became a capital"
- `numbers.3.value` "800" · `numbers.3.unit` TJ «м» EN "m" · `numbers.3.label` — TJ: «тақрибан аз сатҳи баҳр» · EN: "approximately above sea level"
- `numbers.4.value` "1 000 000+" · `numbers.4.label` — TJ: «аҳолӣ» · EN: "residents"

### 4. Chapter "Morning" — `morning-aerial` then `lake-morning`
- The chapter opens with a large label in the left column and video in a rounded frame on the right. The frame opens from `clip-path: inset(20% 30% 20% 30% round 32px)` to full screen on scroll (scrub). Halfway through, the second clip crossfades in.
- `morning.eyebrow` — TJ: «01 — Субҳ» · EN: "01 — Morning"
- `morning.title` — TJ: «Аввалин нури офтоб» · EN: "First light"
- `morning.text` — TJ: «Офтоб аз паси кӯҳҳои Ҳисор мебарояд ва шаҳр оҳиста ранги тилло мегирад. Кӯлҳо, боғҳо ва хиёбонҳо ба рӯзи нав омода мешаванд.» · EN: "The sun rises over the Hissar mountains and the city slowly turns gold. Lakes, parks and avenues get ready for a new day."

### 5. Chapter "Spring" — horizontal gallery
- The section is pinned and the cards move horizontally with the scroll (`x: -(trackWidth - innerWidth)`, `scrub: 1`). Six cards: `somoni-tulips`, `fountain-towers`, `tulip-avenue`, `green-bus`, `tulip-carpet`, `blossom` (640-px versions). Each card is 70vh tall with a slight tilt toward the cursor and a caption at the bottom. Videos play only while the card is visible.
- Using `containerAnimation`, each card reveals itself from `clip-path` and its inner video moves with parallax.
- `spring.eyebrow` — TJ: «02 — Баҳор» · EN: "02 — Spring"
- `spring.title` — TJ: «Шаҳри лолаҳо» · EN: "City of tulips"
- `spring.text` — TJ: «Дар баҳор Душанбе ба гулзори калон табдил меёбад: лолаҳо дар ҳар хиёбон, фаввораҳо дар ҳар майдон.» · EN: "In spring Dushanbe turns into one big garden: tulips on every avenue, fountains in every square."
- Card captions:
  - `spring.c1` — TJ: «Ҳайкали Исмоили Сомонӣ» · EN: "Ismoil Somoni Monument"
  - `spring.c2` — TJ: «Фаввораҳо ва бурҷҳои шишагӣ» · EN: "Fountains and glass towers"
  - `spring.c3` — TJ: «Хиёбонҳои гулпӯш» · EN: "Avenues in bloom"
  - `spring.c4` — TJ: «Ҳаёти ҳаррӯзаи шаҳр» · EN: "Everyday city life"
  - `spring.c5` — TJ: «Қолини лолаҳо» · EN: "A carpet of tulips"
  - `spring.c6` — TJ: «Шукуфтани дарахтон» · EN: "Trees in blossom"

### 6. Chapter "New city" — `city-modern`, `palace-dusk`
- Split screen: the text stays pinned on the left. On the right, two videos follow each other, each revealed with a `clip-path` wipe from the bottom. Dark overlay at 25%. (These are the softer, enlarged clips, so they stay inside frames.)
- `newcity.eyebrow` — TJ: «03 — Шаҳри нав» · EN: "03 — New city"
- `newcity.title` — TJ: «Шаҳре, ки ба боло мерӯяд» · EN: "A city growing upward"
- `newcity.text` — TJ: «Маҳаллаҳои нав, биноҳои баландошёна ва меъмории бошукӯҳ — Душанбе ҳар сол симои навро мегирад.» · EN: "New districts, high-rises and grand architecture — Dushanbe takes on a new face every year."

### 7. Chapter "Stadium" — `stadium-top` + scrub `stadium-timelapse`
- First `stadium-top` plays in a circular mask that opens into a full screen (`clip-path: circle(15% → 75%)`).
- Then the section is pinned for 250 vh and `stadium-timelapse` is scrubbed on canvas: scrolling moves time from night to day. A small line shows the time «05:00 → 12:00», interpolated from scroll progress.
- `stadium.eyebrow` — TJ: «04 — Варзиш» · EN: "04 — Sport"
- `stadium.title` — TJ: «Аз шаб то рӯз» · EN: "From night to day"
- `stadium.text` — TJ: «Майдони нави варзишӣ — ҷое, ки ҳазорон мухлис як нафас мекашанд.» · EN: "A new arena — a place where thousands of fans breathe as one."

### 8. Chapter "Evening" — `avenue-dusk`, `landmark-tower`
- `--bg` animates toward orange-violet. A large headline with a gradient text (`background-clip: text`) that moves with the scroll. Two videos one above the other, the second appearing with a mask from the side.
- `evening.eyebrow` — TJ: «05 — Шом» · EN: "05 — Evening"
- `evening.title` — TJ: «Соати тиллоӣ» · EN: "Golden hour"
- `evening.text` — TJ: «Вақте ки офтоб паст мешавад, хиёбони асосӣ ба дарёи нур табдил меёбад ва рамзҳои шаҳр дар осмони гулобӣ медурахшанд.» · EN: "As the sun goes down, the main avenue turns into a river of light and the city's landmarks glow against a pink sky."

### 9. Chapter "Night" — scrub `night-city` + `night-avenue` + `night-colors`
- The main moment: pin 300 vh, `night-city` scrubbed on canvas (the drone flies over the lit city). Three short text lines appear one after another at 20%, 50% and 80% of the progress.
- After that, `night-avenue` and `night-colors` sit side by side (two columns on desktop, one on mobile).
- `night.eyebrow` — TJ: «06 — Шаб» · EN: "06 — Night"
- `night.title` — TJ: «Шаҳри чароғон» · EN: "City of lights"
- `night.line1` — TJ: «Рӯз тамом мешавад.» · EN: "The day ends."
- `night.line2` — TJ: «Шаҳр нав бедор мешавад.» · EN: "The city just wakes up."
- `night.line3` — TJ: «Ҳазорон чароғ — як Душанбе.» · EN: "Thousands of lights — one Dushanbe."

### 10. Outro — `night-flag`
- Full-screen video with a dark overlay. A huge word grows in the middle (scale 0.6 → 1 with scrub). Below it, a button scrolls back to the top (`lenis.scrollTo(0, { duration: 2.4 })`).
- `outro.title` — TJ: «Душанбе интизор аст» · EN: "Dushanbe is waiting"
- `outro.text` — TJ: «Биёед ва худатон бинед.» · EN: "Come and see it for yourself."
- `outro.cta` — TJ: «Ба аввал баргаштан ↑» · EN: "Back to the top ↑"

### Footer
- `footer.copy` — TJ: «© 2026 Душанбе — лоиҳаи мошун-дизайн» · EN: "© 2026 Dushanbe — a motion design project"
- `footer.made` — TJ: «Сохт: Фаридун Эшонов» · EN: "Made by Faridun Eshonov"
- (No video author credits, per the brief.)

### Global UI
- A thin scroll progress bar at the top (`scaleX` follows the page progress), in the colour `--gold`.
- Navigation dots on the right with the chapter names (the active one is highlighted through ScrollTrigger `onToggle`). Clicking one calls `lenis.scrollTo(section)`.
- Custom cursor (desktop only, `pointer: fine`): a 10-px dot plus a 40-px ring lagging behind with `gsap.quickTo`. Over videos the ring grows to 90 px with the text TJ «Бинед» / EN "View". Hidden on touch devices.
- Magnetic buttons (the button follows the cursor by up to 12 px).
- Chapter changes animate `--bg` / `--fg` over 0.8 s.

---

## 5. Video and performance rules

- `<video muted playsinline loop preload="none" poster="…">` with `<source>` WebM then MP4. Choose 640 or 1280 by `matchMedia('(max-width: 768px)')` and `navigator.connection.saveData`.
- Only the hero uses `preload="auto"` and autoplays immediately. Every other video gets `src` set when it is 1 viewport away (IntersectionObserver `rootMargin: '100% 0px'`), plays when visible, and pauses when it leaves.
- Until a video can play, show the blurred base64 placeholder and then the poster, fading to the video on `playing`.
- Canvas scrubber: load frames progressively (every 4th frame first, then fill in the rest), draw with `object-fit: cover` math and `devicePixelRatio` (cap at 2), redraw only when the frame index changes, and release frames when the section is far away.
- Animate only `transform`, `opacity`, `clip-path` and CSS variables. Use `will-change` only during an animation.
- Call `ScrollTrigger.refresh()` after fonts load (`document.fonts.ready`) and after a language switch. Use `ScrollTrigger.matchMedia` (or `gsap.matchMedia`) for separate desktop and mobile timelines. On mobile there is no horizontal pin in Spring: the cards are a vertical list with reveal animations.
- Targets: Lighthouse Performance ≥ 90 on desktop and ≥ 80 on mobile, LCP < 2.5 s (the poster is the LCP element), CLS < 0.05.

## 6. Accessibility

- `prefers-reduced-motion: reduce`: no Lenis, no pins or scrub. Videos show their posters only (with a play button), and texts appear with a simple fade.
- Semantic structure: `header`, `main`, one `section` per chapter with `aria-labelledby`, a single `h1`. Videos are `aria-hidden="true"` (decorative). The language switcher is a `button` group with `aria-pressed`. Focus is visible. Contrast is at least 4.5:1 for text over video, guaranteed by the overlays.
- `lang` attribute: `tg` / `en`.

---

## 7. Work order

1. Set up the project (Vite + TS + SASS + GSAP + Lenis + Fontsource) and the folder structure.
2. Check the fonts for the Tajik letters (section 3) and choose the display font.
3. Write `media.config.json` and `scripts/prepare-media.mjs`, generate all media and **check the contact sheets: correct rotation, no watermark, no credit text, no crossfades at the edges**. Fix and regenerate until everything is clean.
4. Write `tg.json` / `en.json` with all the texts above, plus the i18n module.
5. Build the SASS tokens, mixins and base styles.
6. Build the sections in order 0 → 10, each with its animation, and check each one in the browser on desktop (1440×900) and mobile (390×844) before moving on.
7. Global UI: progress bar, nav dots, cursor, magnetic buttons, colour changes.
8. Reduced motion, accessibility, Lighthouse. Fix whatever falls below the targets.
9. `npm run build`, check `dist/` and file sizes, and write a README (install, `npm run media`, `npm run dev`, `npm run build`, deployment with Nginx cache headers).

## 8. Definition of done

- [ ] All 4 videos are used. `v3` and `v4` are upright (sky on top).
- [ ] No watermark, logo, author's name or credit text is visible in any frame of any clip.
- [ ] No sound anywhere.
- [ ] The language switcher changes every text, the title and the meta tags. The choice survives a reload. Every Tajik letter renders in the chosen fonts.
- [ ] Smooth 60 fps scrolling on a regular laptop. The scrub sections don't stutter in iOS Safari.
- [ ] The media budgets are met and the script verifies them.
- [ ] Reduced motion works.
- [ ] Lighthouse targets are met.
- [ ] `npm run build` succeeds without errors or warnings.
