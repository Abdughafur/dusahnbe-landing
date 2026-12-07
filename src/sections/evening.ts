/**
 * 8. Evening — the background warms to orange-violet; a big gradient headline slides with the scroll
 * (gradient driven by the --grad-x variable). Two videos stacked, the second unmasked from the side.
 */
import { q, revealLines, riseIn, type BuildContext } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initEvening({ reduce, isDesktop }: BuildContext): void {
  const section = q('#evening');
  const head = q('.evening__head', section);
  const title = q('.evening__title', head);
  const wide = q('.evening__wide', section);
  const side = q('.evening__side', section);
  const text = q('.evening__text', section);
  if (reduce) {
    fadeIn(head, section);
    fadeIn(text, text);
    return;
  }

  riseIn(q('.eyebrow', head), head);
  gsap.fromTo(
    title,
    { xPercent: isDesktop ? 10 : 4, '--grad-x': '0%' },
    {
      xPercent: isDesktop ? -8 : -4,
      '--grad-x': '100%',
      ease: 'none',
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true },
    },
  );
  revealLines(text, { start: 'top 88%' });

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: wide, start: 'top 92%', end: 'top 35%', scrub: 1 },
    })
    .fromTo(
      wide,
      { clipPath: 'inset(10% 8% 10% 8% round 24px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 24px)' },
      0,
    )
    .fromTo(q('.media', wide), { scale: 1.2 }, { scale: 1 }, 0);

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: side, start: 'top 90%', end: 'top 40%', scrub: 1 },
    })
    .fromTo(
      side,
      { clipPath: 'inset(0% 100% 0% 0% round 24px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 24px)' },
      0,
    )
    .fromTo(q('.media', side), { xPercent: -18, scale: 1.15 }, { xPercent: 0, scale: 1 }, 0);
}
