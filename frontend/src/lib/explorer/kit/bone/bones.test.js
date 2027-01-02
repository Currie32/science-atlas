// The row check of every bone (step sk-1), on the built mesh, and the guard every bone's field passes: no jumps.
import { describe, it, expect, beforeAll } from 'vitest';
import femur from './rows/femur.js';
import l3 from './rows/l3.js';
import { buildBone, BUDGET, SHAPES } from './index.js';
import { checkBone, depthUnderSkin } from './check.js';
import { fieldJumps, jumpPlaces } from './continuity.js';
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

describe('the continuity check', () => {
  // a flat patch at y = 0 facing up, and a field with a 0.1 mm step in it, or a steep but continuous slope
  const patch = { positions: new Float32Array([0, 0, 0]), normals: new Float32Array([0, 1, 0]) };
  it('finds a step and lets a steep slope be', () => {
    expect(fieldJumps((x, y) => y + (x > 0.31 ? 0.1 : 0), patch).length).toBeGreaterThan(0);
    expect(fieldJumps((x, y) => y + 0.1 * Math.tanh((x - 0.31) * 20), patch)).toEqual([]);
  });
});

describe.each([femur, l3])('$id', row => {
  const side = row.side === 'mid' ? 'mid' : 'left';
  let bone, report;
  beforeAll(() => { bone = buildBone(row, { side }); report = checkBone(row); }, 180000);

  it('gives every number of its row back, measured on the mesh', () => {
    expect(report.missing).toEqual([]);
    expect(report.rows.filter(r => !r.ok)).toEqual([]);
  });
  it('is one closed surface within its triangle budget', () => {
    expect(bone.index.length / 3).toBeLessThanOrEqual(BUDGET[row.id]);
    expect(openEdges(bone)).toBe(0);
    expect(volume(bone.positions, bone.index)).toBeGreaterThan(0);
  });
  it('has a continuous field: no step where a piece begins or ends, with and without cartilage', () => {
    for (const cartilage of [true, false]) expect(jumpPlaces(fieldJumps(SHAPES[row.id](row, { cartilage }).sd, bone)).slice(0, 5)).toEqual([]);
  }, 180000);
  it('lies inside the skin', () => { expect(report.skin.least).toBeGreaterThan(0.3); });
  it.runIf(side === 'left')('is mirrored for the right side, still facing out and inside the skin', () => {
    const right = buildBone(row, { side: 'right' });
    expect(right.positions[2]).toBeCloseTo(-bone.positions[2], 5);
    expect(volume(right.positions, right.index)).toBeCloseTo(volume(bone.positions, bone.index), -1);
    expect(depthUnderSkin(right, row, 'right').least).toBeGreaterThan(0.3);
  }, 60000);
});
