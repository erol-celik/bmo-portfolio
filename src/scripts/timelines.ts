import { gsap } from 'gsap';
import { rollStatic } from '../lib/rng';
import type { BoardItem, DrawerId } from '../lib/scene-state';
import { fromTo, set, timeline, to } from './anim';
import type { Animator } from './controller';
import type { Npc } from './npc';
import { sfx } from './audio';
import { el, setBoard, setBoardItem, setDrawer, setDrawerItem, setHologram, setInserted, setTv, tapeTitle } from './views';

const VISITS_KEY = 'portfolio.visits';
const HIP_L = '42 168';
const HIP_R = '98 168';
const SHOULDER_L = '2 92';
const SHOULDER_R = '138 92';
const SIT_LEG = 48;
const SIT_DROP = 22;
const ARM_REST = 18;
/** Arm turns: down to the plug lying beside the console, and up to the port on its side. */
const ARM_PICK = 5;
const ARM_PORT = -111;
/** The hand, in the right arm's own space. */
const HAND = { x: 162, y: 130 };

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
  const cables = document.querySelectorAll<SVGPathElement>('.bmo-cable');
  const looseCables = document.querySelectorAll<SVGGElement>('.cable-loose');
  const bmoPlug = q('#bmo-plug');
  const camera = q('#camera');
  const tvGlow = q('#tv-glow');
  const tvInsert = q('#tv-insert');
  const tvIdle = q('#tv-idle');
  const tvBoot = q('#tv-boot');
  const tvTitle = q<SVGTextElement>('#tv-title');
  const tvStatic = q('#tv-static');
  let blink: gsap.core.Tween | null = null;
  let boardOpen = false;
  // A later call to preview()/zoomBoard() supersedes an earlier one still awaiting its tween.
  let holoGen = 0;
  let boardGen = 0;
  let drawerGen = 0;
  let drawerOpen: DrawerId | null = null;

  // Take ownership of every pose transform (replaces the SVG attributes).
  set(legL, { rotation: SIT_LEG, svgOrigin: HIP_L });
  set(legR, { rotation: -SIT_LEG, svgOrigin: HIP_R });
  set(armL, { rotation: ARM_REST, svgOrigin: SHOULDER_L });
  set(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R });
  set(body, { y: SIT_DROP });

  // The cable is drawn for the sitting pose. Its console end rides on the plug, so whenever the body
  // moves (standing, sitting, hopping, shaking) the start point and first control point shift with it.
  const CABLE_HEAD = /^M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*C\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/;
  const cableRest = [...cables].map((c) => {
    const d = c.getAttribute('d')!;
    const [head, x, y, cx, cy] = d.match(CABLE_HEAD)!;
    return { tail: d.slice(head.length), x: +x, y: +y, cx: +cx, cy: +cy };
  });
  let lastBody = `0,${SIT_DROP}`;
  gsap.ticker.add(() => {
    const bx = Number(gsap.getProperty(body, 'x')), by = Number(gsap.getProperty(body, 'y'));
    const key = `${bx},${by}`;
    if (key === lastBody) return;
    lastBody = key;
    // the body's move, from the sitting pose, in camera units (only the place's scale matters)
    const m = camera.getCTM()!.inverse().multiply(bmo.getCTM()!);
    const lx = bx, ly = by - SIT_DROP;
    const dx = m.a * lx + m.c * ly, dy = m.b * lx + m.d * ly;
    cables.forEach((c, i) => {
      const r = cableRest[i];
      c.setAttribute('d', `M${r.x + dx} ${r.y + dy} C ${r.cx + dx} ${r.cy + dy}${r.tail}`);
    });
  });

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
    clone.removeAttribute('data-boxed'); // a tape from the crate is hidden at rest, its copy is not
    // GSAP bookkeeping must not travel with the copy: a stale svg origin sends it to the wrong spot
    clone.removeAttribute('data-svg-origin');
    clone.removeAttribute('style');
    clone.style.visibility = '';
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelector('.cassette')?.removeAttribute('tabindex');
    // the rug's hollow and pile stay behind on the floor
    clone.querySelectorAll('.tape-floor').forEach((n) => n.remove());
    clone.style.pointerEvents = 'none';
    camera.appendChild(clone);
    return { place, clone };
  }

  const slotPoint = () => inCamera(q('#bmo-slot'), 51, 107.5);

  /**
   * While the console lifts the plug from the floor to its port, the loose cable (drawn from the TV
   * jack to the floor) is turned and scaled about the jack so its plug end follows the hand.
   * Returns a stop function.
   */
  function looseFollowsHand() {
    const loose = [...looseCables].find((c) => getComputedStyle(c).display !== 'none');
    const path = loose?.querySelector('path');
    if (!loose || !path) return () => {};
    const jack = path.getPointAtLength(0);
    const end = path.getPointAtLength(path.getTotalLength());
    const a0 = Math.atan2(end.y - jack.y, end.x - jack.x);
    const l0 = Math.hypot(end.x - jack.x, end.y - jack.y);
    const grip = inCamera(armR, HAND.x, HAND.y);
    // keep the cable as thick on screen as at rest while it is scaled
    path.style.strokeWidth = `${parseFloat(getComputedStyle(path).strokeWidth) * path.getScreenCTM()!.a}px`;
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    const follow = () => {
      const h = inCamera(armR, HAND.x, HAND.y);
      const x = end.x + h.x - grip.x, y = end.y + h.y - grip.y;
      set(loose, {
        svgOrigin: `${jack.x} ${jack.y}`,
        rotation: ((Math.atan2(y - jack.y, x - jack.x) - a0) * 180) / Math.PI,
        scale: Math.hypot(x - jack.x, y - jack.y) / l0,
      });
    };
    gsap.ticker.add(follow);
    return () => {
      gsap.ticker.remove(follow);
      set(loose, { rotation: 0, scale: 1 });
      path.removeAttribute('vector-effect');
      path.style.strokeWidth = '';
    };
  }

  return {
    async intro() {
      let stopFollow = () => {};
      const visits = readVisits();
      bumpVisits(visits);
      const first = visits === 0;
      document.documentElement.classList.remove('intro-pending');
      const t = timeline();
      // The cable runs from the TV and lies on the floor; the console sits down beside its plug,
      // picks it up and plugs it into its own port, and the TV powers on.
      t.set(bmo, { opacity: 0, x: first ? -150 : 0 })
        .set(cables, { opacity: 0 })
        .set(bmoPlug, { opacity: 0 })
        .set(looseCables, { opacity: 1, rotation: 0, scale: 1 })
        .set([tvGlow, tvInsert, tvIdle, tvBoot], { opacity: 0 })
        .set([legL, legR], { rotation: 0 })
        .set(body, { y: 0 })
        .call(() => npc.setMood('happy'))
        .to(bmo, { opacity: 1, duration: 0.2 });
      if (first) {
        // wave, then walk in
        t.to(armR, { rotation: -125, svgOrigin: SHOULDER_R, duration: 0.18, ease: 'power2.out' })
          .to(armR, { rotation: -85, svgOrigin: SHOULDER_R, duration: 0.12, repeat: 3, yoyo: true, ease: 'sine.inOut' })
          .to(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R, duration: 0.15 })
          .to(bmo, { x: 0, duration: 0.6, ease: 'sine.inOut' })
          .to(body, { keyframes: [{ y: -4 }, { y: 0 }, { y: -4 }, { y: 0 }], duration: 0.6 }, '<')
          .to(legL, { rotation: 14, svgOrigin: HIP_L, duration: 0.15, repeat: 3, yoyo: true }, '<')
          .to(legR, { rotation: 14, svgOrigin: HIP_R, duration: 0.15, repeat: 3, yoyo: true }, '<');
      }
      sit(t, undefined, 0.28);
      t.to(armR, { rotation: ARM_PICK, svgOrigin: SHOULDER_R, duration: 0.18, ease: 'power2.out' })
        .call(() => { stopFollow = looseFollowsHand(); })
        .to(armR, { rotation: ARM_PORT, svgOrigin: SHOULDER_R, duration: first ? 0.45 : 0.35, ease: 'power2.inOut' })
        .call(() => stopFollow())
        // click: the plug goes in, and the TV gets power
        .set(looseCables, { opacity: 0 })
        .set([bmoPlug, ...cables], { opacity: 1 })
        .to(body, { x: -3, duration: 0.05, yoyo: true, repeat: 1 })
        .to(tvGlow, { opacity: 1, duration: 0.2 })
        .call(() => sfx('tvOn'), '<')
        .to(armR, { rotation: -ARM_REST, svgOrigin: SHOULDER_R, duration: 0.2 }, '<');
      if (first) {
        t.to(tvBoot, { opacity: 1, duration: 0.05 }).to(tvBoot, { opacity: 0, duration: 0.08 }, '+=0.5');
      }
      t.to([tvInsert, tvIdle], { opacity: 1, duration: 0.12 });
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
        .to([tvInsert, tvIdle], { opacity: 0, duration: 0.08 }, '<')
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
      // the copy is made at the tape's resting spot; keep it unseen until it pops out of the slot
      set(clone, { opacity: 0 });
      // Read the tape's spot from its SVG transform, not through GSAP: gsap.getProperty would tag the
      // resting tape with GSAP state that the next flying copy then inherits.
      const m = place.transform.baseVal.consolidate()?.matrix ?? new DOMMatrix();
      const home = { x: m.e, y: m.f, rotation: (Math.atan2(m.b, m.a) * 180) / Math.PI, scale: Math.hypot(m.a, m.b) };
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
      set(tvIdle, { opacity: 1 });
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

    async drawer(on, which?: DrawerId, item?: string) {
      const view = el.drawerView();
      const itemView = el.drawerItemView();
      const gen = ++drawerGen;
      if (!on) {
        gsap.killTweensOf(room);
        await new Promise<void>((r) => to([view, itemView], { opacity: 0, duration: 0.16, onComplete: r }));
        setDrawerItem(null);
        setDrawer(null);
        set([view, itemView], { opacity: 1 });
        if (gen !== drawerGen) return;
        const front = drawerOpen ? el.drawerFront(drawerOpen) : null;
        drawerOpen = null;
        // the front slides home alongside the camera, so a quick open of the other drawer
        // (which kills the camera tween) can never leave this one pulled out
        if (front) to(front, { x: 0, y: 0, scale: 1, duration: 0.3, ease: 'power2.inOut' });
        await new Promise<void>((r) => cameraHome(0.34).eventCallback('onComplete', r));
        return;
      }
      if (!which) return;
      if (drawerOpen === which) {
        gsap.killTweensOf([view, itemView]);
        set([view, itemView], { opacity: 1 });
        setDrawer(which);
      } else {
        gsap.killTweensOf(room);
        drawerOpen = which;
        const front = el.drawerFront(which);
        for (const other of ['certificates', 'internships', 'tapes'] as const) {
          const f = other === which ? null : el.drawerFront(other);
          if (f) to(f, { x: 0, y: 0, scale: 1, duration: 0.2, ease: 'power2.inOut' });
        }
        // The drawer comes out towards the viewer: it grows about its own middle and stays in its
        // slot, so it never slides over the other drawer or the dresser's legs. Then the camera leans in.
        if (front) {
          const b = (front.querySelector('rect') as SVGGraphicsElement).getBBox();
          await new Promise<void>((r) => to(front, { y: 0, scale: 1.05, svgOrigin: `${b.x + b.width / 2} ${b.y + b.height / 2}`, duration: 0.26, ease: 'power2.out', onComplete: r }));
        }
        if (gen !== drawerGen) return;
        await new Promise<void>((r) => cameraTo(q(which === 'tapes' ? '#drawer-tapes' : '#dresser'), which === 'tapes' ? 0.45 : 0.7, 0.34).eventCallback('onComplete', r));
        if (gen !== drawerGen) return;
        setDrawer(which);
        await new Promise<void>((r) => fromTo(view, { opacity: 0 }, { opacity: 1, duration: 0.18, onComplete: r }));
      }
      if (item) {
        setDrawerItem(item);
        const paper = itemView.querySelector('.paper-big');
        fromTo(itemView, { opacity: 0 }, { opacity: 1, duration: 0.15 });
        if (paper) await new Promise<void>((r) => fromTo(paper, { scale: 0.7, rotation: -4 }, { scale: 1, rotation: 0, duration: 0.24, ease: 'back.out(1.6)', onComplete: r }));
      } else if (!itemView.hidden) {
        await new Promise<void>((r) => to(itemView, { opacity: 0, duration: 0.14, onComplete: r }));
        setDrawerItem(null);
        set(itemView, { opacity: 1 });
      }
    },

    restoreTv(slug) {
      document.documentElement.classList.remove('intro-pending');
      set([bmoPlug, ...cables], { opacity: 1 });
      set(looseCables, { opacity: 0 });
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
