// The grid mesh positions are stored on (grid.js): fine enough for the short edges and thin parts, shared vertices stay shared,
// flat layers a hair apart stay apart.
import { describe, it, expect } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { meshExponent } from './grid.js';
import { encodePackage } from './bake.js';
import { decodeData } from './format.js';

// a sheet of nx by ny squares of side `h` at z, from x0
function sheet(nx, ny, h, x0 = 0, y0 = 0, z = () => 0) {
  const pos = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push(x0 + i * h, y0 + j * h, z(i, j));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  return { position: new Float32Array(pos), index: new Uint32Array(idx) };
}
const trip = async meshes => {
  const enc = await encodePackage({ id: 'test', meshes });
  const got = await decodeData(enc.manifest, enc.data, { inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
  return { enc, got, pos: n => got[`${n}.position`], grid: n => enc.manifest.buffers.find(b => b.name === `${n}.position`).grid };
};

describe('the positions\' grid', () => {
  it('has a step of at most a 64th of the short edges and no value is farther from its own than half a step', async () => {
    const m = sheet(40, 40, 0.1, 3, -2, (i, j) => 0.05 * Math.sin(i + j));
    const { pos, grid } = await trip([{ name: 'm', ...m }]);
    const step = 2 ** grid('m'), out = pos('m');
    expect(step).toBeLessThanOrEqual(0.1 / 64);
    expect(step).toBeGreaterThan(0.1 / 1024);
    for (let i = 0; i < out.length; i++) expect(Math.abs(out[i] - m.position[i])).toBeLessThanOrEqual(step / 2 * 1.001);
  });

  it('is finer for a mesh with a thin part among long edges', () => {
    const wide = sheet(30, 30, 1);
    const thin = sheet(10, 10, 0.01, 40, 40);
    const n = wide.position.length / 3;
    const both = { position: new Float32Array([...wide.position, ...thin.position]), index: new Uint32Array([...wide.index, ...[...thin.index].map(i => i + n)]) };
    expect(meshExponent(both.position, both.index)).toBeLessThan(meshExponent(wide.position, wide.index));
    expect(2 ** meshExponent(both.position, both.index)).toBeLessThanOrEqual(0.01 / 4);
  });

  it('puts meshes that share vertices on one grid, so a shared edge stays shared', async () => {
    const a = sheet(8, 8, 0.7, 0, 0, (i, j) => Math.sin(i * 1.3 + j)), edge = 8 * 0.7;
    const b = sheet(160, 8, 0.035, edge, 0, () => 0);
    for (let j = 0; j <= 8; j++) { const from = (j * 9 + 8) * 3, to = j * 161 * 3; b.position.set(a.position.subarray(from, from + 3), to); }
    const { pos, grid } = await trip([{ name: 'a', ...a }, { name: 'b', ...b }]);
    expect(grid('a')).toBe(grid('b'));
    for (let j = 0; j <= 8; j++) for (let c = 0; c < 3; c++) expect(pos('a')[(j * 9 + 8) * 3 + c]).toBe(pos('b')[j * 161 * 3 + c]);
  });

  it('keeps flat sheets a hair apart where they are, and what shares their vertices with them', async () => {
    const zs = [0, 0.0006, 0.001, 0.0016, 0.002];
    const meshes = zs.map((z, k) => ({ name: `f${k}`, ...sheet(12, 12, 0.3, -1, -1, () => z) }));
    const wall = sheet(12, 1, 0.3, -1, -1, (i, j) => (j ? -1 : 0.0006));
    for (let i = 0; i <= 12; i++) wall.position[i * 3 + 1] = -1;
    const { pos } = await trip([...meshes, { name: 'wall', ...wall }]);
    zs.forEach((z, k) => { for (let i = 2; i < pos(`f${k}`).length; i += 3) expect(Math.abs(pos(`f${k}`)[i] - z)).toBeLessThanOrEqual(z * 2 ** -22); });
    expect(pos('wall')[2]).toBe(pos('f1')[2]);
  });
});
