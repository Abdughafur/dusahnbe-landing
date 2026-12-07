/**
 * Scroll-scrubbed image sequence on <canvas> (video seeking stutters on iOS Safari).
 *  - frames load progressively: every 4th first, then every 2nd, then the rest
 *  - drawn with object-fit: cover math at devicePixelRatio (capped at 2)
 *  - neighbouring frames are cross-blended in 1/8 steps, so low frame counts still scrub smoothly;
 *    the canvas is only redrawn when the frame pair or blend step changes
 *  - frames are released when the section is far away and reloaded (from HTTP cache) on return
 */
const SMALL_SCREEN = window.matchMedia('(max-width: 768px)');
const BLEND_STEPS = 8;
const PARALLEL_REQUESTS = 6;

export class FrameScrubber {
  readonly count: number;
  private readonly pattern: string;
  private readonly size: 640 | 1280;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private frames: (HTMLImageElement | undefined)[];
  private queue: number[] = [];
  private inflight = 0;
  private active = false;
  private progress = 0;
  private drawnKey = '';
  private readonly resizeObserver: ResizeObserver;
  private readonly nearObserver: IntersectionObserver;

  constructor(private readonly el: HTMLElement) {
    this.count = Number(el.dataset.frames);
    this.pattern = el.dataset.pattern ?? '';
    const saveData = Boolean(
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,
    );
    this.size = SMALL_SCREEN.matches || saveData ? 640 : 1280;
    const canvas = el.querySelector('canvas');
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx || !this.count || !this.pattern) throw new Error('FrameScrubber: bad markup');
    this.canvas = canvas;
    this.ctx = ctx;
    this.frames = new Array(this.count);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.nearObserver = new IntersectionObserver(
      ([entry]) => (entry?.isIntersecting ? this.activate() : this.release()),
      { rootMargin: '150% 0px' },
    );
    this.nearObserver.observe(el);
  }

  setProgress(value: number): void {
    this.progress = Math.min(1, Math.max(0, value));
    this.render();
  }

  destroy(): void {
    this.resizeObserver.disconnect();
    this.nearObserver.disconnect();
    this.release();
  }

  private url(index: number): string {
    return this.pattern
      .replace('{size}', String(this.size))
      .replace('{n}', String(index + 1).padStart(3, '0'));
  }

  /** 0,4,8,… then 2,6,… then the odd frames; the last frame early so the end state is never empty. */
  private loadOrder(): number[] {
    const order: number[] = [];
    const seen = new Set<number>();
    const push = (i: number) => {
      if (i >= 0 && i < this.count && !seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    };
    push(0);
    push(this.count - 1);
    for (const step of [4, 2, 1]) for (let i = 0; i < this.count; i += step) push(i);
    return order;
  }

  private activate(): void {
    if (this.active) return;
    this.active = true;
    this.queue = this.loadOrder().filter((i) => !this.frames[i]);
    this.pump();
  }

  private release(): void {
    this.active = false;
    this.queue = [];
    this.frames = new Array(this.count);
    this.drawnKey = '';
    this.el.classList.remove('is-ready');
  }

  private pump(): void {
    while (this.active && this.inflight < PARALLEL_REQUESTS && this.queue.length) {
      const index = this.queue.shift() as number;
      if (this.frames[index]) continue;
      this.inflight += 1;
      const img = new Image();
      img.decoding = 'async';
      img.src = this.url(index);
      img
        .decode()
        .then(() => {
          if (!this.active) return;
          this.frames[index] = img;
          const target = this.progress * (this.count - 1);
          if (!this.drawnKey || Math.abs(index - target) <= 4) this.render(true);
        })
        .catch(() => {
          /* a missing frame is bridged by its neighbours */
        })
        .finally(() => {
          this.inflight -= 1;
          this.pump();
        });
    }
  }

  private nearestLoaded(index: number): number {
    if (this.frames[index]) return index;
    for (let d = 1; d < this.count; d++) {
      if (this.frames[index - d]) return index - d;
      if (this.frames[index + d]) return index + d;
    }
    return -1;
  }

  private render(force = false): void {
    if (!this.active || !this.canvas.width) return;
    const position = this.progress * (this.count - 1);
    const index = Math.floor(position);
    const blend = Math.round((position - index) * BLEND_STEPS) / BLEND_STEPS;
    const a = this.nearestLoaded(index);
    if (a < 0) return;
    const b = a === index && blend > 0 && this.frames[index + 1] ? index + 1 : -1;
    const key = `${a}:${b}:${b < 0 ? 0 : blend}:${this.canvas.width}x${this.canvas.height}`;
    if (key === this.drawnKey && !force) return;
    this.drawnKey = key;

    this.ctx.globalAlpha = 1;
    this.cover(this.frames[a] as HTMLImageElement);
    if (b >= 0) {
      this.ctx.globalAlpha = blend;
      this.cover(this.frames[b] as HTMLImageElement);
      this.ctx.globalAlpha = 1;
    }
    this.el.classList.add('is-ready');
  }

  private cover(img: HTMLImageElement): void {
    const { width: cw, height: ch } = this.canvas;
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    this.ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  private resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (!width || !height || (width === this.canvas.width && height === this.canvas.height)) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx.imageSmoothingQuality = 'high';
    this.drawnKey = '';
    this.render();
  }
}

/** One scrubber per `[data-scrub]` element, keyed by clip id; they outlive animation rebuilds. */
export function createScrubbers(): Map<string, FrameScrubber> {
  const scrubbers = new Map<string, FrameScrubber>();
  document.querySelectorAll<HTMLElement>('[data-scrub]').forEach((el) => {
    scrubbers.set(el.dataset.scrub ?? '', new FrameScrubber(el));
  });
  return scrubbers;
}
