import { describe, expect, test } from 'vitest';
import { formatDay, formatPeriod } from '../../src/lib/dates';

describe('formatDay', () => {
  test('writes YYYY-MM-DD as DD.MM.YYYY', () => expect(formatDay('2026-07-16')).toBe('16.07.2026'));
});

describe('formatPeriod', () => {
  test('a range in both languages', () => {
    expect(formatPeriod('2026-06/2026-07', 'en')).toBe('Jun 2026 – Jul 2026');
    expect(formatPeriod('2026-08/2026-09', 'tr')).toBe('Ağu 2026 – Eyl 2026');
  });
  test('an ongoing period', () => {
    expect(formatPeriod('2026-10', 'en', true)).toBe('Oct 2026 – present');
    expect(formatPeriod('2026-10', 'tr', true)).toBe('Eki 2026 – devam ediyor');
  });
  test('a single month or year', () => {
    expect(formatPeriod('2026-09', 'en')).toBe('Sep 2026');
    expect(formatPeriod('2026', 'tr')).toBe('2026');
  });
});
