import { storeLang } from '../lib/i18n';
import type { BoardItem, DrawerId } from '../lib/scene-state';
import { showLogbookPage } from './views';
import { createController, instantAnimator } from './controller';
import { createNpc } from './npc';
import { createGsapAnimator } from './timelines';
import { setupRadio } from './audio';
import { setupPlayables } from './playable';
import { setupGallery } from './gallery';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const npc = createNpc(document.getElementById('bmo') as unknown as SVGElement);
const motionAnimator = createGsapAnimator(npc);
const animate = () => (reducedMotion.matches ? instantAnimator : motionAnimator);
if (reducedMotion.matches) npc.start();

const slugs = [...document.querySelectorAll<SVGGElement>('.cassette')].map((c) => c.dataset.slug!);
const scene = createController({ slugs, animate });

/** Image alt text can't be swapped by CSS like the text spans, so follow the language here. */
function syncAlts() {
  const tr = root.dataset.lang === 'tr';
  for (const img of document.querySelectorAll<HTMLImageElement>('img[data-alt-tr]')) {
    img.alt = (tr ? img.dataset.altTr : img.dataset.altEn) ?? img.alt;
  }
}
document.addEventListener('tv:content', syncAlts);
document.addEventListener('drawer:content', syncAlts);
syncAlts();

function toggleLang() {
  const next = root.dataset.lang === 'tr' ? 'en' : 'tr';
  root.dataset.lang = next;
  root.lang = next;
  storeLang(next);
  syncAlts();
}

const activate = (sel: string, fn: (el: Element, ev: Event) => void) => {
  document.addEventListener('click', (ev) => {
    const hit = (ev.target as Element | null)?.closest(sel);
    if (hit) fn(hit, ev);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const hit = (ev.target as Element | null)?.closest(sel);
    // native buttons already turn Enter/Space into clicks
    if (hit && !(hit instanceof HTMLButtonElement)) {
      ev.preventDefault();
      fn(hit, ev);
    }
  });
};

activate('.cassette', (el) => scene.dispatch({ type: 'select', slug: (el as SVGGElement).dataset.slug! }));
activate('#holo-play', () => scene.dispatch({ type: 'play' }));
activate('#holo-close, #board-close, #board-item-close, #drawer-close, #drawer-item-close', () => scene.close());
activate('#tv-close', () => scene.close(true));
activate('#lang-switch, #tv-lang, #drawer-lang', () => toggleLang());
activate('#corkboard', () => scene.dispatch({ type: 'openBoard' }));
activate('#board-view [data-board-item]', (el) =>
  scene.dispatch({ type: 'openItem', item: (el as HTMLElement).dataset.boardItem as BoardItem }),
);

activate('.drawer', (el) => scene.dispatch({ type: 'openDrawer', drawer: (el as SVGGElement).dataset.drawer as DrawerId }));
activate('#drawer-view [data-drawer-item]', (el) =>
  scene.dispatch({ type: 'openDrawerItem', id: (el as HTMLElement).dataset.drawerItem! }),
);
activate('#drawer-view [data-tab]', (el) => showLogbookPage((el as HTMLElement).dataset.tab!));

/** Resolves once the scene is back in the room with nothing open. */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (scene.state().mode === 'idle') return resolve();
    const on = (e: Event) => {
      if ((e as CustomEvent<{ mode: string }>).detail.mode !== 'idle') return;
      document.removeEventListener('scene:state', on);
      resolve();
    };
    document.addEventListener('scene:state', on);
  });
}

// "Related tapes" in the logbook: close the drawer, let the camera settle, then play that tape.
document.addEventListener('click', async (ev) => {
  const link = (ev.target as Element | null)?.closest<HTMLAnchorElement>('#drawer-view a[data-tape]');
  if (!link) return;
  ev.preventDefault();
  const slug = link.dataset.tape!;
  scene.close();
  await whenIdle();
  if (!reducedMotion.matches) await new Promise((r) => setTimeout(r, 420));
  scene.dispatch({ type: 'select', slug });
  scene.dispatch({ type: 'play' });
});

// Tapping the dim area around a layer closes it.
for (const id of ['holo-backdrop', 'board-view', 'board-item-view', 'drawer-view', 'drawer-item-view']) {
  document.getElementById(id)?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) scene.close();
  });
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') scene.close();
});

setupRadio();
setupPlayables();
setupGallery();
scene.start();

// The "pick a tape" hint goes away for good once any tape has been opened.
document.addEventListener('scene:state', (e) => {
  const mode = (e as CustomEvent<{ mode: string }>).detail?.mode ?? root.dataset.scene;
  if (mode !== 'preview' && mode !== 'tv' && mode !== 'inserting') return;
  root.classList.add('hinted');
  try { localStorage.setItem('portfolio.hinted', '1'); } catch {}
});
