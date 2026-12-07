/**
 * 3. Numbers — `flag-day` behind a 60 % overlay. Values count up once when the section enters.
 * The final text stays in the (accessible) ghost span; the animated digits live in an aria-hidden twin,
 * so the layout never shifts while counting.
 */
import { q, qa, type BuildContext, type Cleanup } from '../core/anim';
import { gsap } from '../core/gsap';
import { fadeIn } from '../core/reduced-motion';

const groupDigits = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function initNumbers({ reduce }: BuildContext): Cleanup {
  const section = q('#numbers');
  const stats = qa('.stat', section);
  if (reduce) {
    fadeIn(stats, section);
    return;
  }

  gsap.from(stats, {
    opacity: 0,
    y: 48,
    duration: 1.1,
    stagger: 0.12,
    ease: 'cine-out',
    scrollTrigger: { trigger: section, start: 'top 70%', toggleActions: 'play none none reverse' },
  });

  stats.forEach((stat) => {
    const ghost = q('.stat__ghost', stat);
    const live = q('.stat__live', stat);
    const finalText = (ghost.textContent ?? '').trim();
    const target = Number(finalText.replace(/\D/g, ''));
    if (!target) return;
    const grouped = /\s/.test(finalText);
    const value = { n: 0 };
    stat.classList.add('is-counting');
    live.textContent = '0';
    gsap.to(value, {
      n: target,
      duration: 2.4,
      ease: 'cine-out',
      snap: { n: 1 },
      scrollTrigger: { trigger: section, start: 'top 60%', once: true },
      onUpdate: () => {
        live.textContent = grouped ? groupDigits(value.n) : String(value.n);
      },
      onComplete: () => stat.classList.remove('is-counting'),
    });
  });

  return () => stats.forEach((stat) => stat.classList.remove('is-counting'));
}
