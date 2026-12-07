/**
 * 4. Morning — label on the left, `morning-aerial` in a rounded frame on the right. Pinned: the frame
 * opens to full screen with the scroll; halfway through, `lake-morning` crossfades in.
 */
import { q, qa, revealLines, riseIn, type BuildContext } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initMorning({ reduce, isDesktop }: BuildContext): void {
  const section = q('#morning');
  const copy = q('.chapter__copy', section);
  const frame = q('.chapter__frame', section);
  if (reduce) {
    fadeIn(copy, section);
    return;
  }

  revealLines(q('.chapter__title', section), { start: 'top 75%' });
  riseIn(qa('.eyebrow, .chapter__text', copy), section, { start: 'top 75%' });

  const closed = isDesktop ? 'inset(18% 5% 18% 50% round 32px)' : 'inset(48% 5% 6% 5% round 22px)';
  gsap.set(frame, { clipPath: closed });

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: isDesktop ? '+=220%' : '+=180%',
        pin: true,
        scrub: 1,
      },
    })
    .to(frame, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1 }, 0.15)
    .fromTo(qa('.media', frame), { scale: 1.22 }, { scale: 1, duration: 1.15 }, 0)
    .to(copy, { opacity: 0, x: isDesktop ? -60 : 0, y: isDesktop ? 0 : -40, duration: 0.45 }, 0.35)
    .to(q('.media--second', frame), { opacity: 1, duration: 0.35 }, 1.05)
    .to({}, { duration: 0.45 });
}
