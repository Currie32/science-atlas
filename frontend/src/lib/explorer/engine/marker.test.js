import { describe, it, expect } from 'vitest';
import { markerGlow, GLOW_SHARE } from './marker.js';

// r / dist of a child in its parent's first view (plans/whole-body/glow-1.md, "Numbers checked")
const at = (ratio, guided) => markerGlow(ratio * 100, 100, guided);

describe('markerGlow', () => {
  it('gives no glow to a child that is plain to see', () => {
    for (const ratio of [0.0249 /* brain in the body */, 0.1266 /* nucleus in the cell */, 0.0208, 0.0241, 0.0394, 0.0884, 0.1094, 0.551 /* neuron in the tissue */]) expect(at(ratio).opacity).toBe(0);
  });
  it('keeps the whole glow on a child too small to see', () => {
    for (const ratio of [0.0037 /* dendrite on the neuron */, 0.0038 /* transport in the cell */, 0.0065, 0.0069, 0.0074]) expect(at(ratio).opacity).toBeCloseTo(0.95, 10);
  });
  it('fades with no jump, never growing as the child grows', () => {
    let last = at(1e-4).opacity;
    for (let ratio = 1e-4; ratio < 0.1; ratio += 1e-4) {
      const o = at(ratio).opacity;
      expect(o).toBeLessThanOrEqual(last);
      expect(last - o).toBeLessThan(0.02);
      last = o;
    }
    expect(last).toBe(0);
  });
  it('is a quarter in a tour step', () => {
    for (const ratio of [0.004, 0.0114, 0.0153]) expect(at(ratio, true).opacity).toBeCloseTo(at(ratio).opacity / 4, 10);
  });
  it('is a share of the distance wide, whatever the child', () => {
    for (const r of [0.1, 1, 50]) expect(markerGlow(r, 100).size).toBeCloseTo(100 * GLOW_SHARE, 10);
  });
  it('is gone when the camera is on the target itself', () => {
    expect(markerGlow(1, 0).opacity).toBe(0);
  });
});
