// Guards colours.js (skinColours): the areolae, nails and patches lie where they should on the skin.
import { describe, it, expect, vi } from 'vitest';
import { bodyFrame, bodySd, skinColours } from '../body.js';
import { frame, sd, F } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('the skin\'s own colours (6s50): where the areolae, the nails and the patches are', () => {
  const sc = skinColours(frame), digits = ['index', 'middle', 'ring', 'little', 'thumb'];
  const at = (p, d, t) => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];
  const skinAt = (p, n) => { for (let t = -1; t < 1; t += 0.02) if (sd(...at(p, n, t)) >= 0) return t; return 9; };   // the skin along n, from p
  it('the areola is on the skin, within 0.15 cm of the top of the nipple\'s bump, with beer-2001\'s sizes (27 by 20 mm)', () => {
    const [x, y, z, nx, ny, nz, ha, hu] = sc.areola;
    expect(Math.abs(skinAt([x, y, z], [nx, ny, nz]))).toBeLessThan(0.1);
    expect([ha, hu]).toEqual([1.35, 1.0]); expect([2 * ha, 2 * hu]).toEqual([F.areolaWidth, F.areolaHeight]);
    // the bump's top: where the front moves most when the bump alone is taken away (a second frame with its height 0). (Merge of 6s49 and 6s50: it was looked for as the point furthest out of the line between
    // the skin 1.8 cm each side, which the turn of the chest pulls outward by 0.4 cm where the nipple is now.)
    const flat = bodyFrame(), bump = flat.pieces.torso.relief.filter(r => r.side === 'F' && r.c && r.r[0] <= 2);
    expect(bump.length, 'the nipple is the one small bump on the front').toBe(1); bump[0].h = 0;
    const front = (f, yy, zz) => { let v = -6; while (bodySd(v - 0.05, yy, zz, f) < 0) v -= 0.05; let lo = v - 0.05, hi = v; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (bodySd(m, yy, zz, f) < 0) hi = m; else lo = m; } return hi; };   // (straight out of the chest)
    let high = 0, ty = 0, tz = 0;
    for (let yy = y - 1.5; yy <= y + 1.5; yy += 0.1) for (let zz = z - 1.5; zz <= z + 1.5; zz += 0.1) { const d = front(flat, yy, zz) - front(frame, yy, zz); if (d > high) { high = d; ty = yy; tz = zz; } }
    console.log(`6s50: areola at y ${y} z ${z}; nipple bump top at y ${ty.toFixed(1)} z ${tz.toFixed(1)}, ${high.toFixed(2)} cm high`);
    expect(high).toBeGreaterThan(0.1);
    expect(Math.hypot(tz - z, ty - y)).toBeLessThan(0.15);
  }, 60000);
  it('ten nails: on the skin of the back of each digit (never the pad), the three sourced fingers at li-2025\'s sizes, the others in proportion', () => {
    const H = frame.pieces.hand, chains = [...H.fingers.map(f => f.ch), H.thumb];
    expect(sc.nails.hand.length).toBe(5); expect(sc.nails.foot.length).toBe(5);
    sc.nails.hand.forEach((r, i) => {
      const p = r.slice(0, 3), d = r.slice(3, 6), n = r.slice(6, 9), [hl, hw] = r.slice(9);
      expect(Math.abs(skinAt(p, n)), digits[i]).toBeLessThan(0.06);
      expect(sd(...at(p, n, -0.4)), digits[i]).toBeLessThan(0);   // inside below it
      // the back, not the pad: n points against the digit's pad direction
      const m = chains[i].seg[chains[i].seg.length - 1].m, mm = [m[1], m[0] * H.u[1] + m[2] * H.w[1], m[0] * H.u[2] + m[2] * H.w[2]];
      expect(n[0] * mm[0] + n[1] * mm[1] + n[2] * mm[2], digits[i]).toBeLessThan(-0.95);
      expect(Math.abs(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]), digits[i]).toBeLessThan(0.05);
      // the free edge is still on the digit
      expect(sd(...at(at(p, d, hl * 0.9), n, -0.3)), digits[i]).toBeLessThan(0.05);
      expect(2 * hl, digits[i]).toBeGreaterThan(0.8); expect(2 * hl, digits[i]).toBeLessThan(1.7); expect(2 * hw, digits[i]).toBeGreaterThan(0.7); expect(2 * hw, digits[i]).toBeLessThan(1.5);
    });
    for (const [i, name] of [[0, 'Index'], [1, 'Middle'], [2, 'Ring']]) {
      expect(Math.abs(sc.nails.hand[i][9] - F['nailLength' + name] / 2)).toBeLessThan(0.0051); expect(Math.abs(sc.nails.hand[i][10] - F['nailWidth' + name] / 2)).toBeLessThan(0.0051);
    }
    expect(sc.nails.hand[3][10], 'the little finger\'s is narrower than the ring\'s').toBeLessThan(sc.nails.hand[2][10]);
    sc.nails.foot.forEach((r, i) => {
      const p = r.slice(0, 3), n = r.slice(6, 9);
      expect(Math.abs(skinAt(p, n)), 'toe ' + i).toBeLessThan(0.06);
      expect(n[1], 'on top of the toe ' + i).toBeGreaterThan(0.9);
    });
  }, 60000);
  it('the patches lie on the skin (within 0.6 cm), the inner arm\'s face the trunk, the soles\' face down', () => {
    for (const [g, list] of Object.entries(sc.patches)) for (const e of list) {
      const [kind, x, y, z] = e, p = [x / 10, y / 10, z / 10];
      expect([0, 1, 2, 3], g).toContain(kind);
      expect(Math.abs(sd(...p)), `${g} ${e}`).toBeLessThan(0.6 + (kind === 1 ? 1.5 : 0));   // (the heel and the toes' patches are centred a little inside)
      if (kind === 3) expect(e[7], 'toward the trunk').toBeLessThan(-0.9);
      if (g === 'foot' && kind === 2) expect(e[6], 'down').toBe(-1);
    }
    expect(sc.patches.hand.filter(e => e[0] === 0).length).toBe(4 * 3 + 2);   // three joints a finger, two the thumb
  });
});
