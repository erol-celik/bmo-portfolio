import { set, timeline, to } from './anim';
import type { SceneState } from '../lib/scene-state';

export type Mood = 'idle' | 'happy' | 'bored' | 'surprised' | 'sad';
export type LookTarget = 'cassettes' | 'board' | 'tv' | 'viewer';

const BORED_AFTER_MS = 20_000;
/** Pointer this far (px) from the pile of tapes makes the console sad; back within NEAR cheers it up. */
const FAR_PX = 260;
const NEAR_PX = 160;
/** How far the pupils may travel inside the screen, in the console's local units. */
const EYE_X = 6;
const EYE_Y = 4.5;
const DANCE_ORIGIN = '70 205';

/** Distance from (x, y) to a rectangle (0 inside it). */
export function distToRect(x: number, y: number, r: { left: number; top: number; right: number; bottom: number }): number {
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  return Math.hypot(dx, dy);
}

/** Pupil offset for a pointer at (dx, dy) px from the eyes: follows the direction, eases off with distance. */
export function eyeOffset(dx: number, dy: number): [number, number] {
  const d = Math.hypot(dx, dy);
  if (d < 1) return [0, 0];
  const k = Math.min(1, d / 260);
  return [(dx / d) * EYE_X * k, (dy / d) * EYE_Y * k];
}

/** The little console's face: moods, blinking, glances, following the pointer, dancing to music. */
export function createNpc(root: SVGElement) {
  const faces = [...root.querySelectorAll<SVGGElement>('[data-face]')];
  const eyes = root.querySelector<SVGGElement>('#bmo-eyes');
  const dancer = root.querySelector<SVGGElement>('#bmo-dance');
  const notes = [...root.querySelectorAll<SVGGElement>('.bmo-note')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let mood: Mood = 'idle';
  let blinkTimer = 0;
  let boredTimer = 0;
  let glanceTimer = 0;
  let running = false;
  let music = false;
  let far = false;
  let following = true;
  let frame = 0;
  let pointer: { x: number; y: number } | null = null;
  let dance: ReturnType<typeof timeline> | null = null;

  const scene = () => document.documentElement.dataset.scene ?? 'idle';
  const show = (face: string) => {
    for (const f of faces) f.style.display = f.dataset.face === face ? '' : 'none';
  };

  function setMood(m: Mood) {
    mood = m;
    root.dataset.mood = m;
    show(m);
  }

  /** The mood the console settles into when nothing is happening. */
  const restingMood = (): Mood => (music ? 'happy' : far ? 'sad' : 'idle');

  function lookAt(target: LookTarget) {
    if (!eyes) return;
    following = target === 'viewer';
    if (following && pointer) return track();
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

  /** Eyes follow the pointer anywhere on the page; mood follows its distance from the tapes. */
  function track() {
    frame = 0;
    if (!pointer || !eyes) return;
    const s = scene();
    if (following && (s === 'idle' || s === 'preview')) {
      const r = (root.querySelector('#bmo-screen') as SVGGraphicsElement | null)?.getBoundingClientRect();
      if (r) {
        const [x, y] = eyeOffset(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2));
        to(eyes, { x, y, duration: 0.25, ease: 'power2.out', overwrite: true });
      }
    }
    if (s !== 'idle') return;
    const tapes = [...document.querySelectorAll<SVGGElement>('[data-place^="tape:"]')].map((t) => t.getBoundingClientRect()).filter((r) => r.width > 0);
    if (!tapes.length) return;
    const box = {
      left: Math.min(...tapes.map((r) => r.left)),
      top: Math.min(...tapes.map((r) => r.top)),
      right: Math.max(...tapes.map((r) => r.right)),
      bottom: Math.max(...tapes.map((r) => r.bottom)),
    };
    const d = distToRect(pointer.x, pointer.y, box);
    const wasFar = far;
    if (d > FAR_PX) far = true;
    else if (d < NEAR_PX) far = false;
    if (far !== wasFar && (mood === 'idle' || mood === 'sad' || mood === 'bored')) setMood(restingMood());
  }

  function onPointer(e: PointerEvent) {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointer = { x: e.clientX, y: e.clientY };
    if (!frame) frame = requestAnimationFrame(track);
  }

  function startDance() {
    if (dance || reduced.matches || !dancer) return;
    const tl = timeline({ repeat: -1 });
    tl.fromTo(dancer, { rotation: -4, svgOrigin: DANCE_ORIGIN }, { rotation: 4, svgOrigin: DANCE_ORIGIN, duration: 0.45, ease: 'sine.inOut', yoyo: true, repeat: 1 });
    notes.forEach((n, i) => {
      tl.fromTo(
        n,
        { opacity: 0, x: 0, y: 0, scale: 0.6, svgOrigin: '70 60' },
        {
          keyframes: [
            { opacity: 1, y: -18, x: i % 2 ? 6 : -6, scale: 1, duration: 0.45, ease: 'sine.out' },
            { opacity: 0, y: -46, x: i % 2 ? -4 : 4, duration: 0.9, ease: 'sine.in' },
          ],
        },
        i * 0.45,
      );
    });
    dance = tl;
  }

  function stopDance() {
    if (!dance) return;
    dance.tl.kill();
    dance = null;
    if (dancer) to(dancer, { rotation: 0, svgOrigin: DANCE_ORIGIN, duration: 0.25, ease: 'power2.out' });
    set(notes, { opacity: 0 });
  }

  /** Dance only while the room itself is on screen. */
  function syncDance() {
    if (music && scene() === 'idle') startDance();
    else stopDance();
  }

  function onMusic(e: Event) {
    music = (e as CustomEvent<boolean>).detail;
    if (scene() === 'idle') setMood(restingMood());
    syncDance();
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
    if (mood === 'bored') setMood(restingMood());
    window.clearTimeout(boredTimer);
    boredTimer = window.setTimeout(() => {
      if (scene() === 'idle' && !music) setMood('bored');
    }, BORED_AFTER_MS);
  }

  function onState(e: Event) {
    const s = (e as CustomEvent<SceneState>).detail;
    if (s.mode === 'board' || s.mode === 'boardItem') lookAt('board');
    else if (s.mode === 'tv') lookAt('tv');
    else if (s.mode === 'idle') {
      setMood(restingMood());
      lookAt('viewer');
    }
    syncDance();
  }

  function onHover(e: Event) {
    if (!(e.target as Element | null)?.closest?.('.cassette')) return;
    lookAt('cassettes');
    window.clearTimeout(glanceTimer);
    glanceTimer = window.setTimeout(() => scene() === 'idle' && lookAt('viewer'), 1500);
  }

  function start() {
    if (running) return;
    running = true;
    scheduleBlink();
    poke();
    for (const ev of ['pointerdown', 'pointermove', 'keydown']) addEventListener(ev, poke, { passive: true });
    addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerover', onHover);
    document.addEventListener('scene:state', onState);
  }

  function stop() {
    running = false;
    window.clearTimeout(blinkTimer);
    window.clearTimeout(boredTimer);
    window.clearTimeout(glanceTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    stopDance();
    for (const ev of ['pointerdown', 'pointermove', 'keydown']) removeEventListener(ev, poke);
    removeEventListener('pointermove', onPointer);
    document.removeEventListener('pointerover', onHover);
    document.removeEventListener('scene:state', onState);
  }

  // Music can start before the intro hands the console over, so listen from the start.
  document.addEventListener('music', onMusic);

  return { setMood, lookAt, start, stop };
}

export type Npc = ReturnType<typeof createNpc>;
