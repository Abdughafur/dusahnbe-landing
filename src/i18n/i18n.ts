/**
 * Tiny i18n layer. index.html is pre-rendered in Tajik at build time (see the landing-html plugin in
 * vite.config.ts); this module re-applies texts when the visitor switches language.
 *
 *   data-i18n="hero.title"                    → element text
 *   data-i18n-attr="content:meta.description"  → attribute(s), several joined with "|"
 *   data-i18n-list="nav.links"                 → "A · B · C" rendered as links to data-targets
 */
import en from './en.json';
import tg from './tg.json';

export type Lang = 'tg' | 'en';
type Dict = { readonly [key: string]: string | Dict };

// en.json must have exactly the keys tg.json has (compile-time check)
const enChecked: typeof tg = en;
const dictionaries: Record<Lang, Dict> = { tg, en: enChecked };

const STORAGE_KEY = 'dushanbe.lang';
let current: Lang = 'tg';

export const getLang = (): Lang => current;

export function t(key: string, lang: Lang = current): string {
  let node: string | Dict | undefined = dictionaries[lang];
  for (const part of key.split('.')) node = typeof node === 'object' ? node[part] : undefined;
  if (typeof node !== 'string') {
    console.warn(`[i18n] missing key "${key}" (${lang})`);
    return key;
  }
  return node;
}

/** "Субҳ · Баҳор · …" → <a href="#morning">Субҳ</a><span aria-hidden>·</span>… */
export function renderList(el: HTMLElement, text: string): void {
  const targets = (el.dataset.targets ?? '').split(',');
  const nodes: Node[] = [];
  text.split(' · ').forEach((label, i) => {
    if (i > 0) {
      const sep = document.createElement('span');
      sep.setAttribute('aria-hidden', 'true');
      sep.textContent = '·';
      nodes.push(sep);
    }
    const a = document.createElement('a');
    a.href = `#${targets[i] ?? ''}`;
    a.textContent = label;
    nodes.push(a);
  });
  el.replaceChildren(...nodes);
}

export function applyAttributes(el: Element): void {
  const spec = el.getAttribute('data-i18n-attr');
  if (!spec) return;
  for (const pair of spec.split('|')) {
    const [name, key] = pair.split(':');
    if (name && key) el.setAttribute(name, t(key));
  }
}

export function applyLanguage(lang: Lang): void {
  current = lang;
  const root = document.documentElement;
  root.lang = lang;
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n ?? '');
  });
  document.querySelectorAll('[data-i18n-attr]').forEach(applyAttributes);
  document.querySelectorAll<HTMLElement>('[data-i18n-list]').forEach((el) => {
    renderList(el, t(el.dataset.i18nList ?? ''));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  });
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* private mode: the choice just isn't remembered */
  }
}

function storedLang(): Lang {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'en' || value === 'tg') return value;
  } catch {
    /* ignore */
  }
  return 'tg';
}

/**
 * Applies the stored language (the HTML ships in Tajik) and wires the ТҶ / EN buttons.
 * `onRequest` decides how a switch is animated (see main.ts).
 */
export function initI18n(onRequest: (lang: Lang) => void): void {
  const initial = storedLang();
  if (initial !== 'tg') applyLanguage(initial);
  else current = 'tg';
  document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === current));
    btn.addEventListener('click', () => onRequest(btn.dataset.lang === 'en' ? 'en' : 'tg'));
  });
}
