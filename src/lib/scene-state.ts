export type BoardItem = 'photo' | 'about' | 'contact' | 'cv' | 'todo';
export type DrawerId = 'certificates' | 'internships' | 'tapes';

export type SceneState =
  | { mode: 'intro' }
  | { mode: 'idle' }
  | { mode: 'preview'; slug: string }
  | { mode: 'inserting'; slug: string }
  | { mode: 'tv'; slug: string }
  | { mode: 'ejecting'; slug: string }
  | { mode: 'board' }
  | { mode: 'boardItem'; item: BoardItem }
  | { mode: 'drawer'; drawer: DrawerId }
  | { mode: 'drawerItem'; drawer: DrawerId; id: string };

export type SceneEvent =
  | { type: 'introDone' }
  | { type: 'select'; slug: string }
  | { type: 'play' }
  | { type: 'animDone' }
  | { type: 'close' }
  | { type: 'openBoard' }
  | { type: 'openItem'; item: BoardItem }
  | { type: 'deepLink'; slug: string }
  | { type: 'openDrawer'; drawer: DrawerId }
  | { type: 'openDrawerItem'; id: string };

/** Pure scene transitions. Events that make no sense in a state return that same state object. */
export function transition(s: SceneState, e: SceneEvent): SceneState {
  switch (s.mode) {
    case 'intro':
      if (e.type === 'introDone') return { mode: 'idle' };
      if (e.type === 'deepLink') return { mode: 'tv', slug: e.slug };
      return s;
    case 'idle':
      if (e.type === 'select') return { mode: 'preview', slug: e.slug };
      if (e.type === 'deepLink') return { mode: 'tv', slug: e.slug };
      if (e.type === 'openBoard') return { mode: 'board' };
      if (e.type === 'openDrawer') return { mode: 'drawer', drawer: e.drawer };
      return s;
    case 'preview':
      if (e.type === 'select') return e.slug === s.slug ? s : { mode: 'preview', slug: e.slug };
      if (e.type === 'play') return { mode: 'inserting', slug: s.slug };
      if (e.type === 'close') return { mode: 'idle' };
      return s;
    case 'inserting':
      return e.type === 'animDone' ? { mode: 'tv', slug: s.slug } : s;
    case 'tv':
      return e.type === 'close' ? { mode: 'ejecting', slug: s.slug } : s;
    case 'ejecting':
      return e.type === 'animDone' ? { mode: 'idle' } : s;
    case 'board':
      if (e.type === 'openItem') return { mode: 'boardItem', item: e.item };
      if (e.type === 'close') return { mode: 'idle' };
      return s;
    case 'boardItem':
      return e.type === 'close' ? { mode: 'board' } : s;
    case 'drawer':
      if (e.type === 'openDrawerItem') return { mode: 'drawerItem', drawer: s.drawer, id: e.id };
      if (e.type === 'close') return { mode: 'idle' };
      return s;
    case 'drawerItem':
      return e.type === 'close' ? { mode: 'drawer', drawer: s.drawer } : s;
  }
}

export function isBusy(s: SceneState): boolean {
  return s.mode === 'intro' || s.mode === 'inserting' || s.mode === 'ejecting';
}

export function toSearch(s: SceneState): string {
  return s.mode === 'tv' || s.mode === 'inserting' ? `?tape=${encodeURIComponent(s.slug)}` : '';
}

export function parseDeepLink(search: string, slugs: readonly string[]): SceneEvent | null {
  const slug = new URLSearchParams(search).get('tape');
  return slug && slugs.includes(slug) ? { type: 'deepLink', slug } : null;
}
