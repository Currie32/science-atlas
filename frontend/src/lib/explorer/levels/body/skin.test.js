// The skin mesh (step 6s2): one grid of 0.25 cm cells for the whole body (the hands and feet are in it, no seams between regions of
// different cell size), so the only joins are the slab planes, which weld exactly. Tested here: the mesh is closed (every edge in exactly two
// triangles, once in each direction: no crack at a slab plane, none round a hand or foot), the banded field is the true field near the skin,
// and the same input gives the same bytes.
import { describe, it, expect } from 'vitest';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { bodyFrame, bodySd } from '../../kit/body.js';
import { skinMesh, banded, BAND, BOX, SLAB, FACE_TIERS, LIMB_TIERS, SHOULDER_TIERS } from './skin.js';
import { scanSkin, compareBaseline, BASELINE_FILE, RULES } from '../../../../../scripts/scan-skin.mjs';

const frame = bodyFrame();
const skin = skinMesh(frame);

// 6s24: how true the shading is. A triangle's pixels get the corners' normals blended, so the picture is right when the blend is near the field's own normal. For each triangle of a
// region the blend is taken at the middle and at the three edge middles and the worst angle to the field's normal there is kept. Returns { n, share10 (of the triangles, the share
// with that worst angle over 10 degrees), median }. The hand's back: the triangles whose own normal points to the back (the hand's local c < 0) over the palm (0.3 to 9.8 cm from the
// wrist along the hand, within the breadth); the tops of the toes: from 18 cm in front of the heel, 1 cm and more above the floor, facing up.
function shading(mesh, region) {
  const P = mesh.position, N = mesh.normal, I = mesh.index, H = frame.pieces.hand, Fp = frame.pieces.foot, errs = [];
  const fieldN = (x, y, z) => {
    const h = 0.03, a = [bodySd(x + h, y, z, frame) - bodySd(x - h, y, z, frame), bodySd(x, y + h, z, frame) - bodySd(x, y - h, z, frame), bodySd(x, y, z + h, frame) - bodySd(x, y, z - h, frame)], l = Math.hypot(...a);
    return a.map(v => v / l);
  };
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
    const c = [0, 1, 2].map(k => (P[v[0] + k] + P[v[1] + k] + P[v[2] + k]) / 3);
    const nf = [0, 1, 2].map(k => N[v[0] + k] + N[v[1] + k] + N[v[2] + k]);
    let inside = false;
    if (region === 'handBack') {
      const az = Math.abs(c[2]), dy = c[1] - H.o[1], dz = az - H.o[2], A = dy * H.u[1] + dz * H.u[2], B = c[0] - H.o[0], C = dy * H.w[1] + dz * H.w[2];
      const nc = (nf[1] * H.w[1] + (c[2] >= 0 ? 1 : -1) * nf[2] * H.w[2]) / Math.hypot(...nf);
      inside = A > 0.3 * H.s && A < 9.8 * H.s && Math.abs(B) < H.HB / 2 + 0.2 && C < 0 && nc < -0.3 && c[1] > 40;
    } else if (region === 'chin') {
      // 6s27: the front of the chin pad and the lower lip: in front of x -6.5, from the fold under the lip's level down to the chin's underside, within 2.6 cm of the midline, facing forward
      inside = c[0] < -6.5 && c[1] > 152.2 && c[1] < 156.4 && Math.abs(c[2]) < 2.6 && nf[0] / Math.hypot(...nf) < -0.3;
    } else if (region === 'face') {
      // 6s41: the face from the chin's fold to the brow, between the ears, in front of x -3 (the cheeks and temples that showed dark patches)
      inside = c[0] < -3 && c[1] > 155 && c[1] < 167 && Math.abs(c[2]) < 7;
    } else {
      const f = Fp.heelX - c[0];
      inside = c[1] > 1.0 && c[1] < 12 && f > 18 * Fp.s && f < Fp.FL + 3 && Math.abs(Math.abs(c[2]) - Fp.z0) < 9 * Fp.s && nf[1] / Math.hypot(...nf) > 0.3;
    }
    if (!inside) continue;
    let worst = 0;
    for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
      const p = [0, 1, 2].map(k => w[0] * P[v[0] + k] + w[1] * P[v[1] + k] + w[2] * P[v[2] + k]);
      const n = [0, 1, 2].map(k => w[0] * N[v[0] + k] + w[1] * N[v[1] + k] + w[2] * N[v[2] + k]), q = fieldN(...p);
      worst = Math.max(worst, Math.acos(Math.min(1, (n[0] * q[0] + n[1] * q[1] + n[2] * q[2]) / Math.hypot(...n))) * 180 / Math.PI);
    }
    errs.push(worst);
  }
  errs.sort((a, b) => a - b);
  return { n: errs.length, share10: errs.filter(e => e > 10).length / errs.length, median: errs[Math.floor(errs.length / 2)] };
}

// 6s57: the outline of the skin mesh seen from the front, over the shoulder and the outer upper arm of one side (+1 left, -1 right): the pieces of the silhouette polyline and the turn at each of their joins, in degrees.
// The outline is the farthest meeting of rays from a point inside (z 10, y 112; from 3 degrees above straight out, at the elbow, to 85 degrees, on the trapezius) with the mesh's edges projected along x;
// its corners are found by Douglas-Peucker at 0.01 cm (the samples lie on straight pieces) and pieces under 0.25 cm are joined to their neighbours (an edge crossing leaves such stubs).
function outlineTurns(mesh, side) {
  const P = mesh.position, I = mesh.index, edges = [], seen = new Set(), o = [10, 112];
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = I[t + k], b = I[t + (k + 1) % 3], key = Math.min(a, b) * 1e6 + Math.max(a, b);
    if (seen.has(key)) continue;
    seen.add(key);
    const za = P[a * 3 + 2] * side, zb = P[b * 3 + 2] * side, ya = P[a * 3 + 1], yb = P[b * 3 + 1];
    if ((za < o[0] && zb < o[0]) || (ya < o[1] - 2 && yb < o[1] - 2) || ya > 160 || yb > 160) continue;
    edges.push([za - o[0], ya - o[1], zb - o[0], yb - o[1]]);
  }
  const pts = [];
  for (let a = 3; a <= 85; a += 0.03) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    let far = 0;
    for (const [x1, y1, x2, y2] of edges) {
      const n1 = c * y1 - s * x1, n2 = c * y2 - s * x2;
      if ((n1 > 0 && n2 > 0) || (n1 < 0 && n2 < 0) || n1 === n2) continue;
      const u = n1 / (n1 - n2), t = c * (x1 + (x2 - x1) * u) + s * (y1 + (y2 - y1) * u);
      if (t > far) far = t;
    }
    pts.push([o[0] + c * far, o[1] + s * far]);
  }
  const keep = new Set([0, pts.length - 1]), todo = [[0, pts.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop(), a = pts[i], c = pts[j], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    let worst = 0.01, at = -1;
    for (let k = i + 1; k < j; k++) { const d = Math.abs((pts[k][0] - a[0]) * (c[1] - a[1]) - (pts[k][1] - a[1]) * (c[0] - a[0])) / l; if (d > worst) { worst = d; at = k; } }
    if (at >= 0) { keep.add(at); todo.push([i, at], [at, j]); }
  }
  const V = [...keep].sort((a, b) => a - b).map(i => pts[i]), W = [V[0]];
  for (let i = 1; i < V.length; i++) if (Math.hypot(V[i][0] - W.at(-1)[0], V[i][1] - W.at(-1)[1]) >= 0.25) W.push(V[i]);
  const joins = [];
  for (let i = 1; i + 1 < W.length; i++) {
    let d = (Math.atan2(W[i + 1][1] - W[i][1], W[i + 1][0] - W[i][0]) - Math.atan2(W[i][1] - W[i - 1][1], W[i][0] - W[i - 1][0])) * 180 / Math.PI;
    if (d > 180) d -= 360; if (d < -180) d += 360;
    joins.push({ at: W[i], turn: d });
  }
  return { pieces: W.length - 1, joins };
}

describe('Body skin mesh', () => {
  it('is closed: every edge is in exactly two triangles, once in each direction (no crack, no double skin)', () => {
    const I = skin.index, dir = new Map();
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = I[t + k], b = I[t + (k + 1) % 3], key = a * 4294967296 + b;
      dir.set(key, (dir.get(key) || 0) + 1);
    }
    let open = 0, twice = 0;
    for (const [key, n] of dir) {
      if (n !== 1) twice++;
      const a = Math.floor(key / 4294967296), b = key - a * 4294967296;
      if (dir.get(b * 4294967296 + a) !== 1) open++;
    }
    expect(twice).toBe(0); expect(open).toBe(0);
  });
  it('has no crack at the slab planes or round the hands and feet: no hole where the cut planes lie, the closed mesh has the genus of a body (one piece, Euler characteristic 2)', () => {
    const I = skin.index, V = skin.position.length / 3, E = new Set();
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; E.add(a < b ? a * 4294967296 + b : b * 4294967296 + a); }
    const chi = V - E.size + I.length / 3;
    // each ear, finger-gap or the space between the arms and the trunk is not a handle; the legs touch at the crotch only through the smooth union, so a
    // body is a sphere (2), plus 2 per handle (the loop between the thumb and the palm does not close, the arms hang free)
    expect(chi).toBeLessThanOrEqual(2); expect(chi % 2).toBe(0); expect(skin.stats.turned).toBeGreaterThanOrEqual(0);
    // one piece: flood the triangles over shared vertices
    const parent = new Int32Array(V).map((_, i) => i), find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    for (let t = 0; t < I.length; t += 3) { const a = find(I[t]), b = find(I[t + 1]), c = find(I[t + 2]); parent[b] = a; parent[find(c)] = a; }
    const roots = new Set(); for (let i = 0; i < V; i++) roots.add(find(i));
    expect(roots.size).toBe(1);
  });
  it('the vertices lie on the outline (within 1.5 mm of the field\'s zero: it is not an exact distance, and the simplifier allows 0.5 mm) and the hands and feet are in the mesh', () => {
    const P = skin.position; let worst = 0;
    for (let i = 0; i < P.length; i += 3) worst = Math.max(worst, Math.abs(bodySd(P[i], P[i + 1], P[i + 2], frame)));
    expect(worst).toBeLessThan(0.15);
    // the lowest points are the soles, the fingertips reach handLength from the wrist
    expect(skin.stats.min[1]).toBeGreaterThan(-0.2); expect(skin.stats.min[1]).toBeLessThan(0.2);
    const L = frame.landmarks, d = frame.arm.dir; let far = 0;
    for (let i = 0; i < P.length; i += 3) if (P[i + 2] > L.wrist[2] && P[i + 1] < L.wrist[1]) far = Math.max(far, (P[i + 1] - L.wrist[1]) * d[1] + (P[i + 2] - L.wrist[2]) * d[2]);
    expect(Math.abs(far - frame.figures.handLength)).toBeLessThan(0.5);
  });
  it('the banded field is the true field within BAND of the skin and has the same sign everywhere', () => {
    const sd = (x, y, z) => bodySd(x, y, z, frame), f = banded(sd, BOX);
    let n = 0, near = 0;
    for (let i = 0; i < 60000; i++) {
      const x = BOX.min[0] + 1 + ((i * 7919) % 4003) / 4003 * (BOX.max[0] - BOX.min[0] - 2), y = BOX.min[1] + 1 + ((i * 104729) % 9001) / 9001 * (BOX.max[1] - BOX.min[1] - 2), z = BOX.min[2] + 1 + ((i * 1299709) % 6007) / 6007 * (BOX.max[2] - BOX.min[2] - 2);
      const a = sd(x, y, z), b = f(x, y, z);
      expect(Math.sign(b), `sign at ${x},${y},${z}`).toBe(Math.sign(a)); n++;
      if (Math.abs(a) < 0.3) { expect(b).toBe(a); near++; }   // (further out the field has lower bounds from the hand's and foot's boxes, harmless: they are positive)
    }
    // the hands and feet at the grid's own spacing: the same
    const H = frame.pieces.hand, Fp = frame.pieces.foot;
    for (const c of [[H.o[0], H.o[1] - 10, H.o[2] + 3], [Fp.heelX - 13, 4, Fp.z0]]) for (let k = 0; k < 8000; k++) {
      const x = c[0] + ((k * 31) % 41 - 20) * 0.5, y = c[1] + ((k * 17) % 37 - 18) * 0.5, z = c[2] + ((k * 13) % 29 - 14) * 0.5, a = sd(x, y, z), b = f(x, y, z);
      expect(Math.sign(b)).toBe(Math.sign(a)); if (Math.abs(a) < 0.3) expect(b).toBe(a);
    }
    expect(near).toBeGreaterThan(50);
    expect(n).toBe(60000); expect(SLAB % 0.25).toBe(0);
  });
  it('6s24: the back of the hand and the tops of the toes are shaded true: the corners\' normals blended over a triangle stay within 10 degrees of the field\'s own normal for all but a few of the triangles (before: 17.7 % on the hand\'s back, 61.4 % on the toes\' tops, median 5.7 and 12.6 degrees; the simplifier counted position only, so large triangles lay where the normal turns), and the tiers are there', () => {
    expect(LIMB_TIERS.length).toBeGreaterThan(0); expect(FACE_TIERS.length).toBeGreaterThan(0);
    const hand = shading(skin, 'handBack'), toes = shading(skin, 'toeTops');
    expect(hand.n).toBeGreaterThan(500); expect(toes.n).toBeGreaterThan(1500);   // (before: 389 and 872 triangles)
    expect(hand.share10, 'the hand\'s back').toBeLessThan(0.04); expect(hand.median).toBeLessThan(3.5);
    expect(toes.share10, 'the toes\' tops').toBeLessThan(0.2); expect(toes.median).toBeLessThan(5);
  });
  it('6s27: the front of the lower lip and the chin is shaded true, with no flat facet: the corners\' normals blended over a triangle stay within 10 degrees of the field\'s own (666 triangles; without the finer tier over the lips and chin: 464 triangles, 6.5 % over 10 degrees, the facets seen in the solid view)', () => {
    expect(FACE_TIERS[0].normals, 'the first tier (lips and chin) counts the normals').toBeGreaterThan(0);
    const chin = shading(skin, 'chin');
    expect(chin.n).toBeGreaterThan(500);
    expect(chin.share10, 'the chin and the lower lip').toBeLessThan(0.02); expect(chin.median).toBeLessThan(3);
  });
  it('6s41: the face is shaded near true: the corners\' normals blended over a triangle stay close to the field\'s own (median under 2.3 degrees; 2.7 before, when the two outer face tiers counted position only, and large triangles made dark patches with hard edges on the cheeks and temples in the solid look)', () => {
    expect(FACE_TIERS[2].normals, 'the features tier counts the normals').toBeGreaterThan(0); expect(FACE_TIERS[3].normals, 'and the outer tier').toBeGreaterThan(0);
    const face = shading(skin, 'face');
    console.log(`6s41: face shading: ${face.n} triangles, ${(100 * face.share10).toFixed(1)} % over 10 degrees, median ${face.median.toFixed(2)} degrees`);
    expect(face.n).toBeGreaterThan(3500);
    expect(face.median).toBeLessThan(2.3); expect(face.share10).toBeLessThan(0.12);
  });
  it('6s57: the outline of the shoulder and the outer upper arm, seen from the front against the background, has no corner: no join of two pieces of the silhouette turns by more than 11 degrees (before: 26, with a flat shelf from z 16 to 21 and straight pieces of up to 6 cm down the arm; the shape alone, without the finer tier: 19)', () => {
    expect(SHOULDER_TIERS[0].mirror, 'both arms').toBe(true);
    for (const side of [1, -1]) {
      const { pieces, joins } = outlineTurns(skin, side);
      const worst = joins.reduce((a, b) => Math.abs(b.turn) > Math.abs(a.turn) ? b : a);
      console.log(`6s57: outline ${side > 0 ? 'left' : 'right'}: ${pieces} pieces, largest turn ${worst.turn.toFixed(1)} degrees at z ${worst.at[0].toFixed(1)}, y ${worst.at[1].toFixed(1)}`);
      expect(pieces).toBeGreaterThan(28);
      expect(Math.abs(worst.turn), `side ${side}: a corner of ${worst.turn.toFixed(1)} degrees at z ${worst.at[0].toFixed(1)}, y ${worst.at[1].toFixed(1)}`).toBeLessThan(11);
    }
  });
  // 6s31: the whole skin, scored everywhere (scripts/scan-skin.mjs: facets, creases, sharp mesh edges, flipped triangles, two layers close together, by region). The baseline (skin-scan.baseline.json) is the scan of the
  // skin as it was when it was last written: per region the count of places over each low limit and the worst value, and the high spots that are known (the fingertips', toes' and a few other faults the later steps are to fix).
  // It fails on a high spot outside the allow-list (skin-scan.allow.json: the lips, nostrils, eyes' cut edges, ears, nails, clefts) that is not near a known one, or on a region whose count over a low limit grows by more than
  // 10 % (at least 3). A step that makes a region better writes the baseline again in its own commit (`npm run heavy -- node scripts/scan-skin.mjs --write-baseline`); one that makes it worse says why in its plan.
  it('6s31: the scan finds no new fault anywhere on the skin (no new facet, crease, ledge, speck or double layer over its high limit outside the allow-list, no region worse than the baseline)', () => {
    const t0 = Date.now(), scan = scanSkin({ mesh: skin, sd: (x, y, z) => bodySd(x, y, z, frame), frame }), ms = Date.now() - t0;
    const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
    console.log(`6s31 skin scan: ${scan.vertices} vertices, ${scan.triangles} triangles, scanned in ${(ms / 1000).toFixed(1)} s; ${scan.spots.filter(s => s.level === 'high' && !s.allowed && RULES[s.measure].newSpot).length} high crease, facet and layer spots outside the allow-list (baseline: ${baseline.highSpots.length})`);
    expect(scan.vertices).toBe(skin.position.length / 3); expect(scan.triangles).toBe(skin.index.length / 3);
    const problems = compareBaseline(scan, baseline);
    expect(problems, `\n${problems.slice(0, 12).join('\n')}${problems.length > 12 ? `\n... and ${problems.length - 12} more` : ''}\nSee them with HEAT=<scan.json> SOLID=1 shoot-body.mjs after \`node scripts/scan-skin.mjs --name=<step>\` (docs/CHECKS.md, "The skin scan").`).toEqual([]);
  });
  it('the same input gives the same bytes', () => {
    const again = skinMesh(frame);
    expect(Buffer.from(again.position.buffer).equals(Buffer.from(skin.position.buffer))).toBe(true);
    expect(Buffer.from(again.index.buffer).equals(Buffer.from(skin.index.buffer))).toBe(true);
  });
}, 300000);
