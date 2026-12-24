// Guards foot.js on the whole skin (bodySd): size, arch, ankle, heel, toes.
import { describe, it, expect, vi } from 'vitest';
import { frame, sd, F, L, bottomAt } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body outline', () => {
  it('the foot: heel to the longest toe is footLength, the ball is footBreadth wide, the ankle bones are bimalleolarBreadth apart (0.5 cm), the sole is flat on y = 0', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0;
    let lo = Infinity, hi = -Infinity, ymin = Infinity;
    for (let x = -30; x < 12; x += 0.05) for (let z = z0 - 6; z <= z0 + 6; z += 0.2) for (let y = 0.1; y < 3; y += 0.2) if (sd(x, y, z) < 0) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    expect(Math.abs(hi - lo - F.footLength), `foot ${hi - lo}`).toBeLessThan(0.5);
    for (let x = lo; x < hi; x += 0.5) for (let z = z0 - 6; z <= z0 + 6; z += 0.5) for (let y = -0.5; y < 0.5; y += 0.05) if (sd(x, y, z) < 0) ymin = Math.min(ymin, y);
    expect(Math.abs(ymin)).toBeLessThan(0.2);
    // the breadth at the ball (the metatarsal heads, 18.4 cm from the back of the heel)
    let zl = Infinity, zh = -Infinity;
    for (let x = Fp.heelX - 19.0; x < Fp.heelX - 17.8; x += 0.1) for (let z = z0 - 7; z <= z0 + 7; z += 0.05) for (let y = 0.2; y < 3; y += 0.2) if (sd(x, y, z) < 0) { zl = Math.min(zl, z); zh = Math.max(zh, z); }
    expect(Math.abs(zh - zl - F.footBreadth), `foot breadth ${zh - zl}`).toBeLessThan(0.5);
    // the ankle bones: the widest the leg gets across between 5 and 11 cm up, near the ankle
    let bl = Infinity, bh = -Infinity;
    for (let y = 5; y < 11; y += 0.25) for (let x = -3; x < 6; x += 0.25) for (let z = z0 - 6; z <= z0 + 6; z += 0.05) if (sd(x, y, z) < 0) { bl = Math.min(bl, z); bh = Math.max(bh, z); }
    expect(Math.abs(bh - bl - F.bimalleolarBreadth), `bimalleolar ${bh - bl}`).toBeLessThan(0.5);
    // the inner ankle bone is higher and further forward than the outer one
    const [lat, med] = Fp.ankleBones;
    expect(med[1]).toBeGreaterThan(lat[1]); expect(med[0]).toBeGreaterThan(lat[0]);   // f grows toward the toes (forward)
    // the arch: the sole is off the floor on the inner side of the midfoot and on the floor along the outer border
    expect(bottomAt(Fp.heelX - 10.8, z0 - 2.4, 0, 8)).toBeGreaterThan(1.0);
    expect(Math.abs(bottomAt(L.sole[0], L.sole[2], -1, 8))).toBeLessThan(0.3);
    // five toes: five separate runs across the foot (they are joined at their bases and the fifth is the shortest: 4.4 cm behind the big toe), the clefts wider than the skin grid's cell (0.25 cm)
    let runs = 0, narrow = Infinity;
    for (let fx = 20.5; fx < 25; fx += 0.25) for (let y = 0.3; y < 1.2; y += 0.1) {
      let n = 0, inside = false, gapStart = null;
      for (let z = z0 - 7; z < z0 + 7; z += 0.05) { const i = sd(Fp.heelX - fx, y, z) < 0; if (i && !inside) { n++; if (n === 5 && gapStart !== null) narrow = Math.min(narrow, z - gapStart); } if (!i && inside) gapStart = z; inside = i; }
      runs = Math.max(runs, n);
    }
    expect(runs).toBe(5);
    expect(narrow, 'the last cleft where five toes show').toBeGreaterThanOrEqual(0.25);
  });
  it('the foot stands on its heel, its outer border and the ball; the inner border is lifted 1.5 to 2.5 cm off the floor at mid-foot, and the heel rounds up behind', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, at = (f, g) => bottomAt(Fp.heelX - f, z0 + g, -1, 9);   // the height of the sole at f from the back of the heel, g from the midline (outer side +)
    // the heel, the outer border and the ball touch the floor
    expect(at(3.5, 0)).toBeLessThan(0.15); expect(at(11, 2.5)).toBeLessThan(0.3); expect(at(13, 2.0)).toBeLessThan(0.3); expect(at(18.5, -3.0)).toBeLessThan(0.3); expect(at(18.5, 2.5)).toBeLessThan(0.3);
    // under the arch the inner border is lifted off the floor, most between the heel and the ball
    for (const f of [9, 11, 13]) { const lift = at(f, -3.3); expect(lift, `lift at f ${f}`).toBeGreaterThan(f === 9 ? 1.0 : 1.5); expect(lift, `lift at f ${f}`).toBeLessThan(2.6); }
    expect(at(11, -3.3)).toBeGreaterThan(at(6, -2.4)); expect(at(11, -3.3)).toBeGreaterThan(at(17, -3.3));   // the arch peaks between the heel and the ball
    // the heel: its back is furthest back at about 3 cm up and curves under: the back at 0.4 cm up is at least 0.7 cm in front of it
    const backAt = y => { for (let f = -2; f < 8; f += 0.02) if (sd(Fp.heelX - f, y, z0) < 0) return f; return Infinity; };
    expect(backAt(0.4) - backAt(3.2)).toBeGreaterThan(0.7);
    expect(backAt(3.2)).toBeLessThan(0.5);   // the back of the heel is at the heel point
  });
  it('the ankle is smooth: nothing of the foot stops at a height (no ring round the leg, the foot piece that stopped at 13.5 cm left a step of 0.05 to 0.45 cm)', () => {
    const Fp = frame.pieces.foot;
    // 6s9: the hollows beside the Achilles tendon (a local shape, at the back-outer and back-inner azimuths) may end between 9 and 31 cm, so a ring is now a step that
    // shows at several azimuths at the same height: the front, side, back, inner and front-outer rays must stay smooth (second difference under 0.04 per 0.05 cm), and no
    // height may step on 3 or more of the 6 rays together. (Before 6s9 all six rays had to be smooth.)
    const bad = new Map(), strict = ['front', 'side', 'back', 'inner', 'front-outer'];
    for (const [name, a] of [['front', Math.PI], ['side', Math.PI / 2], ['back', 0], ['inner', -Math.PI / 2], ['front-outer', 3 * Math.PI / 4], ['back-outer', Math.PI / 4]]) {
      const r = [];
      for (let y = 9; y <= 31; y += 0.05) {
        let lo = 0, hi = 12;   // the leg's surface along a ray from the middle of the leg
        for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (sd(Fp.heelX - 4.9 + Math.cos(a) * m, y, Fp.z0 + Math.sin(a) * m) < 0) lo = m; else hi = m; }
        r.push(lo);
      }
      let worst = 0;
      for (let i = 1; i < r.length - 1; i++) {
        const d = Math.abs(r[i + 1] - 2 * r[i] + r[i - 1]); worst = Math.max(worst, d);
        if (d > 0.04) { const k = Math.round(i / 4); if (!bad.has(k)) bad.set(k, new Set()); bad.get(k).add(name); }   // (a step is counted in cells of 0.2 cm of height, once per ray: 6s13 counted the samples of one ray, so one ray's four steps in a row failed the test)
      }
      if (strict.includes(name)) expect(worst, `the surface along the ${name} of the leg between 9 and 31 cm`).toBeLessThan(0.04);
    }
    for (const [k, rays] of bad) expect(rays.size, `rays that step together at ${(9 + k * 0.2).toFixed(1)} cm (a ring)`).toBeLessThan(3);
  });
  it('6s13: the front of the ankle is one long sweep from the shin into the instep and the top of the foot is a dome: the line turns by under 30 degrees between samples 1 cm apart (it was a corner of about 60 degrees where the leg\'s straight wall met the foot\'s ramp)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const turnsAt = dz => {
      const at = (f, y) => sd(hx - f, y, z0 + dz), pts = [];
      let f = 0;
      for (let y = 16; y >= 10.6; y -= 0.2) { f = 6; while (at(f, y) < 0 && f < 30) f += 0.02; pts.push([f, y]); }   // the wall: the front-most point inside at each height
      for (let ff = f + 0.1; ff <= 19.5; ff += 0.1) { let y = 14; while (at(ff, y) >= 0 && y > 0) y -= 0.02; pts.push([ff, y]); }   // the top of the foot at each f
      const rs = [pts[0]]; let acc = 0, last = pts[0];   // the line in steps of 1 cm of its length
      for (let i = 1; i < pts.length; i++) { const p = pts[i]; let d = Math.hypot(p[0] - last[0], p[1] - last[1]); while (acc + d >= 1) { const t = (1 - acc) / d; last = [last[0] + (p[0] - last[0]) * t, last[1] + (p[1] - last[1]) * t]; rs.push(last); d = Math.hypot(p[0] - last[0], p[1] - last[1]); acc = 0; } acc += d; last = p; }
      let worst = 0;
      for (let i = 1; i < rs.length - 1; i++) { const a = Math.atan2(rs[i][1] - rs[i - 1][1], rs[i][0] - rs[i - 1][0]), b = Math.atan2(rs[i + 1][1] - rs[i][1], rs[i + 1][0] - rs[i][0]); worst = Math.max(worst, Math.abs(((b - a) * 180 / Math.PI + 540) % 360 - 180)); }
      return worst;
    };
    for (const dz of [-2, -1, 0, 1, 2]) expect(turnsAt(dz), `the turn of the line over the ankle front and the instep, ${dz} cm from the middle of the foot`).toBeLessThan(30);
    // across the dome (no crease along the crest, no rim): at 11, 13 and 15 cm from the heel the top turns by under 32 degrees between samples 1 cm apart from 3 cm inside the middle of the foot to 3 cm outside it (before: 47, 42 and 26 degrees: a crease along the crest), and the inner half is the higher
    const topAcross = (f, g) => { let y = 14; while (sd(hx - f, y, z0 + g) >= 0 && y > 0) y -= 0.02; return y; };
    for (const f of [11, 13, 15]) {
      let worst = 0; const t = [];
      for (let g = -3; g <= 3.01; g += 1) t.push(topAcross(f, g));
      for (let i = 1; i < t.length - 1; i++) worst = Math.max(worst, Math.abs((Math.atan2(t[i + 1] - t[i], 1) - Math.atan2(t[i] - t[i - 1], 1)) * 180 / Math.PI));
      expect(worst, `the turn of the top across the foot at ${f} cm`).toBeLessThan(32);
      expect(topAcross(f, -1.5), `the instep (inner) is higher than the outer side at ${f} cm`).toBeGreaterThan(topAcross(f, 3) + 0.4);
    }
  });
  it('6s13: the heel seen from behind is narrow at the top and widest low down (6 to 7 cm at 2 cm up, narrower at 6 cm up), and from the side it bulges 1.5 to 2.5 cm behind the Achilles with the back of the ankle hollow above it', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const widthAt = (f, y) => { let lo = Infinity, hi = -Infinity; for (let z = z0 - 7; z <= z0 + 7; z += 0.05) if (sd(hx - f, y, z) < 0) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo; };
    const silhouette = y => { let lo = Infinity, hi = -Infinity; for (let f = 0; f < 5; f += 0.25) for (let z = z0 - 7; z <= z0 + 7; z += 0.1) if (sd(hx - f, y, z) < 0) { lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi - lo; };   // the heel's own width (behind the ankle bones)
    expect(silhouette(2.5)).toBeGreaterThan(6); expect(silhouette(2.5)).toBeLessThan(7.2);
    expect(widthAt(2.5, 6) + 0.5, 'narrower at 6 cm up than at 2 cm up (2.5 cm in from the back)').toBeLessThan(widthAt(2.5, 2));
    expect(silhouette(8) + 0.5, 'the heel at 8 cm is narrower than at 2.5 cm').toBeLessThan(silhouette(2.5) + 1.5);
    const backAt = y => { for (let f = -2; f < 8; f += 0.02) if (sd(hx - f, y, z0) < 0) return f; return Infinity; };
    const bulge = backAt(12) - backAt(4);   // the heel's back behind the Achilles' at 12 cm
    expect(bulge, `the heel bulges ${bulge.toFixed(2)} cm behind the Achilles`).toBeGreaterThan(1.5); expect(bulge).toBeLessThan(2.6);
    expect(backAt(14) + 0.3, 'the back of the ankle is hollow: the back at 14 cm is not further back than at 18 cm').toBeGreaterThan(backAt(18) - 1.0);
  });
  it('6s13: the back of the heel and the Achilles tendon have no crease: along lines up the back from 3 to 14 cm the line turns by under 30 degrees between samples 1 cm apart, and the curvature has no spike (a polyline tendon and a tight carve made lines of sudden curvature across the heel)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, hx = Fp.heelX;
    const back = (y, g) => { let b = -4; while (sd(hx - b, y, z0 + g) >= 0 && b < 14) b += 0.25; let a = b - 0.25; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (sd(hx - m, y, z0 + g) >= 0) a = m; else b = m; } return b; };   // the rearmost point of the surface (f from the heel's back line) at height y and offset g
    for (const g of [-2, -1.2, 0, 1.2, 2]) {
      const f = []; for (let y = 3; y <= 14.001; y += 0.1) f.push(back(y, g));
      let worst = 0, spike = 0;
      for (let i = 5; i < f.length - 5; i++) worst = Math.max(worst, Math.abs(Math.atan2(f[i + 5] - f[i], 0.5) - Math.atan2(f[i] - f[i - 5], 0.5)) * 180 / Math.PI);
      for (let i = 20; i < f.length - 1; i++) spike = Math.max(spike, Math.abs(f[i + 1] - 2 * f[i] + f[i - 1]) / 0.01);   // from 5 cm up (the heel's own round back is below)
      expect(worst, `the turn of the back at ${g} cm from the middle`).toBeLessThan(30);
      expect(spike, `the curvature spike (1 per cm) of the back at ${g} cm from the middle`).toBeLessThan(1.5);
    }
  });
  it('the toes have joints and nails: the big toe is the thickest, the nail plates stand proud of the toe, the fifth toe is turned in toward the fourth', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, T = Fp.toes;
    // each nail is a plate lying in the toe: its middle is inside the skin and the skin's top is within 0.3 cm above the plate's top (it is not buried)
    const L = (f, y, g) => sd(Fp.heelX - f, y, z0 + g);
    for (let n = 0; n < 5; n++) {
      const nl = T[n].nail, o = nl.o, top = [o[0] - nl.m[0] * nl.r[2], o[1] - nl.m[1] * nl.r[2], o[2] - nl.m[2] * nl.r[2]];
      expect(L(...o), `toe ${n + 1} nail middle`).toBeLessThan(0);
      expect(L(top[0] - nl.m[0] * 0.3, top[1] - nl.m[1] * 0.3, top[2] - nl.m[2] * 0.3), `toe ${n + 1} 0.3 cm over the nail`).toBeGreaterThan(0);
      expect(nl.r[1], `toe ${n + 1} nail width`).toBeGreaterThan(0.4); expect(nl.m[1], 'the nail faces up').toBeLessThan(-0.6);
    }
    // the fifth toe lies against the fourth: its tip is nearer to the fourth toe's tip than its base is to the fourth's base
    const tip = n => T[n].ch.tip, base = n => T[n].ch.seg[0].A;
    expect(Math.abs(tip(4)[2] - tip(3)[2])).toBeLessThan(Math.abs(base(4)[2] - base(3)[2]));
    // the big toe is the broadest, then the second
    const half = n => T[n].ch.seg[0].r0[0];
    expect(half(0)).toBeGreaterThan(half(1)); expect(half(1)).toBeGreaterThan(half(4));
  });
  it('6s17: the toes lie together: the cleft between neighbours is at most 0.45 cm at the middle of their front halves and closed (the web) 0.4 cm in front of the later toe\'s root; the big toe is wider at its tip pad than at its neck; both feet alike (old code: a cleft of 0.47 cm at the middle between the big toe and the second, 0.34 cm open at the second toe\'s root, the big toe wider at its neck by 0.08 cm)', () => {
    const Fp = frame.pieces.foot, z0 = Fp.z0, T = Fp.toes;
    // the runs of the skin across the foot at distance f from the heel (toward the toes) and height y: [z of the first inside, z of the first outside] along z0 + g, for the left foot (sign 1) or the right (sign -1)
    const runs = (f, y, sg = 1) => { const r = []; let ins = false, a = 0; for (let g = -8; g < 8; g += 0.01) { const i = sd(Fp.heelX - f, y, sg * (z0 + g)) < 0; if (i && !ins) a = g; if (!i && ins) r.push([a, g]); ins = i; } return r; };
    const axisG = (n, f) => { const t = T[n].ch; let g = t.seg[0].A[2]; for (const sg of t.seg) { const f1 = sg.A[0] + sg.d[0] * sg.L, g1 = sg.A[2] + sg.d[2] * sg.L; if (f >= sg.A[0] && f <= f1) g = sg.A[2] + (g1 - sg.A[2]) * (f - sg.A[0]) / (f1 - sg.A[0]); } return g; };
    const runOf = (r, g) => r.findIndex(q => g >= q[0] && g <= q[1]);
    const gapBetween = (n, f, y, sg = 1) => { const r = runs(f, y, sg), a = runOf(r, axisG(n, f)), b = runOf(r, axisG(n + 1, f)); expect(a, `toe ${n + 1} at f ${f.toFixed(2)}, y ${y}`).toBeGreaterThanOrEqual(0); expect(b, `toe ${n + 2} at f ${f.toFixed(2)}, y ${y}`).toBeGreaterThanOrEqual(0); return a === b ? 0 : r[b][0] - r[a][1]; };
    const tipF = n => T[n].ch.tip[0], baseF = n => T[n].ch.seg[0].A[0];
    for (let n = 0; n < 4; n++) {
      const f0 = Math.max(baseF(n), baseF(n + 1)), f1 = Math.min(tipF(n), tipF(n + 1)), fm = f0 + 0.75 * (f1 - f0);
      for (const y of [1.0, 1.2]) {
        for (let f = fm - 0.5; f <= fm + 0.51; f += 0.25) expect(gapBetween(n, f, y), `cleft between toes ${n + 1} and ${n + 2} at f ${f.toFixed(2)}, y ${y}`).toBeLessThanOrEqual(0.45);
        expect(gapBetween(n, f0 + 0.4, y), `web between toes ${n + 1} and ${n + 2}, y ${y}`).toBe(0);
      }
      // the left and the right foot are the same piece
      expect(gapBetween(n, fm, 1.0, -1)).toBeCloseTo(gapBetween(n, fm, 1.0, 1), 6);
    }
    // the big toe's half width (from its axis to its inner edge, at the toe's height 1.0): its tip pad (86 % along the toe) against its neck (40 %)
    const half = (f, sg) => { const g0 = axisG(0, f); for (let g = g0; g > g0 - 3; g -= 0.01) if (sd(Fp.heelX - f, 1.0, sg * (z0 + g)) >= 0) return g0 - g; return 3; };
    const fa = baseF(0) + 0.40 * (tipF(0) - baseF(0)), fb = baseF(0) + 0.86 * (tipF(0) - baseF(0));
    for (const sg of [1, -1]) expect(half(fb, sg), `big toe at the pad ${half(fb, sg).toFixed(2)} and at the neck ${half(fa, sg).toFixed(2)}`).toBeGreaterThan(half(fa, sg) + 0.1);
  });
});
