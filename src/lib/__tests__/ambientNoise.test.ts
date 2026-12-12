import { describe, expect, it } from 'vitest';
import { fillNoiseSamples } from '../ambientNoise';

describe('ambientNoise utilities', () => {
  it('generates bounded white noise samples', () => {
    const buffer = new Float32Array(256);
    let step = 0;
    const deterministicRandom = () => {
      step = (step + 1) % 10;
      return step / 10;
    };

    fillNoiseSamples(buffer, 'white', deterministicRandom);

    for (const sample of buffer) {
      expect(sample).toBeGreaterThanOrEqual(-1);
      expect(sample).toBeLessThanOrEqual(1);
    }
    expect(buffer.some((s) => s !== 0)).toBe(true);
  });

  it('generates bounded brown noise samples with smoother step changes than white noise', () => {
    const white = new Float32Array(512);
    const brown = new Float32Array(512);
    let seed = 1337;
    const prng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    fillNoiseSamples(white, 'white', prng);
    seed = 1337;
    fillNoiseSamples(brown, 'brown', prng);

    let whiteDelta = 0;
    let brownDelta = 0;
    for (let i = 1; i < 512; i++) {
      expect(brown[i]).toBeGreaterThanOrEqual(-1);
      expect(brown[i]).toBeLessThanOrEqual(1);
      whiteDelta += Math.abs(white[i] - white[i - 1]);
      brownDelta += Math.abs(brown[i] - brown[i - 1]);
    }

    expect(brownDelta).toBeLessThan(whiteDelta);
  });
});
