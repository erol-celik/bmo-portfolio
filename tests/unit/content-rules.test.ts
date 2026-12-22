import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_ON_RUG } from '../../src/lib/layout';

const DIR = join(process.cwd(), 'src/content/cassettes');
const tapes = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), raw: readFileSync(join(DIR, f), 'utf8') }))
  .map((t) => ({ ...t, data: JSON.parse(t.raw) }));
const bySlug = (slug: string) => tapes.find((t) => t.slug === slug)?.data;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe('cassette content rules', () => {
  it('has exactly fourteen tapes', () => {
    expect(tapes.map((t) => t.slug).sort()).toEqual(
      [
        'all-reader', 'bookhub', 'carbon-emission', 'dream-catcher', 'lan-mistrust', 'maintkg', 'my-sticky-note', 'nextion-tetris',
        'plaka', 'portfolio-tape', 'portgame', 'sasi', 'sticky-reminder', 'uab-chatbot',
      ],
    );
  });

  it('follows the agreed order', () => {
    const order = [...tapes].sort((a, b) => a.data.order - b.data.order).map((t) => t.slug);
    expect(order).toEqual([
      'portgame', 'bookhub', 'maintkg', 'sticky-reminder', 'all-reader', 'uab-chatbot', 'sasi',
      'plaka', 'nextion-tetris', 'my-sticky-note', 'dream-catcher', 'lan-mistrust', 'carbon-emission', 'portfolio-tape',
    ]);
  });

  it('keeps the rug uncrowded: the rest of the tapes are boxed', () => {
    expect(tapes.filter((t) => !t.data.boxed).length).toBeLessThanOrEqual(MAX_ON_RUG);
  });

  it('gives every tape its own colour', () => {
    const colors = tapes.map((t) => t.data.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
  });

  it('keeps the thesis tape free of results', () => {
    const c = bySlug('carbon-emission');
    expect(c.status).toBe('in-progress');
    expect(c.noResults).toBe(true);
    for (const lang of ['tr', 'en']) {
      expect(c.summary[lang]).not.toMatch(/\d/);
      expect(c.description[lang]).not.toMatch(/\d/);
    }
    expect(c.media?.gallery ?? []).toHaveLength(0);
    for (const lang of ['tr', 'en']) expect(c.description[lang]).not.toMatch(/will be published|yayımlanacak/i);
  });

  it('keeps the course paper tape free of results and links', () => {
    const l = bySlug('lan-mistrust');
    expect(l.status).toBe('in-progress');
    expect(l.noResults).toBe(true);
    expect(l.links).toBeUndefined();
  });

  it('lists the LLM in the dream journal, as on the CV', () => {
    expect(bySlug('dream-catcher').tech).toContain('OpenAI API');
  });

  it('uses no digits in any summary or description', () => {
    for (const t of tapes)
      for (const lang of ['tr', 'en']) {
        expect(t.data.summary[lang], `${t.slug} ${lang}`).not.toMatch(/\d/);
        expect(t.data.description[lang], `${t.slug} ${lang}`).not.toMatch(/\d/);
      }
  });

  it('avoids buzzwords', () => {
    for (const t of tapes)
      expect(JSON.stringify([t.data.summary, t.data.description]), t.slug).not.toMatch(
        /leverag|seamless|robust|cutting-edge|passionate|state-of-the-art|son teknoloji|kusursuz/i,
      );
  });

  it('marks the robot as the fastest car of the challenge', () => {
    const s = bySlug('sasi');
    expect(s.highlight.en).toMatch(/fastest/i);
    expect(s.highlight.tr).toMatch(/en hızlı/i);
  });

  it('never links private repositories', () => {
    for (const slug of ['uab-chatbot', 'sasi', 'carbon-emission', 'nextion-tetris', 'plaka', 'lan-mistrust']) expect(bySlug(slug).links?.github).toBeUndefined();
  });

  it('never names the character', () => {
    // Link URLs may carry the user-approved repo name "bmo-portfolio"; visible text may not.
    for (const t of tapes) expect(JSON.stringify({ ...t.data, links: undefined }), t.slug).not.toMatch(/BMO|Beemo|Adventure Time/i);
  });

  it('keeps summaries to one sentence and descriptions to 80-160 words', () => {
    for (const t of tapes) {
      for (const lang of ['tr', 'en']) {
        expect(t.data.summary[lang].match(/[.!?](\s|$)/g)?.length ?? 0, `${t.slug} ${lang} summary`).toBeLessThanOrEqual(1);
        const n = words(t.data.description[lang]);
        expect(n, `${t.slug} ${lang} description words`).toBeGreaterThanOrEqual(80);
        expect(n, `${t.slug} ${lang} description words`).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe('profile', () => {
  it('ships no draft or placeholder text', () => {
    const raw = readFileSync(join(process.cwd(), 'src/content/profile/profile.json'), 'utf8');
    expect(raw).not.toMatch(/taslak|draft|todo|lorem|placeholder/i);
  });
});
