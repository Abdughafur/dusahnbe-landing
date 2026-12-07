/**
 * Global chrome: in-page links, scroll-to-top, magnetic buttons (once), plus the scroll-linked parts
 * that must be rebuilt with the sections: progress bar, nav dots and chapter colours (--bg / --fg).
 */
import { gsap, ScrollTrigger } from './gsap';
import { prefersReducedMotion } from './reduced-motion';
import { scrollToTarget } from './smooth-scroll';

const MAGNET_RANGE = 12;

function initMagnetic(): void {
  if (prefersReducedMotion() || !window.matchMedia('(pointer: fine)').matches) return;
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
    el.addEventListener('pointermove', (event) => {
      const rect = el.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      xTo(gsap.utils.clamp(-MAGNET_RANGE, MAGNET_RANGE, dx * 0.35));
      yTo(gsap.utils.clamp(-MAGNET_RANGE, MAGNET_RANGE, dy * 0.35));
    });
    el.addEventListener('pointerleave', () => {
      xTo(0);
      yTo(0);
    });
  });
}

/** Runs once: things that don't depend on ScrollTrigger positions. */
export function initChrome(): void {
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link || link.classList.contains('skip-link')) return;
    const id = link.getAttribute('href')?.slice(1) ?? '';
    const target = id === 'hero' ? 0 : document.getElementById(id);
    if (target === null) return;
    event.preventDefault();
    scrollToTarget(target);
  });
  document.querySelectorAll('[data-scroll-top]').forEach((btn) => {
    btn.addEventListener('click', () => scrollToTarget(0, { duration: 2.4 }));
  });
  initMagnetic();
}

/**
 * Created after the section timelines (inside the same gsap.matchMedia) and refreshed last, so pin
 * spacing above each section is already known when start/end are measured.
 */
export function buildChromeTriggers(): () => void {
  const root = document.documentElement;
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const dots = Array.from(document.querySelectorAll<HTMLAnchorElement>('.dots__item'));

  const activate = (section: HTMLElement) => {
    const styles = getComputedStyle(section);
    const bg = styles.getPropertyValue('--theme-bg').trim();
    const fg = styles.getPropertyValue('--theme-fg').trim();
    if (bg && fg) {
      gsap.to(root, { '--bg': bg, '--fg': fg, duration: 0.8, ease: 'power2.out', overwrite: 'auto' });
      themeMeta?.setAttribute('content', bg);
    }
    const dotId = section.dataset.dot ?? section.id;
    dots.forEach((dot) => {
      if (dot.dataset.dot === dotId) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  };

  // `main section`, not `main > section`: pinned sections are wrapped in a .pin-spacer, which is
  // also the right trigger for them (it spans the whole pinned distance)
  gsap.utils.toArray<HTMLElement>('main section[data-theme]').forEach((section) => {
    const spacer = section.parentElement?.classList.contains('pin-spacer') ? section.parentElement : null;
    ScrollTrigger.create({
      trigger: spacer ?? section,
      start: 'top 55%',
      end: 'bottom 55%',
      refreshPriority: -1,
      onToggle: (self) => {
        if (self.isActive) activate(section);
      },
    });
  });

  const bar = document.querySelector<HTMLElement>('.progress__bar');
  if (bar) {
    const setScale = gsap.quickSetter(bar, 'scaleX');
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      refreshPriority: -2,
      onUpdate: (self) => setScale(self.progress),
    });
  }

  return () => dots.forEach((dot) => dot.removeAttribute('aria-current'));
}
