// The branch tubes the decoder sweeps (branchSweep.js, step perf-16) against what they copy (kit/pyramidal.js's frames, three.js's
// icosahedron) and through a package: kit/neuronMesh.js builds its geometry with the same function, so the two cannot drift apart.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { sweepBranches, branchFrames, branchesFrom, branchCounts, ballVertices, branchIndexType, shadeOf, LINE_GRID } from './branchSweep.js';
import { encodePackage } from './bake.js';
import { decodeData } from './format.js';
import { ca1, frames } from '../kit/pyramidal.js';
import { dendriteGeometries, axonGeometries } from '../kit/neuronMesh.js';

const inflate = b => new Uint8Array(inflateRawSync(b));

// two lines: a wavy branch that forks and one that runs along z (the frame's other start)
function lines() {
  const branches = [
    Array.from({ length: 12 }, (_, i) => [i * 2, Math.sin(i * 0.7) * 3, Math.cos(i * 0.5)]),
    Array.from({ length: 9 }, (_, i) => [22 + 0.01 * i, 1, i * 2]),
  ];
  return branches.map((l, k) => ({ P: Float32Array.from(l.flat()), R: Float32Array.from(l.map((_, i) => 1.4 - i * (k ? 0.02 : 0.08))), n: l.length }));
}
const PIECES = [[0, 2, 11, 10, { e: 4, c: 1 }], [0, 2], [1, 0, 8, 8, { f: [3, 4] }], [0, 1]];
const flat = bs => ({ line: Float32Array.from(bs.flatMap(b => [...b.P])), radius: Float32Array.from(bs.flatMap(b => [...b.R])), n: bs.map(b => b.n) });

describe('swept branch tubes', () => {
  it('have the frames of kit/pyramidal.js, so spines sit where the tubes are (every branch of the grown cell)', () => {
    let points = 0;
    for (const b of ca1().branches) {
      frames(b);
      const f = branchFrames(b.P, b.n);
      for (const k of ['T', 'N', 'B']) expect(f[k], `${b.id} ${k}`).toEqual(b[k]);
      points += b.n;
    }
    expect(points).toBeGreaterThan(5000);
  });

  it('close forks with the balls of three.js (the same vertices in the same order)', () => {
    for (const detail of [1, 2]) {
      const want = new THREE.IcosahedronGeometry(1, detail).attributes.position.array;
      expect(ballVertices(detail), `detail ${detail}`).toEqual(want);
    }
  });

  it('draws the rule: rings, the narrowed start, the cap, the fade and the ball', () => {
    const bs = lines(), out = sweepBranches(PIECES, bs), { vertices, indices } = branchCounts(PIECES);
    expect(out.position.length).toBe(vertices * 3);
    expect(out.index.length).toBe(indices);
    expect(Math.max(...out.index)).toBe(vertices - 1);
    expect(out.index).toBeInstanceOf(Uint16Array);
    // the first tube: rings 2 to 11 of branch 0 (two of them narrowed to 0.8), 10 sides, then two cap rings
    expect(out.aR[0]).toBeCloseTo(bs[0].R[2] * 0.8, 6);
    expect(out.aR[2 * 11]).toBeCloseTo(bs[0].R[4], 6);
    const radius = (v, b, i) => Math.hypot(out.position[v * 3] - b.P[i * 3], out.position[v * 3 + 1] - b.P[i * 3 + 1], out.position[v * 3 + 2] - b.P[i * 3 + 2]);
    expect(radius(2 * 11 + 3, bs[0], 4)).toBeCloseTo(bs[0].R[4], 5);
    const tip = 10 * 11 + 11 + 3;   // the second cap ring: on the axis, one end radius beyond the end
    expect(radius(tip, bs[0], 11)).toBeCloseTo(bs[0].R[11], 3);
    expect(out.aR[tip]).toBeCloseTo(bs[0].R[11], 6);
    for (let i = 0; i < vertices; i++) if (Math.abs(out.aShade[i] - shadeOf(out.aR[i])) > 1e-5) expect.fail(`shade of vertex ${i}`);
    // the ball of branch 0 (detail 2), 1.02 of the end radius, after the first tube; the tube along z fades from ring 3 over 4 rings
    const ball = 12 * 11, along = ball + 540, sides = 8;
    expect(radius(ball, bs[0], 11)).toBeCloseTo(bs[0].R[11] * 1.02, 5);
    expect([0, 3, 4, 5, 6, 7, 8].map(i => out.aFade[along + i * (sides + 1)])).toEqual([1, 1, 0.75, 0.5, 0.25, 0, 0]);
    // every normal is a unit vector
    for (let v = 0; v < vertices; v++) expect(Math.hypot(out.normal[v * 3], out.normal[v * 3 + 1], out.normal[v * 3 + 2])).toBeCloseTo(1, 5);
  });

  it('picks the index type as three.js setIndex does', () => {
    expect(branchIndexType(65535)).toBe('uint16');
    expect(branchIndexType(65536)).toBe('uint32');
  });

  it('go through a package: only the lines, radii and recipe are sent, and each buffer comes out as the generator sweeps it', async () => {
    const bs = lines(), { line, radius, n } = flat(bs);
    const enc = await encodePackage({
      id: 'test', extra: { branchN: n },
      arrays: [{ name: 'branch.P', data: line, itemSize: 3, grid: LINE_GRID }, { name: 'branch.R', data: radius, itemSize: 1 }],
      meshes: [{ name: 'a', branches: { line: 'branch.P', radius: 'branch.R', counts: 'branchN', pieces: PIECES }, attrs: ['aR', 'aShade', 'aFade'] },
        { name: 'b', branches: { line: 'branch.P', radius: 'branch.R', counts: 'branchN', pieces: PIECES.slice(0, 2) }, attrs: [] }],
    });
    expect(enc.manifest.buffers.filter(b => b.codec === 'branch').map(b => [b.name, b.length])).toEqual(
      ['arr:a.aR', 'arr:a.aShade', 'arr:a.aFade', 'a.position', 'a.normal', 'a.index', 'b.position', 'b.normal', 'b.index'].map(x => [x, 0]));
    expect(enc.manifest.arrays['a.aR']).toBe('arr:a.aR');
    expect(enc.manifest.meshes[1].attributes).toEqual({ position: 'b.position', normal: 'b.normal' });
    const got = await decodeData(enc.manifest, enc.data, { inflate, decoder: MeshoptDecoder });
    const want = sweepBranches(PIECES, bs);
    for (const [name, a] of [['a.position', want.position], ['a.normal', want.normal], ['arr:a.aR', want.aR], ['arr:a.aShade', want.aShade], ['arr:a.aFade', want.aFade]]) {
      expect(got[name].length, name).toBe(a.length);
      for (let i = 0; i < a.length; i++) if (Math.abs(got[name][i] - a[i]) > 2e-3) expect.fail(`${name} at ${i}: ${got[name][i]} against ${a[i]}`);
      expect(got[name].byteLength, name).toBe(got[name].buffer.byteLength);   // a worker can transfer it
    }
    expect(got['a.index']).toEqual(want.index);
    expect(new Set(Object.values(got).map(x => x.buffer)).size).toBe(Object.keys(got).length);
    // the sent points are within half a step of the grid
    const sent = got['arr:branch.P'];
    for (let i = 0; i < line.length; i++) expect(Math.abs(sent[i] - line[i])).toBeLessThanOrEqual(2 ** LINE_GRID / 2 + 1e-6);
  });

  it('a generator\'s geometry carries its recipe, and the recipe sweeps to it again', () => {
    const cell = ca1();
    for (const geo of Object.values({ ...dendriteGeometries(cell), ...axonGeometries(cell, { trim: true }) })) {
      const s = sweepBranches(geo.userData.pieces, cell.branches);
      expect(s.position).toEqual(geo.attributes.position.array);
      expect(s.index).toEqual(geo.index.array);
    }
  });

  it('refuses a recipe or lines that do not fit, and a package whose recipe names a missing array', async () => {
    const bs = lines(), { line, radius, n } = flat(bs);
    expect(() => sweepBranches([[5, 0, 1, 8]], bs)).toThrow(/no branch 5/);
    expect(() => sweepBranches([[0, 0, 20, 8]], bs)).toThrow(/not in branch 0/);
    expect(() => branchesFrom(line, radius, [...n, 3])).toThrow(/points are counted/);
    const recipe = { line: 'nope', radius: 'branch.R', counts: 'branchN', pieces: PIECES };
    await expect(encodePackage({ id: 'test', extra: { branchN: n }, arrays: [{ name: 'branch.R', data: radius, itemSize: 1 }], meshes: [{ name: 'a', branches: recipe }] })).rejects.toThrow(/no array "nope"/);
    await expect(encodePackage({ id: 'test', meshes: [{ name: 'a', branches: { ...recipe, line: 'branch.R' } }], arrays: [{ name: 'branch.R', data: radius, itemSize: 1 }] })).rejects.toThrow(/does not say how many points/);
    await expect(encodePackage({ id: 'test', arrays: [{ name: 'x', data: radius, itemSize: 1, grid: -3 }] })).rejects.toThrow(/only points/);
  });
});
