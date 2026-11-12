import { to } from './anim';
import type { SceneState } from '../lib/scene-state';

export type Mood = 'idle' | 'happy' | 'bored' | 'surprised';
export type LookTarget = 'cassettes' | 'board' | 'tv' | 'viewer';

const BORED_AFTER_MS = 20_000;

/** The little console's face: moods, blinking, glances and boredom. */
export function createNpc(root: SVGElement) {
  const faces = [...root.querySelectorAll<SVGGElement>('[data-face]')];
  const eyes = root.querySelector<SVGGElement>('#bmo-eyes');
  let mood: Mood = 'idle';
  let blinkTimer = 0;
  let boredTimer = 0;
  let glanceTimer = 0;
  let running = false;

  const show = (face: string) => {
    for (const f of faces) f.style.display = f.dataset.face === face ? '' : 'none';
  };

  function setMood(m: Mood) {
    mood = m;
    root.dataset.mood = m;
    show(m);
  }

  function lookAt(target: LookTarget) {
    if (!eyes) return;
    const mobile = document.getElementById('room')?.dataset.layout === 'mobile';
    const offsets: Record<LookTarget, [number, number]> = {
      viewer: [0, 0],
      cassettes: mobile ? [0, 4] : [5, 3],
      board: mobile ? [-4, -4] : [-5, -3],
      tv: mobile ? [4, -3] : [5, -2],
    };
    const [x, y] = offsets[target];
    to(eyes, { x, y, duration: 0.2, ease: 'power2.out', overwrite: true });
  }

  function scheduleBlink() {
    blinkTimer = window.setTimeout(() => {
      if (mood === 'idle') {
        show('blink');
        window.setTimeout(() => mood === 'idle' && show('idle'), 130);
      }
      if (running) scheduleBlink();
    }, 3000 + Math.random() * 3000);
  }

  function poke() {
    if (mood === 'bored') setMood('idle');
    window.clearTimeout(boredTimer);
    boredTimer = window.setTimeout(() => {
      if (document.documentElement.dataset.scene === 'idle') setMood('bored');
    }, BORED_AFTER_MS);
  }

  function onState(e: Event) {
    const s = (e as CustomEvent<SceneState>).detail;
    if (s.mode === 'board' || s.mode === 'boardItem') lookAt('board');
    else if (s.mode === 'tv') lookAt('tv');
    else if (s.mode === 'idle') {
      setMood('idle');
      lookAt('viewer');
    }
  }

  function onHover(e: Event) {
    if (!(e.target as Element | null)?.closest?.('.cassette')) return;
    lookAt('cassettes');
    window.clearTimeout(glanceTimer);
    glanceTimer = window.setTimeout(() => document.documentElement.dataset.scene === 'idle' && lookAt('viewer'), 1500);
  }

  function start() {
    if (running) return;
    running = true;
    scheduleBlink();
    poke();
    for (const ev of ['pointerdown', 'pointermove', 'keydown']) addEventListener(ev, poke, { passive: true });
    document.addEventListener('pointerover', onHover);
    document.addEventListener('scene:state', onState);
  }

  function stop() {
    running = false;
    window.clearTimeout(blinkTimer);
    window.clearTimeout(boredTimer);
    window.clearTimeout(glanceTimer);
    for (const ev of ['pointerdown', 'pointermove', 'keydown']) removeEventListener(ev, poke);
    document.removeEventListener('pointerover', onHover);
    document.removeEventListener('scene:state', onState);
  }

  return { setMood, lookAt, start, stop };
}

export type Npc = ReturnType<typeof createNpc>;
