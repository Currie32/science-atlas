// @vitest-environment node
// The skin scan (scripts/scan-skin.mjs, step 6s31) on small made-up skins: a smooth ellipsoid has no fault, the same with a ledge across it has, and the helpers (regions, allow-list, baseline compare) do what the scan's report says.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sdfGeometry } from '../src/lib/explorer/kit/sdf.js';
import { bodyFrame } from '../src/lib/explorer/kit/body.js';
import { scanSkin, makeRegions, allowedBy, baselineOf, compareBaseline, REGION_NAMES, VIEWS, nearestView, LIMITS } from './scan-skin.mjs';

const frame = bodyFrame();
// an ellipsoid in the belly (the region `belly`), 5 by 9 by 5 cm, meshed at 0.25 cm like the skin; `ledge` puts a terrace of that many cm across it at y 100
const ell = (x, y, z) => { const a = (x + 6) / 5, b = (y - 105) / 9, c = z / 5; return (Math.sqrt(a * a + b * b + c * c) - 1) * 4; };
function made(ledge) {
  const sd = ledge ? (x, y, z) => ell(x, y, z) + (y > 105 ? ledge : 0) : ell;
  const g = sdfGeometry(sd, [-13, 94, -7], [1, 116, 7], 0.25), P0 = g.attributes.position.array, I0 = g.index.array;
  // weld the vertices on the same place (as skinMesh does), drop the empty triangles
  const at = new Map(), P = [], I = [], map = new Int32Array(P0.length / 3);
  for (let v = 0; v < map.length; v++) { const k = [0, 1, 2].map(j => Math.round(P0[3 * v + j] * 1e4)).join(','); let i = at.get(k); if (i === undefined) { i = P.length / 3; at.set(k, i); P.push(P0[3 * v], P0[3 * v + 1], P0[3 * v + 2]); } map[v] = i; }
  for (let t = 0; t < I0.length; t += 3) { const a = map[I0[t]], b = map[I0[t + 1]], c = map[I0[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  const N = new Float32Array(P.length);
  for (let v = 0; v < P.length; v += 3) {
    const h = 0.03, a = sd(P[v] + h, P[v + 1], P[v + 2]) - sd(P[v] - h, P[v + 1], P[v + 2]), b = sd(P[v], P[v + 1] + h, P[v + 2]) - sd(P[v], P[v + 1] - h, P[v + 2]), c = sd(P[v], P[v + 1], P[v + 2] + h) - sd(P[v], P[v + 1], P[v + 2] - h), l = Math.hypot(a, b, c);
    N[v] = a / l; N[v + 1] = b / l; N[v + 2] = c / l;
  }
  return { mesh: { position: Float32Array.from(P), normal: N, index: Uint32Array.from(I) }, sd };
}

describe('Skin scan', () => {
  it('finds nothing wrong on a smooth ellipsoid and the ledge across another one', () => {
    const ok = made(0), bad = made(0.5);
    const a = scanSkin({ ...ok, frame, allow: [] }), b = scanSkin({ ...bad, frame, allow: [] });
    expect(a.spots.filter(s => s.level === 'high'), 'a smooth ellipsoid has no high spot').toEqual([]);
    expect(Math.max(...a.score.crease)).toBeLessThan(LIMITS.crease.low);
    const high = b.spots.filter(s => s.level === 'high');
    expect(high.length, 'the ledge is a high spot').toBeGreaterThan(0);
    expect(high.every(s => Math.abs(s.pos[1] - 105) < 1), 'at the ledge').toBe(true);
    // compared with a baseline of the smooth one, the ledge is a new fault, named by region and view
    const problems = compareBaseline(b, baselineOf(a));
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]).toMatch(/belly_L|belly_R/); expect(problems[0]).toMatch(/view `[a-z0-9]+`/);
    expect(compareBaseline(a, baselineOf(a))).toEqual([]);
  });
  it('the allow-list silences a place, by measure, and a baseline known spot is not new', () => {
    const bad = made(0.5), all = scanSkin({ ...bad, frame, allow: [] }), at = all.spots.find(s => s.level === 'high' && s.measure === 'crease') || all.spots.find(s => s.level === 'high');
    const box = { name: 'test ledge', why: 'test', box: { min: [-14, 104, -8], max: [2, 106, 8] } };
    const allowed = scanSkin({ ...bad, frame, allow: [box] });
    expect(allowed.spots.filter(s => s.level === 'high' && !s.allowed)).toEqual([]);
    expect(allowedBy([{ ...box, measures: ['facet'] }], at.pos, 'crease')).toBe(null);
    expect(allowedBy([{ ...box, measures: ['facet'] }], at.pos, 'facet')).toBe('test ledge');
    expect(allowedBy([box], [at.pos[0], at.pos[1], -at.pos[2]], 'edge')).toBe('test ledge');   // |z|
    expect(compareBaseline(all, baselineOf(all))).toEqual([]);
  });
  it('the regions cover the body: every part is named, left is +z, the head is on top and the feet below', () => {
    const r = makeRegions(frame), L = frame.landmarks;
    expect(r(-8, 165, 3)).toBe('head'); expect(r(1, 147, 0)).toBe('neck'); expect(r(-12, 125, 4)).toBe('chest_L'); expect(r(-12, 108, -4)).toBe('belly_R'); expect(r(11, 120, 4)).toBe('back_L');
    expect(r(0, 92, 12)).toBe('hips_L'); expect(r(0, 70, -10)).toBe('thigh_R'); expect(r(0, 50, 9)).toBe('knee_L'); expect(r(3, 30, 8)).toBe('calf_L'); expect(r(0, 10, 8)).toBe('ankle_L'); expect(r(-15, 5, 7)).toBe('toes_L'); expect(r(-2, 4, 8)).toBe('foot_L'); expect(r(3, 0.5, -8)).toBe('foot_R');
    expect(r(L.fingertip[0], L.fingertip[1] + 3, L.fingertip[2])).toBe('fingers_L'); expect(r(L.wrist[0], L.wrist[1] - 3, L.wrist[2] + 0.8)).toBe('hand_L'); expect(r(L.wrist[0], L.wrist[1] + 5, -L.wrist[2])).toBe('forearm_R');
    expect(r(L.elbow[0], L.elbow[1], L.elbow[2])).toBe('elbow_L'); expect(r(0, (L.shoulder[1] + L.elbow[1]) / 2, L.shoulder[2] + 4)).toBe('upperArm_L');
    expect(r(0, 142, 14)).toBe('shoulder_L');
    for (const n of ['head', 'neck']) expect(REGION_NAMES).toContain(n);
  });
  it('every view the scan names is a view of shoot-body.mjs, and the nearest view faces the point', () => {
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'shoot-body.mjs'), 'utf8');
    for (const [name, [cam, tgt]] of Object.entries(VIEWS)) {
      const m = src.match(new RegExp(`\\b${name}: \\[\\[([^\\]]+)\\], \\[([^\\]]+)\\]\\]`));
      expect(m, `view ${name} is in shoot-body.mjs`).not.toBeNull();
      expect(m[1].split(',').map(Number), `the camera of ${name}`).toEqual(cam); expect(m[2].split(',').map(Number), `the target of ${name}`).toEqual(tgt);
    }
    // the left side of the chest, facing forward (-x): a view from in front
    expect(['chest', 'front', 'chest3q', 'abdomen', 'side3q', 'shoulderfront']).toContain(nearestView([-12, 130, 6], [-1, 0, 0]));
    expect(nearestView([12, 125, 3], [1, 0, 0])).toMatch(/back|shoulder|axilla/);
  });
});
