import { describe, expect, test } from 'vitest';
import { cvLinks } from '../../src/lib/cv-links';

const cv = {
  academic: { en: 'cv/erol-celik-academic-en.pdf', tr: 'cv/erol-celik-academic-tr.pdf' },
  general: { en: 'cv/erol-celik-general-en.pdf', tr: 'cv/erol-celik-general-tr.pdf' },
};

describe('cvLinks', () => {
  test('builds base-prefixed links for every file that exists, academic first', () => {
    expect(cvLinks(cv, '/bmo-portfolio/', () => true)).toEqual([
      { kind: 'academic', lang: 'tr', href: '/bmo-portfolio/cv/erol-celik-academic-tr.pdf' },
      { kind: 'academic', lang: 'en', href: '/bmo-portfolio/cv/erol-celik-academic-en.pdf' },
      { kind: 'general', lang: 'tr', href: '/bmo-portfolio/cv/erol-celik-general-tr.pdf' },
      { kind: 'general', lang: 'en', href: '/bmo-portfolio/cv/erol-celik-general-en.pdf' },
    ]);
  });
  test('drops a file that is missing instead of linking a 404', () => {
    const links = cvLinks(cv, '/b/', (p) => !p.endsWith('general-tr.pdf'));
    expect(links.map((l) => `${l.kind}-${l.lang}`)).toEqual(['academic-tr', 'academic-en', 'general-en']);
  });
  test('is empty when nothing exists or nothing is configured', () => {
    expect(cvLinks(cv, '/b/', () => false)).toEqual([]);
    expect(cvLinks(undefined, '/b/', () => true)).toEqual([]);
  });
});
