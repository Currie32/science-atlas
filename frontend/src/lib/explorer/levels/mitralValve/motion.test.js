// The leaflets and cords in motion, and the warp of space (step mv-3a; plans/heart/mv-3-beat.md): checked at 24 moments of the beat, on the
// generator's own meshes moved as the browser moves them.
import { describe, it, expect, beforeAll } from 'vitest';
import { generate } from './bake.js';
import { createMotion } from './motion.js';
import * as THREE from 'three';
import { ProxyMesh, leafletRays, cordRays } from './pick.js';
import { stateAt } from './runtime.js';
import { leafTable, POSES, NU, NV } from './motionData.js';
import { beat, STILL, BEAT, WIDEST, EVENTS } from '../../kit/heart/beat.js';
import { warp, chamberRadius, MUSCLE_AXES, CHAMBER, OUTER } from '../../kit/heart/warp.js';
import * as shape from '../../kit/heart/ventricleShape.js';
import { MUSCLES, muscleHeads } from '../../kit/heart/mitralMuscles.js';
import { ringPoint } from '../../kit/heart/mitralRing.js';
import { commissureDistance } from '../../kit/heart/mitralLeaflets.js';

const MOMENTS = Array.from({ length: 24 }, (_, i) => (i * BEAT.period) / 24);
const SHUT = [0, 40, 100, 160, 220, 280, 330, 380, 420];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dist = (a, b) => Math.hypot(...sub(a, b));
const vertex = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];

// does the segment p-q go through the triangle?
function through(p, q, [a, b, c]) {
  const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-10) return false;
  const s = sub(p, a), u = dot(s, h) / det;
  if (u < 0 || u > 1) return false;
  const g = cross(s, e1), v = dot(d, g) / det;
  if (v < 0 || u + v > 1) return false;
  const t = dot(e2, g) / det;
  return t > 0 && t < 1;
}
// a mesh's triangles in cells, to ask whether segments go through it
function collider(meshes) {
  const CELL = 3, grid = new Map(), tris = [];
  for (const { position, index } of meshes) for (let i = 0; i < index.length; i += 3) tris.push([0, 1, 2].map(k => vertex(position, index[i + k])));
  const each = (pts, fn) => {
    const lo = [0, 1, 2].map(k => Math.floor(Math.min(...pts.map(p => p[k])) / CELL)), hi = [0, 1, 2].map(k => Math.floor(Math.max(...pts.map(p => p[k])) / CELL));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) fn(x + ',' + y + ',' + z);
  };
  tris.forEach((t, n) => each(t, key => { if (!grid.has(key)) grid.set(key, []); grid.get(key).push(n); }));
  return (p, q) => {
    let hit = false;
    each([p, q], key => { if (!hit) for (const n of grid.get(key) || []) if (through(p, q, tris[n])) { hit = true; break; } });
    return hit;
  };
}
// how many edges of mesh A go through mesh B
function crossings(A, hit, keep = () => true) {
  let n = 0;
  for (let i = 0; i < A.index.length; i += 3) for (let k = 0; k < 3; k++) {
    const a = A.index[i + k], b = A.index[i + ((k + 1) % 3)];
    if (a < b && keep(a) && keep(b) && hit(vertex(A.position, a), vertex(A.position, b))) n++;
  }
  return n;
}

let G, mesh, motion, out;
const at = ms => { motion.apply(beat(ms), out); return out; };
const moved = name => ({ position: out[name].position, index: mesh[name].index });
const ringAtMoment = s => Array.from({ length: 360 }, (_, i) => warp(ringPoint(i / 360), s));

beforeAll(() => {
  G = generate();
  mesh = Object.fromEntries(G.meshes.map(m => [m.name, m]));
  const arrays = Object.fromEntries(G.arrays.map(a => [a.name, a.data]));
  const names = ['anterior', 'posterior', 'cords'];
  // the leaflets' normals are not sent: the page makes them from the triangles
  const rest = Object.fromEntries(names.map(n => [n, { ...mesh[n], normal: mesh[n].normal || new Float32Array(mesh[n].position.length) }]));
  motion = createMotion({ motion: G.extra.motion, ...arrays }, rest);
  out = Object.fromEntries(names.map(n => [n, { position: mesh[n].position.slice(), normal: rest[n].normal.slice() }]));
}, 600000);

describe('the warp of space', () => {
  const s = beat(BEAT.isovolumic + BEAT.ejection);
  it('is nothing at rest: the still picture is the baked one', () => {
    for (const p of [[0, 0, 0], [16, 2, 0], [20, -50, -18], [7, -30, 12], [0, -97, 0], [30, 10, 25]]) expect(dist(warp(p, STILL), p)).toBeLessThan(1e-9);
    expect(stateAt(0)).toBe(STILL);
  });
  it('leaves the tip nearly still, brings the ring down by its travel and narrows the chamber', () => {
    expect(dist(warp([0, -97, 0], s), [0, -97, 0])).toBeLessThan(0.1);
    const height = state => ringAtMoment(state).reduce((a, p) => a + p[1] / 360, 0);
    expect(height(s) - height(STILL)).toBeCloseTo(-14.5, 0);
    const wallAt = p => Math.hypot(warp(p, s)[0], warp(p, s)[2]);
    expect(26.5 - wallAt([26.5, -40, 0])).toBeGreaterThan(7); expect(26.5 - wallAt([26.5, -40, 0])).toBeLessThan(10);
  });
  // (2b: the chamber used to narrow all of a sudden under the ring, which drew a shoulder and a step into the outline)
  it('moves the outer skin in by one smooth curve: none at the ring, about 3 mm round the middle, none at the tip', () => {
    for (let k = 0; k < 24; k++) {
      const t = (k / 24) * 2 * Math.PI, move = [];
      for (let y = 0; y >= -97; y--) {
        const r = chamberRadius(-y) + OUTER.wall, p = warp([r * Math.cos(t), y, r * Math.sin(t)], s);
        move.push(r - Math.hypot(p[0], p[2]));
      }
      const top = move.indexOf(Math.max(...move));
      expect(move[top]).toBeGreaterThan(2.5); expect(move[top]).toBeLessThan(3.5);
      expect(Math.abs(move[0])).toBeLessThan(0.1); expect(Math.abs(move[97])).toBeLessThan(0.1);
      for (let i = 1; i < move.length; i++) {
        expect(Math.abs(move[i] - move[i - 1])).toBeLessThan(0.15);
        // (one top only: up to it, down from it; 0.05 mm of leeway for the ring's own size and the tip's rounding)
        expect((move[i] - move[i - 1]) * (i <= top ? 1 : -1)).toBeGreaterThan(-0.05);
      }
    }
  });
  it('keeps the wall\'s volume within 5 % (away from the muscles), thickening it', () => {
    const e = 0.01, det = (p) => { const J = [0, 1, 2].map(k => { const a = p.slice(), b = p.slice(); a[k] -= e; b[k] += e; return sub(warp(b, s), warp(a, s)).map(x => x / (2 * e)); }); return dot(J[0], cross(J[1], J[2])); };
    let volume = 0, moved_ = 0;
    for (let h = 30; h < 85; h += 2.5) for (let k = 0; k < 36; k++) for (let r = chamberRadius(h) + 3.5; r < chamberRadius(h) + 10; r += 1) {
      const t = (k / 36) * 2 * Math.PI, p = [r * Math.cos(t), -h, r * Math.sin(t)];
      if (MUSCLE_AXES.some(m => Math.hypot(p[0] - m.base[0], p[2] - m.base[2]) < 14)) continue;
      volume += r; moved_ += r * det(p);
    }
    expect(moved_ / volume).toBeGreaterThan(0.95); expect(moved_ / volume).toBeLessThan(1.05);
    const thick = warp([0, -45, chamberRadius(45) + 9], s)[2] - warp([0, -45, chamberRadius(45)], s)[2];
    expect(thick).toBeGreaterThan(9.5);
  });
  it('has the same chamber and muscles as the generators', () => {
    for (let h = 0; h <= CHAMBER.apex; h += 3) expect(chamberRadius(h)).toBeCloseTo(shape.chamberRadius(h), 9);
    for (const m of MUSCLE_AXES) {
      expect(m.base).toEqual(MUSCLES[m.which].base); expect(m.fork).toEqual(MUSCLES[m.which].fork);
      const heads = muscleHeads(m.which, 0.35);
      for (let k = 0; k < 3; k++) expect(m.top[k]).toBeCloseTo((heads[0][k] + heads[1][k]) / 2, 6);
    }
  });
  it('shortens the muscles about a quarter, inside the measured ranges, and keeps their tips the same way from the ring', () => {
    for (const w of ['al', 'pm']) {
      const heads = muscleHeads(w, 0.35), top = [0, 1, 2].map(k => (heads[0][k] + heads[1][k]) / 2), base = MUSCLES[w].base;
      const length = ms => dist(warp(base, beat(ms)), warp(top, beat(ms))), filled = length(0), emptied = length(BEAT.isovolumic + BEAT.ejection);
      const short = 1 - emptied / filled;
      // Zhang 2026, men: 14.1 to 38.7 % and 21.0 to 27.6 % (al, pm)
      expect(short).toBeGreaterThan(w === 'al' ? 0.2 : 0.21); expect(short).toBeLessThan(w === 'al' ? 0.3 : 0.29);
      const ring = ms => { const st = beat(ms), p = warp(top, st); return Math.min(...ringAtMoment(st).map(q => dist(p, q))); };
      const d = MOMENTS.map(ring);
      expect(Math.max(...d) - Math.min(...d)).toBeLessThan(2);
      // and inside what was measured while the ventricle contracts (Zhang 2026, men: 16.6 to 29.6 mm al, 17.5 to 30.9 mm pm)
      const contraction = MOMENTS.filter(ms => ms <= BEAT.isovolumic + BEAT.ejection).map(ring);
      expect(Math.min(...contraction)).toBeGreaterThan(w === 'al' ? 16.6 : 17.5); expect(Math.max(...contraction)).toBeLessThan(w === 'al' ? 29.6 : 30.9);
      console.log('tip to ring', w, Math.min(...d).toFixed(1), Math.max(...d).toFixed(1), 'shortening', short.toFixed(3));
    }
  });
  it('is smooth: no jump between points 0.01 mm apart', () => {
    for (let i = 0; i < 4000; i++) {
      const p = [((i * 37) % 61) - 30, -((i * 53) % 109) + 10, ((i * 71) % 59) - 29], q = [p[0] + 0.01, p[1] + 0.01, p[2] + 0.01];
      expect(dist(warp(p, s), warp(q, s))).toBeLessThan(0.06);
    }
  });
});

describe('the leaflets and cords through the beat', () => {
  it('has its table at openings up to the widest one used, the baked one among them', () => {
    expect(POSES).toContain(0.35); expect(POSES[POSES.length - 1]).toBe(WIDEST);
    expect(leafTable().length).toBe(POSES.length * NU * NV * 3);
  });
  it('is the baked picture in the still state', () => {
    motion.apply(STILL, out);
    for (const n of ['anterior', 'posterior', 'cords']) for (let i = 0; i < mesh[n].position.length; i++) expect(Math.abs(out[n].position[i] - mesh[n].position[i])).toBeLessThan(1e-4);
  });
  // (a cord never more than 5 % long; a slack one may be up to 6 % short, which nobody sees, where a kink everybody would)
  it('keeps every cord\'s length at 24 moments: at most 5 % longer, at most 6 % shorter', () => {
    for (const ms of [...MOMENTS, ...SHUT]) {
      at(ms);
      const r = motion.strands().map(x => x.ratio);
      expect(Math.max(...r), `longest at ${ms.toFixed(0)} ms`).toBeLessThan(1.05);
      expect(Math.min(...r), `shortest at ${ms.toFixed(0)} ms`).toBeGreaterThan(0.94);
    }
  });
  // The shut leaflets press into each other where they meet, which cannot be seen (each is more than 1 mm thick): the front one drawn back by
  // PRESSED must clear the other. At the commissures the two sheets overlap in the baked mesh already; they are left out.
  const PRESSED = 0.6;
  it('passes no leaflet through the other, at 24 moments', () => {
    const uv = mesh.anterior.uv, away = i => commissureDistance(uv[i * 2]) >= 0.06;
    for (const ms of [...MOMENTS, ...SHUT]) {
      at(ms);
      const back = out.anterior.position.map((x, i) => (i % 3 ? x : x - PRESSED));
      expect(crossings({ position: back, index: mesh.anterior.index }, collider([moved('posterior')]), away), `at ${ms.toFixed(0)} ms`).toBe(0);
    }
  }, 300000);
  // a slack cord hangs in one bow, without kinks: along a strand the turns add up to little more than in the drawn (still) cords
  it('keeps the slack cords free of kinks and loops', () => {
    const turning = () => motion.strands().map(S => {
      let sum = 0;
      for (let i = 1; i + 1 < S.count; i++) { const u = sub(vertex(S.line, i), vertex(S.line, i - 1)), v = sub(vertex(S.line, i + 1), vertex(S.line, i)); sum += Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * 180 / Math.PI; }
      return sum;
    });
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    motion.apply(STILL, out);
    const still = mean(turning());
    for (const ms of MOMENTS) { at(ms); expect(mean(turning()), `at ${ms.toFixed(0)} ms`).toBeLessThan(still * 1.4); }
  });
  it('passes no leaflet through a cord, at 24 moments', () => {
    const stretches = () => {
      const both = collider([moved('anterior'), moved('posterior')]);
      let n = 0;
      for (const S of motion.strands()) for (let i = 0; i + 1 < S.count && S.g[i + 1] < S.ins - 4; i++) if (both(vertex(S.line, i), vertex(S.line, i + 1))) n++;
      return n;
    };
    const counts = [...MOMENTS, ...SHUT].map(ms => { at(ms); return stretches(); });
    motion.apply(STILL, out);
    const still = stretches();
    console.log('cord stretches through a leaflet', counts.join(' '), '(still', still, ')');
    expect(Math.max(...counts)).toBeLessThanOrEqual(still + 2);
  }, 300000);
  it('passes no leaflet through the wall or a muscle, at 24 moments', () => {
    const parts = ['wall', 'papillaryAL', 'papillaryPM'];
    const counts = [];
    for (const ms of [...MOMENTS]) {
      at(ms);
      const s = beat(ms), hit = collider([moved('anterior'), moved('posterior')]);
      let n = 0;
      for (const name of parts) {
        const P = mesh[name].position, W = new Float32Array(P.length), q = [0, 0, 0];
        for (let i = 0; i < P.length / 3; i++) { warp(vertex(P, i), s, q); W.set(q, i * 3); }
        n += crossings({ position: W, index: mesh[name].index }, hit);
      }
      counts.push(n);
    }
    console.log('leaflet through wall or muscle, edges at 24 moments:', counts.join(' '));
    expect(Math.max(...counts)).toBe(0);
  }, 300000);
  it('has no hole when shut, seen from above', () => {
    for (const ms of SHUT) {
      at(ms);
      const hit = collider([moved('anterior'), moved('posterior')]), ring = ringAtMoment(beat(ms));
      const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[2] > z) !== (b[2] > z) && x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]) c = !c; } return c; };
      const near = (x, z) => ring.some(p => Math.hypot(p[0] - x, p[2] - z) < 1);
      let holes = 0, all = 0;
      for (let x = -17; x <= 17; x += 0.5) for (let z = -20; z <= 20; z += 0.5) {
        if (!inside(x, z) || near(x, z)) continue;
        all++;
        if (!hit([x + 0.013, 12, z + 0.007], [x + 0.013, -45, z + 0.007])) holes++;
      }
      expect(all).toBeGreaterThan(1500);
      expect(holes, `at ${ms} ms`).toBe(0);
    }
  }, 300000);
  it('opens 5 to 5.5 cm2 between the free edges at the first wave\'s peak, seen along the flow', () => {
    const o = at(EVENTS.firstPeak), hit = collider([moved('anterior'), moved('posterior')]), ring = ringAtMoment(beat(EVENTS.firstPeak));
    const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[2] > z) !== (b[2] > z) && x < ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2]) + a[0]) c = !c; } return c; };
    let open = 0;
    for (let x = -17; x <= 17; x += 0.5) for (let z = -20; z <= 20; z += 0.5) if (inside(x, z) && !hit([x + 0.013, 12, z + 0.007], [x + 0.013, -45, z + 0.007])) open++;
    expect(o).toBeTruthy();
    expect(open * 0.0025).toBeGreaterThan(5); expect(open * 0.0025).toBeLessThan(5.5);
  }, 300000);
  it('lets the leaflets meet over some millimetres when shut, about 1 cm under the ring', () => {
    for (const ms of [40, 200, 380]) {
      const o = at(ms), mid = name => Array.from({ length: mesh[name].position.length / 3 }, (_, i) => vertex(o[name].position, i)).filter(p => Math.abs(p[2]) < 0.6);
      const post = mid('posterior'), touch = mid('anterior').filter(p => post.some(q => dist(p, q) < 1.0));
      expect(touch.length, `at ${ms} ms`).toBeGreaterThan(0);
      const ys = touch.map(p => p[1]), travel = beat(ms).travel;
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(2);
      expect(-(Math.min(...ys) + travel)).toBeGreaterThan(5); expect(-(Math.min(...ys) + travel)).toBeLessThan(15);
    }
  });
  it('is periodic and smooth: no vertex jumps, also at the seam', () => {
    const snap = ms => { at(ms); return ['anterior', 'posterior', 'cords'].map(n => out[n].position.slice()); };
    for (const ms of [0, 20, 200, 424, 440, 504, 693, 822, 951]) {
      const a = snap(ms), b = snap(ms + 1);
      let worst = 0;
      a.forEach((P, k) => { for (let i = 0; i < P.length; i++) worst = Math.max(worst, Math.abs(P[i] - b[k][i])); });
      expect(worst, `from ${ms} ms`).toBeLessThan(0.8);
    }
  });
});

// Part 2a: the wall, muscles and sheets are moved by the warp alone (in their shaders), the leaflets and cords in script: where they meet,
// both must put a point at the same place. Two points moved by the warp that touch stay touching (it is one smooth function).
describe('the joins between what the warp moves and what the script moves', () => {
  const apart = (name, keep) => {
    const P = mesh[name].position, uv = mesh[name].uv, ids = [];
    for (let i = 0; i < P.length / 3; i++) if (keep(uv[i * 2 + 1])) ids.push(i);
    let worst = 0;
    for (const ms of MOMENTS) {
      const s = beat(ms);
      at(ms);
      for (const i of ids) worst = Math.max(worst, dist(vertex(out[name].position, i), warp(vertex(P, i), s)));
    }
    return { worst, n: ids.length };
  };
  it('keeps the leaflets\' edge on the ring and the curtain', () => {
    for (const name of ['anterior', 'posterior']) {
      const { worst, n } = apart(name, v => v < 0.005);
      expect(n).toBeGreaterThan(50);
      expect(worst, name).toBeLessThan(0.1);
    }
  });
  it('keeps the cords\' roots and their caps on the muscles and the wall', () => {
    const { worst, n } = apart('cords', g => g < 2.5);
    expect(n).toBeGreaterThan(3000);
    expect(worst).toBeLessThan(0.1);
  });
  it('folds no tissue over itself anywhere on the warp\'s meshes', () => {
    const meshes = G.meshes.filter(m => !['anterior', 'posterior', 'cords'].includes(m.name)), h = 0.01;
    let least = Infinity;
    for (const ms of MOMENTS.filter((_, i) => i % 2 === 0)) {
      const s = beat(ms);
      for (const m of meshes) for (let i = 0; i < m.position.length / 3; i += 5) {
        const p = vertex(m.position, i), a = warp(p, s);
        const J = [0, 1, 2].map(k => { const q = p.slice(); q[k] += h; return sub(warp(q, s), a).map(x => x / h); });
        least = Math.min(least, dot(J[0], cross(J[1], J[2])));
      }
    }
    expect(least).toBeGreaterThan(0.03);
  });
});

// (the browser moves them in their shader: its ray tests go by the leaflets' middle surface and the cords' centre lines, pick.js)
describe('picking on the moving leaflets and cords', () => {
  it('hits near where they are drawn: eight rays of ten and more aimed at their vertices, nine of ten of those within 2.5 mm', () => {
    const caster = new THREE.Raycaster(), from = new THREE.Vector3(-118, -2, 86);
    const rays = { anterior: leafletRays(motion, mesh.anterior.uv), posterior: leafletRays(motion, mesh.posterior.uv), cords: cordRays(motion) };
    const s = beat(504);
    motion.apply(s, out);
    for (const name of ['anterior', 'posterior', 'cords']) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(out[name].position, 3));
      g.setIndex(new THREE.BufferAttribute(mesh[name].index, 1));
      const plain = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), proxy = new ProxyMesh(g, plain.material, () => s, rays[name]);
      const off = [];
      let tried = 0;
      for (let q = 0; q < out[name].position.length / 3; q += Math.ceil(out[name].position.length / 600)) {
        caster.set(from, new THREE.Vector3().fromArray(out[name].position, q * 3).sub(from).normalize());
        const a = caster.intersectObject(plain, false)[0];
        if (!a) continue;
        tried++;
        const b = caster.intersectObject(proxy, false)[0];
        if (b) off.push(a.point.distanceTo(b.point));
      }
      off.sort((a, b) => a - b);
      console.log(`  pick ${name}: ${off.length} of ${tried}, median ${off[off.length >> 1].toFixed(2)}, nine in ten under ${off[Math.floor(off.length * 0.9)].toFixed(2)} mm`);
      expect(off.length / tried).toBeGreaterThan(0.8);   // (some are aimed at the very rim, beyond the middle surface)
      expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(2.5);
    }
  });
});
