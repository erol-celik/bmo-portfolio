export type CvKind = 'academic' | 'general';
export type CvFiles = Partial<Record<CvKind, { tr?: string; en?: string }>>;
export interface CvLink { kind: CvKind; lang: 'tr' | 'en'; href: string }

/** CV download links for the corkboard; a file missing from `public/` is left out rather than linked. */
export function cvLinks(cv: CvFiles | undefined, base: string, exists: (path: string) => boolean): CvLink[] {
  const links: CvLink[] = [];
  for (const kind of ['academic', 'general'] as const) {
    for (const lang of ['tr', 'en'] as const) {
      const path = cv?.[kind]?.[lang];
      if (path && exists(path)) links.push({ kind, lang, href: base + path });
    }
  }
  return links;
}
