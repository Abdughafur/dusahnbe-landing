/**
 * 10. Outro — `night-flag` full screen; the closing words grow from 0.6 → 1 with the scroll, then the
 * line and the back-to-top button (lenis.scrollTo(0, { duration: 2.4 }), wired in core/ui.ts) appear.
 */
import { q, type BuildContext } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initOutro({ reduce }: BuildContext): void {
  const section = q('#outro');
  const title = q('.outro__title', section);
  const after = q('.outro__after', section);
  if (reduce) {
    fadeIn([title, after], section);
    return;
  }
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top top', end: '+=120%', pin: true, scrub: 1 },
    })
    .fromTo(title, { scale: 0.6 }, { scale: 1, duration: 1 }, 0)
    .fromTo(q('.outro__shade', section), { opacity: 0.55 }, { opacity: 0.85, duration: 1 }, 0)
    .fromTo(q('.outro__media .media', section), { scale: 1.15 }, { scale: 1, duration: 1 }, 0)
    .fromTo(after, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.3 }, 0.65);
}
