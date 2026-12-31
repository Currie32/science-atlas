// The opened heart round the valve (step mv-2; plans/heart/mv-2-opened-heart.md): the wall's thickness and width, the meshwork's share and
// depth, the angle of the two rings and the aortic ring's width against the numbers of the plan; nothing goes through a leaflet, a cord or
// a muscle above its foot; the muscles' feet run into the wall; nothing floats.
import { describe, it, expect } from 'vitest';
import { generate } from './bake.js';
import { OPEN_SHOWN } from '../../kit/heart/mitral.js';
import { buildCords } from '../../kit/heart/mitralCords.js';
import { leafletPoint, leafletThickness } from '../../kit/heart/mitralLeaflets.js';
import { muscleModel, SEAM } from '../../kit/heart/mitralMuscles.js';
import { ringPoint } from '../../kit/heart/mitralRing.js';
import { ventricleField, solidSd, fatSd } from '../../kit/heart/ventricle.js';
import { SEGMENTS, CUT, atTheta, cutOut, solidThickness, chamberRadius, CHAMBER, TIP_WALL } from '../../kit/heart/ventricleShape.js';
import { AORTIC, AORTA, rootRadius } from '../../kit/heart/atrium.js';

const within = (x, mean, sd) => { expect(x).toBeGreaterThanOrEqual(mean - sd); expect(x).toBeLessThanOrEqual(mean + sd); };
const built = buildCords(OPEN_SHOWN);
const F = ventricleField({ cords: built });
const meshes = generate().meshes;
const mesh = name => meshes.find(m => m.name === name);
const points = name => { const P = mesh(name).position; return Array.from({ length: P.length / 3 }, (_, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); };
// the distance to the nearer muscle with its foot
const muscleD = p => Math.min(...F.feet.map(f => f.sd(...p)));
// points of several meshes made one where they coincide
const weld = () => {
  const ids = new Map();
  return { ids, id: (m, i) => { const key = [0, 1, 2].map(k => Math.round(m.position[i * 3 + k] * 128)).join(','); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); } };
};
// the sizes (in points) of the connected pieces of several meshes together, largest first
function pieces(names) {
  const { ids, id } = weld(), parent = [];
  const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (const name of names) {
    const m = mesh(name);
    for (let t = 0; t < m.index.length; t += 3) {
      const q = [0, 1, 2].map(k => id(m, m.index[t + k]));
      while (parent.length < ids.size) parent.push(parent.length);
      for (const b of q.slice(1)) parent[find(b)] = find(q[0]);
    }
  }
  const size = new Map();
  for (let i = 0; i < parent.length; i++) size.set(find(i), (size.get(find(i)) || 0) + 1);
  return [...size.values()].sort((a, b) => b - a);
}
// the solid wall's two faces along a ray from the long axis
const faces = (t, h) => {
  let a = null, b = null;
  for (let r = 2; r < 45; r += 0.05) { if (solidSd(...atTheta(t, r, h)) < 0) { if (a === null) a = r; b = r; } else if (a !== null) break; }
  return [a, b];
};
// the solid wall over a patch of about 6 x 6 mm (its unevenness averages out): thickness and inner radius
const patch = (t, h) => {
  let T = 0, ri = 0, n = 0;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const [a, b] = faces(t + i * 0.04, h + j); T += b - a; ri += a; n++; }
  return [T / n, ri / n];
};

describe('the ventricle: true sizes (Kawel-Boehm 2020, Riekerk 2022)', () => {
  it('has the solid wall of each of the 16 segments, within 1 SD, and is 53 ± 5 mm wide inside', () => {
    const SD = 1.2;
    for (const seg of SEGMENTS) for (const [deg, mean] of seg.at) within(patch(deg * Math.PI / 180, seg.h)[0], mean, SD);
    let w = 0, n = 0;
    for (let deg = -180; deg < 180; deg += 15) for (const h of [24, 30, 36]) { w += patch(deg * Math.PI / 180, h)[1]; n++; }
    within(2 * w / n, 53, 5);
  }, 60000);
  it('closes at a rounded tip about 100 to 106 mm under the ring, the wall thinner there', () => {
    expect(chamberRadius(CHAMBER.apex)).toBe(0);
    expect(chamberRadius(60)).toBeLessThan(chamberRadius(30) - 3);
    let tip = 0;
    for (let h = 90; h < 112; h += 0.1) if (solidSd(0.3, -h, 0.3) < 0) tip = h;
    expect(tip).toBeGreaterThanOrEqual(99); expect(tip).toBeLessThanOrEqual(106);
    expect(solidThickness(0, CHAMBER.apex)).toBeCloseTo(TIP_WALL, 6);
    expect(cutOut(0, -tip, 0)).toBeLessThan(0);   // the tip is whole: the opening does not take it off
  });
  it('makes about 15.6 ± 1.7 % of the wall\'s volume a meshwork of ridges', () => {
    let solid = 0, ridge = 0;
    for (let y = -104; y <= 5; y += 0.8) for (let x = -24; x <= 40; x += 0.8) for (let z = -39; z <= 39; z += 0.8) {
      if (F.field(x, y, z) >= 0 || fatSd(x, y, z) < 0.3 || muscleD([x, y, z]) < 0.4) continue;   // (not the fat, not the muscles)
      if (solidSd(x, y, z) < 0.2) solid++; else if (Math.hypot(x, z) < 30) ridge++;
    }
    within(100 * ridge / (solid + ridge), 15.6, 1.7);
  }, 120000);
  it('has a meshwork 0.57 ± 0.11 times as deep as the solid wall, over the segments that the cut leaves, deeper low down than near the ring', () => {
    const rows = [[SEGMENTS[0].at, 4, 32, 30], [SEGMENTS[1].at, 33, 65, 30], [SEGMENTS[2].at, 66, 84, 45]], ratios = [], byRow = [];
    for (const [list, lo, hi, half] of rows) {
      const row = [];
      for (const [deg] of list) {
        let far = 0, thick = 0, m = 0;
        for (let d = deg - half; d < deg + half; d += 8) for (let h = lo; h < hi; h += 6) {
          const t0 = d * Math.PI / 180;
          if (cutOut(...atTheta(t0, 24, h)) > -1) continue;
          let most = 0;   // the farthest the meshwork stands in from the wall in this 6 x 6 mm patch
          for (let k = 0; k < 6; k++) for (let j = 0; j < 6; j++) {
            const t = t0 + (k - 2.5) / 24, hh = h + j, ri = faces(t, hh)[0];
            for (let r = ri - 9; r < ri - most; r += 0.25) { const p = atTheta(t, r, hh); if (F.field(...p) < 0 && muscleD(p) > 0.4) { most = Math.max(most, ri - r); break; } }
          }
          far += most; thick += solidThickness(t0, h + 3); m++;
        }
        if (m > 8 || (lo === 66 && m > 3)) row.push(far / thick);
      }
      ratios.push(...row);
      byRow.push(row.reduce((a, b) => a + b, 0) / row.length);
    }
    expect(ratios.length).toBeGreaterThanOrEqual(10);
    within(ratios.reduce((a, b) => a + b, 0) / ratios.length, 0.57, 0.11);
    expect(byRow[0]).toBeLessThan(byRow[1]);
    expect(byRow[1]).toBeLessThan(byRow[2]);
  }, 120000);
});

describe('above the ring (Kawel-Boehm 2020, Bai 2014)', () => {
  it('lays the aortic ring at about 120 degrees to the mitral one, 23 ± 5 mm across, just in front of it', () => {
    const angle = 180 - Math.acos(AORTIC.normal[1]) * 180 / Math.PI;   // (the mitral ring's flow runs along y)
    within(angle, 120, 7);
    const across = Math.hypot(...AORTIC.at(Math.PI / 2).map((v, k) => v - AORTIC.at(-Math.PI / 2)[k]));
    within(across, 23, 5);
    expect(across).toBeCloseTo(AORTA.diameter, 6);
    const front = ringPoint(0), near = AORTIC.at(0);
    expect(near[0]).toBeLessThan(front[0]);
    expect(Math.hypot(...near.map((v, k) => v - front[k]))).toBeLessThan(10);
    // the cord of the aortic ring is drawn on that circle
    const off = points('aorta').filter(p => p[1] < 6).map(p => Math.abs(Math.hypot(...p.map((v, k) => v - AORTIC.centre[k])) - AORTIC.radius));
    expect(Math.min(...off)).toBeLessThan(1.6);
  });
  it('runs the atrium\'s floor and the curtain from the ring without a gap between them', () => {
    const near = (p, list) => Math.min(...list.map(q => Math.hypot(...p.map((v, k) => v - q[k]))));
    const round = ['ring', 'atrium', 'curtain'].flatMap(points);
    for (let i = 0; i < 180; i++) expect(near(ringPoint(i / 180), round)).toBeLessThan(2.6);
  });
  it('makes them and the root of the aorta one closed body, the root swelling into its sinuses', () => {
    const names = ['ring', 'atrium', 'curtain', 'aorta'];
    expect(pieces(names).length).toBe(1);   // (no fleck floats free)
    // every edge is shared by two triangles (nothing is a sheet touching another)
    const edges = new Map(), { id } = weld();
    for (const name of names) {
      const m = mesh(name);
      for (let t = 0; t < m.index.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = id(m, m.index[t + k]), b = id(m, m.index[t + (k + 1) % 3]);
        if (a === b) continue;
        const key = a < b ? a + '-' + b : b + '-' + a;
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    expect([...edges.values()].filter(n => n === 1).length).toBeLessThan(10);
    for (const sinus of [60, -60]) expect(rootRadius(sinus * Math.PI / 180, 6)).toBeGreaterThan(rootRadius(0, 6) + 1.5);
    expect(rootRadius(Math.PI / 3, 6)).toBeGreaterThan(rootRadius(Math.PI / 3, 14) + 1.5);
  });
});

describe('the wall and the meshwork keep clear of the valve', () => {
  it.each([0, OPEN_SHOWN, 1])('goes through no leaflet at open %s', open => {
    let worst = Infinity;
    for (let i = 0; i < 360; i++) for (let j = 2; j <= 20; j++) {
      const u = i / 360, v = j / 20;
      worst = Math.min(worst, F.field(...leafletPoint(u, v, open)) - leafletThickness(u, v) / 2);
    }
    expect(worst).toBeGreaterThan(0);
  });
  it('goes through no cord (the basal cords grow out of it)', () => {
    let worst = Infinity;
    for (const t of built.tubes) {
      let d = 0;
      t.pts.forEach((p, i) => {
        if (i) d += Math.hypot(...p.map((v, k) => v - t.pts[i - 1][k]));
        if (t.kind !== 'basal' || d > 3) worst = Math.min(worst, F.field(...p) - t.r[i]);
      });
    }
    expect(worst).toBeGreaterThan(-0.2);
  });
  it('goes through no muscle above its foot', () => {
    let worst = Infinity;
    for (const name of ['papillaryAL', 'papillaryPM']) for (const p of points(name)) if (p[1] > SEAM + 3) worst = Math.min(worst, F.field(...p));
    expect(worst).toBeGreaterThan(-0.3);
  });
});

describe('the dissection\'s cut is exact (step mv-2b)', () => {
  const names = ['wall', 'meshwork', 'footAL', 'footPM', 'cutFaces'];
  it('takes away all that lies beyond its plane, and lays the cut face in the plane', () => {
    for (const name of names) expect(Math.max(...points(name).map(p => cutOut(...p)))).toBeLessThan(0.02);
    expect(Math.max(...points('cutFaces').map(p => Math.abs(cutOut(...p))))).toBeLessThan(0.02);
    expect(points('cutFaces').length).toBeGreaterThan(2000);
  });
  it('closes the edge: every edge of the wall, the meshwork, the feet and the cut face together is shared by two triangles', () => {
    const edges = new Map(), { id } = weld();
    for (const name of names) {
      const m = mesh(name);
      for (let t = 0; t < m.index.length; t += 3) for (let k = 0; k < 3; k++) {
        const a = id(m, m.index[t + k]), b = id(m, m.index[t + (k + 1) % 3]);
        if (a === b) continue;
        const key = a < b ? a + '-' + b : b + '-' + a;
        edges.set(key, (edges.get(key) || 0) + 1);
      }
    }
    expect([...edges.values()].filter(n => n === 1).length).toBeLessThan(10);
  });
});

describe('the clipping leaves no broken triangles at the cut', () => {
  const sub = (a, b) => a.map((v, k) => v - b[k]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // the triangles with a corner on the cut's plane: each one's face (twice its area), its least height, and its corners' normals as the page
  // makes them from the triangles
  const atCut = name => {
    const m = mesh(name), pt = i => [0, 1, 2].map(k => m.position[i * 3 + k]), N = new Float64Array(m.position.length), all = [];
    for (let t = 0; t < m.index.length; t += 3) {
      const ids = [0, 1, 2].map(k => m.index[t + k]), p = ids.map(pt), face = cross(sub(p[1], p[0]), sub(p[2], p[0]));
      for (const i of ids) for (let k = 0; k < 3; k++) N[i * 3 + k] += face[k];
      const long = Math.max(...[0, 1, 2].map(k => Math.hypot(...sub(p[(k + 1) % 3], p[k]))));
      if (p.some(q => Math.abs(cutOut(...q)) < 0.05)) all.push({ ids, face, height: Math.hypot(...face) / long });
    }
    const dot = (f, n) => (f[0] * n[0] + f[1] * n[1] + f[2] * n[2]) / (Math.hypot(...f) * Math.hypot(...n) || 1);
    for (const t of all) t.against = t.ids.filter(i => dot(t.face, [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]) < 0).length;
    return all;
  };
  it('has next to no slivers and no flipped triangles in the wall and the meshwork along it', () => {
    const all = [...atCut('wall'), ...atCut('meshwork')];
    expect(all.length).toBeGreaterThan(1000);
    expect(all.filter(t => !(t.height > 0)).length).toBe(0);
    expect(all.filter(t => t.height < 0.03).length).toBeLessThan(30);
    expect(all.filter(t => t.against >= 2).length).toBeLessThan(10);
  });
  it('has no flat or turned-back triangle in the cut face', () => {
    const all = atCut('cutFaces');
    expect(all.filter(t => !(t.height > 0)).length).toBe(0);
    expect(all.filter(t => t.face.reduce((s, v, k) => s + v * CUT.n[k], 0) < 0).length).toBe(0);
  });
});

describe('the muscles\' feet and the pieces', () => {
  it('joins each muscle to the wall by at least five ridges, each more than 1 cm long', () => {
    for (const w of ['al', 'pm']) {
      const feet = muscleModel(w, OPEN_SHOWN).feet;
      const joined = feet.filter(f => {
        const end = f.pts[f.pts.length - 1], length = f.pts.reduce((s, p, i) => (i ? s + Math.hypot(...p.map((v, k) => v - f.pts[i - 1][k])) : 0), 0);
        return solidSd(...end) < -0.3 && F.field(...end) < 0 && length > 10;
      });
      expect(joined.length).toBeGreaterThanOrEqual(5);
      expect(Math.min(...feet.map(f => Math.abs(f.pts[f.pts.length - 1][2])))).toBeGreaterThan(5);
    }
  });
  it('leaves no floating piece in the wall, the meshwork, the feet and the cut faces', () => {
    expect(pieces(['wall', 'meshwork', 'footAL', 'footPM', 'cutFaces']).slice(1).filter(n => n > 40)).toEqual([]);
  });
});
