/**
 * 5. Spring — horizontal gallery on desktop: the section pins and six cards travel sideways with the
 * scroll. Each card reveals with a clip-path and its video drifts (containerAnimation); cards tilt
 * toward the cursor. Mobile: a vertical list with reveals.
 */
import { q, qa, revealLines, riseIn, type BuildContext, type Cleanup } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initSpring({ reduce, isDesktop }: BuildContext): Cleanup {
  const section = q('#spring');
  const track = q('.spring__track', section);
  const intro = q('.spring__intro', section);
  const cards = qa('.card', section);
  if (reduce) {
    fadeIn(intro, section);
    cards.forEach((card) => fadeIn(card, card));
    return;
  }

  revealLines(q('.chapter__title', intro), { start: 'top 75%' });
  riseIn(qa('.eyebrow, .chapter__text', intro), section, { start: 'top 75%' });

  if (!isDesktop) {
    cards.forEach((card) => {
      gsap.fromTo(
        q('.card__inner', card),
        { clipPath: 'inset(16% 0% 0% 0% round 20px)' },
        {
          clipPath: 'inset(0% 0% 0% 0% round 20px)',
          ease: 'none',
          scrollTrigger: { trigger: card, start: 'top 95%', end: 'top 45%', scrub: true },
        },
      );
      gsap.fromTo(
        q('.card__media', card),
        { yPercent: -6 },
        {
          yPercent: 6,
          ease: 'none',
          scrollTrigger: { trigger: card, start: 'top bottom', end: 'bottom top', scrub: true },
        },
      );
    });
    return;
  }

  const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
  const travel = gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: section,
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 1,
      invalidateOnRefresh: true,
      anticipatePin: 1,
    },
  });

  cards.forEach((card) => {
    gsap.fromTo(
      q('.card__inner', card),
      { clipPath: 'inset(0% 0% 0% 100% round 24px)' },
      {
        clipPath: 'inset(0% 0% 0% 0% round 24px)',
        ease: 'none',
        scrollTrigger: {
          trigger: card,
          containerAnimation: travel,
          start: 'left 100%',
          end: 'left 55%',
          scrub: true,
        },
      },
    );
    gsap.fromTo(
      q('.card__media', card),
      { xPercent: -9 },
      {
        xPercent: 9,
        ease: 'none',
        scrollTrigger: {
          trigger: card,
          containerAnimation: travel,
          start: 'left right',
          end: 'right left',
          scrub: true,
        },
      },
    );
  });

  if (!window.matchMedia('(pointer: fine)').matches) return;
  const removers = cards.map((card) => {
    const inner = q('.card__inner', card);
    gsap.set(inner, { transformPerspective: 1100 });
    const rotateX = gsap.quickTo(inner, 'rotationX', { duration: 0.7, ease: 'power3' });
    const rotateY = gsap.quickTo(inner, 'rotationY', { duration: 0.7, ease: 'power3' });
    const move = (event: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      rotateY(((event.clientX - rect.left) / rect.width - 0.5) * 10);
      rotateX(-((event.clientY - rect.top) / rect.height - 0.5) * 8);
    };
    const leave = () => {
      rotateX(0);
      rotateY(0);
    };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', leave);
    return () => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerleave', leave);
    };
  });
  return () => removers.forEach((remove) => remove());
}
