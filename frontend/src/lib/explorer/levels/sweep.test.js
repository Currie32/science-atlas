// The tubes the decoder sweeps (sweep.js) against kit/tube.js, whose rule they follow.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { sweepTubes, sweptCounts } from './sweep.js';
import { encodePackage } from './bake.js';
import { decodeData } from './format.js';
import { tubeGeometry, mergeGeos } from '../kit/tube.js';

const RADIUS = 0.0105, SIDES = 4;
// wavy lines like the hippocampus fibres, one that runs along z (the frame's other start) and one with a repeated point
function lines() {
  const out = [];
  for (let f = 0; f < 5; f++) out.push(Array.from({ length: 30 }, (_, i) => [i * 0.06 - 1 + f * 0.01, Math.sin(i * 0.3 + f) * 0.4 + f * 0.05, 0.016 + 0.002 * Math.sin(f + i * 0.3)]));
  out.push(Array.from({ length: 30 }, (_, i) => [0.001 * i, 0, i * 0.05]));
  out.push(Array.from({ length: 30 }, (_, i) => [Math.min(i, 20) * 0.05, 0.2, 0]));
  return out;
}
const flatten = ls => { const a = new Float32Array(ls.length * ls[0].length * 3); ls.forEach((l, f) => l.forEach((p, i) => a.set(p, (f * l.length + i) * 3))); return a; };
// the tubes of kit/tube.js, side by side as the decoder lays them
const byKit = ls => ls.map(l => tubeGeometry(l.map(p => new THREE.Vector3(...p)), RADIUS, SIDES, false));
const joined = (geos, attr) => Float32Array.from(geos.flatMap(g => [...g.getAttribute(attr).array]));
const triangles = geos => { let base = 0; return geos.flatMap(g => { const ix = [...g.index.array].map(i => i + base); base += g.getAttribute('position').count; return ix; }); };

describe('swept tubes', () => {
  const ls = lines(), line = flatten(ls);
  // the same points as the decoder gets them (Float32), given to the kit
  const asSent = ls.map((l, f) => l.map((_, i) => [...line.subarray((f * l.length + i) * 3, (f * l.length + i) * 3 + 3)]));

  it('are the tubes of kit/tube.js: the same vertices, normals and triangles', () => {
    const out = sweepTubes(line, 30, RADIUS, SIDES), geos = byKit(asSent);
    expect(out.position.length / 3).toBe(sweptCounts(7, 30, SIDES).vertices);
    expect(out.position).toEqual(joined(geos, 'position'));
    expect(out.normal).toEqual(joined(geos, 'normal'));
    expect([...out.index]).toEqual(triangles(geos));
    expect(out.index).toBeInstanceOf(Uint16Array);
  });

  it('draw the same triangles as the merged (unindexed) mesh the package held before', () => {
    const out = sweepTubes(line, 30, RADIUS, SIDES), merged = mergeGeos(byKit(asSent)).getAttribute('position').array;
    expect(merged.length / 9).toBe(out.index.length / 3);
    for (let i = 0; i < out.index.length; i++) for (let c = 0; c < 3; c++) if (out.position[out.index[i] * 3 + c] !== merged[i * 3 + c]) expect.fail(`corner ${i}`);
  });

  it('go through a package: only the centre lines are sent, and they come out within the packing\'s error', async () => {
    const enc = await encodePackage({ id: 'test', arrays: [{ name: 'lines', data: line, itemSize: 3 }], meshes: [{ name: 'fibre', tube: { line: 'lines', points: 30, radius: RADIUS, sides: SIDES } }] });
    expect(enc.manifest.buffers.filter(b => b.codec === 'tube').map(b => [b.part, b.length])).toEqual([['position', 0], ['normal', 0], ['index', 0]]);
    const got = await decodeData(enc.manifest, enc.data, { inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
    const rec = enc.manifest.meshes[0], geos = byKit(ls), want = joined(geos, 'position'), nor = joined(geos, 'normal');
    const pos = got[rec.attributes.position], n = got[rec.attributes.normal];
    expect(pos.length).toBe(want.length);
    let worst = 0, turn = 0;
    for (let i = 0; i < pos.length; i++) { worst = Math.max(worst, Math.abs(pos[i] - want[i])); turn = Math.max(turn, Math.abs(n[i] - nor[i])); }
    expect(worst).toBeLessThan(2e-4);      // the lines are stored to 2^-15 of each number, up to about 1.5 here
    expect(turn).toBeLessThan(0.01);
    expect([...got[rec.index]]).toEqual(triangles(geos));
    for (const a of [pos, n, got[rec.index]]) expect(a.byteLength).toBe(a.buffer.byteLength);   // a worker can transfer it
  });

  it('give each buffer its own memory, also when two meshes are swept from the same lines', async () => {
    const tube = { line: 'lines', points: 30, radius: RADIUS, sides: SIDES };
    const enc = await encodePackage({ id: 'test', arrays: [{ name: 'lines', data: line, itemSize: 3 }], meshes: [{ name: 'a', tube }, { name: 'b', tube }] });
    const got = await decodeData(enc.manifest, enc.data, { inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
    expect(got['a.position']).toEqual(got['b.position']);
    expect(new Set(Object.values(got).map(a => a.buffer)).size).toBe(Object.keys(got).length);
  });

  it('refuses lines that do not divide into tubes, and a package whose tubes name a missing array', async () => {
    expect(() => sweepTubes(new Float32Array(10), 30, 1, 4)).toThrow(/not lines of 30 points/);
    await expect(encodePackage({ id: 'test', meshes: [{ name: 'm', tube: { line: 'nope', points: 3, radius: 1, sides: 4 } }] })).rejects.toThrow(/no array "nope"/);
  });
});
