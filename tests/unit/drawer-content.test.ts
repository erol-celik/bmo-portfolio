import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, test } from 'vitest';
import { z } from 'astro/zod';
import { makeCertificateSchema, makeLogbookSchema } from '../../src/content/schema';

const load = (dir: string) =>
  readdirSync(join(process.cwd(), dir))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ id: f.replace(/\.json$/, ''), data: JSON.parse(readFileSync(join(process.cwd(), dir, f), 'utf8')) }))
    .sort((a, b) => a.data.order - b.data.order);
const certs = load('src/content/certificates');
const pages = load('src/content/logbook');
const L = (s: string) => ({ tr: `${s} tr`, en: `${s} en` });

// No phone numbers, e-mail addresses or national ID mentions anywhere in drawer content.
const PRIVATE = /\+?\d[\d\s]{9,}|@|T\.?\s?C\.?\s?Kimlik|TCKN/i;

describe('certificates drawer content', () => {
  it('lists the agreed certificates in order', () => {
    expect(certs.map((c) => c.id)).toEqual([
      'uretken-yapay-zeka', 'yapay-zekaya-giris', 'makine-ogrenmesi', 'buyuk-veriye-giris', 'bulut-bilisim',
    ]);
  });
  it('labels every certificate as a participation certificate', () => {
    for (const c of certs) expect(c.data.kind.en, c.id).toBe('Participation certificate');
  });
  it('validates against the schema', () => {
    const s = makeCertificateSchema(z.string());
    for (const c of certs) expect(s.safeParse(c.data).success, c.id).toBe(true);
  });
});

describe('internships logbook content', () => {
  it('has the three periods in order', () => {
    expect(pages.map((p) => p.id)).toEqual(['uab', 'fakir', 'aiesec']);
  });
  it('links only to tapes that exist', () => {
    for (const p of pages)
      for (const slug of p.data.tapes ?? [])
        expect(existsSync(join(process.cwd(), 'src/content/cassettes', `${slug}.json`)), `${p.id} → ${slug}`).toBe(true);
  });
  it('validates against the schema', () => {
    const s = makeLogbookSchema(z.string());
    for (const p of pages) expect(s.safeParse(p.data).success, p.id).toBe(true);
  });
});

test('drawer content carries no private details', () => {
  for (const item of [...certs, ...pages]) {
    const { image, photos, ...text } = item.data;
    void image; void photos;
    expect(JSON.stringify(text), item.id).not.toMatch(PRIVATE);
  }
});

describe('drawer schemas', () => {
  const cert = makeCertificateSchema(z.string());
  const page = makeLogbookSchema(z.string());
  const validCert = { order: 1, title: L('t'), issuer: L('i'), kind: L('k'), date: '2026-07-16', image: 'x.jpg' };
  const validPage = {
    order: 1, org: L('o'), short: L('s'), role: L('r'), place: L('p'), date: '2026-08/2026-09',
    points: { tr: ['a', 'b'], en: ['a', 'b'] },
  };
  test('accepts valid entries', () => {
    expect(cert.safeParse(validCert).success).toBe(true);
    expect(page.safeParse(validPage).success).toBe(true);
  });
  test('rejects a certificate date that is not YYYY-MM-DD', () => {
    expect(cert.safeParse({ ...validCert, date: '2026-07' }).success).toBe(false);
  });
  test('rejects points whose languages differ in length', () => {
    expect(page.safeParse({ ...validPage, points: { tr: ['a'], en: ['a', 'b'] } }).success).toBe(false);
  });
  test('rejects a logbook page without points', () => {
    expect(page.safeParse({ ...validPage, points: { tr: [], en: [] } }).success).toBe(false);
  });
});
