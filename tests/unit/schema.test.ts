import { describe, expect, test } from 'vitest';
import { z } from 'astro/zod';
import { makeCassetteSchema, makeProfileSchema } from '../../src/content/schema';

const schema = makeCassetteSchema(z.string());
const L = (s: string) => ({ tr: `${s} tr`, en: `${s} en` });

const valid = {
  order: 1,
  title: 'BookHub',
  summary: L('summary'),
  description: L('description'),
  tech: ['Spring Boot', 'React'],
  role: L('solo'),
  date: '2026-03/2026-05',
  status: 'done',
  links: { github: 'https://github.com/x/y' },
  color: '#f2c14e',
};

const parse = (patch: Record<string, unknown>) => schema.safeParse({ ...valid, ...patch });

describe('cassette schema', () => {
  test('accepts a valid cassette', () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });
  test('rejects an empty english summary', () => {
    expect(parse({ summary: { tr: 'x', en: '' } }).success).toBe(false);
  });
  test('rejects an empty tech list', () => {
    expect(parse({ tech: [] }).success).toBe(false);
  });
  test('rejects a malformed date', () => {
    expect(parse({ date: '2026/5' }).success).toBe(false);
  });
  test('accepts year, year-month and ranges', () => {
    for (const date of ['2026', '2026-05', '2025/2026', '2025-09/2026-01']) {
      expect(parse({ date }).success, date).toBe(true);
    }
  });
  test('rejects a non-hex color', () => {
    expect(parse({ color: 'red' }).success).toBe(false);
  });
  test('rejects result media when noResults is set', () => {
    const r = parse({ noResults: true, media: { gallery: [{ image: 'a.png', alt: L('alt') }] } });
    expect(r.success).toBe(false);
  });
  test('allows learned notes when noResults is set', () => {
    expect(parse({ noResults: true, media: { learned: L('learned') } }).success).toBe(true);
  });
});

describe('profile schema', () => {
  const profile = makeProfileSchema(z.string());
  test('accepts a minimal profile', () => {
    const r = profile.safeParse({
      name: 'Erol Çelik',
      about: L('about'),
      contacts: { github: 'https://github.com/erol-celik' },
    });
    expect(r.success).toBe(true);
  });
  test('requires a github link', () => {
    expect(profile.safeParse({ name: 'E', about: L('a'), contacts: {} }).success).toBe(false);
  });
  const base = { name: 'E', about: L('a'), contacts: { github: 'https://github.com/e' } };
  test('accepts academic and general CV files per language', () => {
    const r = profile.safeParse({ ...base, cv: { academic: { en: 'cv/a-en.pdf' }, general: { tr: 'cv/g-tr.pdf' } } });
    expect(r.success).toBe(true);
  });
  test('rejects the old flat cv shape', () => {
    expect(profile.safeParse({ ...base, cv: { tr: 'cv/x.pdf' } }).success).toBe(false);
  });
  test('accepts a plans list with done flags', () => {
    expect(profile.safeParse({ ...base, plans: [{ ...L('p'), done: true }, L('q')] }).success).toBe(true);
  });
});
