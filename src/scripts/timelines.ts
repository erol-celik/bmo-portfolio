import { gsap } from 'gsap';
import { rollStatic } from '../lib/rng';
import type { BoardItem } from '../lib/scene-state';
import { fromTo, set, timeline, to } from './anim';
import type { Animator } from './controller';
import type { Npc } from './npc';
import { sfx } from './audio';
import { el, setBoard, setBoardItem, setHologram, setInserted, setTv, tapeTitle } from './views';

const VISITS_KEY = 'portfolio.visits';
const HIP_L = '42 168';
const HIP_R = '98 168';
const SHOULDER_L = '2 92';
const SHOULDER_R = '138 92';
const SIT_LEG = 48;
const SIT_DROP = 22;
const ARM_REST = 18;

const q = <T extends Element = SVGGraphicsElement>(s: string) => document.querySelector<T>(s)!;

function readVisits(): number {
  try {
    return Number(localStorage.getItem(VISITS_KEY)) || 0;
  } catch {
    return 0;
  }
}
function bumpVisits(n: number) {
  try {
    localStorage.setItem(VISITS_KEY, String(n + 1));
  } catch {
    /* private mode: every visit is a first visit */
  }
}

/** Point (px, py) of `node`'s local space, expressed in #camera's space. */
function inCamera(node: SVGGraphicsElement, px: number, py: number) {
  const camera = q('#camera');
  const m = camera.getCTM()!.inverse().multiply(node.getCTM()!);
  return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
}

export function createGsapAnimator(npc: Npc): Animator {
  const bmo = q('#bmo');
  const body = q('#bmo-body');
  const legL = q('#bmo-leg-l');
  const legR = q('#bmo-leg-r');
  const armL = q('#bmo-arm-l');
  const armR = q('#bmo-arm-r');
  const cables = document.querySelectorAll('.bmo-cable');
  const camera = q('#camera');
  const tvGlow = q('#tv-glow');
  const tvInsert = q('#tv-insert');
  const tvBoot = q('#tv-boot');
  const tvTitle = q<SVGTextElement>('#tv-title');
  const tvStatic = q('#tv-static');
  let blink: gsap.core.Tween | null = null;
  let boardOpen = false;
  // A later call to preview()/zoomBoard() supersedes an earlier one still awaiting its tween.
  let holoGen = 0;
  let boardGen = 0;

  // Take ownership of every pose transform (replaces the SVG attributes).
  set(legL, { rotation: SIT_LEG, svgOrigin: HIP_L });
  set(legR, { rotation: -SIT_LEG, svgOrigin: HIP_R });
  set(armL, { rotation: ARM_REST, svgOrigin: SHOULDER_L });
  set(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R });
  set(body, { y: SIT_DROP });

  const startBlink = () => {
    blink?.kill();
    set(tvInsert, { opacity: 1 });
    blink = to(tvInsert, { opacity: 0.25, duration: 0.55, repeat: -1, yoyo: true, ease: 'steps(1)' });
  };
  const stopBlink = () => {
    blink?.kill();
    blink = null;
  };

  const staticFlash = (target: gsap.TweenTarget, peak = 0.9) => {
    if (!rollStatic(Math.random)) return null;
    sfx('static');
    return fromTo(target, { opacity: peak }, { opacity: 0, duration: 0.3, ease: 'steps(4)' });
  };

  const stand = (t: ReturnType<typeof timeline>, pos?: gsap.Position, d = 0.25) =>
    t
      .to(legL, { rotation: 0, svgOrigin: HIP_L, duration: d, ease: 'back.out(2)' }, pos)
      .to(legR, { rotation: 0, svgOrigin: HIP_R, duration: d, ease: 'back.out(2)' }, '<')
      .to(body, { y: 0, duration: d, ease: 'back.out(2)' }, '<');
  const sit = (t: ReturnType<typeof timeline>, pos?: gsap.Position, d = 0.3) =>
    t
      .to(legL, { rotation: SIT_LEG, svgOrigin: HIP_L, duration: d, ease: 'back.out(1.6)' }, pos)
      .to(legR, { rotation: -SIT_LEG, svgOrigin: HIP_R, duration: d, ease: 'back.out(1.6)' }, '<')
      .to(body, { y: SIT_DROP, duration: d, ease: 'back.out(1.6)' }, '<');

  // The "camera" moves the whole <svg> element with a CSS transform, so the
  // browser scales an already-painted layer instead of repainting the scene.
  const room = q<SVGSVGElement>('#room');
  function cameraTo(target: Element, fill: number, d: number) {
    set(room, { x: 0, y: 0, scale: 1 });
    const r = target.getBoundingClientRect();
    const scale = fill * Math.min(innerWidth / r.width, innerHeight / r.height);
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    room.style.willChange = 'transform';
    return to(room, {
      transformOrigin: '0 0',
      scale,
      x: innerWidth / 2 - cx * scale,
      y: innerHeight / 2 - cy * scale,
      duration: d,
      ease: 'power2.in',
    });
  }
  const cameraHome = (d: number) =>
    to(room, { scale: 1, x: 0, y: 0, duration: d, ease: 'power2.out', onComplete: () => { room.style.willChange = ''; } });

  function flyingClone(slug: string) {
    const place = el.tapePlace(slug)!;
    const clone = place.cloneNode(true) as SVGGElement;
    clone.removeAttribute('data-place');
    clone.style.visibility = '';
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelector('.cassette')?.removeAttribute('tabindex');
    clone.style.pointerEvents = 'none';
    camera.appendChild(clone);
    return { place, clone };
  }

  const slotPoint = () => inCamera(q('#bmo-slot'), 51, 107.5);

  return {
    async intro() {
      const visits = readVisits();
      bumpVisits(visits);
      const first = visits === 0;
      document.documentElement.classList.remove('intro-pending');
      const t = timeline();
      t.set(bmo, { opacity: 0, x: first ? -150 : 0 })
        .set(cables, { opacity: 0 })
        .set([tvGlow, tvInsert, tvBoot], { opacity: 0 })
        .set([legL, legR], { rotation: 0 })
        .set(body, { y: 0 })
        .call(() => npc.setMood('happy'))
        .to(bmo, { opacity: 1, duration: 0.2 })
        // wave
        .to(armR, { rotation: -125, svgOrigin: SHOULDER_R, duration: 0.18, ease: 'power2.out' })
        .to(armR, { rotation: -85, svgOrigin: SHOULDER_R, duration: 0.12, repeat: first ? 3 : 1, yoyo: true, ease: 'sine.inOut' })
        .to(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R, duration: 0.15 });
      if (first) {
        t.to(bmo, { x: 0, duration: 0.6, ease: 'sine.inOut' })
          .to(body, { keyframes: [{ y: -4 }, { y: 0 }, { y: -4 }, { y: 0 }], duration: 0.6 }, '<')
          .to(legL, { rotation: 14, svgOrigin: HIP_L, duration: 0.15, repeat: 3, yoyo: true }, '<')
          .to(legR, { rotation: 14, svgOrigin: HIP_R, duration: 0.15, repeat: 3, yoyo: true }, '<');
      }
      t.to(armR, { rotation: -55, svgOrigin: SHOULDER_R, duration: 0.12 })
        .to(cables, { opacity: 1, duration: 0.18 }, '<')
        .to(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R, duration: 0.12 })
        .to(tvGlow, { opacity: 1, duration: 0.2 }, '<')
        .call(() => sfx('tvOn'), '<');
      if (first) {
        t.to(tvBoot, { opacity: 1, duration: 0.05 }).to(tvBoot, { opacity: 0, duration: 0.08 }, '+=0.5');
      }
      t.to(tvInsert, { opacity: 1, duration: 0.12 });
      sit(t, '<', 0.28);
      t.call(() => npc.setMood('idle'));
      await t.done();
      startBlink();
      npc.start();
    },

    async preview(slug) {
      const holo = el.hologram();
      const gen = ++holoGen;
      gsap.killTweensOf(holo);
      if (!slug) {
        if (el.holoBackdrop().hidden) return;
        await new Promise<void>((r) => to(holo, { scale: 0.3, opacity: 0, duration: 0.13, ease: 'power2.in', onComplete: r }));
        if (gen !== holoGen) return;
        setHologram(null);
        set(holo, { scale: 1, opacity: 1 });
        return;
      }
      set(holo, { scale: 1, opacity: 1 });
      const wasOpen = !el.holoBackdrop().hidden;
      setHologram(slug);
      npc.lookAt('cassettes');
      if (wasOpen) {
        fromTo(holo, { opacity: 0.35 }, { opacity: 1, duration: 0.18, ease: 'steps(3)' });
        return;
      }
      npc.setMood('surprised');
      window.setTimeout(() => npc.setMood('idle'), 400);
      await new Promise<void>((r) =>
        fromTo(holo, { scale: 0.3, opacity: 0, transformOrigin: '50% 100%' }, { scale: 1, opacity: 1, duration: 0.22, ease: 'back.out(1.6)', onComplete: r }),
      );
    },

    async insert(slug) {
      stopBlink();
      npc.setMood('surprised');
      const up = timeline();
      stand(up);
      await up.done();

      const { place, clone } = flyingClone(slug);
      place.style.visibility = 'hidden';
      const target = slotPoint();
      const startY = Number(gsap.getProperty(clone, 'y'));
      const peak = Math.min(startY, target.y) - 90;
      const fly = timeline();
      fly
        .to(clone, { x: target.x, rotation: 0, scale: 0.55, duration: 0.55, ease: 'power1.inOut' })
        .to(clone, { y: peak, duration: 0.27, ease: 'power2.out' }, '<')
        .to(clone, { y: target.y, duration: 0.28, ease: 'power2.in' }, '>')
        .to(clone, { y: target.y + 6, opacity: 0, duration: 0.12 })
        .call(() => {
          sfx('click');
          npc.setMood('happy');
        })
        .to(body, { y: -6, duration: 0.08, repeat: 1, yoyo: true })
        .to(tvInsert, { opacity: 0, duration: 0.08 }, '<')
        .call(() => {
          tvTitle.textContent = tapeTitle(slug);
          sfx('beep');
          staticFlash(tvStatic);
        })
        .fromTo(tvTitle, { opacity: 0 }, { opacity: 1, duration: 0.15 });
      await fly.done();
      clone.remove();
      setInserted(slug, true, tapeTitle(slug));
    },

    async eject(slug) {
      const place = el.tapePlace(slug)!;
      const { clone } = flyingClone(slug);
      const home = { x: gsap.getProperty(place, 'x'), y: gsap.getProperty(place, 'y'), rotation: gsap.getProperty(place, 'rotation'), scale: gsap.getProperty(place, 'scaleX') };
      const from = slotPoint();
      const t = timeline();
      t.to(tvTitle, { opacity: 0, duration: 0.1 })
        .set(clone, { x: from.x, y: from.y + 6, rotation: 0, scale: 0.55, opacity: 0 })
        .call(() => sfx('click'))
        .to(clone, { y: from.y, opacity: 1, duration: 0.12 })
        .to(clone, { x: Number(home.x), rotation: Number(home.rotation), scale: Number(home.scale), duration: 0.5, ease: 'power1.inOut' })
        .to(clone, { y: Math.min(from.y, Number(home.y)) - 70, duration: 0.24, ease: 'power2.out' }, '<')
        .to(clone, { y: Number(home.y), duration: 0.26, ease: 'power2.in' }, '>');
      sit(t, '-=0.2');
      await t.done();
      clone.remove();
      setInserted(slug, false);
      tvTitle.textContent = '';
      startBlink();
      npc.setMood('idle');
    },

    async zoomTv(on, slug) {
      const view = el.tvView();
      if (on && slug) {
        await new Promise<void>((r) => cameraTo(q('#tv-screen'), 0.9, 0.42).eventCallback('onComplete', r));
        setTv(slug);
        staticFlash(view.querySelector('.crt-static'), 0.7);
        await new Promise<void>((r) => fromTo(view, { opacity: 0 }, { opacity: 1, duration: 0.2, onComplete: r }));
        return;
      }
      if (!view.hidden) await new Promise<void>((r) => to(view, { opacity: 0, duration: 0.16, onComplete: r }));
      setTv(null);
      set(view, { opacity: 1 });
      await new Promise<void>((r) => cameraHome(0.38).eventCallback('onComplete', r));
    },

    async zoomBoard(on, item?: BoardItem) {
      const board = el.boardView();
      const itemView = el.boardItemView();
      const gen = ++boardGen;
      if (!on) {
        gsap.killTweensOf(room); // stop a zoom-in that is still running
        await new Promise<void>((r) => to([board, itemView], { opacity: 0, duration: 0.16, onComplete: r }));
        setBoardItem(null);
        setBoard(false);
        set([board, itemView], { opacity: 1 });
        if (gen !== boardGen) return;
        boardOpen = false;
        await new Promise<void>((r) => cameraHome(0.34).eventCallback('onComplete', r));
        return;
      }
      if (boardOpen) {
        // Reopened while a close was fading out: take the papers back to full opacity.
        gsap.killTweensOf([board, itemView]);
        set([board, itemView], { opacity: 1 });
        setBoard(true);
      } else {
        gsap.killTweensOf(room); // a camera-home from an earlier close
        boardOpen = true;
        await new Promise<void>((r) => cameraTo(q('#corkboard'), 0.85, 0.38).eventCallback('onComplete', r));
        if (gen !== boardGen) return;
        setBoard(true);
        await new Promise<void>((r) => fromTo(board, { opacity: 0 }, { opacity: 1, duration: 0.18, onComplete: r }));
      }
      if (item) {
        setBoardItem(item);
        const paper = itemView.querySelector('.paper-big');
        fromTo(itemView, { opacity: 0 }, { opacity: 1, duration: 0.15 });
        if (paper) await new Promise<void>((r) => fromTo(paper, { scale: 0.6, rotation: -6 }, { scale: 1, rotation: 0, duration: 0.24, ease: 'back.out(1.7)', onComplete: r }));
      } else if (!itemView.hidden) {
        await new Promise<void>((r) => to(itemView, { opacity: 0, duration: 0.14, onComplete: r }));
        setBoardItem(null);
        set(itemView, { opacity: 1 });
      }
    },

    restoreTv(slug) {
      document.documentElement.classList.remove('intro-pending');
      set(cables, { opacity: 1 });
      set(tvGlow, { opacity: 1 });
      set([legL, legR], { rotation: 0 });
      set(body, { y: 0 });
      setInserted(slug, true, tapeTitle(slug));
      setTv(slug);
      npc.start();
      npc.setMood('happy');
    },
  };
}
