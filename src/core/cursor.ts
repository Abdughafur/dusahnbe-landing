/**
 * Custom cursor for fine pointers only: a 10 px dot plus a 40 px ring that lags behind (gsap.quickTo).
 * Over `[data-cursor="view"]` the ring grows to 90 px and shows «Бинед» / "View".
 */
import { gsap } from './gsap';

type CursorState = '' | 'view' | 'link';

export function initCursor({ reduce }: { reduce: boolean }): void {
  if (reduce || !window.matchMedia('(pointer: fine)').matches) return;
  const root = document.querySelector<HTMLElement>('.cursor');
  const dot = root?.querySelector<HTMLElement>('.cursor__dot');
  const follower = root?.querySelector<HTMLElement>('.cursor__follower');
  const ring = root?.querySelector<HTMLElement>('.cursor__ring');
  const label = root?.querySelector<HTMLElement>('.cursor__label');
  if (!root || !dot || !follower || !ring || !label) return;

  document.documentElement.classList.add('has-cursor');
  gsap.set([dot, follower], { xPercent: -50, yPercent: -50, x: -100, y: -100 });
  gsap.set(label, { opacity: 0, scale: 0.6 });

  const dotX = gsap.quickTo(dot, 'x', { duration: 0.08, ease: 'power3' });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.08, ease: 'power3' });
  const ringX = gsap.quickTo(follower, 'x', { duration: 0.5, ease: 'power3' });
  const ringY = gsap.quickTo(follower, 'y', { duration: 0.5, ease: 'power3' });

  let state: CursorState = '';
  const setState = (next: CursorState) => {
    if (next === state) return;
    state = next;
    root.classList.toggle('is-view', next === 'view');
    gsap.to(ring, {
      scale: next === 'view' ? 2.25 : next === 'link' ? 1.5 : 1,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: true,
    });
    gsap.to(label, {
      opacity: next === 'view' ? 1 : 0,
      scale: next === 'view' ? 1 : 0.6,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: true,
    });
    gsap.to(dot, { scale: next === 'view' ? 0 : 1, duration: 0.3, overwrite: true });
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      dotX(event.clientX);
      dotY(event.clientY);
      ringX(event.clientX);
      ringY(event.clientY);
      root.classList.add('is-visible');
    },
    { passive: true },
  );
  document.addEventListener('pointerover', (event) => {
    const target = event.target as Element | null;
    if (target?.closest('[data-cursor="view"]')) setState('view');
    else if (target?.closest('a, button')) setState('link');
    else setState('');
  });
  document.documentElement.addEventListener('pointerleave', () => root.classList.remove('is-visible'));
  window.addEventListener('blur', () => root.classList.remove('is-visible'));
}
