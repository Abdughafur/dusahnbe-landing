/**
 * 1. Hero — `hero-sunset`. «DUSHANBE» rises in letter by letter after the preloader; on scroll the
 * copy moves at half speed (parallax) while the video scales 1 → 1.12 and darkens.
 */
import { q, qa, type BuildContext } from '../core/anim';
import { gsap, SplitText } from '../core/gsap';

let introPlayed = false;
let intro: gsap.core.Timeline | null = null;

/** Called by the preloader. After a rebuild (language switch) the intro is simply shown finished. */
export function playHeroIntro(): void {
  introPlayed = true;
  intro?.play();
}

export function initHero({ reduce }: BuildContext): void {
  const section = q('#hero');
  if (reduce) return;

  const split = SplitText.create(q('.hero__title', section), {
    type: 'chars',
    mask: 'chars',
    charsClass: 'split-char',
  });
  intro = gsap
    .timeline({ paused: true })
    .from(split.chars, { yPercent: 115, duration: 1.4, stagger: 0.055, ease: 'cine-out' })
    .from(
      qa('.hero__kicker, .hero__subtitle, .hero__bottom', section),
      { opacity: 0, y: 24, duration: 1.1, stagger: 0.12, ease: 'cine-out' },
      0.45,
    );
  if (introPlayed) intro.progress(1);

  gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: section, start: 'top top', end: 'bottom top', scrub: true },
    })
    .to(q('.hero__content', section), { y: () => section.offsetHeight * 0.5 }, 0)
    .to(q('.hero__media .media', section), { scale: 1.12 }, 0)
    .to(q('.hero__dim', section), { opacity: 0.7 }, 0);
}
