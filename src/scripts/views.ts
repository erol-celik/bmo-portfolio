import type { BoardItem, DrawerId } from '../lib/scene-state';

/** DOM helpers shared by every animator: they only swap content and visibility. */

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);

function fill(target: HTMLElement, templateSel: string): boolean {
  const tpl = $<HTMLTemplateElement>(templateSel);
  if (!tpl) return false;
  target.replaceChildren(tpl.content.cloneNode(true));
  return true;
}

export const el = {
  holoBackdrop: () => $('#holo-backdrop')!,
  hologram: () => $('#hologram')!,
  holoBody: () => $('#holo-body')!,
  tvView: () => $('#tv-view')!,
  tvBody: () => $('#tv-body')!,
  boardView: () => $('#board-view')!,
  boardItemView: () => $('#board-item-view')!,
  boardItemBody: () => $('#board-item-body')!,
  drawerView: () => $('#drawer-view')!,
  drawerItemView: () => $('#drawer-item-view')!,
  drawerItemBody: () => $('#drawer-item-body')!,
  drawerFront: (which: DrawerId) => $<SVGGElement>(`#drawer-${which} .drawer-front`),
  tapePlace: (slug: string) => $<SVGGElement>(`[data-place="tape:${CSS.escape(slug)}"]`),
  tvInsert: () => $<SVGTextElement>('#tv-insert'),
  tvIdle: () => $<SVGElement>('#tv-idle'),
  tvTitle: () => $<SVGTextElement>('#tv-title'),
};

export function setHologram(slug: string | null): HTMLElement | null {
  const back = el.holoBackdrop();
  if (!slug) {
    back.hidden = true;
    return null;
  }
  fill(el.holoBody(), `template[data-holo="${CSS.escape(slug)}"]`);
  back.hidden = false;
  return el.hologram();
}

export function setTv(slug: string | null): HTMLElement | null {
  const view = el.tvView();
  if (!slug) {
    view.hidden = true;
    el.tvBody().replaceChildren();
    return null;
  }
  fill(el.tvBody(), `template[data-tv="${CSS.escape(slug)}"]`);
  view.hidden = false;
  el.tvBody().scrollTop = 0;
  document.dispatchEvent(new CustomEvent('tv:content', { detail: slug }));
  return view;
}

export function setBoard(open: boolean): void {
  el.boardView().hidden = !open;
}

export function setBoardItem(item: BoardItem | null): void {
  const view = el.boardItemView();
  if (!item) {
    view.hidden = true;
    return;
  }
  fill(el.boardItemBody(), `template[data-board-content="${item}"]`);
  view.hidden = false;
}

/** Show the logbook page `id` and mark its tab (local UI state, no history entry). */
export function showLogbookPage(id: string): void {
  const view = el.drawerView();
  for (const tab of view.querySelectorAll<HTMLElement>('[data-tab]')) tab.setAttribute('aria-selected', String(tab.dataset.tab === id));
  for (const page of view.querySelectorAll<HTMLElement>('[data-page]')) page.hidden = page.dataset.page !== id;
}

export function setDrawer(which: DrawerId | null): void {
  const view = el.drawerView();
  if (!which) {
    view.hidden = true;
    return;
  }
  const wasOpen = !view.hidden && view.dataset.open === which;
  for (const panel of view.querySelectorAll<HTMLElement>('[data-panel]')) panel.hidden = panel.dataset.panel !== which;
  view.dataset.open = which;
  view.setAttribute('aria-labelledby', `drawer-heading-${which}`);
  if (!wasOpen) {
    const first = view.querySelector<HTMLElement>('[data-tab]');
    if (first?.dataset.tab) showLogbookPage(first.dataset.tab);
  }
  view.hidden = false;
}

export function setDrawerItem(id: string | null): void {
  const view = el.drawerItemView();
  if (!id) {
    view.hidden = true;
    return;
  }
  fill(el.drawerItemBody(), `template[data-drawer-item="${CSS.escape(id)}"]`);
  el.drawerItemBody().querySelector('h2')?.setAttribute('id', 'drawer-item-heading');
  view.hidden = false;
  document.dispatchEvent(new CustomEvent('drawer:content', { detail: id }));
}

/** Tape leaves the pile and its title shows on the room TV (or the reverse). */
export function setInserted(slug: string, inserted: boolean, title = ''): void {
  const place = el.tapePlace(slug);
  if (place) place.style.visibility = inserted ? 'hidden' : '';
  const insert = el.tvInsert();
  const t = el.tvTitle();
  if (insert) insert.style.opacity = inserted ? '0' : '';
  const idle = el.tvIdle();
  if (idle) idle.style.opacity = inserted ? '0' : '';
  if (t) {
    t.textContent = inserted ? title : '';
    t.style.opacity = inserted ? '1' : '0';
  }
}

export function tapeTitle(slug: string): string {
  return el.tapePlace(slug)?.querySelector('.cassette')?.getAttribute('aria-label') ?? slug;
}
