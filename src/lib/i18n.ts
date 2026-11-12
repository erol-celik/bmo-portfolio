import type { Lang, Localized } from '../content/schema';

export const LANG_KEY = 'portfolio.lang';

const isLang = (v: unknown): v is Lang => v === 'tr' || v === 'en';

export function pickLang(stored: string | null, navLangs: readonly string[]): Lang {
  if (isLang(stored)) return stored;
  return navLangs[0]?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function readStoredLang(): string | null {
  try {
    return globalThis.localStorage?.getItem(LANG_KEY) ?? null;
  } catch {
    return null;
  }
}

export function storeLang(lang: Lang): void {
  try {
    globalThis.localStorage?.setItem(LANG_KEY, lang);
  } catch {
    /* storage unavailable (private mode): the choice just isn't remembered */
  }
}

export function t(v: Localized, lang: Lang): string {
  return v[lang];
}
