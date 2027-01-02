// The row check of the thighbone (step sk-1), on the built mesh.
import { describe, it, expect, beforeAll } from 'vitest';
import row from './rows/femur.js';
import { buildBone, BUDGET } from './index.js';
import { checkBone, depthUnderSkin } from './check.js';
import { volume } from './mesh.js';

// how many edges are not shared by exactly two triangles
function openEdges({ index: I }) {
  const n = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = I[t + k], b = I[t + (k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`;
    n.set(key, (n.get(key) || 0) + 1);
  }
  return [...n.values()].filter(c => c !== 2).length;
}

describe('the femur', () => {
  let left, right, report;
  beforeAll(() => { left = buildBone(row); right = buildBone(row, { side: 'right' }); report = checkBone(row); }, 120000);

  it('gives every number of its row back, measured on the mesh', () => {
    expect(report.missing).toEqual([]);
    expect(report.rows.filter(r => !r.ok)).toEqual([]);
  });
  it('is one closed surface within its triangle budget', () => {
    expect(left.index.length / 3).toBeLessThanOrEqual(BUDGET.femur);
    expect(openEdges(left)).toBe(0);
    expect(volume(left.positions, left.index)).toBeGreaterThan(0);
  });
  it('is mirrored for the right side, still facing out', () => {
    expect(right.positions[2]).toBeCloseTo(-left.positions[2], 5);
    expect(volume(right.positions, right.index)).toBeCloseTo(volume(left.positions, left.index), -1);
  });
  it('lies inside the skin, on both sides', () => {
    expect(report.skin.least).toBeGreaterThan(0.3);
    expect(depthUnderSkin(right, row, 'right').least).toBeGreaterThan(0.3);
  });
});
