/** 2. Manifesto — pinned text; each word goes from 0.15 to full opacity with the scroll. */
import { q, type BuildContext } from '../core/anim';
import { gsap, SplitText } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

export function initManifesto({ reduce, isDesktop }: BuildContext): void {
  const section = q('#manifesto');
  const text = q('.manifesto__text', section);
  if (reduce) {
    fadeIn(text, section);
    return;
  }
  const split = SplitText.create(text, { type: 'words', aria: 'none' });
  gsap.fromTo(
    split.words,
    { opacity: 0.15 },
    {
      opacity: 1,
      stagger: 0.1,
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: isDesktop ? '+=150%' : '+=110%',
        pin: true,
        scrub: true,
      },
    },
  );
}
