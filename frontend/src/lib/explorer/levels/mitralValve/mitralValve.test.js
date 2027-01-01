// The "mitral valve" level (step mv-1): the valve's measures against the table of plans/heart/PLAN-mitral-valve.md (Henry 2022 and Barry
// 2023, within 1 SD, or 2 SD for the cords), the leaflets' arc length for every opening, nothing going through anything, and the package.
import { describe, it, expect } from 'vitest';
import * as registry from '../../registry.js';
import { loadLevelsForNode, levelManifests, levelFiles } from '../node.js';
import { bakeLevel } from '../bake.js';
import LEVELS from '../levels.json';
import { generate } from './bake.js';
import { keepOff, KEEP, WALL_KEEP, FINE } from './keepOff.js';
import { keepOffBeating, MOMENTS } from './swept.js';
import { decodeData } from '../format.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { inflateRawSync } from 'node:zlib';
import { createMotion } from './motion.js';
import { warp } from '../../kit/heart/warp.js';
import { beat } from '../../kit/heart/beat.js';
import { VIEWS } from '../../places/layout.js';
import { cutOut } from '../../kit/heart/ventricleShape.js';
import { RING, ringPoint, ringMeasures } from '../../kit/heart/mitralRing.js';
import { LEAFLET, leafletPoint, leafletThickness, leafletLength, leafletMeasures, profileCurve, coaptation, isAnterior, commissureDistance } from '../../kit/heart/mitralLeaflets.js';
import { buildRelief } from '../../kit/heart/mitralRelief.js';
import { muscleSd, muscleModel, muscleMeasures, capSd } from '../../kit/heart/mitralMuscles.js';
import { buildCords, leafletCollider } from '../../kit/heart/mitralCords.js';
import { faceOffset, insertPoints } from '../../kit/heart/mitralSurface.js';
import { cordFaults, cordWidths } from './cordChecks.js';
import { OPEN_SHOWN, mitralValve, faceSamples } from '../../kit/heart/mitral.js';

await loadLevelsForNode();
const place = registry.get('mitralValve');
const manifest = (await levelManifests()).mitralValve;
const within = (x, mean, sd, n = 1) => { expect(x).toBeGreaterThanOrEqual(mean - n * sd); expect(x).toBeLessThanOrEqual(mean + n * sd); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const length = pts => pts.reduce((s, p, i) => (i ? s + dist(p, pts[i - 1]) : 0), 0);

describe('mitral valve place: registration', () => {
  it('is a detached level package with no parent or timeline, listed by the registry without a problem', () => {
    expect(place.pkg).toBeTruthy();
    expect(place.detached).toBe(true);
    expect(place.parent).toBeFalsy();
    expect(place.timeline).toBeUndefined();
    expect(place.span).toBe(VIEWS.mitralValve.span);
    expect(place.span).toBeGreaterThan(0.13); expect(place.span).toBeLessThan(0.16);   // about 14 cm in view
    expect(VIEWS.mitralValve.unit).toBe(1e-3);
    expect(registry.validate()).toEqual([]);
    expect(registry.all().filter(p => p.detached).map(p => p.id)).toEqual(['mitralValve']);
    expect(registry.root().id).toBe('body');
  });
  it('has the ten parts, each with a text and sources, and says that it beats slowed down and what is our estimate, in the opened heart', () => {
    const b = place.build({});
    expect(b.parts.map(p => p.id)).toEqual(['ring', 'anterior-leaflet', 'posterior-leaflet', 'cords', 'papillary-anterolateral', 'papillary-posteromedial', 'ventricle-wall', 'meshwork', 'atrium-floor', 'curtain']);
    for (const p of b.parts) { expect(p.text.length).toBeGreaterThan(80); expect(p.sources.length).toBeGreaterThan(0); expect(p.objects.length).toBeGreaterThan(0); }
    expect(place.text).toMatch(/beats, about six times slower than life/); expect(place.text).toMatch(/our estimate/); expect(place.text).not.toMatch(/is still|shown still/); expect(place.text).toMatch(/opened left side of a heart/); expect(place.text).not.toMatch(/without the rest of the heart/);
  });
});

describe('mitral valve: true sizes (Henry 2022, men)', () => {
  it('has the ring: front to back and side to side, length round, height and bend', () => {
    const m = ringMeasures();
    within(m.ap, 34, 4); within(m.width, 38, 4);   // (the second SD is misprinted in the paper: the first's is used)
    within(m.length, 122, 14); within(m.height, 8.9, 2.4); within(m.angle, 141, 17);
    expect(m.front[0]).toBeLessThan(m.back[0]);   // the front (-x) faces the aorta
    for (const s of [0, 0.5]) expect(ringPoint(s)[1]).toBeGreaterThan(ringPoint(LEAFLET.uc)[1] + 3);   // high front and back, low at the commissures
    expect(RING.ap).toBe(32);
  });
  it('has leaflets of the measured length and area, the anterior tall and the posterior short', () => {
    const m = leafletMeasures();
    within(m.antLength, 27, 3); within(m.postLength, 16, 4);
    within(m.antArea, 7.3, 1.8); within(m.postArea, 6.4, 1.8);
    expect(m.antLength).toBeGreaterThan(m.postLength);
  });
  it('cuts the posterior leaflet by two clefts into three scallops, the middle one the largest', () => {
    const at = p => leafletLength(LEAFLET.uc + p * (1 - 2 * LEAFLET.uc));
    const peak = (a, b) => Math.max(...Array.from({ length: 40 }, (_, i) => at(a + (b - a) * i / 39)));
    const [c1, c2] = LEAFLET.clefts;
    const p1 = peak(0.04, c1 - 0.04), p2 = peak(c1 + 0.04, c2 - 0.04), p3 = peak(c2 + 0.04, 0.96);
    for (const c of LEAFLET.clefts) expect(at(c)).toBeLessThan(Math.min(p1, p2, p3) - 2.5);
    expect(p2).toBeGreaterThan(Math.max(p1, p3) + 1.5);
  });
  it('is about as thick as measured, thicker in the rough zone than in the clear zone', () => {
    for (const [anterior, want] of [[true, LEAFLET.thickness.anterior], [false, LEAFLET.thickness.posterior]]) {
      let sum = 0, n = 0;
      for (let i = 0; i < 200; i++) {
        const u = (i + 0.5) / 200;
        if (isAnterior(u) !== anterior || Math.abs(Math.abs((u > 0.5 ? u - 1 : u)) - LEAFLET.uc) < 0.04) continue;
        for (let j = 0; j <= 40; j++) { sum += leafletThickness(u, j / 40); n++; }
      }
      expect(Math.abs(sum / n - want)).toBeLessThan(0.15 * want);
    }
    expect(leafletThickness(0, 0.85)).toBeGreaterThan(leafletThickness(0, 0.4) + 0.5);
    expect(leafletThickness(0.5, 0.85)).toBeGreaterThan(leafletThickness(0.5, 0.3) + 0.25);
  });
  it('closed, meets along a line about 10 mm under the ring and touches over some millimetres', () => {
    const c = coaptation(0);
    within(c.depth, 10.1, 2.8);
    expect(c.length).toBeGreaterThan(3); expect(c.length).toBeLessThan(10);
    expect(coaptation(1).length).toBe(0);
    expect(coaptation(OPEN_SHOWN).length).toBe(0);
  });
});

describe('mitral valve: the leaflets move without stretching and never pass through each other', () => {
  it('keeps the length from ring to edge the same for every opening (2 %)', () => {
    for (let i = 0; i < 48; i++) {
      const u = i / 48, L = length(profileCurve(u, 0));
      expect(Math.abs(L - leafletLength(u))).toBeLessThan(0.02 * L);
      for (const open of [0.35, 0.7, 1]) expect(Math.abs(length(profileCurve(u, open)) - L)).toBeLessThan(0.02 * L);
    }
  });
  it('opens downward, the front edge toward the aorta and the back edge away from it', () => {
    expect(leafletPoint(0, 1, 1)[0]).toBeLessThan(leafletPoint(0, 1, 0)[0]);
    expect(leafletPoint(0.5, 1, 1)[0]).toBeGreaterThan(leafletPoint(0.5, 1, 0)[0]);
    expect(leafletPoint(0, 1, 1)[1]).toBeLessThan(leafletPoint(0, 1, 0)[1]);
    const gap = o => leafletPoint(0.5, 1, o)[0] - leafletPoint(0, 1, o)[0];
    expect(gap(OPEN_SHOWN)).toBeGreaterThan(0.2 * gap(1));
    expect(gap(OPEN_SHOWN)).toBeLessThan(0.45 * gap(1));   // "about a third open"
  });
  it.each([0, 0.35, 1])('does not let the anterior and posterior leaflets cross at open %s', open => {
    const uc = LEAFLET.uc, eps = 0.012;
    const grid = (a, b, nu, nv) => Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => leafletPoint(a + (b - a) * i / nu, j / nv, open)));
    const A = grid(-uc + eps, uc - eps, 60, 40), P = grid(uc + eps, 1 - uc - eps, 120, 40);
    const tris = [];
    for (let i = 0; i + 1 < A.length; i++) for (let j = 0; j + 1 < A[0].length; j++) tris.push([A[i][j], A[i + 1][j], A[i + 1][j + 1]], [A[i][j], A[i + 1][j + 1], A[i][j + 1]]);
    const boxes = tris.map(t => [0, 1, 2].map(k => [Math.min(t[0][k], t[1][k], t[2][k]), Math.max(t[0][k], t[1][k], t[2][k])]));
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const hits = (p, q, [a, b, c]) => {
      const d = sub(q, p), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
      if (Math.abs(det) < 1e-10) return false;
      const s = sub(p, a), u = dot(s, h) / det, g = cross(s, e1), v = dot(d, g) / det, t = dot(e2, g) / det;
      return u >= 0 && u <= 1 && v >= 0 && u + v <= 1 && t > 0 && t < 1;
    };
    let n = 0;
    const edge = (p, q) => {
      const box = [0, 1, 2].map(k => [Math.min(p[k], q[k]), Math.max(p[k], q[k])]);
      for (let i = 0; i < tris.length; i++) if (boxes[i].every((b, k) => b[0] <= box[k][1] && b[1] >= box[k][0]) && hits(p, q, tris[i])) { n++; return; }
    };
    for (let i = 0; i < P.length; i++) for (let j = 0; j < P[0].length; j++) { if (i + 1 < P.length) edge(P[i][j], P[i + 1][j]); if (j + 1 < P[0].length) edge(P[i][j], P[i][j + 1]); }
    expect(n).toBe(0);
  });
});

describe('mitral valve: the cords and muscles (Barry 2023)', () => {
  const closed = buildCords(0);
  it('has the main cords of each muscle and their lengths by segment (closed, pulled straight), within 2 SD', () => {
    const per = w => closed.cords.filter(c => c.muscle === w);
    within(per('al').length, 11.7, 2.2, 2); within(per('pm').length, 9.6, 2.0, 2);
    const TABLE = { A1: [17.5, 1.12], A2: [19.4, 1.15], A3: [17.6, 1.09], P1: [13.3, 0.83], P2: [14.5, 0.85], P3: [13.3, 0.89], commAL: [13.2, 0.82], commPM: [15, 1.17] };
    for (const [segment, [mean, sd]] of Object.entries(TABLE)) {
      const list = closed.cords.filter(c => c.segment === segment && c.kind !== 'strut');
      expect(list.length).toBeGreaterThan(0);
      within(list.reduce((s, c) => s + c.drawn, 0) / list.length, mean, sd, 2);
    }
  });
  it('has two strut cords to the underside of the anterior leaflet, basal cords to the posterior one, and commissural cords; each muscle serves both leaflets', () => {
    const kinds = k => closed.cords.filter(c => c.kind === k);
    expect(kinds('strut')).toHaveLength(2);
    for (const c of kinds('strut')) expect(c.leaflet).toBe('anterior');
    expect(kinds('basal').length).toBeGreaterThanOrEqual(4);
    for (const c of kinds('basal')) { expect(c.leaflet).toBe('posterior'); expect(c.muscle).toBeNull(); }
    expect(kinds('commissural').map(c => c.muscle).sort()).toEqual(['al', 'pm']);
    for (const w of ['al', 'pm']) expect(new Set(closed.cords.filter(c => c.muscle === w && c.kind === 'rough').map(c => c.leaflet))).toEqual(new Set(['anterior', 'posterior']));
  });
  it('has papillary muscles of the measured length, their tips the measured distance from the ring', () => {
    for (const [w, len, lsd, ring, rsd] of [['al', 30.9, 7.2, 21.9, 7.25], ['pm', 30.0, 8.75, 21.0, 5.4]]) {
      const m = muscleMeasures(w, 0);
      within(m.length, len, lsd);
      let d = Infinity;
      for (let i = 0; i < 720; i++) d = Math.min(d, dist(ringPoint(i / 720), m.top));
      within(d, ring, rsd);
      expect(Math.sign(m.top[2])).toBe(w === 'al' ? 1 : -1);
    }
  });
  it.each([0, OPEN_SHOWN])('lets no cord through a leaflet or a muscle at open %s (sampled)', open => {
    const built = open === 0 ? closed : buildCords(open), hit = leafletCollider(open);
    const sd = { al: muscleSd(muscleModel('al', open)), pm: muscleSd(muscleModel('pm', open)) };
    let through = 0, inside = 0;
    for (const t of built.tubes) {
      // the last of a cord lies on its leaflet (from `free` on), and the first comes out of its muscle
      const end = t.ins ? t.free : t.pts.length - 1;
      through += hit.count(t.pts.slice(0, end + 1), t.ins ? 0.5 : 0);
      let d = 0;
      for (let i = 0; i <= end; i++) {
        if (i) d += dist(t.pts[i], t.pts[i - 1]);
        if (d > 2.4 && (sd.al(...t.pts[i]) < -0.2 || sd.pm(...t.pts[i]) < -0.2)) { inside++; break; }
      }
    }
    expect({ through, inside }).toEqual({ through: 0, inside: 0 });
  });
  it('grows every cord out of a muscle or the wall, ends it in a leaflet, and leaves no piece loose', () => {
    const built = buildCords(OPEN_SHOWN);
    const muscles = ['al', 'pm'].map(w => muscleSd(muscleModel(w, OPEN_SHOWN, built.caps[w])));
    const faults = cordFaults(built.tubes, muscles, OPEN_SHOWN, (u, v, p) => faceOffset(u, v, false, p, built.points));
    expect(faults).toEqual({ rootless: [], loose: [], ends: [] });
    // each fan of strands lies where a cord ends
    for (const a of built.arrivals) {
      const p = leafletPoint(a.u, a.v, OPEN_SHOWN);
      expect(built.tubes.some(t => t.ins && dist(t.pts[t.pts.length - 1], p) < 3)).toBe(true);
    }
  });
  it('has cords of the measured mean widths by kind (within 1 SD), and they differ', () => {
    const w = cordWidths(closed.tubes);
    within(w.marginal.mean, 0.57, 0.11); within(w.basal.mean, 0.78, 0.18); within(w.strut.mean, 1.27, 0.27);
    expect(w.marginal.widest / w.marginal.thinnest).toBeGreaterThan(1.6);
  });
});

describe('mitral valve: the package', () => {
  it('bakes to the same bytes twice, matches levels.json, and stays inside 1.86 MB and 400,000 triangles', async () => {
    const a = await bakeLevel('mitralValve'), b = await bakeLevel('mitralValve');
    expect(a.hash).toBe(b.hash);
    expect(a.hash).toBe(LEVELS.levels.mitralValve.hash);
    const files = await levelFiles('mitralValve');
    expect(files.data.length + files.manifestText.length).toBeLessThanOrEqual(1.86e6);
    const triangles = generate().meshes.reduce((s, m) => s + m.index.length / 3, 0);
    expect(triangles).toBeLessThanOrEqual(400000);
    const wall = generate().meshes.filter(m => ['wall', 'meshwork', 'footAL', 'footPM', 'cutFaces'].includes(m.name)).reduce((s, m) => s + m.index.length / 3, 0);
    expect(wall).toBeLessThanOrEqual(120000);   // (the plan's room for the wall)
    expect(triangles).toBeGreaterThan(50000);
    expect(manifest.extra.open).toBe(OPEN_SHOWN);
  }, 300000);   // (three bakes of about 25 s each, longer on a loaded machine)
});

describe('mitral valve: the cords arrive as relief of the leaflet itself (step mv-1c)', () => {
  const built = buildCords(OPEN_SHOWN), relief = buildRelief(built.arrivals, OPEN_SHOWN);
  const clearOfCommissures = a => commissureDistance(a.u) > 0.045;
  it('raises a ridge as high as the cord where each cord goes in, and has let it sink away within 9 mm', () => {
    for (const a of built.arrivals.filter(clearOfCommissures)) {
      expect(relief.at(a.u, a.v).h).toBeGreaterThan(0.8 * a.r);
      const L = leafletLength(a.u), way = a.kind === 'basal' ? -1 : 1, far = a.v - way * 9 / L;
      // further along the fibres than any of them runs, no other arrival near: the face is where it was
      if (far > 0.05 && far < 0.98 && built.arrivals.every(b => Math.hypot(Math.min(Math.abs(b.u - a.u), 1 - Math.abs(b.u - a.u)) * 118, (b.v - far) * L) > 9)) expect(relief.at(a.u, far).h).toBeLessThan(0.05);
    }
  });
  it('lays no other piece on the leaflet: its two meshes have no hole or open seam anywhere but round the ring', () => {
    const { meshes } = generate();
    expect(meshes.map(m => m.name)).not.toContain('arrivals');
    const at = new Map(), edges = new Map(), points = [];
    for (const m of meshes.filter(m => m.name === 'anterior' || m.name === 'posterior')) {
      const id = i => {
        const p = [m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]], key = p.map(x => Math.round(x * 500)).join(',');
        if (!at.has(key)) { at.set(key, points.length); points.push(p); }
        return at.get(key);
      };
      for (let t = 0; t < m.index.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = id(m.index[t + k]), b = id(m.index[t + (k + 1) % 3]);
        if (a === b) continue;
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    const ring = Array.from({ length: 1440 }, (_, i) => ringPoint(i / 1440));
    const open = [...edges].filter(([, n]) => n === 1).map(([k]) => k.split('-').map(i => points[+i]));
    const away = open.filter(([a, b]) => [a, b].some(p => Math.min(...ring.map(q => dist(p, q))) > 1.6));
    expect(away.map(([a]) => a.map(x => +x.toFixed(1)).join(','))).toEqual([]);
    expect(open.length).toBeGreaterThan(300);   // (the two faces are open along the ring)
  }, 60000);
});

// is p inside the closed mesh? (a ray from it crosses the surface an odd number of times)
function insideMesh(p, position, index) {
  const d = [0.5377, 0.7191, 0.4403];
  let n = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(j => position[index[t + k] * 3 + j]));
    const e1 = [0, 1, 2].map(j => b[j] - a[j]), e2 = [0, 1, 2].map(j => c[j] - a[j]);
    const h = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
    const det = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2];
    if (Math.abs(det) < 1e-12) continue;
    const s = [0, 1, 2].map(j => p[j] - a[j]), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
    if (u < 0 || u > 1) continue;
    const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
    if (v < 0 || u + v > 1) continue;
    if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0) n++;
  }
  return n % 2 === 1;
}
// the connected pieces of a mesh: the number of each triangle's piece
function pieces(index, n) {
  const par = Array.from({ length: n }, (_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (let t = 0; t < index.length; t += 3) { par[find(index[t])] = find(index[t + 1]); par[find(index[t + 1])] = find(index[t + 2]); }
  const roots = new Map();
  return Array.from({ length: index.length / 3 }, (_, t) => { const r = find(index[t * 3]); if (!roots.has(r)) roots.set(r, roots.size); return roots.get(r); });
}

describe('mitral valve: each cord tree is one closed surface (step mv-1d)', () => {
  const v = mitralValve({ open: OPEN_SHOWN });
  const built = buildCords(OPEN_SHOWN), relief = buildRelief(built.arrivals, OPEN_SHOWN), points = insertPoints(built.arrivals, OPEN_SHOWN);
  it('draws the cords as one mesh of as many closed pieces as there are cords, every edge shared by two triangles', () => {
    const index = Array.from(v.cords.index.array), edges = new Map();
    for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = index[t + k], b = index[t + (k + 1) % 3], key = a < b ? `${a}-${b}` : `${b}-${a}`;
      edges.set(key, (edges.get(key) || 0) + (a < b ? 1 : 1000));
    }
    expect([...edges.values()].filter(n => n !== 1001).length).toBe(0);
    expect(new Set(pieces(index, v.cords.attributes.position.count)).size).toBe(built.cords.length);
    for (const t of v.trees) expect(new Set(pieces(Array.from(t.index), t.position.length / 3)).size).toBe(1);
  });
  it('starts each tree inside a tendon cap (or the wall) and ends every one of its cords under the leaflet\'s face', () => {
    const muscles = Object.fromEntries(['al', 'pm'].map(w => [w, muscleModel(w, OPEN_SHOWN, built.caps[w])]));
    let ends = 0;
    for (const t of v.trees) {
      if (t.muscle) {
        const start = t.tubes.find(x => x.root).pts[0];
        expect(capSd(muscles[t.muscle], start)).toBeLessThan(0);
        expect(insideMesh(start, t.position, t.index)).toBe(true);
      } else expect(insideMesh(t.tubes[0].pts[1], t.position, t.index)).toBe(true);
      for (const x of t.tubes.filter(x => x.ins)) {
        const end = x.pts[x.pts.length - 1];
        let best = Infinity, q = null;
        for (const row of faceSamples(x.end, OPEN_SHOWN, points, relief).grid) for (const g of row) if (g && dist(g.p, end) < best) { best = dist(g.p, end); q = g; }
        expect([0, 1, 2].reduce((h, k) => h + (end[k] - q.p[k]) * q.n[k], 0)).toBeLessThan(0);
        expect(insideMesh(end, t.position, t.index)).toBe(true);
        ends++;
      }
    }
    expect(ends).toBe(built.arrivals.length);
  });
});

describe('mitral valve: the camera stops short of the parts (steps mv-1d, mv-2)', () => {
  const G = generate(), meshes = G.meshes;
  const of = fine => meshes.filter(m => FINE.includes(m.name) === fine).map(m => m.position);
  const rest = Object.fromEntries(meshes.filter(m => FINE.includes(m.name)).map(m => [m.name, { position: m.position, normal: m.normal ?? new Float32Array(m.position.length), uv: m.uv }]));
  const motion = createMotion({ motion: G.extra.motion, ...Object.fromEntries(G.arrays.map(a => [a.name, a.data])) }, rest);
  const distance = keepOffBeating(Object.fromEntries(meshes.map(m => [m.name, m.position])), motion, rest);
  const cloud = list => list.flatMap(P => Array.from({ length: Math.ceil(P.length / 30) }, (_, i) => Array.from(P.slice(i * 30, i * 30 + 3))));
  const valve = cloud(of(true)), wall = cloud(of(false));
  const nearest = (p, list) => list.reduce((best, q) => Math.min(best, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])), Infinity);
  const sd = p => distance({ x: p[0], y: p[1], z: p[2] });
  it('starts its orbit and its views outside, and says that a closer look comes later', () => {
    expect(place.camera.minDist).toBe(KEEP);
    expect(sd(place.camera.pos)).toBeGreaterThan(0);
    expect(place.text).toMatch(/will come later/);
  });
  it('is solid near every part of the valve and, closer in, the wall, and its slope leads out from anywhere inside', () => {
    let tried = 0;
    for (let x = -24; x <= 24; x += 12) for (let y = -66; y <= 12; y += 13) for (let z = -30; z <= 30; z += 12) {
      let p = [x, y, z];
      if (nearest(p, valve) > KEEP - 4 && nearest(p, wall) > WALL_KEEP - 4) continue;
      expect(sd(p)).toBeLessThan(0);
      tried++;
      // as the engine pushes a camera out (nav.pushOut): along the slope, by the depth
      for (let i = 0; i < 80 && sd(p) < 0; i++) {
        const v = sd(p), e = Math.max(Math.abs(v) * 0.1, 1e-9), g = [0, 1, 2].map(k => sd(p.map((q, j) => q + (j === k ? e : 0))) - v), l = Math.hypot(...g) || 1;
        p = p.map((q, k) => q - (g[k] / l) * v * 0.6);
      }
      expect(sd(p)).toBeGreaterThanOrEqual(0);
      expect(nearest(p, valve)).toBeGreaterThan(KEEP - 3);
      expect(nearest(p, wall)).toBeGreaterThan(WALL_KEEP - 3);
    }
    expect(tried).toBeGreaterThan(100);
  });
  it('is solid where the beating wall comes to, so that no wall reaches the camera', () => {
    const q = [0, 0, 0];
    for (const ms of MOMENTS.map(t => t + 30)) {
      const s = beat(ms);
      for (const m of meshes.filter(m => !FINE.includes(m.name))) for (let i = 0; i < m.position.length; i += 300) {
        warp([m.position[i], m.position[i + 1], m.position[i + 2]], s, q);
        expect(sd(q), `${m.name} at ${ms}`).toBeLessThan(0);
      }
    }
  });
  it('lets the camera fly in through the cut, into the chamber below the cords, to the meshwork between the feet', () => {
    for (let k = 0; k <= 20; k++) {   // a straight way in, from well outside the cut to inside it
      const f = k / 20, p = [-70 + 70 * f, -52 - 8 * f, 26 - 26 * f];
      expect(sd(p), p.join(',')).toBeGreaterThan(-1);
    }
    expect(cutOut(0, -60, 0)).toBeLessThan(-8);   // inside the opening's plane
  });
});

describe('mitral valve: the swept places in the package (mv-3a)', () => {
  it('give the camera the same distance as when they are worked out from the parts as the page decodes them', async () => {
    const B = await decodeData(manifest, (await levelFiles('mitralValve')).data, { decoder: MeshoptDecoder, inflate: x => new Uint8Array(inflateRawSync(x)) });
    const mesh = Object.fromEntries(manifest.meshes.map(m => [m.name, m.attributes])), array = n => B[manifest.arrays[n]];
    const positions = Object.fromEntries(Object.entries(mesh).map(([n, a]) => [n, B[a.position]]));
    const rest = Object.fromEntries(FINE.map(n => [n, { position: positions[n], normal: new Float32Array(positions[n].length), uv: B[mesh[n].uv] }]));
    const motion = createMotion({ motion: manifest.extra.motion, leafTable: array('leafTable'), cordRest: array('cordRest'), cordTable: array('cordTable') }, rest);
    const here = keepOffBeating(positions, motion, rest);
    const of = fine => Object.keys(positions).filter(n => FINE.includes(n) === fine).map(n => positions[n]);
    const sent = keepOff(of(true), of(false), { ...manifest.extra.swept, bits: array('swept') });
    let different = 0, inside = 0;
    for (let i = 0; i < 8000; i++) {   // a fixed spread of points through the piece and round it
      const p = { x: -60 + 120 * ((i * 0.618034) % 1), y: -120 + 160 * ((i * 0.754877) % 1), z: -60 + 120 * ((i * 0.569840) % 1) };
      const v = sent(p);
      if (v !== here(p)) different++;
      if (v < 0) inside++;
    }
    expect(inside).toBeGreaterThan(500);
    expect(different).toBe(0);
  });
});
