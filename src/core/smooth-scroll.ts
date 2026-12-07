/** Lenis smooth scrolling, driven by the GSAP ticker so ScrollTrigger and Lenis share one clock. */
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';

let lenis: Lenis | null = null;

export function initSmoothScroll(): Lenis {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export const getLenis = (): Lenis | null => lenis;

export function stopScroll(): void {
  lenis?.stop();
}

export function startScroll(): void {
  lenis?.start();
}

/** Scroll to an element, a selector or a y position; falls back to native scrolling without Lenis. */
export function scrollToTarget(
  target: HTMLElement | string | number,
  { duration = 1.6, offset = 0 }: { duration?: number; offset?: number } = {},
): void {
  if (lenis) {
    lenis.scrollTo(target, { duration, offset });
    return;
  }
  if (typeof target === 'number') {
    window.scrollTo({ top: target });
    return;
  }
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  el?.scrollIntoView();
}
