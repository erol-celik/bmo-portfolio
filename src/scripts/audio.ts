import { createSoundManager, type Sfx } from '../lib/sound';

/** Anything can ask for a sound effect without knowing about audio. */
export function sfx(name: Sfx) {
  document.dispatchEvent(new CustomEvent('sfx', { detail: name }));
}

export function setupRadio() {
  const radio = document.getElementById('radio')!;
  const bubble = document.getElementById('radio-bubble')!;
  const sound = createSoundManager(() => new AudioContext());

  const placeBubble = () => {
    const r = radio.getBoundingClientRect();
    const w = bubble.offsetWidth;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${Math.max(8, r.top - bubble.offsetHeight - 14)}px`;
  };
  const openBubble = () => {
    bubble.hidden = false;
    placeBubble();
    document.getElementById('radio-yes')?.focus();
  };
  const closeBubble = () => {
    bubble.hidden = true;
  };

  const toggle = () => {
    if (sound.enabled()) {
      sound.disable();
      closeBubble();
    } else if (bubble.hidden) openBubble();
    else closeBubble();
  };
  radio.addEventListener('click', toggle);
  radio.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  });
  document.getElementById('radio-yes')!.addEventListener('click', async () => {
    closeBubble();
    await sound.enable();
    sound.play('beep');
  });
  document.getElementById('radio-no')!.addEventListener('click', closeBubble);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeBubble());
  document.addEventListener('pointerdown', (e) => {
    const t = e.target as Element;
    if (!bubble.hidden && !bubble.contains(t) && !radio.contains(t)) closeBubble();
  });
  addEventListener('resize', () => !bubble.hidden && placeBubble());

  sound.onChange((on) => {
    radio.dataset.on = String(on);
    document.dispatchEvent(new CustomEvent('music', { detail: on }));
    // Embedded games follow the radio (Task 8).
    for (const frame of document.querySelectorAll<HTMLIFrameElement>('iframe[data-follows-radio]')) {
      frame.contentWindow?.postMessage({ type: 'portfolio:sound', on }, location.origin);
    }
  });
  document.addEventListener('sfx', (e) => sound.play((e as CustomEvent<Sfx>).detail));

  return sound;
}
