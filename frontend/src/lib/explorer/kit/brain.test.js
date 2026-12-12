import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { brainGeometry, cortexSag, baseRadiusOf, C0 } from './brain.js';

const tris = d => Object.values(d.lobes).reduce((s, l) => s + l.position.length / 9, 0);
const flat = d => [...Object.values(d.lobes), d.lateral, d.central, d.cerebellum, d.brainstem, d.hippocampus, d.entorhinal];

describe('kit/brain: brainGeometry', () => {
  const hi = brainGeometry({ detail: 'high' }), lo = brainGeometry({ detail: 'low' });

  it('twice gives equal data (no state kept between calls)', () => {
    const again = brainGeometry({ detail: 'low' });
    flat(lo).forEach((p, i) => { for (const k of Object.keys(p)) expect(Array.from(again && flat(again)[i][k]), k).toEqual(Array.from(p[k])); });
  });

  it('makes plain typed arrays, no meshes or materials', () => {
    for (const p of flat(hi)) for (const v of Object.values(p)) expect(ArrayBuffer.isView(v)).toBe(true);
    expect(hi.lobes.frontal.position.length % 9).toBe(0);
  });

  it('low has fewer triangles than high in every part', () => {
    expect(tris(lo)).toBeLessThan(tris(hi) / 4);
    const t = p => (p.index ? p.index.length : p.position.length / 3) / 3;
    for (const k of ['lateral', 'central', 'cerebellum', 'brainstem', 'hippocampus', 'entorhinal']) expect(t(lo[k]), k).toBeLessThan(t(hi[k]));
  });

  it('low cortex: the triangles stay within 1 mm (0.08 units) of the smooth surface, and no vertex sticks out of it', () => {
    expect(cortexSag(24)).toBeLessThan(0.08);
    const P = Object.values(lo.lobes).map(l => l.position);
    for (const pos of P) for (let i = 0; i < pos.length; i += 3) {
      const dx = pos[i] - C0[0], dy = pos[i + 1] - C0[1], dz = pos[i + 2] - C0[2], l = Math.hypot(dx, dy, dz);
      expect(l).toBeLessThanOrEqual(baseRadiusOf(dx / l, dy / l, dz / l) + 1e-4);
    }
  });

  it('low outline: its ray hits over 200 directions never lie beyond the smooth surface', () => {
    const g = new THREE.BufferGeometry();
    const all = Object.values(lo.lobes).map(l => l.position), n = all.reduce((s, a) => s + a.length, 0), pos = new Float32Array(n);
    let o = 0; for (const a of all) { pos.set(a, o); o += a.length; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (let i = 0; i < 200; i++) {
      const y = 1 - 2 * (i + 0.5) / 200, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653;
      const d = new THREE.Vector3(r * Math.cos(a), y, Math.abs(r * Math.sin(a)));
      ray.set(new THREE.Vector3(...C0), d);
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit) expect(hit.distance).toBeLessThanOrEqual(baseRadiusOf(d.x, d.y, d.z) + 0.08);
    }
  });

  it('keeps no module-level mutable state and builds no mesh or material', () => {
    const src = readFileSync(new URL('./brain.js', import.meta.url), 'utf8');
    expect(src.match(/^(let|var) /gm)).toBeNull();
    expect(src).not.toMatch(/new THREE\.Mesh/);
  });
});
