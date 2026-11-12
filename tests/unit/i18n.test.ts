import { afterEach, describe, expect, test, vi } from 'vitest';
import { pickLang, readStoredLang, storeLang, t } from '../../src/lib/i18n';

describe('pickLang', () => {
  test('turkish browser gets turkish', () => {
    expect(pickLang(null, ['tr-TR'])).toBe('tr');
  });
  test('any other browser language gets english', () => {
    expect(pickLang(null, ['de-DE', 'en'])).toBe('en');
  });
  test('a stored choice wins over the browser', () => {
    expect(pickLang('en', ['tr'])).toBe('en');
  });
  test('an invalid stored value is ignored', () => {
    expect(pickLang('xx', ['tr'])).toBe('tr');
  });
});

describe('storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('broken localStorage reads as null and writes silently', () => {
    const throwing = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
    };
    vi.stubGlobal('localStorage', throwing);
    expect(readStoredLang()).toBeNull();
    expect(() => storeLang('tr')).not.toThrow();
  });

  test('missing localStorage reads as null', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(readStoredLang()).toBeNull();
  });
});

test('t picks the requested language', () => {
  expect(t({ tr: 'merhaba', en: 'hello' }, 'en')).toBe('hello');
});
