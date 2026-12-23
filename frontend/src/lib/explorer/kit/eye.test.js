// The eyeball (6s26): kit/eye.js. Sizes against bekerman-2014 and rufer-2005 (through EYE in kit/body.js), the iris faces forward, the pupil is black, the colours are a brown iris and a white sclera, the same bytes twice.
import { describe, it, expect } from 'vitest';
import { Buffer } from 'node:buffer';
import { eyeGeometry, lidGeometry, EYE_COLOURS } from './eye.js';
import { EYE, EYE_OPEN, FIG, bodyFrame, skinFrontX } from './body.js';

const E = eyeGeometry(EYE);
const lin = (m, f) => { const out = []; for (let i = 0; i < m.position.length; i += 3) out.push(f(m.position[i], m.position[i + 1], m.position[i + 2], i)); return out; };

describe('the eyeball (kit/eye.js)', () => {
  it('is the size of an adult eyeball: across 24.2 mm and 23.7 mm high (bekerman-2014), 24 mm from the back to the cornea\'s apex (22.0 to 24.8 mm), the cornea 11.77 mm across (rufer-2005)', () => {
    const P = E.globe.position; let ymin = 1e9, ymax = -1e9, zmin = 1e9, zmax = -1e9, xmin = 1e9, xmax = -1e9;
    for (let i = 0; i < P.length; i += 3) { xmin = Math.min(xmin, P[i]); xmax = Math.max(xmax, P[i]); ymin = Math.min(ymin, P[i + 1]); ymax = Math.max(ymax, P[i + 1]); zmin = Math.min(zmin, P[i + 2]); zmax = Math.max(zmax, P[i + 2]); }
    const cx = E.cornea.position; let cxmin = 1e9, crmax = 0; for (let i = 0; i < cx.length; i += 3) { cxmin = Math.min(cxmin, cx[i]); crmax = Math.max(crmax, Math.hypot(cx[i + 1], cx[i + 2])); }
    console.log(`eye: across ${(zmax - zmin).toFixed(3)}, high ${(ymax - ymin).toFixed(3)}, back to the cornea's apex ${(-cxmin - xmin).toFixed(3)} cm; the cornea's base ${(2 * crmax).toFixed(3)} cm across`);
    expect(Math.abs((zmax - zmin) - 2.42)).toBeLessThan(0.03);
    expect(Math.abs((ymax - ymin) - 2.37)).toBeLessThan(0.03);
    const axial = -cxmin + xmax;   // the back pole is at +x (xmax), the front is -x
    expect(axial).toBeGreaterThan(2.2); expect(axial).toBeLessThan(2.48);
    expect(-xmin, 'the sclera never goes past the cornea').toBeLessThan(-cxmin);
    expect(Math.abs(2 * crmax - EYE.corneaDiameter * 1.02)).toBeLessThan(0.05);
    // the cornea stands 1 to 1.5 mm in front of the sclera's sphere (its sagitta against that of the sclera at the same base)
    expect(E.stats.corneaSag - (EYE.r[0] - E.stats.aLimbus)).toBeGreaterThan(0.08); expect(E.stats.corneaSag - (EYE.r[0] - E.stats.aLimbus)).toBeLessThan(0.16);
  });
  it('the iris faces forward (its normals point along -x to within 25 degrees), the pupil is black and in the middle, the iris is brown, the sclera is white', () => {
    const N = E.globe.normal, C = E.globe.color, P = E.globe.position;
    let irisN = 0, irisCount = 0, pupil = 0, pupilDark = 0, irisBrown = 0, scleraWhite = 0, scleraCount = 0;
    for (let i = 0; i < P.length; i += 3) {
      const rho = Math.hypot(P[i + 1], P[i + 2]), front = -P[i] > E.stats.aRoot - 0.02;
      if (front && rho > EYE.pupilRadius * 1.05 && rho < EYE.corneaDiameter / 2 * 0.97) {
        irisCount++; if (-N[i] > Math.cos(25 * Math.PI / 180)) irisN++;
        if (C[i] > C[i + 1] && C[i + 1] > C[i + 2] && C[i] > 0.1 && C[i] < 0.7) irisBrown++;
      }
      if (front && rho < EYE.pupilRadius * 0.9) { pupil++; if (C[i] < 0.05 && C[i + 1] < 0.05) pupilDark++; }
      if (-P[i] < 0.6 && P[i] > -0.6 && rho > 0.9) { scleraCount++; if (C[i] > 0.7 && C[i + 1] > 0.65 && C[i + 2] > 0.6) scleraWhite++; }
    }
    expect(irisCount).toBeGreaterThan(300); expect(irisN / irisCount, 'the iris faces front').toBeGreaterThan(0.97);
    expect(pupil).toBeGreaterThan(50); expect(pupilDark / pupil, 'the pupil is black').toBe(1);
    expect(irisBrown / irisCount, 'the iris is brown (r > g > b)').toBeGreaterThan(0.97);
    expect(scleraCount).toBeGreaterThan(300); expect(scleraWhite / scleraCount, 'the sclera is white').toBeGreaterThan(0.9);
    expect(EYE.pupilRadius).toBeLessThan(EYE.corneaDiameter / 2 * 0.5);   // a pupil of 4 mm in a 11.8 mm iris
  });
  it('the meshes are well formed: normals are unit and agree with the triangles\' winding, the indices are in range, and the same bytes come twice', () => {
    for (const m of [E.globe, E.cornea]) {
      const n = m.position.length / 3; for (const k of m.index) expect(k).toBeLessThan(n);
      let agree = 0, against = 0;
      for (let t = 0; t < m.index.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map(k => m.index[t + k] * 3), u = [0, 1, 2].map(k => m.position[b + k] - m.position[a + k]), v = [0, 1, 2].map(k => m.position[c + k] - m.position[a + k]);
        const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], area = Math.hypot(...f); if (area < 1e-9) continue;
        const d = f[0] * (m.normal[a] + m.normal[b] + m.normal[c]) + f[1] * (m.normal[a + 1] + m.normal[b + 1] + m.normal[c + 1]) + f[2] * (m.normal[a + 2] + m.normal[b + 2] + m.normal[c + 2]);
        if (d > 0) agree++; else against++;
      }
      expect(against, 'triangles that face against their normals').toBe(0); expect(agree).toBeGreaterThan(500);
      for (let i = 0; i < m.normal.length; i += 3) expect(Math.abs(Math.hypot(m.normal[i], m.normal[i + 1], m.normal[i + 2]) - 1)).toBeLessThan(1e-4);
    }
    const E2 = eyeGeometry(EYE);
    expect(Buffer.from(E2.globe.position.buffer).equals(Buffer.from(E.globe.position.buffer))).toBe(true);
    expect(Buffer.from(E2.globe.color.buffer).equals(Buffer.from(E.globe.color.buffer))).toBe(true);
    expect(Buffer.from(E2.cornea.position.buffer).equals(Buffer.from(E.cornea.position.buffer))).toBe(true);
    expect(lin(E.globe, () => 1).length).toBe(E.globe.position.length / 3);
    expect(EYE_COLOURS.pupil[0]).toBeLessThan(0.05);
  });
  it('is small: both meshes together under 200 KB (positions, normals, colours and indices)', () => {
    const bytes = m => m.position.byteLength + m.normal.byteLength + (m.color ? m.color.byteLength : 0) + m.index.byteLength;
    console.log(`eye mesh bytes: globe ${bytes(E.globe)}, cornea ${bytes(E.cornea)}`);
    expect(bytes(E.globe) + bytes(E.cornea)).toBeLessThan(200 * 1024);
  });
});

describe('the lids and the inner corner of the eye (6s47)', () => {
  const frame = bodyFrame(), surface = (y, z) => skinFrontX(y, z, frame);
  const L = lidGeometry(EYE, EYE_OPEN, { surface });
  it('the margins meet at the corners of kesterke-2016 (men of 22 to 25): the inner corners 3.30 cm apart, the outer 8.89, the fissure 2.86 long, each to 0.1 (the length to 0.15); before, the inner corner was 2.0 from the midline and the fissure 2.4', () => {
    const { inner, outer } = L.stats, len = Math.hypot(...inner.map((v, k) => v - outer[k]));
    console.log(`lids: inner corner x ${inner[0].toFixed(2)}, y ${inner[1].toFixed(2)}, z ${inner[2].toFixed(3)} (${(FIG.intercanthalWidth / 2).toFixed(2)}); outer z ${outer[2].toFixed(3)} (${(FIG.outercanthalWidth / 2).toFixed(2)}); the fissure ${len.toFixed(2)} cm long (${FIG.palpebralFissureLength})`);
    expect(Math.abs(inner[2] - FIG.intercanthalWidth / 2)).toBeLessThan(0.1);
    expect(Math.abs(outer[2] - FIG.outercanthalWidth / 2)).toBeLessThan(0.1);
    expect(Math.abs(len - FIG.palpebralFissureLength)).toBeLessThan(0.15);
    expect(outer[1] - inner[1], 'the inner corner is a little lower than the outer').toBeGreaterThan(0.1); expect(outer[1] - inner[1]).toBeLessThan(0.35);
  });
  it('the caruncle is about 5 mm high and 3 mm wide (alfarhan-2025), a mound in front of the floor of the tear lake, most of it behind the lids', () => {
    const P = L.position, ys = [], zs = []; let top = 0;
    L.mound.forEach((h, i) => { if (h > 0.02) { const o = (L.rim + i) * 3; ys.push(P[o + 1]); zs.push(P[o + 2]); top = Math.max(top, h); } });
    const high = Math.max(...ys) - Math.min(...ys), wide = Math.max(...zs) - Math.min(...zs);
    console.log(`caruncle: ${(high * 10).toFixed(1)} mm high, ${(wide * 10).toFixed(1)} mm wide, ${(top * 10).toFixed(1)} mm proud of the floor`);
    expect(Math.abs(high - 0.5)).toBeLessThan(0.08); expect(Math.abs(wide - 0.3)).toBeLessThan(0.06);
    expect(top).toBeGreaterThan(0.09); expect(top).toBeLessThan(0.18);
  });
  it('the mesh is well formed: normals unit and facing as the triangles wind, indices in range, the same bytes twice; small (the package has room for 3 KB more than before)', () => {
    const n = L.position.length / 3; for (const k of L.index) expect(k).toBeLessThan(n);
    let against = 0, agree = 0, lakeAgainst = 0;
    for (let t = 0; t < L.index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => L.index[t + k] * 3), u = [0, 1, 2].map(k => L.position[b + k] - L.position[a + k]), v = [0, 1, 2].map(k => L.position[c + k] - L.position[a + k]);
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.hypot(...f) < 1e-7) continue;
      if (f[0] * (L.normal[a] + L.normal[b] + L.normal[c]) + f[1] * (L.normal[a + 1] + L.normal[b + 1] + L.normal[c + 1]) + f[2] * (L.normal[a + 2] + L.normal[b + 2] + L.normal[c + 2]) > 0) agree++; else { against++; if (L.index[t] >= L.rim) lakeAgainst++; }
    }
    console.log(`lids: ${n} vertices, ${L.index.length / 3} triangles, ${against} against their normals`);
    expect(lakeAgainst, 'the tear lake faces the front (a few at the edges behind the skin, where the floor steps back)').toBeLessThan(5); expect(against / (agree + against), 'a few of the rim\'s where it turns back at the outer corner').toBeLessThan(0.025); expect(n).toBeLessThan(800);
    for (let i = 0; i < L.normal.length; i += 3) expect(Math.abs(Math.hypot(L.normal[i], L.normal[i + 1], L.normal[i + 2]) - 1)).toBeLessThan(1e-4);
    const L2 = lidGeometry(EYE, EYE_OPEN, { surface });
    expect(Buffer.from(L2.position.buffer).equals(Buffer.from(L.position.buffer))).toBe(true);
    expect(Buffer.from(L2.color.buffer).equals(Buffer.from(L.color.buffer))).toBe(true);
  });
});
