import { describe, expect, test } from 'vitest';
import {
  isBusy,
  parseDeepLink,
  toSearch,
  transition,
  type SceneEvent,
  type SceneState,
} from '../../src/lib/scene-state';

const cases: [SceneState, SceneEvent, SceneState][] = [
  [{ mode: 'intro' }, { type: 'introDone' }, { mode: 'idle' }],
  [{ mode: 'intro' }, { type: 'deepLink', slug: 'a' }, { mode: 'tv', slug: 'a' }],
  [{ mode: 'idle' }, { type: 'deepLink', slug: 'a' }, { mode: 'tv', slug: 'a' }],
  [{ mode: 'idle' }, { type: 'select', slug: 'a' }, { mode: 'preview', slug: 'a' }],
  [{ mode: 'preview', slug: 'a' }, { type: 'select', slug: 'b' }, { mode: 'preview', slug: 'b' }],
  [{ mode: 'preview', slug: 'a' }, { type: 'play' }, { mode: 'inserting', slug: 'a' }],
  [{ mode: 'preview', slug: 'a' }, { type: 'close' }, { mode: 'idle' }],
  [{ mode: 'inserting', slug: 'a' }, { type: 'animDone' }, { mode: 'tv', slug: 'a' }],
  [{ mode: 'tv', slug: 'a' }, { type: 'close' }, { mode: 'ejecting', slug: 'a' }],
  [{ mode: 'ejecting', slug: 'a' }, { type: 'animDone' }, { mode: 'idle' }],
  [{ mode: 'idle' }, { type: 'openBoard' }, { mode: 'board' }],
  [{ mode: 'board' }, { type: 'openItem', item: 'contact' }, { mode: 'boardItem', item: 'contact' }],
  [{ mode: 'boardItem', item: 'contact' }, { type: 'close' }, { mode: 'board' }],
  [{ mode: 'board' }, { type: 'close' }, { mode: 'idle' }],
];

describe('transition', () => {
  test.each(cases)('%j + %j', (from, event, to) => {
    expect(transition(from, event)).toEqual(to);
  });

  const ignored: [SceneState, SceneEvent][] = [
    [{ mode: 'inserting', slug: 'a' }, { type: 'select', slug: 'b' }],
    [{ mode: 'inserting', slug: 'a' }, { type: 'close' }],
    [{ mode: 'ejecting', slug: 'a' }, { type: 'play' }],
    [{ mode: 'ejecting', slug: 'a' }, { type: 'select', slug: 'b' }],
    [{ mode: 'intro' }, { type: 'select', slug: 'a' }],
    [{ mode: 'tv', slug: 'a' }, { type: 'select', slug: 'b' }],
    [{ mode: 'idle' }, { type: 'play' }],
    [{ mode: 'idle' }, { type: 'animDone' }],
    [{ mode: 'board' }, { type: 'select', slug: 'a' }],
  ];
  test.each(ignored)('%j ignores %j', (from, event) => {
    expect(transition(from, event)).toBe(from);
  });
});

test('isBusy is true only while an animation owns the scene', () => {
  expect(isBusy({ mode: 'intro' })).toBe(true);
  expect(isBusy({ mode: 'inserting', slug: 'a' })).toBe(true);
  expect(isBusy({ mode: 'ejecting', slug: 'a' })).toBe(true);
  expect(isBusy({ mode: 'idle' })).toBe(false);
  expect(isBusy({ mode: 'tv', slug: 'a' })).toBe(false);
});

describe('URL', () => {
  test('tv and inserting states carry the tape', () => {
    expect(toSearch({ mode: 'tv', slug: 'a' })).toBe('?tape=a');
    expect(toSearch({ mode: 'inserting', slug: 'a' })).toBe('?tape=a');
    expect(toSearch({ mode: 'preview', slug: 'a' })).toBe('');
    expect(toSearch({ mode: 'idle' })).toBe('');
  });
  test('a known tape becomes a deep link', () => {
    expect(parseDeepLink('?tape=a', ['a'])).toEqual({ type: 'deepLink', slug: 'a' });
  });
  test('an unknown or missing tape is ignored', () => {
    expect(parseDeepLink('?tape=nope', ['a'])).toBeNull();
    expect(parseDeepLink('', ['a'])).toBeNull();
    expect(parseDeepLink('?other=1', ['a'])).toBeNull();
  });
});
