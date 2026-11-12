import { describe, expect, test, vi } from 'vitest';
import { createSoundManager } from '../../src/lib/sound';

/** Minimal AudioContext stand-in that counts the nodes it is asked to build. */
function fakeContextFactory() {
  const stats = { contexts: 0, nodes: 0, suspended: 0, resumed: 0 };
  const node = () => {
    stats.nodes++;
    const param = { value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
    return {
      connect: vi.fn(() => node()), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
      frequency: param, gain: { ...param }, Q: param, detune: param, type: 'sine', buffer: null, loop: false,
    };
  };
  const make = () => {
    stats.contexts++;
    return {
      currentTime: 0,
      sampleRate: 8000,
      state: 'running',
      destination: {},
      createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node,
      createBuffer: (_c: number, len: number) => { stats.nodes++; return { getChannelData: () => new Float32Array(len) }; },
      suspend: vi.fn(async () => { stats.suspended++; }),
      resume: vi.fn(async () => { stats.resumed++; }),
    } as unknown as AudioContext;
  };
  return { make, stats };
}

describe('sound manager', () => {
  test('nothing is created before the visitor says yes', () => {
    const { make, stats } = fakeContextFactory();
    const sound = createSoundManager(make);
    sound.play('click');
    sound.play('tvOn');
    expect(stats.contexts).toBe(0);
    expect(stats.nodes).toBe(0);
    expect(sound.enabled()).toBe(false);
  });

  test('enable creates exactly one context and allows sounds', async () => {
    const { make, stats } = fakeContextFactory();
    const sound = createSoundManager(make);
    await sound.enable();
    await sound.enable();
    expect(stats.contexts).toBe(1);
    const before = stats.nodes;
    sound.play('beep');
    expect(stats.nodes).toBeGreaterThan(before);
  });

  test('after disable, play builds nothing', async () => {
    const { make, stats } = fakeContextFactory();
    const sound = createSoundManager(make);
    await sound.enable();
    sound.disable();
    const before = stats.nodes;
    sound.play('static');
    expect(stats.nodes).toBe(before);
    expect(stats.suspended).toBe(1);
  });

  test('listeners hear every change', async () => {
    const { make } = fakeContextFactory();
    const sound = createSoundManager(make);
    const seen: boolean[] = [];
    sound.onChange((on) => seen.push(on));
    await sound.enable();
    sound.disable();
    expect(seen).toEqual([true, false]);
  });
});
