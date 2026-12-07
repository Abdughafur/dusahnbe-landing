/** Shared types and small animation helpers used by the section modules. */
import { gsap, SplitText } from './gsap';

export interface BuildContext {
  isDesktop: boolean;
  isMobile: boolean;
  reduce: boolean;
}

export type Cleanup = (() => void) | void;

export function q<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

export function qa<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

/**
 * Masked line-by-line reveal for headings. autoSplit re-splits after font loading and resizes;
 * returning the tween from onSplit lets SplitText carry its progress over to the new split.
 */
export function revealLines(el: HTMLElement, { start = 'top 85%', delay = 0 } = {}): void {
  SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'split-line',
    // lines keep whole words, so the text stays readable as is (and no aria-label lands on a <p>)
    aria: 'none',
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 120,
        duration: 1.15,
        stagger: 0.09,
        delay,
        ease: 'cine-out',
        scrollTrigger: { trigger: el, start, toggleActions: 'play none none reverse' },
      }),
  });
}

/** Opacity + small lift for supporting text blocks. */
export function riseIn(
  targets: gsap.TweenTarget,
  trigger: Element,
  { start = 'top 82%', stagger = 0.1 } = {},
): void {
  gsap.from(targets, {
    opacity: 0,
    y: 32,
    duration: 1.1,
    stagger,
    ease: 'cine-out',
    scrollTrigger: { trigger, start, toggleActions: 'play none none reverse' },
  });
}
