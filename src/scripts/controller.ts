import {
  isBusy,
  parseDeepLink,
  toSearch,
  transition,
  type BoardItem,
  type DrawerId,
  type SceneEvent,
  type SceneState,
} from '../lib/scene-state';
import { setBoard, setBoardItem, setDrawer, setDrawerItem, setHologram, setInserted, setTv, tapeTitle } from './views';

export interface Animator {
  intro(): Promise<void>;
  preview(slug: string | null): Promise<void>;
  insert(slug: string): Promise<void>;
  eject(slug: string): Promise<void>;
  zoomTv(on: boolean, slug?: string): Promise<void>;
  zoomBoard(on: boolean, item?: BoardItem): Promise<void>;
  /** Open (`on`) the drawer `which`, optionally with one item enlarged, or close everything. */
  drawer(on: boolean, which?: DrawerId, item?: string): Promise<void>;
  /** Jump straight to "tape inserted, TV zoomed" (deep links). */
  restoreTv(slug: string): void;
}

/** Shows and hides things with no motion. Also the reduced-motion animator. */
export const instantAnimator: Animator = {
  async intro() {},
  async preview(slug) {
    setHologram(slug);
  },
  async insert(slug) {
    setHologram(null);
    setInserted(slug, true, tapeTitle(slug));
  },
  async eject(slug) {
    setInserted(slug, false);
  },
  async zoomTv(on, slug) {
    setTv(on && slug ? slug : null);
  },
  async zoomBoard(on, item) {
    setBoard(on);
    setBoardItem(on && item ? item : null);
  },
  async drawer(on, which, item) {
    setDrawer(on && which ? which : null);
    setDrawerItem(on && item ? item : null);
  },
  restoreTv(slug) {
    setInserted(slug, true, tapeTitle(slug));
    setTv(slug);
  },
};

type HistoryMark = { scene: true };
const isOurs = (s: unknown): s is HistoryMark => typeof s === 'object' && s !== null && (s as HistoryMark).scene === true;

export function createController(opts: { slugs: string[]; animate: () => Animator }) {
  let state: SceneState = { mode: 'intro' };
  /** Back was pressed while an animation owned the scene; honour it once it settles. */
  let pendingClose = false;
  let backPending = false; // close() already called history.back(); wait for its popstate
  const root = document.documentElement;
  const publish = () => {
    root.dataset.scene = state.mode;
    document.dispatchEvent(new CustomEvent('scene:state', { detail: state }));
  };

  const url = (search: string) => `${location.pathname}${search}${location.hash}`;

  async function run(prev: SceneState, next: SceneState, e: SceneEvent) {
    const a = opts.animate();
    switch (next.mode) {
      case 'idle':
        if (prev.mode === 'intro') return;
        if (prev.mode === 'preview') await a.preview(null);
        if (prev.mode === 'board') await a.zoomBoard(false);
        if (prev.mode === 'drawer') await a.drawer(false);
        return;
      case 'preview':
        await a.preview(next.slug);
        return;
      case 'inserting':
        history.replaceState({ scene: true }, '', url(toSearch(next)));
        await a.preview(null);
        await a.insert(next.slug);
        await a.zoomTv(true, next.slug);
        dispatch({ type: 'animDone' });
        return;
      case 'tv':
        if (e.type === 'deepLink') a.restoreTv(next.slug);
        return;
      case 'ejecting':
        await a.zoomTv(false);
        await a.eject(next.slug);
        if (!isOurs(history.state)) history.replaceState(null, '', url(''));
        dispatch({ type: 'animDone' });
        return;
      case 'board':
        await a.zoomBoard(true);
        return;
      case 'boardItem':
        await a.zoomBoard(true, next.item);
        return;
      case 'drawer':
        await a.drawer(true, next.drawer);
        return;
      case 'drawerItem':
        await a.drawer(true, next.drawer, next.id);
        return;
    }
  }

  function dispatch(e: SceneEvent) {
    if (isBusy(state) && e.type !== 'animDone' && e.type !== 'introDone' && e.type !== 'deepLink') return;
    const prev = state;
    const next = transition(prev, e);
    if (next === prev) return;
    state = next;
    publish();
    const opensLayer =
      (next.mode === 'preview' && prev.mode === 'idle') ||
      (next.mode === 'board' && prev.mode === 'idle') ||
      next.mode === 'boardItem' ||
      (next.mode === 'drawer' && prev.mode === 'idle') ||
      next.mode === 'drawerItem';
    if (opensLayer) history.pushState({ scene: true }, '', url(''));
    void run(prev, next, e);
    if (pendingClose && !isBusy(state)) {
      pendingClose = false;
      if (state.mode !== 'idle') queueMicrotask(() => dispatch({ type: 'close' }));
    }
  }

  /** User asked to step back (✕, Esc, tapping outside). */
  /**
   * `evenWhileBusy`: the TV's own ✕, pressed once the screen shows but before the zoom settles, is
   * held and honoured; Esc during the insert is still ignored (it was meant for the hologram).
   */
  function close(evenWhileBusy = false) {
    if (state.mode === 'intro' || state.mode === 'idle') return;
    if (isBusy(state) && !evenWhileBusy) return;
    if (backPending) return; // a history.back() is already on its way
    if (isOurs(history.state)) {
      backPending = true;
      // popstate performs the close; while an animation owns the scene it is held until it settles
      history.back();
    }
    else if (isBusy(state)) pendingClose = true;
    else dispatch({ type: 'close' });
  }

  addEventListener('popstate', () => {
    backPending = false;
    if (isBusy(state)) pendingClose = state.mode !== 'intro';
    else if (state.mode !== 'idle') dispatch({ type: 'close' });
    // Forward into an entry the room already closed: keep the URL honest about the scene.
    else if (location.search) history.replaceState(null, '', url(''));
  });

  function start() {
    const link = parseDeepLink(location.search, opts.slugs);
    if (location.search && !link) history.replaceState(null, '', url(''));
    if (link) {
      dispatch(link);
      return;
    }
    publish();
    void opts
      .animate()
      .intro()
      .then(() => dispatch({ type: 'introDone' }));
  }

  return { dispatch, close, start, state: () => state };
}
