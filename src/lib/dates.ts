import type { Lang } from '../content/schema';

const MONTHS: Record<Lang, string[]> = {
  tr: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const ONGOING: Record<Lang, string> = { tr: 'devam ediyor', en: 'present' };

/** `2026-07-16` → `16.07.2026` (same in both languages). */
export function formatDay(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

const month = (part: string, lang: Lang) => {
  const [y, m] = part.split('-');
  return m ? `${MONTHS[lang][Number(m) - 1]} ${y}` : y;
};

/** `YYYY`, `YYYY-MM` or `A/B` → readable period; `ongoing` adds "– present". */
export function formatPeriod(date: string, lang: Lang, ongoing = false): string {
  const [from, to] = date.split('/');
  if (to) return `${month(from, lang)} – ${month(to, lang)}`;
  return ongoing ? `${month(from, lang)} – ${ONGOING[lang]}` : month(from, lang);
}
