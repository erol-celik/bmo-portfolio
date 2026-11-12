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

  const fit = () => {
    const scale = box.clientWidth / GAME_W;
    frame.style.transform = `scale(${scale})`;
    box.style.height = `${GAME_H * scale}px`;
  };
  new ResizeObserver(fit).observe(box);
  fit();

  frame.addEventListener('load', () => {
    const on = document.getElementById('radio')?.dataset.on === 'true';
    frame.contentWindow?.postMessage({ type: 'portfolio:sound', on }, location.origin);
    frame.focus();
  });
}

export function setupPlayables() {
  document.addEventListener('tv:content', () => {
    for (const slot of document.querySelectorAll<HTMLElement>('#tv-body .tv-playable[data-src]')) mount(slot);
  });
}
