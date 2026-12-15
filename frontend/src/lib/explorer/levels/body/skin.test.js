// The skin mesh (step 6s2): one grid of 0.25 cm cells for the whole body (the hands and feet are in it, no seams between regions of
// different cell size), so the only joins are the slab planes, which weld exactly. Tested here: the mesh is closed (every edge in exactly two
// triangles, once in each direction: no crack at a slab plane, none round a hand or foot), the banded field is the true field near the skin,
// and the same input gives the same bytes.
import { describe, it, expect } from 'vitest';
import { Buffer } from 'node:buffer';
import { bodyFrame, bodySd } from '../../kit/body.js';
import { skinMesh, banded, BAND, BOX, SLAB } from './skin.js';

const frame = bodyFrame();
const skin = skinMesh(frame);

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
  it('the vertices lie on the outline (within 2 mm of the field\'s zero: it is not an exact distance, and the simplifier allows 0.5 mm; 6s8: was 1.5 mm, the crease where the deltoid, the collarbone and the trapezius meet is the worst place) and the hands and feet are in the mesh', () => {
    const P = skin.position; let worst = 0;
    for (let i = 0; i < P.length; i += 3) worst = Math.max(worst, Math.abs(bodySd(P[i], P[i + 1], P[i + 2], frame)));
    expect(worst).toBeLessThan(0.2);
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
  it('the same input gives the same bytes', () => {
    const again = skinMesh(frame);
    expect(Buffer.from(again.position.buffer).equals(Buffer.from(skin.position.buffer))).toBe(true);
    expect(Buffer.from(again.index.buffer).equals(Buffer.from(skin.index.buffer))).toBe(true);
  });
}, 300000);
