/**
 * Bootstrap: i18n → smooth scroll → media → preloader → section timelines (inside gsap.matchMedia,
 * so desktop / mobile / reduced-motion each get their own timelines and a language switch can
 * revert and rebuild everything in one go).
 */
import '@fontsource-variable/onest';
import '@fontsource-variable/inter';
import './styles/main.scss';

import type { BuildContext, Cleanup } from './core/anim';
import { initCursor } from './core/cursor';
import { createScrubbers } from './core/frame-scrubber';
import { gsap, ScrollTrigger } from './core/gsap';
import { initMedia } from './core/media';
import { prefersReducedMotion, reloadOnMotionPreferenceChange } from './core/reduced-motion';
import { getLenis, initSmoothScroll } from './core/smooth-scroll';
import { buildChromeTriggers, initChrome } from './core/ui';
import { applyLanguage, getLang, initI18n, type Lang } from './i18n/i18n';
import { initEvening } from './sections/evening';
import { initHero } from './sections/hero';
import { initManifesto } from './sections/manifesto';
import { initMorning } from './sections/morning';
import { initNewcity } from './sections/newcity';
import { initNight } from './sections/night';
import { initNumbers } from './sections/numbers';
import { initOutro } from './sections/outro';
import { startPreloader } from './sections/preloader';
import { initSpring } from './sections/spring';
import { initStadium } from './sections/stadium';

const reduce = prefersReducedMotion();
reloadOnMotionPreferenceChange();

initI18n((lang) => void switchLanguage(lang));
if (!reduce) initSmoothScroll();
initMedia({ reduce });
const scrubbers = reduce ? new Map() : createScrubbers();
initChrome();
initCursor({ reduce });

const preloader = startPreloader({ reduce });
let mm: gsap.MatchMedia | null = null;

function build(): void {
  mm = gsap.matchMedia();
  mm.add(
    {
      isDesktop: '(min-width: 769px)',
      isMobile: '(max-width: 768px)',
      reduce: '(prefers-reduced-motion: reduce)',
    },
    (context) => {
      const conditions = context.conditions ?? {};
      const ctx: BuildContext = {
        isDesktop: Boolean(conditions.isDesktop),
        isMobile: !conditions.isDesktop,
        reduce: Boolean(conditions.reduce),
      };
      // page order matters: ScrollTrigger measures pins top to bottom
      const cleanups: Cleanup[] = [
        initHero(ctx),
        initManifesto(ctx),
        initNumbers(ctx),
        initMorning(ctx),
        initSpring(ctx),
        initNewcity(ctx),
        initStadium(ctx, scrubbers.get('stadium-timelapse')),
        initEvening(ctx),
        initNight(ctx, scrubbers.get('night-city')),
        initOutro(ctx),
        buildChromeTriggers(),
      ];
      return () => cleanups.forEach((cleanup) => cleanup?.());
    },
  );
}

let switching = false;

/** Texts fade out, every timeline is reverted, texts change, timelines are rebuilt, texts fade in. */
async function switchLanguage(lang: Lang): Promise<void> {
  if (switching || lang === getLang()) return;
  switching = true;
  const texts = () =>
    gsap.utils
      .toArray<HTMLElement>('body [data-i18n], body [data-i18n-list]')
      .filter((el) => !el.closest('.cursor, .preloader'));
  await gsap.to(texts(), { opacity: 0, duration: 0.3, ease: 'power1.in' });

  const y = window.scrollY;
  const built = mm !== null;
  mm?.revert();
  applyLanguage(lang);
  if (built) build();
  ScrollTrigger.refresh();
  const lenis = getLenis();
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
  ScrollTrigger.update();

  await gsap.fromTo(
    texts(),
    { opacity: 0 },
    { opacity: 1, duration: 0.4, ease: 'power1.out', clearProps: 'opacity' },
  );
  switching = false;
}

await preloader.ready;
build();
ScrollTrigger.refresh();
await preloader.reveal();
void document.fonts.ready.then(() => ScrollTrigger.refresh());
