/** prefers-reduced-motion helpers. Reduced mode: no Lenis, no pins/scrub, posters + play buttons, plain fades. */
import { gsap } from './gsap';

const query = window.matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = (): boolean => query.matches;

/** Lenis, media autoplay and the frame scrubbers are set up once, so a preference change reloads the page. */
export function reloadOnMotionPreferenceChange(): void {
  query.addEventListener('change', () => window.location.reload());
}

/** The only text animation used in reduced mode: a plain opacity fade, once. */
export function fadeIn(targets: gsap.TweenTarget, trigger: Element): void {
  gsap.from(targets, {
    opacity: 0,
    duration: 0.6,
    ease: 'none',
    scrollTrigger: { trigger, start: 'top 85%', once: true },
  });
}
