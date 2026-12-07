/**
 * Lazy video handling for every `.media[data-clip]` (markup is pre-rendered by vite.config.ts):
 *   placeholder (base64, blurred) → poster (fades in on load) → video (fades in on `playing`).
 * Sources are attached when the element is one viewport away, the video plays while visible and
 * pauses when it leaves. Only the hero loads eagerly. Reduced motion: posters + a play button.
 */
import { t } from '../i18n/i18n';

type Size = 640 | 1280;

interface MediaItem {
  el: HTMLElement;
  video: HTMLVideoElement;
  id: string;
  priority: boolean;
  loaded: boolean;
  visible: boolean;
}

const SMALL_SCREEN = window.matchMedia('(max-width: 768px)');

function saveData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

/** 640 on phones / Save-Data and for small boxes; 1280 when the box is big enough to show the difference. */
function pickSize(el: HTMLElement): Size {
  if (SMALL_SCREEN.matches || saveData() || el.dataset.size === '640') return 640;
  const height = el.getBoundingClientRect().height;
  return height > 0 && height * Math.min(window.devicePixelRatio || 1, 1.5) <= 420 ? 640 : 1280;
}

function load(item: MediaItem): void {
  if (item.loaded) return;
  item.loaded = true;
  const { video, id } = item;
  const size = pickSize(item.el);
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = true;
  video.preload = item.priority ? 'auto' : 'metadata';
  for (const [ext, type] of [
    ['webm', 'video/webm'],
    ['mp4', 'video/mp4'],
  ] as const) {
    const source = document.createElement('source');
    source.src = `/media/${id}-${size}.${ext}`;
    source.type = type;
    video.append(source);
  }
  video.addEventListener('playing', () => item.el.classList.add('is-playing'), { once: true });
  video.load();
}

function sync(item: MediaItem): void {
  if (item.visible && !document.hidden) {
    load(item);
    void item.video.play().catch(() => {
      /* autoplay refused (e.g. Low Power Mode): the poster stays */
    });
  } else if (!item.video.paused) {
    item.video.pause();
  }
}

function addPlayButton(item: MediaItem): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'media__play';
  const setState = (playing: boolean) => {
    const key = playing ? 'a11y.pause' : 'a11y.play';
    button.dataset.i18nAttr = `aria-label:${key}`;
    button.setAttribute('aria-label', t(key));
    button.classList.toggle('is-playing', playing);
  };
  setState(false);
  button.addEventListener('click', () => {
    load(item);
    if (item.video.paused) {
      void item.video
        .play()
        .then(() => setState(true))
        .catch(() => setState(false));
    } else {
      item.video.pause();
      setState(false);
    }
  });
  item.el.append(button);
}

export function initMedia({ reduce }: { reduce: boolean }): void {
  // posters fade in once decoded (the hero poster is shown immediately via CSS)
  document.querySelectorAll<HTMLImageElement>('.media__poster').forEach((img) => {
    const done = () => img.classList.add('is-loaded');
    if (img.complete && img.naturalWidth) done();
    else img.addEventListener('load', done, { once: true });
  });

  const items = new Map<Element, MediaItem>();
  document.querySelectorAll<HTMLElement>('.media[data-clip]').forEach((el) => {
    const video = el.querySelector('video');
    if (!video) return;
    const priority = el.dataset.priority === 'high';
    if (reduce) video.removeAttribute('autoplay');
    items.set(el, { el, video, id: el.dataset.clip ?? '', priority, loaded: false, visible: false });
  });

  if (reduce) {
    items.forEach(addPlayButton);
    return;
  }

  const preload = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const item = items.get(entry.target);
      if (item) load(item);
      observer.unobserve(entry.target);
    }
  };
  // one viewport ahead vertically; the spring cards travel horizontally, so look sideways for them too
  const near = new IntersectionObserver(preload, { rootMargin: '100% 0px' });
  const nearSideways = new IntersectionObserver(preload, { rootMargin: '100% 100%' });
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const item = items.get(entry.target);
      if (!item) continue;
      item.visible = entry.isIntersecting;
      sync(item);
    }
  });

  items.forEach((item) => {
    if (item.priority) load(item);
    else (item.el.closest('.spring') ? nearSideways : near).observe(item.el);
    visibility.observe(item.el);
  });

  document.addEventListener('visibilitychange', () => items.forEach(sync));
}
