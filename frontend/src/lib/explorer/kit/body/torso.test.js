// Guards torso.js on the whole skin (bodySd, trunkSd): the survey's chest, waist, hip and buttock sizes and the surface anatomy.
import { describe, it, expect, vi } from 'vitest';
import { trunkSd } from '../body.js';
import { frame, sd, F } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body outline: the skin of step 6s1 (head, neck, trunk) against the surveyed breadths', () => {
  // widest and deepest extents of a horizontal slice (sampled), measured outward from points inside the body
  const sliceExtent = (y, axis, lo, hi, zmax = 40) => {
    let a = Infinity, b = -Infinity;
    for (let x = lo; x <= hi; x += 0.05) for (let z = 0; z <= zmax; z += 0.1) if (sd(x, y, z) < 0) { const v = axis === 'x' ? x : z; a = Math.min(a, v); b = Math.max(b, v); }
    return [a, b];
  };
  // a tape round the trunk alone (6s43): the length of the convex outline of the trunk's section at height y, without the arms (the arm touches the chest just under the armpit, where
  // the real tape runs under it). The points are found along 360 rays from the middle outward.
  const tape = y => {
    const inside = (x, z) => trunkSd(x, y, z, frame) < 0, pts = [];
    for (let i = 0; i < 360; i++) {
      const c = Math.cos(i * Math.PI / 180), s = Math.sin(i * Math.PI / 180);
      let r = 1; while (r < 40 && inside(c * r, s * r)) r += 0.1;
      let a = r - 0.1, b = r; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (inside(c * m, s * m)) a = m; else b = m; }
      pts.push([a * c, a * s]);
    }
    pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const chain = q => { const r = []; for (const e of q) { while (r.length > 1 && cross(r[r.length - 2], r[r.length - 1], e) <= 0) r.pop(); r.push(e); } r.pop(); return r; };
    const hull = chain(pts).concat(chain([...pts].reverse()));
    return hull.reduce((l, p, i) => l + Math.hypot(p[0] - hull[(i + 1) % hull.length][0], p[1] - hull[(i + 1) % hull.length][1]), 0);
  };
  it('6s43: the chest and the waist are as big round as the survey\'s men\'s (hsiao-2023: chest circumference 105.9 cm within 1.5 cm at the nipples, waist circumference 94.1 cm within 1.2 cm at the navel; before: 96.2 and 97.3, the chest 9.7 cm too small and the waist 3.2 cm too big)', () => {
    const chest = tape(F.chestHeight), waist = tape(F.waistHeight);
    console.log(`6s43: chest tape ${chest.toFixed(1)} cm, waist tape ${waist.toFixed(1)} cm`);
    expect(Math.abs(chest - F.chestCircumference), `chest ${chest.toFixed(1)}`).toBeLessThan(1.5);
    expect(Math.abs(waist - F.waistCircumference), `waist ${waist.toFixed(1)}`).toBeLessThan(1.2);
  });
  it('chest depth, waist breadth and depth, hip breadth are within 1 cm of the survey at their heights (the chest\'s breadth is its circumference\'s, 6s43: the survey\'s chestBreadth is a caliper breadth, not the skin\'s whole width)', () => {
    // the trunk only: the arms hang away from it (their width is the deltoid's: see below)
    const trunkHalf = y => { let t = 0; while (sd(-0.5, y, t) < 0 && t < 60) t += 0.05; return t; };   // from the middle outward along z (stops at the arm if they touch: the arms are away from the trunk at 15 degrees)
    expect(Math.abs(2 * trunkHalf(F.waistHeight) - F.waistBreadth), `waist breadth ${2 * trunkHalf(F.waistHeight)}`).toBeLessThan(1);
    expect(Math.abs(2 * trunkHalf(F.trochanterionHeight) - F.hipBreadth), `hip breadth ${2 * trunkHalf(F.trochanterionHeight)}`).toBeLessThan(1);
    const depth = y => { const [a, b] = sliceExtent(y, 'x', -30, 30, 0); return b - a; };
    expect(Math.abs(depth(F.chestHeight) - F.chestDepth), `chest depth ${depth(F.chestHeight)}`).toBeLessThan(1);
    expect(Math.abs(depth(F.waistHeight) - F.waistDepth), `waist depth ${depth(F.waistHeight)}`).toBeLessThan(1);
  });
  it('the buttock depth (the back of the buttocks to the front of the belly, the most of the heights from the trochanter to the crotch) is within 1 cm of the survey', () => {
    let best = 0;
    for (let y = F.crotchHeight; y <= F.trochanterionHeight + 6; y += 1) {
      const [, back] = sliceExtent(y, 'x', -30, 30, 13); const [front] = sliceExtent(y, 'x', -30, 30, 0);
      best = Math.max(best, back - front);
    }
    expect(Math.abs(best - F.buttockDepth), `buttock depth ${best}`).toBeLessThan(1);
  });
});


describe('body outline: the torso of step 6s4 (surface anatomy; 6s25: of an average adult man, no six-pack)', () => {
  // x of the skin on the front (first inside, scanning from in front) or the back (scanning from behind) at height y and distance z from the midline
  const front = (y, z) => { for (let x = -22; x < 0; x += 0.02) if (sd(x, y, z) < 0) return x; return NaN; };
  const back = (y, z) => { for (let x = 22; x > 0; x -= 0.02) if (sd(x, y, z) < 0) return x; return NaN; };
  const half = (y, x = -0.5) => { let t = 0; while (sd(x, y, t) < 0 && t < 60) t += 0.05; return t; };
  it('the pectoral muscle is a flat fan, not a breast: it stands 1 to 3 cm in front of the ribs below its lower border, and no more than 2 cm in front of the breastbone', () => {
    const over = front(118, 8.8) - front(127, 8.8);   // the front is toward -x: a positive number means the muscle is further forward
    expect(over, `pectoral step ${over.toFixed(2)}`).toBeGreaterThan(1.0); expect(over).toBeLessThan(3.2);
    const proud = front(129, 0) - front(129, 4.5);
    expect(proud, `pectoral over the breastbone ${proud.toFixed(2)}`).toBeGreaterThan(0.3); expect(proud).toBeLessThan(2.0);   // there is a shallow groove over the breastbone between the muscles
  });
  it('the collarbones stand proud of the chest below and the neck base above them, with the notch of the breastbone between their inner ends', () => {
    const yTop = (x, z, y0, y1) => { let t = y0; for (let y = y0; y <= y1; y += 0.02) if (sd(x, y, z) < 0) t = y; return t; };
    // the skin at the collarbone's x (front) is above the skin 3 cm further out in front of the notch: a ridge
    const notch = front(143.2, 0), medial = front(143.2, 2.6);
    expect(notch - medial, `notch ${notch.toFixed(2)} collarbone end ${medial.toFixed(2)}`).toBeGreaterThan(0.4);   // the notch is behind the collarbone's end
    // at a given depth in front, the highest skin over the collarbone is above the skin over the chest 3 cm below it
    const x = front(143.6, 7) + 0.3, over = yTop(x, 7, 140, 147);
    expect(over).toBeGreaterThan(143.0);
    expect(front(140.0, 7)).toBeLessThan(front(143.6, 7) + 0.6);   // the chest just below the collarbone is in front of it (the infraclavicular slope forward), not behind it
  });
  it('the abdomen (6s25: no rectus panel any more, the belly is one soft swell): a navel, a waist narrower than the ribs and the hips, the groin lines to the pubis, and the lower ribs do not stand out (the costal margin differs from the belly under it by under 0.3 cm: 0.08 now, 0.26 before)', () => {
    const navel = front(F.waistHeight, 0), around = (front(F.waistHeight + 2.5, 0) + front(F.waistHeight - 2.5, 0)) / 2;
    expect(navel - around, `navel ${(navel - around).toFixed(2)}`).toBeGreaterThan(0.3);   // the navel is a pit
    const waist = Math.min(...[108, 110, 112, 114].map(y => half(y))), ribs = half(118), hips = half(F.iliocristaleHeight - 6);
    expect(ribs - waist, `ribs ${ribs.toFixed(2)} waist ${waist.toFixed(2)}`).toBeGreaterThan(0.4);
    expect(hips - waist, `hips ${hips.toFixed(2)} waist ${waist.toFixed(2)}`).toBeGreaterThan(1.0);
    // the inguinal fold: the skin at the fold is behind the skin on either side (towards the thigh and towards the navel) along the way to the pubis
    const fold = front(94, 7.6), muscle = front(94, 3.0), thigh = front(94, 10.4);
    expect(fold - Math.min(thigh, muscle), `inguinal fold ${(fold - Math.min(thigh, muscle)).toFixed(2)}`).toBeGreaterThan(0.1);
    // the costal margin: the ribs at the xiphoid stand in front of the soft belly just under them at the side
    expect(Math.abs(front(111.5, 11.8) - front(121.0, 11.8)), `rib edge ${(front(111.5, 11.8) - front(121.0, 11.8)).toFixed(2)}`).toBeLessThan(0.3);
  });
  it('the iliac crest shows at the side of the belly: the flank above it is narrower', () => {
    expect(half(F.iliocristaleHeight + 0.3, 0.0) - half(F.iliocristaleHeight + 4.5, 0.0), 'the flank above the crest is narrower than the crest').toBeGreaterThan(0.3);
  });
  it('the back: the spine runs in a furrow between the erector muscles, the spine bows back over the ribs and forward over the loin, the shoulder blades and the latissimus show, the buttocks are two masses with a cleft', () => {
    expect(back(112, 3.6) - back(112, 0), 'spine furrow').toBeGreaterThan(0.4);
    expect(back(122, 0) - back(104, 0), 'thoracic kyphosis against lumbar lordosis').toBeGreaterThan(0.5);
    expect(back(131, 9.5) - back(131, 13.2), 'shoulder blade stands out of the back').toBeGreaterThan(0.3);   // (the trunk's side is at about z = 14.5 here: ribs and latissimus)
    expect(back(90, 8) - back(90, 0), 'cleft between the buttocks').toBeGreaterThan(1.5);
    expect(back(90, 8) - back(106, 8), 'the buttock stands behind the loin').toBeGreaterThan(1.0);
    expect(back(98.6, 4.4) - back(98.6, 7.4), 'dimples of Venus are not bumps').toBeLessThan(0.1);
  });
  it('the shoulder line has no step (step 6s10): along vertical lines over the collarbones, the shoulder top and the back of the girdle, samples 0.02 cm apart near the skin never differ by more than 0.05 (the arm\'s flat cap and a relief gate left a 0.1 to 2 cm step along a slanted line over the shoulder top)', () => {
    const h = 0.02; let worst = 0, at = '';
    for (let z = 0; z <= 22; z += 2) for (let x = -14; x <= 14; x += 1.5) {
      let prev = sd(x, 128, z);
      for (let y = 128 + h; y <= 152; y += h) {
        const v = sd(x, y, z);
        if (Math.min(Math.abs(v), Math.abs(prev)) < 1.5 && Math.abs(v - prev) > worst) { worst = Math.abs(v - prev); at = `x ${x} y ${y.toFixed(2)} z ${z}`; }
        prev = v;
      }
    }
    expect(worst, `largest step ${worst.toFixed(3)} at ${at}`).toBeLessThan(0.05);
  }, 120000);
  it('the shoulder blades are soft (step 6s10): no rim, the surface over a blade has no step or crease: the back\'s profile across the blade (z 3 to 12, every 0.5 cm, at four heights) turns by under 30 degrees between neighbours', () => {
    for (const y of [128, 131, 134, 137]) {
      let prevSlope = null;
      for (let z = 3; z <= 12; z += 0.5) {
        const slope = (back(y, z + 0.25) - back(y, z)) / 0.25;
        if (prevSlope !== null) expect(Math.abs(Math.atan(slope) - Math.atan(prevSlope)) * 180 / Math.PI, `turn at y ${y} z ${z}`).toBeLessThan(30);
        prevSlope = slope;
      }
    }
  }, 60000);
  it('the lower back has no rim (step 6s12): the erector muscles are soft rounded columns, fullest in the loin and fading upward, with no plateau edge; along horizontal lines across the back (y 96 to 128, z 0 to 12, every 1 cm) the profile\'s slope turns by under 30 degrees between neighbours', () => {
    let worst = 0, at = '';
    for (let y = 96; y <= 128; y += 2) {
      let prev = null;
      for (let z = 0; z <= 11; z += 1) {
        const slope = back(y, z + 1) - back(y, z);
        if (prev !== null) { const turn = Math.abs(Math.atan(slope) - Math.atan(prev)) * 180 / Math.PI; if (turn > worst) { worst = turn; at = `y ${y} z ${z}`; } }
        prev = slope;
      }
    }
    console.log(`lower back: largest turn ${worst.toFixed(1)} degrees at ${at}`);
    expect(worst, `largest turn ${worst.toFixed(1)} at ${at}`).toBeLessThan(30);
  }, 120000);
  it('6s15: the buttocks and the hips are one round mass with no band across them: along lines up the back (z 6 to 14) and up the side of the hip (x -3 to 6), from y 86 to 100, the profile (sampled 0.1 cm apart, found to 0.0001 cm) turns by under 30 degrees between samples 1 cm apart and its curvature has no spike (a flat top of the leg at y 93 left a ledge: spikes of 1.5 to 2.7 per cm)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return (a + b) / 2; };
    const backAt = (y, z) => { let x = 22; while (x > 0 && sd(x, y, z) >= 0) x -= 0.25; return bis(t => sd(t, y, z), x, x + 0.25); };   // the rearmost skin
    const outerAt = (y, x) => { let z = 22; while (z > 0 && sd(x, y, z) >= 0) z -= 0.25; return bis(t => sd(x, y, t), z, z + 0.25); };   // the outermost skin (from z 22: the arm is farther out)
    const lines = [...[6, 8, 10, 12, 14].map(z => ['back z ' + z, y => backAt(y, z)]), ...[-3, 2, 6].map(x => ['side x ' + x, y => outerAt(y, x)])];
    let worstTurn = 0, worstSpike = 0, at = '';
    for (const [name, f] of lines) {
      const v = []; for (let y = 86; y <= 100.0001; y += 0.1) v.push(f(y));
      for (let i = 10; i + 10 < v.length; i++) worstTurn = Math.max(worstTurn, Math.abs(Math.atan2(v[i + 10] - v[i], 1) - Math.atan2(v[i] - v[i - 10], 1)) * 180 / Math.PI);
      for (let i = 1; i + 1 < v.length; i++) { const c = Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.01; if (c > worstSpike) { worstSpike = c; at = `${name} y ${(86 + i * 0.1).toFixed(1)}`; } }
    }
    console.log(`hips and buttocks: largest turn ${worstTurn.toFixed(1)} degrees, largest curvature ${worstSpike.toFixed(2)} per cm at ${at}`);
    expect(worstTurn, 'largest turn').toBeLessThan(30);
    expect(worstSpike, `curvature spike at ${at}`).toBeLessThan(1.0);
  }, 120000);
  it('6s16: the flank is one smooth line from the armpit to the hip with the waist the one narrowest place: the trunk\'s outer line from y 100 to 121 (the arm touches the ribs above that), and the lines at x -8, -4, 0 and 4 (sampled 0.1 cm apart, found to 0.0001 cm), have one minimum, turn by under 10 degrees (the outer line) or 20 degrees (the lines) between samples 1 cm apart, and have no curvature spike (before: the lower ribs stood out by 0.9 cm in 3 cm at y 115 to 118 with a turn of 15.8 degrees and a curvature of 0.46 per cm on the outer line, and the costal groove\'s end cut a step at the front, 23.8 to 25.7 degrees and 0.70 to 0.71 per cm at x -4 and -8)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (g(m) < 0) a = m; else b = m; } return (a + b) / 2; };
    const outerAt = (y, x) => { if (sd(x, y, 0) >= 0) return 0; let z = 0; while (sd(x, y, z) < 0 && z < 30) z += 0.1; return bis(t => sd(x, y, t), z - 0.1, z); };   // from the middle outward: the first skin (stops at the arm if it touches)
    const outer = y => { let m = 0; for (let x = -9; x <= 9; x += 0.25) m = Math.max(m, outerAt(y, x)); return m; };   // (6s43: x every 0.25 cm, was 1: with a rounder waist the widest x moves a little with y, and columns 1 cm apart made a false corner of 0.005 cm where the widest one changes)
    const lines = [['outer line', outer, 10, 0.3], ...[-8, -4, 0, 4].map(x => ['x ' + x, y => outerAt(y, x), 20, 0.55])];
    const report = [];
    for (const [name, f, maxTurn, maxSpike] of lines) {
      const v = []; for (let y = 100; y <= 121.0001; y += 0.1) v.push(f(y));
      let turn = 0, spike = 0, atT = 0, atS = 0;
      for (let i = 10; i + 10 < v.length; i++) { const t = Math.abs(Math.atan2(v[i + 10] - v[i], 1) - Math.atan2(v[i] - v[i - 10], 1)) * 180 / Math.PI; if (t > turn) { turn = t; atT = 100 + i * 0.1; } }
      for (let i = 1; i + 1 < v.length; i++) { const c = Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.01; if (c > spike) { spike = c; atS = 100 + i * 0.1; } }
      let mins = 0; for (let i = 5; i + 5 < v.length; i += 5) if (v[i] < v[i - 5] && v[i] <= v[i + 5]) mins++;   // on a 0.5 cm grid
      report.push(`${name}: turn ${turn.toFixed(1)} at ${atT.toFixed(1)}, curvature ${spike.toFixed(2)} at ${atS.toFixed(1)}, minima ${mins}`);
      expect(mins, `${name}: minima`).toBeLessThanOrEqual(1);
      expect(turn, `${name}: largest turn ${turn.toFixed(1)} at y ${atT.toFixed(1)}`).toBeLessThan(maxTurn);
      expect(spike, `${name}: curvature spike ${spike.toFixed(2)} at y ${atS.toFixed(1)}`).toBeLessThan(maxSpike);
    }
    console.log('flank: ' + report.join('; '));
  }, 120000);
  it('6s20: the front of the trunk in profile is one smooth line: the silhouette from the side (the frontmost point over z 0 to 12, every 0.5 cm in y from 100 to 128) never drops more than 0.4 cm in 1 cm under the pectoral, has no notch over 0.12 cm between y 101 and 119 (a dip below the line between its neighbours 1 cm above and below), and the front is not hollow under the pectoral by more than 2 cm (before 6s20: it dropped 0.78 cm in 1 cm at y 124 to 123, the notch at y 112 was 0.19 cm, the front at y 121 was 12.35 cm forward against 14.7 at the nipples, a hollow of 2.4 cm; 6s25: now a drop of 0.35, a notch of 0.05, a hollow of 1.7 and no intersections)', () => {
    const front = (y, z) => {
      let x = -25; while (x < 0 && sd(x, y, z) > 0) x += 0.25;
      if (x >= 0) return -Infinity;
      let a = x - 0.25, b = x; for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
      return -(a + b) / 2;
    };
    const sil = new Map();
    for (let y = 99.5; y <= 132.0001; y += 0.5) { let m = -Infinity; for (let z = 0; z <= 12; z++) m = Math.max(m, front(y, z)); sil.set(Math.round(y * 2) / 2, m); }
    let drop = 0, dropAt = 0, notch = 0, notchAt = 0;
    for (let y = 100.5; y <= 128.0001; y += 0.5) { const d = sil.get(y) - sil.get(y - 1); if (d > drop) { drop = d; dropAt = y; } }
    for (let y = 101; y <= 119.0001; y += 0.5) { const n = (sil.get(y - 1) + sil.get(y + 1)) / 2 - sil.get(y); if (n > notch) { notch = n; notchAt = y; } }
    let pec = 0; for (let y = 126; y <= 132; y += 0.5) pec = Math.max(pec, sil.get(y));
    let hollow = 0; for (let y = 117; y <= 125; y += 0.5) hollow = Math.max(hollow, pec - sil.get(y));
    console.log(`front in profile: largest drop in 1 cm ${drop.toFixed(3)} at y ${dropAt}, deepest notch ${notch.toFixed(3)} at y ${notchAt}, pectoral ${pec.toFixed(2)}, hollow under it ${hollow.toFixed(2)}`);
    expect(drop, `the front drops ${drop.toFixed(2)} cm in 1 cm at y ${dropAt}`).toBeLessThan(0.4);
    expect(notch, `a notch of ${notch.toFixed(2)} cm at y ${notchAt}`).toBeLessThan(0.12);   // (now 0.10; the grooves across the inner part of each rectus are kept at 0.16 to 0.21 cm as before, so the limit is 0.12, not 0.1)
    expect(hollow, `the front is ${hollow.toFixed(2)} cm behind the pectoral's fullest point under it`).toBeLessThan(2.0);
    // (6s25: the check that the rectus' intersections show from the front is gone: an average man's belly has none; the belly's own tests are below)
  }, 120000);
  // Step 6s22: the front of the abdomen. The depth of the front of the skin (cm in front of the centre plane) at height y and distance z from the midline, found to 0.0001 cm
  const depthAt = (y, z) => {
    let x = -25; while (x < 0 && sd(x, y, z) > 0) x += 0.25;
    if (x >= 0) return NaN;
    let a = x - 0.25, b = x; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
    return -(a + b) / 2;
  };
  // 6s25: an average man's belly (the owner, 18 December 2026: no six-pack): a smooth swell, no rectus panel, no intersections. These tests replace 6s22's three (a broad panel with its outer border at z 7 or
  // more; one soft edge under 20 degrees; three intersections at least 0.12 cm deep), which asked for a six-pack.
  it('6s25: no groove across the belly: over y 104 to 118 and z 0 to 8 (the navel and the line above it apart: z under 2.6 at y 103 to 108.5) the front never dips below the line between its neighbours 2 cm above and below by more than 0.2 cm (before: 0.30 at y 109, the intersection; now 0.15 at y 109.5 on the midline, the faint linea alba above the navel)', () => {
    let worst = 0, at = '';
    for (let y = 104; y <= 118.0001; y += 0.5) for (let z = 0; z <= 8.0001; z += 1) {
      if (z < 2.6 && y > 103 && y < 108.5) continue;
      const dip = (depthAt(y - 2, z) + depthAt(y + 2, z)) / 2 - depthAt(y, z);
      if (dip > worst) { worst = dip; at = `y ${y} z ${z}`; }
    }
    console.log(`belly: deepest groove ${worst.toFixed(3)} at ${at}`);
    expect(worst, `a groove of ${worst.toFixed(2)} cm at ${at}`).toBeLessThan(0.2);
  }, 60000);
  it('6s25: the belly is smooth: along the horizontal sections at y 110, 106, 102 and 98 (outside the linea alba: z 0 to 1, to 2.5 at y 106) and the vertical lines at z 2, 4, 6 and 8 (y 98 to 118, the navel apart) the front turns by under 14 degrees between neighbouring centimetres (the mean angle of the 1 cm before against the 1 cm after, every 0.25 cm; before 6s22: 43.8 at y 110; 6s22 to now: 17.4 at y 110, 16.6 at y 106, 12.5 at y 102, 11.4 at y 98 and 23.1 along z 2; now at most 11.4 and 11.1)', () => {
    const report = [], turnOf = d => { const r = []; for (let i = 0; i + 1 < d.length; i++) r.push(Math.atan2(d[i + 1] - d[i], 0.25) * 180 / Math.PI); return r; };
    const turnAt = (r, i) => Math.abs((r[i] + r[i + 1] + r[i + 2] + r[i + 3]) / 4 - (r[i - 1] + r[i - 2] + r[i - 3] + r[i - 4]) / 4);
    for (const y of [110, 106, 102, 98]) {
      const d = []; for (let z = 0; z <= 14.0001; z += 0.25) d.push(depthAt(y, z));
      const r = turnOf(d); let worst = 0, at = 0;
      for (let i = 4; i + 4 < r.length; i++) { const z = i * 0.25; if (z < (y === 106 ? 2.5 : 1)) continue; const t = turnAt(r, i); if (t > worst) { worst = t; at = z; } }
      report.push(`y ${y}: ${worst.toFixed(1)} at z ${at}`);
      expect(worst, `the front turns ${worst.toFixed(1)} degrees in 1 cm at y ${y}, z ${at}`).toBeLessThan(14);
    }
    for (const z of [2, 4, 6, 8]) {
      const d = []; for (let y = 94; y <= 124.0001; y += 0.25) d.push(depthAt(y, z));
      const r = turnOf(d); let worst = 0, at = 0;
      for (let i = 4; i + 4 < r.length; i++) { const y = 94 + i * 0.25; if (y < 98 || y > 118 || (z < 2.6 && y > 103 && y < 109)) continue; const t = turnAt(r, i); if (t > worst) { worst = t; at = y; } }
      report.push(`z ${z}: ${worst.toFixed(1)} at y ${at}`);
      expect(worst, `the front turns ${worst.toFixed(1)} degrees in 1 cm along z ${z}, y ${at}`).toBeLessThan(14);
    }
    console.log('belly, largest turn per cm: ' + report.join('; '));
  }, 60000);
  it('6s25: the navel is still a clear hollow (0.5 to 1.5 cm behind the mean of the front 2.5 cm above and below it; 0.87 before, 0.88 now) and there is no ledge under it: the front 4 cm below the navel is not more than 1.5 cm in front of it', () => {
    const navel = depthAt(F.waistHeight, 0), around = (depthAt(F.waistHeight + 2.5, 0) + depthAt(F.waistHeight - 2.5, 0)) / 2;
    expect(around - navel, `navel ${(around - navel).toFixed(2)}`).toBeGreaterThan(0.5); expect(around - navel).toBeLessThan(1.5);
    expect(depthAt(F.waistHeight - 4, 0) - navel, 'the lower belly').toBeLessThan(1.5);
  }, 60000);
  it('6s25: the pectoral ends in a soft fold, with no dent under its lower border and no slips of the serratus on the ribs beside it: along z 5, 7, 9, 11 and 13 the front never dips below the line between its neighbours 1.5 cm above and below by more than 0.45 cm between y 118 and 130 (before: 0.53, 0.74, 0.77, 0.84 and 0.83; now 0.14, 0.26, 0.32, 0.36 and 0.35), and the same along z 11 to 13 from y 113 to 123 (the serratus: before 0.25 to 0.43, now 0.32 at most)', () => {
    const dip = (y, z) => (depthAt(y - 1.5, z) + depthAt(y + 1.5, z)) / 2 - depthAt(y, z);
    for (const z of [5, 7, 9, 11, 13]) { let m = 0, at = 0; for (let y = 118; y <= 130.0001; y += 0.5) { const d = dip(y, z); if (d > m) { m = d; at = y; } } expect(m, `a dent of ${m.toFixed(2)} cm at z ${z}, y ${at}`).toBeLessThan(0.45); }
    for (const z of [11, 12, 13]) { let m = 0, at = 0; for (let y = 113; y <= 123.0001; y += 0.5) { const d = dip(y, z); if (d > m) { m = d; at = y; } } expect(m, `a slip of ${m.toFixed(2)} cm at z ${z}, y ${at}`).toBeLessThan(0.45); }
  }, 60000);
  // 6s49: the chest runs into the arm. The front is x (negative forward); the line is straight from the chest (z 9 at y 138, z 12 lower down) to the arm's fullest point (z 21 or 22).
  it('6s49: no groove between the chest and the arm: at y 134 to 138 the front lies at most 1.2 cm under the straight line from the chest to the arm\'s front (before: 1.76, 1.81, 2.54, 3.62 and 5.17 cm at y 138 to 134)', () => {
    const report = [];
    for (const y of [138, 137, 136, 135, 134]) {
      const z0 = y >= 138 ? 9 : 12, x0 = -depthAt(y, z0), za = depthAt(y, 22) > depthAt(y, 21) ? 22 : 21, xa = -depthAt(y, za);
      let under = -Infinity, at = 0;
      for (let z = z0 + 0.5; z < za; z += 0.25) { const u = -depthAt(y, z) - (x0 + (xa - x0) * (z - z0) / (za - z0)); if (u > under) { under = u; at = z; } }
      report.push(`y ${y}: ${under.toFixed(2)} at z ${at}`);
      expect(under, `y ${y}: ${under.toFixed(2)} cm under the line at z ${at}`).toBeLessThan(1.2);
    }
    console.log('6s49: under the line from the chest to the arm: ' + report.join('; '));
  }, 60000);
  it('6s49: the nipple lies 11.8 cm (within 0.3) from the midline along the skin at its own height (chestHeight): beer-2001, A = 2.4 cm + 0.09 x the chest\'s girth of 104.7 cm (before: 9.95 cm)', () => {
    const h = F.chestHeight, x = z => -depthAt(h, z);
    // the nipple is the most prominent bump of the vertical profile (the mean of the front 1.6 cm above and below, behind the point) along z 7 to 14
    const v = []; for (let z = 7; z <= 14.0001; z += 0.1) v.push([z, (-depthAt(h + 1.6, z) - depthAt(h - 1.6, z)) / 2 - x(z)]);
    let zn = 0, best = 0;
    for (let i = 1; i + 1 < v.length; i++) {
      if (!(v[i][1] >= v[i - 1][1] && v[i][1] > v[i + 1][1])) continue;
      let l = v[i][1], r = v[i][1];
      for (let j = i - 1; j >= 0 && v[j][1] <= v[i][1]; j--) l = Math.min(l, v[j][1]);
      for (let j = i + 1; j < v.length && v[j][1] <= v[i][1]; j++) r = Math.min(r, v[j][1]);
      const prominence = v[i][1] - Math.max(l, r);
      if (prominence > best) { best = prominence; zn = v[i][0]; }
    }
    let arc = 0, px = x(0), pz = 0;
    for (let z = 0.1; pz < zn - 1e-9; z += 0.1) { const zz = Math.min(z, zn), xx = x(zz); arc += Math.hypot(xx - px, zz - pz); px = xx; pz = zz; }
    console.log(`6s49: the nipple at z ${zn.toFixed(2)} (bump ${best.toFixed(3)}), ${arc.toFixed(2)} cm from the midline along the skin`);
    expect(Math.abs(arc - F.nippleFromMidline), `the nipple is ${arc.toFixed(2)} cm from the midline along the skin`).toBeLessThan(0.3);
  }, 60000);
  // 6s53: the back of the shoulder. The back is +x; the line is straight from the blade (the rearmost skin over z 6 to 12) to the back of the upper arm (over z 19 to 24).
  const backAt = (y, z) => { let x = 22; while (x > -6 && sd(x, y, z) > 0) x -= 0.1; let a = x, b = x + 0.1; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (sd(m, y, z) <= 0) a = m; else b = m; } return a; };
  const farthest = (y, z0, z1) => { let best = z0; for (let z = z0 + 0.25; z <= z1 + 1e-9; z += 0.25) if (backAt(y, z) > backAt(y, best)) best = z; return best; };
  it('6s53: no trench between the back and the arm: at y 130, 134 and 138 the skin lies at most 2 cm under the straight line from the blade to the back of the upper arm (the back fold of the armpit; before: 6.80, 6.46 and 5.64 cm)', () => {
    const report = [];
    for (const y of [130, 134, 138]) {
      const z0 = farthest(y, 6, 12), z1 = farthest(y, 19, 24), x0 = backAt(y, z0), x1 = backAt(y, z1);
      let under = -Infinity, at = 0;
      for (let z = z0 + 0.25; z < z1; z += 0.25) { const u = x0 + (x1 - x0) * (z - z0) / (z1 - z0) - backAt(y, z); if (u > under) { under = u; at = z; } }
      report.push(`y ${y}: ${under.toFixed(2)} at z ${at}`);
      expect(under, `y ${y}: ${under.toFixed(2)} cm under the line at z ${at}`).toBeLessThan(2);
    }
    console.log('6s53: under the line from the blade to the arm: ' + report.join('; '));
  }, 60000);
  it('6s53: the flat top end of the arm\'s loft does not show: at z 16 to 18.5 the back turns by under 40 degrees per cm over the top of the shoulder (y 137 to 143), read every 0.1 cm (before: a short bright edge at y 140 turning 208)', () => {
    let worst = 0, at = '';
    for (let z = 16; z <= 18.5001; z += 0.25) {
      const v = []; for (let y = 137; y <= 143.001; y += 0.1) v.push(backAt(y, z));
      for (let i = 2; i + 2 < v.length; i++) {
        const t = Math.abs(Math.atan((v[i + 2] - v[i]) / 0.2) - Math.atan((v[i] - v[i - 2]) / 0.2)) * 180 / Math.PI / 0.2;
        if (t > worst) { worst = t; at = `z ${z} y ${(137 + i * 0.1).toFixed(1)}`; }
      }
    }
    console.log(`6s53: the sharpest turn over the top of the shoulder ${worst.toFixed(1)} degrees per cm at ${at}`);
    expect(worst, at).toBeLessThan(40);
  }, 60000);
  // 6s48: the chest from the side is a long gentle curve, not a cone. The outline is the frontmost (and rearmost) skin over z 0 to 14, every 1 cm in z (the plan's measure).
  const outline = (y, dir) => {   // dir -1: the front (the least x), +1: the back (the greatest x)
    let best = -Infinity;
    for (let z = 0; z <= 14; z++) {
      let x = dir * 18; while (sd(x, y, z) > 0 && x * dir > 0) x -= dir * 0.25;
      if (x * dir <= 0) continue;
      let a = x + dir * 0.25, b = x; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (sd(m, y, z) > 0) a = m; else b = m; }
      best = Math.max(best, dir * (a + b) / 2);
    }
    return dir * best;
  };
  it('6s48: the outline\'s depth at the nipples (the frontmost to the rearmost skin over z 0 to 14 at y 129, a caliper on the chest and on the back) is 26.6 cm within 0.4 (hsiao-2023: caliper chest depth 27.1 cm at 104.5 cm round; before 27.7, the point of the cone)', () => {
    const d = outline(129, 1) - outline(129, -1);
    console.log(`6s48: outline depth at the nipples ${d.toFixed(2)} cm`);
    expect(d).toBeGreaterThan(26.2); expect(d).toBeLessThan(27.0);
  }, 60000);
  it('6s48: the chest in profile is a rounded muscle, not a cone: full already under the collarbone (-11.2 at y 138 and -13.2 at y 134, within 0.35), nearly level from y 131 to 126 (within 0.25 cm), a soft fall of under 1 cm to y 121, and between y 140 and 124 the front line\'s slope turns by no more than 12 degrees over any 2 cm (before: -10.75 and -12.9; a fall of 1.8 cm; a turn of 18.6 degrees at the nipple)', () => {
    const f = new Map(); for (let y = 121; y <= 140; y++) f.set(y, outline(y, -1));
    expect(Math.abs(f.get(138) + 11.2), `front at 138 ${f.get(138)}`).toBeLessThan(0.35);
    expect(Math.abs(f.get(134) + 13.2), `front at 134 ${f.get(134)}`).toBeLessThan(0.35);
    const level = [131, 130, 129, 128, 127, 126].map(y => f.get(y));
    expect(Math.max(...level) - Math.min(...level), 'level stretch').toBeLessThan(0.25);
    const fall = f.get(121) - f.get(129);   // (the front is toward -x: a positive number means y 121 lies further back)
    expect(fall, `fall to y 121 ${fall.toFixed(2)}`).toBeGreaterThan(0.3); expect(fall).toBeLessThan(1.0);
    const slope = y => Math.atan((f.get(y + 1) - f.get(y - 1)) / 2) * 180 / Math.PI;
    let turn = 0, at = 0; for (let y = 123 + 2; y <= 138; y++) { const t = Math.abs(slope(y + 1) - slope(y - 1)); if (t > turn) { turn = t; at = y; } }
    console.log(`6s48: front at 138 ${f.get(138).toFixed(2)}, 134 ${f.get(134).toFixed(2)}, level ${(Math.max(...level) - Math.min(...level)).toFixed(2)}, fall ${fall.toFixed(2)}, largest turn ${turn.toFixed(1)} at y ${at}`);
    expect(turn, `turn ${turn.toFixed(1)} at y ${at}`).toBeLessThan(12);
  }, 60000);
  it('the erector columns are fullest in the loin and fade upward (step 6s12): the column stands higher over the furrow at y 108 than at y 124, and both stand out of the furrow; the furrow is deeper in the loin than over the thoracic spine (6s25: softer, the columns stand 2.00 cm over the furrow at y 108 and 0.97 at y 124, were 2.45 and 1.11; 6s59: softer again, a furrow of 2 cm read as a hard groove: 1.4 and 0.7)', () => {
    const over = y => Math.max(back(y, 4), back(y, 5)) - back(y, 0);
    expect(over(108), 'loin').toBeGreaterThan(1.1);
    expect(over(108), 'no deep groove between the columns').toBeLessThan(1.7);
    expect(over(108) - over(124), 'loin fuller than the chest-level back').toBeGreaterThan(0.6);
    expect(over(124), 'still a column at the shoulder blades').toBeGreaterThan(0.3);
  }, 60000);
  it('6s43: the trunk\'s side widens in one line from the waist to the armpit (the barrel of the ribs and the latissimus running up to the back of the armpit): the narrowest place is at the waist, the ribs at 118 are wider than it, the chest at 125 wider again and widest under the armpit at the nipples (about 16.7 cm half width, 0.5 to 2 cm more than at 118); before 6s43 the ribs at 118 were wider than the chest (the chest built to the caliper breadth, a pear)', () => {
    const waist = Math.min(...[108, 110, 112, 114].map(y => half(y)));
    expect(half(F.waistHeight) - waist, 'the navel is wider than the narrowest waist').toBeGreaterThan(0.5);   // (0.75 built: the section at the navel is rounder since 6s43, so its breadth is 0.2 cm less, waist girth 95.3 against 97.3)
    expect(half(118) - waist).toBeGreaterThan(0.3);
    expect(half(125) - half(118)).toBeGreaterThan(0.2);
    const armpit = half(F.chestHeight - 2);   // (at 127.1, still clear of the arm)
    expect(armpit - half(125)).toBeGreaterThan(0);
    expect(armpit - half(118)).toBeGreaterThan(0.5); expect(armpit - half(118)).toBeLessThan(2);
    expect(armpit).toBeGreaterThan(16.2); expect(armpit).toBeLessThan(17.3);
  });
  it('6s43: the arm meets the side of the chest just under the armpit (its top at y 129 to 132) and the gap under it opens steadily as a narrow V (no slit with parallel walls): at y 125 at least 0.7 cm, wider at every lower height to the hip; before 6s43 the gap was 2.5 to 2.9 cm from y 122 to 127 and its top at 135', () => {
    // the gap seen from the front: the run of z, past the trunk, at which no x lies inside the body (the trunk and the arm)
    const inside = (y, z) => { for (let x = -9; x <= 9; x += 0.5) if (sd(x, y, z) < 0) return true; return false; };
    const gap = y => { let z = 10; while (z < 34 && inside(y, z)) z += 0.05; if (z >= 34) return 0; const a = z; while (z < 34 && !inside(y, z)) z += 0.05; return z >= 34 ? 0 : z - a; };
    let top = 0; for (let y = 124; y <= 136; y += 0.25) if (gap(y) <= 0) { top = y; break; }
    expect(top, 'the armpit\'s top (the lowest height at which the arm meets the chest)').toBeGreaterThanOrEqual(129);
    expect(top).toBeLessThanOrEqual(132);
    expect(gap(125), 'the gap at y 125').toBeGreaterThan(0.7);
    let last = 0;
    for (const y of [128, 127, 126, 125, 124, 122, 120, 118, 116, 114]) { const g = gap(y); expect(g, `gap at ${y}`).toBeGreaterThan(last); last = g; }
    expect(gap(122), 'a V: the gap widens downward, not a slit of one width').toBeGreaterThan(gap(126) + 0.5);
  });
  it('6s43: no step round the upper arm or across the upper back at armpit height: the arm\'s outer outline (x -3, 0 and 3, y 122 to 136, every 0.5 cm) changes its slope by under 0.08 cm per cm between neighbours (0.055 built, as before 6s43; a blend with the trunk that changed with height on every side of the arm made 0.16), and the upper back (z 10 to 13, y 130 to 136) turns by under 14 degrees per cm (20 with the rows that narrowed the trunk at once above 133)', () => {
    const bis = (g, a, b) => { for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (g(m) <= 0) a = m; else b = m; } return (a + b) / 2; };
    const outerZ = (x, y) => { let z = 36; while (z > 10 && sd(x, y, z) > 0) z -= 0.05; return bis(t => sd(x, y, t), z, z + 0.05); };
    for (const x of [-3, 0, 3]) {
      const v = []; for (let y = 122; y <= 136.001; y += 0.5) v.push(outerZ(x, y));
      for (let i = 1; i + 1 < v.length; i++) expect(Math.abs(v[i + 1] - 2 * v[i] + v[i - 1]) / 0.5, `arm outline at x ${x}, y ${122 + i * 0.5}`).toBeLessThan(0.08);
    }
    const backX = (y, z) => { let x = 20; while (x > -5 && sd(x, y, z) > 0) x -= 0.25; return bis(t => sd(t, y, z), x, x + 0.25); };
    for (const z of [10, 11, 12, 13]) {
      const v = []; for (let y = 129.5; y <= 136.501; y += 0.25) v.push(backX(y, z));
      for (let i = 2; i + 2 < v.length; i++) {
        const turn = Math.abs(Math.atan((v[i + 2] - v[i]) / 0.5) - Math.atan((v[i] - v[i - 2]) / 0.5)) * 180 / Math.PI / 0.5;
        expect(turn, `upper back at z ${z}, y ${129.5 + i * 0.25}`).toBeLessThan(14);
      }
    }
  }, 60000);
  // 6s54: the buttocks and the fold under them (the rearmost skin x at height y and distance z from the midline). "Before" is the flat slab that ended in a level ledge.
  const backFine = (y, z) => { let x = 22; while (x > -5 && sd(x, y, z) >= 0) x -= 0.25; let a = x, b = x + 0.25; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (sd(m, y, z) < 0) a = m; else b = m; } return a; };
  it('6s54: the buttock is round from side to side: at y 90 it is fullest between z 5 and 9 and falls away both ways (by at least 0.8 cm to z 3, and 1.5 to z 12 and more to z 14; before: fullest at z 8, only 0.5 lower at z 11 and 0.9 at z 12)', () => {
    let top = -99, at = 0; for (let z = 2; z <= 12; z += 0.5) { const v = backFine(90, z); if (v > top) { top = v; at = z; } }
    console.log(`6s54: fullest at z ${at} (${top.toFixed(2)}), falls ${[3, 11, 12, 14].map(z => `${z}: ${(top - backFine(90, z)).toFixed(2)}`).join(', ')}`);
    expect(at).toBeGreaterThanOrEqual(5); expect(at).toBeLessThanOrEqual(9);
    expect(top - backFine(90, 3)).toBeGreaterThan(0.8);
    expect(top - backFine(90, 12)).toBeGreaterThan(1.5);
    expect(top - backFine(90, 14)).toBeGreaterThan(1.5);
  }, 60000);
  it('6s54: the buttock passes into the outer thigh without a ledge (from y 88 down to 82 the back at z 14 steps in by under 0.8 cm; before 1.67) while the medial part still turns under into the thigh (at z 6 by over 1.5)', () => {
    expect(backFine(88, 14) - backFine(82, 14)).toBeLessThan(0.8);
    expect(backFine(88, 6) - backFine(82, 6)).toBeGreaterThan(1.5);
  }, 60000);
  it('6s54: the fold under the buttock is deepest near the midline (z under 7), lies higher further out and has faded by z 12 (before: a level cut, deepest at z 10 to 11, still 0.6 cm at z 13)', () => {
    // how far the skin lies under the straight line from 2.5 cm above to 2.5 cm below, the most over y 80 to 86
    const fold = z => { let d = 0, y0 = 0; for (let y = 80; y <= 86.001; y += 0.1) { const v = (backFine(y + 2.5, z) + backFine(y - 2.5, z)) / 2 - backFine(y, z); if (v > d) { d = v; y0 = y; } } return [d, y0]; };
    const f = []; for (let z = 3; z <= 13; z += 1) f.push([z, ...fold(z)]);
    const list = f.map(([z, d, y]) => `${z}: ${d.toFixed(2)} at ${y.toFixed(1)}`).join(', ');
    console.log('6s54 the fold, by z: ' + list);
    const best = f.reduce((a, b) => b[1] > a[1] ? b : a);
    expect(best[0], list).toBeLessThan(7);
    expect(best[1], list).toBeGreaterThan(0.6);
    expect(f.find(e => e[0] === 9)[2] - f.find(e => e[0] === 5)[2], 'the fold curves up outward: ' + list).toBeGreaterThan(0.8);
    for (const [z, d] of f) if (z >= 12) expect(d, list).toBeLessThan(0.35);
  }, 120000);
  // the skin's turn along y, in degrees per cm: samples every 0.1 cm, slopes over 0.1 cm
  const turnAlong = (surf, y0, y1) => { const v = []; for (let y = y0; y <= y1 + 0.001; y += 0.1) v.push(surf(y)); let worst = 0; for (let i = 1; i + 1 < v.length; i++) worst = Math.max(worst, Math.abs(Math.atan((v[i + 1] - v[i]) / 0.1) - Math.atan((v[i] - v[i - 1]) / 0.1)) * 180 / Math.PI / 0.1); return worst; };
  const frontFine = (y, z) => { let x = -22; while (x < 0 && sd(x, y, z) >= 0) x += 0.25; let a = x, b = x - 0.25; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (sd(m, y, z) < 0) a = m; else b = m; } return a; };
  it('6s54: no bright line at the groin: between y 84 and 89, z 4 to 5.5, the front turns by under 40 degrees per cm (before 101: the rectus femoris bulge was cut off in a step of the field)', () => {
    let worst = 0; for (let z = 4; z <= 5.501; z += 0.25) worst = Math.max(worst, turnAlong(y => frontFine(y, z), 84, 89));
    console.log(`6s54: the groin turns at most ${worst.toFixed(1)} degrees per cm`);
    expect(worst).toBeLessThan(40);
  }, 60000);
  it('6s54: no line across the backs of the thighs at y 80: at z 3 the back turns by under 30 degrees per cm from y 79.5 to 80.5 (before 143: the trunk core\'s lower end)', () => {
    const worst = turnAlong(y => backFine(y, 3), 79.5, 80.5);
    console.log(`6s54: the thigh line turns ${worst.toFixed(1)} degrees per cm`);
    expect(worst).toBeLessThan(30);
  }, 60000);
  // 6s59: the curve of the back. The lumbar arrow as the two studies measure it (yin-2026, roggio-2023): the level distance, on the midline, from the apex of the upper back (the kyphotic
  // apex) to the deepest point of the loin (the lumbar apex), from a vertical line. Men: 4.12 +- 1.26 cm (n 980) and 4.28 +- 1.16 cm (n 85); yin-2026 puts the lumbar apex 42.0 +- 3.4 cm
  // below the C7 spine (cervicaleHeight). Before: 1.5 cm, deepest at y 97, over the sacrum.
  it('6s59: the back curves: the lumbar arrow is 3 to 4.5 cm, its deepest point in the loin (y 106 to 112) and the apex of the upper back above y 128; the sacrum slopes back from there to the buttock', () => {
    const mid = []; for (let y = 94; y <= 142.001; y += 0.25) mid.push([y, backFine(y, 0)]);
    const apex = (rows, sign) => rows.reduce((a, b) => sign * b[1] > sign * a[1] ? b : a);
    const [yK, xK] = apex(mid.filter(r => r[0] >= 118), 1), [yL, xL] = apex(mid.filter(r => r[0] <= 125), -1);
    console.log(`6s59: lumbar arrow ${(xK - xL).toFixed(2)} cm, the upper back's apex ${xK.toFixed(2)} at y ${yK}, the loin's ${xL.toFixed(2)} at y ${yL} (${(F.cervicaleHeight - yL).toFixed(1)} cm under the C7 spine)`);
    expect(xK - xL).toBeGreaterThan(3); expect(xK - xL).toBeLessThan(4.5);
    expect(yL).toBeGreaterThan(106); expect(yL).toBeLessThan(112);
    expect(yK).toBeGreaterThan(128); expect(yK).toBeLessThan(137);
    for (const y of [106, 104, 101, 98]) expect(backFine(y - 2, 0), `sacrum at y ${y}`).toBeGreaterThan(backFine(y, 0));
    // the side view shows it: the rearmost skin of the loin (over the columns) lies 2.5 cm or more in front of the upper back's and of the buttock's
    const sil = y => Math.max(...[0, 2, 4, 4.5, 5, 6, 7, 8].map(z => backFine(y, z)));
    expect(sil(130) - sil(108)).toBeGreaterThan(2.5);
    expect(sil(90) - sil(108)).toBeGreaterThan(3);
  });
});
