/**
 * 6. New city — split screen: the copy stays put on the left (CSS sticky), on the right `city-modern`
 * and `palace-dusk` follow each other, each revealed with a clip-path wipe from the bottom.
 */
import { q, qa, revealLines, riseIn, type BuildContext } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initNewcity({ reduce }: BuildContext): void {
  const section = q('#newcity');
  const copy = q('.newcity__copy', section);
  const frames = qa('.newcity__frame', section);
  if (reduce) {
    fadeIn(copy, section);
    return;
  }

  revealLines(q('.chapter__title', copy), { start: 'top 80%' });
  riseIn(qa('.eyebrow, .chapter__text', copy), copy, { start: 'top 80%' });

  frames.forEach((frame) => {
    gsap
      .timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: frame, start: 'top 95%', end: 'top 30%', scrub: 1 },
      })
      .fromTo(
        frame,
        { clipPath: 'inset(100% 0% 0% 0% round 24px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 24px)' },
        0,
      )
      .fromTo(q('.media', frame), { scale: 1.25, yPercent: 8 }, { scale: 1, yPercent: 0 }, 0);
  });
}
