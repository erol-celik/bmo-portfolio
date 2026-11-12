import { storeLang } from '../lib/i18n';
import type { BoardItem } from '../lib/scene-state';
import { createController, instantAnimator } from './controller';
import { createNpc } from './npc';
import { createGsapAnimator } from './timelines';
import { setupRadio } from './audio';
import { setupPlayables } from './playable';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const npc = createNpc(document.getElementById('bmo') as unknown as SVGElement);
const motionAnimator = createGsapAnimator(npc);
const animate = () => (reducedMotion.matches ? instantAnimator : motionAnimator);
if (reducedMotion.matches) npc.start();

const slugs = [...document.querySelectorAll<SVGGElement>('.cassette')].map((c) => c.dataset.slug!);
const scene = createController({ slugs, animate });

function toggleLang() {
  const next = root.dataset.lang === 'tr' ? 'en' : 'tr';
  root.dataset.lang = next;
  root.lang = next;
  storeLang(next);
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
activate('#holo-close, #tv-close, #board-close, #board-item-close', () => scene.close());
activate('#lang-switch, #tv-lang', () => toggleLang());
activate('#corkboard', () => scene.dispatch({ type: 'openBoard' }));
activate('#board-view [data-board-item]', (el) =>
  scene.dispatch({ type: 'openItem', item: (el as HTMLElement).dataset.boardItem as BoardItem }),
);

// Tapping the dim area around a layer closes it.
for (const id of ['holo-backdrop', 'board-view', 'board-item-view']) {
  document.getElementById(id)?.addEventListener('click', (ev) => {
    if (ev.target === ev.currentTarget) scene.close();
  });
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') scene.close();
});

setupRadio();
setupPlayables();
scene.start();
