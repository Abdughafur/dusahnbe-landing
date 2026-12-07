/**
 * 0. Preloader. Letters D-U-S-H-A-N-B-E rise one by one while a counter follows real loading:
 * fonts, the hero poster and the hero video's `canplay` (each with a timeout so it never hangs).
 * At 100 the panel lifts away (clip-path) and the hero settles from scale 1.15 → 1.
 */
import { q } from '../core/anim';
import { gsap, SplitText } from '../core/gsap';
import { startScroll, stopScroll } from '../core/smooth-scroll';
import { playHeroIntro } from './hero';

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const settle = (promise: Promise<unknown>, ms: number): Promise<void> =>
  Promise.race([
    promise.then(
      () => undefined,
      () => undefined,
    ),
    wait(ms),
  ]);

function onceAny(target: EventTarget, events: string[]): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      events.forEach((name) => target.removeEventListener(name, done));
      resolve();
    };
    events.forEach((name) => target.addEventListener(name, done));
  });
}

export interface Preloader {
  /** resolves when the counter reaches 100 */
  ready: Promise<void>;
  /** lifts the panel away and starts the hero intro */
  reveal: () => Promise<void>;
}

export function startPreloader({ reduce }: { reduce: boolean }): Preloader {
  const el = q('.preloader');
  const word = q('.preloader__word', el);
  const counter = q('.preloader__count', el);
  const poster = document.querySelector<HTMLImageElement>('#hero .media__poster');
  const video = document.querySelector<HTMLVideoElement>('#hero video');

  window.scrollTo(0, 0);
  document.documentElement.classList.add('is-loading');
  stopScroll();

  const posterReady =
    poster && !(poster.complete && poster.naturalWidth)
      ? onceAny(poster, ['load', 'error'])
      : Promise.resolve();
  const videoReady =
    reduce || !video || video.readyState >= 3 ? Promise.resolve() : onceAny(video, ['canplay', 'error']);
  const tasks = [settle(document.fonts.ready, 4000), settle(posterReady, 5000), settle(videoReady, 6000)];
  let done = 0;
  tasks.forEach((task) => void task.then(() => (done += 1)));

  let split: SplitText | null = null;
  if (!reduce) {
    split = SplitText.create(word, { type: 'chars', mask: 'chars', charsClass: 'split-char' });
    gsap.from(split.chars, { yPercent: 110, duration: 1, stagger: 0.06, ease: 'cine-out', delay: 0.1 });
  }

  const ready = new Promise<void>((resolve) => {
    const started = performance.now();
    const minimum = reduce ? 0 : 1700; // let the letters finish before the counter can hit 100
    let shown = 0;
    const tick = () => {
      const real = (done / tasks.length) * 100;
      const cap = minimum ? Math.min(100, ((performance.now() - started) / minimum) * 100) : 100;
      const target = Math.min(real, cap);
      shown += (target - shown) * 0.12;
      if (target - shown < 0.5) shown = target;
      counter.textContent = String(Math.round(shown));
      if (shown >= 100) {
        gsap.ticker.remove(tick);
        resolve();
      }
    };
    gsap.ticker.add(tick);
  });

  const finish = () => {
    split?.revert();
    el.remove();
    document.documentElement.classList.remove('is-loading');
    startScroll();
  };

  const reveal = async () => {
    if (reduce || !split) {
      await gsap.to(el, { opacity: 0, duration: 0.4, ease: 'none' });
      playHeroIntro();
      finish();
      return;
    }
    gsap.set('.hero__media', { scale: 1.15 });
    const tl = gsap
      .timeline()
      .to(split.chars, { yPercent: -110, duration: 0.6, stagger: 0.03, ease: 'cine' })
      .to('.preloader__meta', { opacity: 0, duration: 0.3, ease: 'none' }, 0)
      .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.15, ease: 'cine' }, 0.35)
      .to('.hero__media', { scale: 1, duration: 2.2, ease: 'cine-out' }, 0.35)
      .add(() => playHeroIntro(), 0.7);
    await tl;
    finish();
  };

  return { ready, reveal };
}
