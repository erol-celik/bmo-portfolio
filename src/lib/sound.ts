import { playSfx, startMusic, type Sfx } from './synth';

export type { Sfx };

/**
 * Consent-gated audio. No AudioContext (and so no sound, no download) exists
 * until the visitor says yes to the radio's "music?" prompt.
 */
export function createSoundManager(makeCtx: () => AudioContext) {
  let ctx: AudioContext | null = null;
  let on = false;
  let stopMusic: (() => void) | null = null;
  const listeners: ((on: boolean) => void)[] = [];
  const emit = () => listeners.forEach((cb) => cb(on));

  return {
    enabled: () => on,
    async enable() {
      if (on) return;
      ctx ??= makeCtx();
      if (ctx.state === 'suspended') await ctx.resume();
      on = true;
      stopMusic = startMusic(ctx);
      emit();
    },
    disable() {
      if (!on) return;
      on = false;
      stopMusic?.();
      stopMusic = null;
      void ctx?.suspend();
      emit();
    },
    play(s: Sfx) {
      if (on && ctx) playSfx(ctx, s);
    },
    onChange(cb: (on: boolean) => void) {
      listeners.push(cb);
    },
  };
}

export type SoundManager = ReturnType<typeof createSoundManager>;
