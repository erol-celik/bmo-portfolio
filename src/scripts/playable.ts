/** Mounts a playable tape (an iframe game) inside the TV when the device can play it. */

const GAME_W = 1920;
const GAME_H = 1080;
const canPlay = () => matchMedia('(pointer: fine) and (min-width: 1024px)').matches;

function mount(slot: HTMLElement) {
  const src = slot.dataset.src!;
  if (slot.dataset.desktopOnly === 'true' && !canPlay()) {
    slot.classList.add('is-fallback');
    return;
  }
  const frame = document.createElement('iframe');
  frame.id = 'game';
  frame.title = 'Game';
  frame.src = src;
  frame.dataset.followsRadio = '';
  frame.setAttribute('allow', 'autoplay');
  Object.assign(frame.style, { width: `${GAME_W}px`, height: `${GAME_H}px`, border: '0', transformOrigin: '0 0' });

  const box = document.createElement('div');
  box.className = 'tv-game';
  box.append(frame);
  slot.replaceChildren(box);

  // fit the whole game inside the TV screen: no scrolling to see its bottom
  const screen = slot.closest<HTMLElement>('.crt-scroll');
  const fit = () => {
    const maxW = slot.clientWidth;
    // the room left under the title and summary, so the whole game shows without scrolling
    const screenH = screen?.clientHeight ?? innerHeight;
    const top = screen ? slot.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop : 0;
    const maxH = Math.max(screenH - top - 28, screenH * 0.45);
    const scale = Math.min(maxW / GAME_W, maxH / GAME_H);
    frame.style.transform = `scale(${scale})`;
    box.style.width = `${GAME_W * scale}px`;
    box.style.height = `${GAME_H * scale}px`;
  };
  new ResizeObserver(fit).observe(slot);
  fit();

  frame.addEventListener('load', () => {
    const on = document.getElementById('radio')?.dataset.on === 'true';
    frame.contentWindow?.postMessage({ type: 'portfolio:sound', on }, location.origin);
    // keys typed in the game stay in the iframe; pass Escape out so it still closes the TV
    try {
      frame.contentWindow?.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
    } catch { /* cross-origin build: nothing to forward */ }
    frame.focus();
  });
}

export function setupPlayables() {
  document.addEventListener('tv:content', () => {
    for (const slot of document.querySelectorAll<HTMLElement>('#tv-body .tv-playable[data-src]')) mount(slot);
  });
}
