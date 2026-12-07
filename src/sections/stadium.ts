/**
 * 7. Stadium — `stadium-top` plays inside a circle that opens to full screen (circle 15 % → 75 %),
 * then a 250 vh pin scrubs the `stadium-timelapse` frames on canvas: night → day, 05:00 → 12:00.
 */
import { q, qa, revealLines, type BuildContext } from '../core/anim';
import type { FrameScrubber } from '../core/frame-scrubber';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

const START_MINUTES = 5 * 60;
const END_MINUTES = 12 * 60;

function clockAt(progress: number): string {
  const minutes = Math.round((START_MINUTES + (END_MINUTES - START_MINUTES) * progress) / 5) * 5;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function initStadium({ reduce, isDesktop }: BuildContext, scrubber?: FrameScrubber): void {
  const section = q('#stadium');
  const intro = q('.stadium__intro', section);
  const circle = q('.stadium__circle', intro);
  const copy = q('.stadium__copy', intro);
  const stage = q('.stadium__scrub', section);
  const clock = q('.stadium__clock', stage);
  const hud = q('.stadium__hud', stage);
  if (reduce) {
    fadeIn(copy, intro);
    fadeIn(hud, stage);
    return;
  }

  // the copy sits near the bottom of the pinned intro, so reveal as soon as it is on screen
  revealLines(q('.chapter__title', copy), { start: 'top bottom' });

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: intro,
        start: 'top top',
        end: isDesktop ? '+=130%' : '+=110%',
        pin: true,
        scrub: 1,
      },
    })
    .fromTo(
      circle,
      { clipPath: 'circle(15% at 50% 50%)' },
      { clipPath: 'circle(75% at 50% 50%)', duration: 1 },
      0,
    )
    .fromTo(q('.media', circle), { scale: 1.35, rotation: -8 }, { scale: 1, rotation: 0, duration: 1 }, 0)
    .fromTo(q('.stadium__intro-shade', intro), { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0.3)
    .to(copy, { yPercent: -20, opacity: 0, duration: 0.35 }, 0.75);

  const time = { p: 0 };
  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: stage, start: 'top top', end: '+=250%', pin: true, scrub: 0.6 },
    })
    .to(
      time,
      {
        p: 1,
        duration: 1,
        onUpdate: () => {
          scrubber?.setProgress(time.p);
          clock.textContent = clockAt(time.p);
        },
      },
      0,
    )
    .from(
      qa('.stadium__time, .stadium__text', hud),
      { opacity: 0, y: 30, stagger: 0.05, duration: 0.12 },
      0.04,
    );
}
