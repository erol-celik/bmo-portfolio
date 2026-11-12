/** Every sound on the site is synthesised here: no audio files, nothing to license. */

export type Sfx = 'click' | 'beep' | 'static' | 'tvOn';

function envelope(ctx: AudioContext, peak: number, attack: number, release: number, at = ctx.currentTime) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + release);
  g.connect(ctx.destination);
  return g;
}

function tone(ctx: AudioContext, type: OscillatorType, freq: number, at: number, dur: number, peak: number, out?: AudioNode) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(out ?? ctx.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
  return o;
}

function noise(ctx: AudioContext, seconds: number) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

export function playSfx(ctx: AudioContext, s: Sfx): void {
  const t = ctx.currentTime;
  switch (s) {
    case 'click': {
      tone(ctx, 'square', 150, t, 0.05, 0.08);
      const n = noise(ctx, 0.03);
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(2500, t);
      n.connect(f);
      f.connect(envelope(ctx, 0.12, 0.002, 0.03, t));
      n.start(t);
      break;
    }
    case 'beep':
      tone(ctx, 'square', 880, t, 0.07, 0.04);
      tone(ctx, 'square', 1320, t + 0.08, 0.09, 0.04);
      break;
    case 'static': {
      const n = noise(ctx, 0.32);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1800, t);
      f.Q.setValueAtTime(0.6, t);
      n.connect(f);
      f.connect(envelope(ctx, 0.09, 0.01, 0.3, t));
      n.start(t);
      break;
    }
    case 'tvOn': {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(900, t + 0.22);
      o.connect(envelope(ctx, 0.06, 0.02, 0.22, t));
      o.start(t);
      o.stop(t + 0.3);
      break;
    }
  }
}

// A slow four-chord lo-fi loop: Cmaj7 – Am7 – Fmaj7 – G7, 76 BPM.
const CHORDS = [
  [48, 60, 64, 67, 71],
  [45, 57, 60, 64, 67],
  [41, 57, 60, 64, 69],
  [43, 55, 59, 62, 65],
];
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

export function startMusic(ctx: AudioContext): () => void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 1.2);
  const warm = ctx.createBiquadFilter();
  warm.type = 'lowpass';
  warm.frequency.setValueAtTime(1600, ctx.currentTime);
  warm.connect(master);
  master.connect(ctx.destination);

  const beat = 60 / 76;
  let next = ctx.currentTime + 0.1;
  let step = 0;
  const schedule = () => {
    while (next < ctx.currentTime + 0.6) {
      const chord = CHORDS[Math.floor(step / 8) % CHORDS.length];
      const half = beat / 2;
      if (step % 8 === 0) {
        tone(ctx, 'triangle', midi(chord[0]), next, beat * 3.6, 0.5, warm);
        for (const n of chord.slice(1, 4)) tone(ctx, 'sine', midi(n), next, beat * 3.8, 0.12, warm);
      }
      const arp = chord[1 + ((step * 3) % 4)];
      if (step % 2 === 0 || step % 8 === 5) tone(ctx, 'triangle', midi(arp + 12), next, half * 0.9, 0.09, warm);
      next += half;
      step++;
    }
  };
  schedule();
  const timer = setInterval(schedule, 200);

  return () => {
    clearInterval(timer);
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value || 0.11, t);
    master.gain.linearRampToValueAtTime(0.0001, t + 0.25);
    setTimeout(() => master.disconnect(), 400);
  };
}
