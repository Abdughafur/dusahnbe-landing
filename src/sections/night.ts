/**
 * 9. Night — the main moment: a 300 vh pin scrubs `night-city` on canvas while three lines appear at
 * 20 %, 50 % and 80 % of the progress. Then `night-avenue` and `night-colors` side by side.
 */
import { q, qa, revealLines, riseIn, type BuildContext } from '../core/anim';
import type { FrameScrubber } from '../core/frame-scrubber';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initNight({ reduce }: BuildContext, scrubber?: FrameScrubber): void {
  const section = q('#night');
  const stage = q('.night__scrub', section);
  const copy = q('.night__copy', stage);
  const lines = qa('.night__lines li', copy);
  const frames = qa('.night__frame', section);
  if (reduce) {
    fadeIn(copy, stage);
    return;
  }

  revealLines(q('.night__title', copy), { start: 'top 60%' });
  riseIn(q('.eyebrow', copy), stage, { start: 'top 60%' });

  const film = { p: 0 };
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: stage, start: 'top top', end: '+=300%', pin: true, scrub: 0.6 },
  });
  tl.to(film, { p: 1, duration: 1, onUpdate: () => scrubber?.setProgress(film.p) }, 0);
  [0.2, 0.5, 0.8].forEach((at, i) => {
    const line = lines[i];
    if (line)
      tl.fromTo(line, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.08, ease: 'power2.out' }, at);
  });
  tl.to(q('.night__shade', stage), { opacity: 1, duration: 0.25 }, 0.75);

  frames.forEach((frame, i) => {
    gsap
      .timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: frame, start: 'top 95%', end: 'top 40%', scrub: 1 },
      })
      .fromTo(
        frame,
        { clipPath: 'inset(100% 0% 0% 0% round 24px)', y: i * 60 },
        { clipPath: 'inset(0% 0% 0% 0% round 24px)', y: 0 },
        0,
      )
      .fromTo(q('.media', frame), { scale: 1.25 }, { scale: 1 }, 0);
  });
}
