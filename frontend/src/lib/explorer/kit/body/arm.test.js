// Guards arm.js on the whole skin (bodySd): sections, circumferences, surface anatomy, the deltoid and the shoulder.
import { describe, it, expect, vi } from 'vitest';
import { frame, sd, F, L, topAt } from './testHelpers.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

describe('body outline: the skin of step 6s1 (head, neck, trunk) against the surveyed breadths', () => {
  it('the shoulders: the deltoids reach the surveyed bideltoid breadth (1 cm) and the skin over the acromion is at its height', () => {
    let maxZ = 0;
    for (let y = L.acromion[1] - 10; y <= L.acromion[1] + 2; y += 0.25) for (let z = 10; z < 40; z += 0.05) if (sd(0, y, z) < 0) maxZ = Math.max(maxZ, z);
    expect(Math.abs(2 * maxZ - F.bideltoidBreadth), `bideltoid ${2 * maxZ}`).toBeLessThan(1);
    expect(Math.abs(topAt(0, L.acromion[2]) - F.acromialHeight), `top over the acromion ${topAt(0, L.acromion[2])}`).toBeLessThan(1.5);
  });
});


// Step 6s8: the arm is oval sections with the muscles and the bones, not a tube. The sections are measured on the skin (bodySd) in the plane across the
// arm's axis, from the axis point out along rays (the arm hangs away from the trunk below the armpit, so a ray from the axis meets only the arm there).
describe('the arm: sections, circumferences and surface anatomy', () => {
  const A = frame.pieces.arm, ey = A.dz, ez = -A.dy;   // u (outward) = (0, ey, ez)
  const axisAt = t => [0, A.o[1] + A.dy * t, A.o[2] + A.dz * t];
  // from the axis point at t out along (dx front-back, de across): the distance to the skin
  const ext = (t, dx, de) => { const c = axisAt(t); let lo = 0, hi = 14; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (sd(c[0] + dx * m, c[1] + ey * de * m, c[2] + ez * de * m) < 0) lo = m; else hi = m; } return lo; };
  const perim = (t, n = 180) => { let P = 0, prev = null, first = null; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, r = ext(t, Math.cos(a), Math.sin(a)), p = [Math.cos(a) * r, Math.sin(a) * r]; if (prev) P += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; first = first || p; } return P; };
  const front = t => ext(t, -1, 0), back = t => ext(t, 1, 0), outer = t => ext(t, 0, 1), inner = t => ext(t, 0, -1);
  const tE = A.tE, tB = A.levels.biceps;
  it('the circumferences at the biceps, the forearm and the wrist are the surveyed ones (ANSUR II, 1 cm), measured on the skin', () => {
    expect(Math.abs(perim(tB) - F.bicepsCircumference), `biceps ${perim(tB)}`).toBeLessThan(1);
    expect(Math.abs(perim(A.levels.forearm) - F.forearmCircumference), `forearm ${perim(A.levels.forearm)}`).toBeLessThan(1);
    expect(Math.abs(perim(A.levels.wrist) - F.wristCircumference), `wrist ${perim(A.levels.wrist)}`).toBeLessThan(1);
  });
  it('the forearm level is its fullest part (within 1 cm of the largest section between the elbow and the wrist)', () => {
    let max = 0; for (let t = tE + 2; t < A.tW - 4; t += 2) max = Math.max(max, perim(t, 90));
    expect(max - perim(A.levels.forearm, 90), `max ${max}`).toBeLessThan(1);
  });
  it('the upper arm is oval: deeper from front to back than across, and the biceps stands out in front above the elbow, which has a hollow in front (the cubital fossa)', () => {
    expect(front(tB) + back(tB) - (outer(tB) + inner(tB)), 'depth minus width at the biceps').toBeGreaterThan(0.3);
    expect(front(tB) - front(tE + 0.5), 'biceps belly against the fossa').toBeGreaterThan(2);
  });
  // the outline behind the elbow as seen from the side: at each t, the farthest the skin reaches behind the axis, over every u across the arm
  const silhouette = t => { const c = axisAt(t); let best = 0; for (let u = -4; u <= 4.001; u += 0.2) { const p = m => [m, c[1] + ey * u, c[2] + ez * u]; if (sd(...p(0)) >= 0) continue; let lo = 0, hi = 9; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (sd(...p(m)) < 0) lo = m; else hi = m; } best = Math.max(best, lo); } return best; };
  it('6s60: behind the elbow the olecranon is no button on a tube: within any 2 cm of length the outline steps out less than 0.4 cm and falls back less than 0.4 cm, and stands 0.2 to 0.5 cm proud of the line from the triceps tendon to the ulna\'s edge', () => {
    // (before: a step of 1.0 cm out within 2 cm and back 0.5 cm 2 cm lower, two pale spots from behind at whole-body distance)
    const t = [], b = []; for (let d = -5; d <= 5.001; d += 0.25) { t.push(d); b.push(silhouette(tE + d)); }
    let out = 0, back2 = 0, atOut = 0, atBack = 0;
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length && t[j] - t[i] <= 2.001; j++) {
      if (b[j] - b[i] > out) { out = b[j] - b[i]; atOut = t[i]; }
      if (b[i] - b[j] > back2) { back2 = b[i] - b[j]; atBack = t[i]; }
    }
    expect(out, `steps out ${out.toFixed(2)} from ${atOut}`).toBeLessThan(0.4);
    expect(back2, `falls back ${back2.toFixed(2)} from ${atBack}`).toBeLessThan(0.4);
    const a = silhouette(tE - 4), z = silhouette(tE + 6), tip = silhouette(tE + 1);
    const proud = tip - (a + (z - a) * 5 / 10);
    expect(proud, 'proud of the line').toBeGreaterThan(0.2);
    expect(proud, 'proud of the line').toBeLessThan(0.5);
  }, 60000);
  it('the elbow: the inner (medial) epicondyle is a bigger knob than the outer one, and the ulnar nerve\'s groove runs on the olecranon\'s inner side', () => {
    expect(inner(tE - 1.6) - outer(tE - 1.6), 'medial minus lateral epicondyle').toBeGreaterThan(0.1);
    // behind the elbow, across: a hollow between the olecranon and the inner epicondyle (the skin at u -2.4 is more than 1.2 cm short of the tip's)
    expect(back(tE + 0.5) - (() => { const c = axisAt(tE + 0.5); let lo = 0, hi = 9; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (sd(m, c[1] - ey * 2.4, c[2] - ez * 2.4) < 0) lo = m; else hi = m; } return lo; })(), 'groove').toBeGreaterThan(1.2);
  });
  it('the back of the forearm below the olecranon is smooth: no step, no crease, no sudden turn of the surface along it or across it (6s18: the ulnar furrow was a terrace 0.8 cm deep with a wall of 64 degrees and a 0.22 cm jump in the skin, a dark scratch)', () => {
    // the skin's distance behind the axis (the arm's back is +x, q = -x) at t along the arm and u across it, by bisection from inside
    const backQ = (t, u) => { const c = axisAt(t), px = (m) => [m, c[1] + ey * u, c[2] + ez * u]; let lo = 0, hi = 8; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sd(...px(m)) < 0) lo = m; else hi = m; } return lo; };
    const step = 0.1, n = 5, N = 0.5, turn = (a, b, c) => Math.abs(Math.atan2(c - b, N) - Math.atan2(b - a, N)) * 180 / Math.PI;
    let alongTurn = 0, alongCurv = 0, acrossTurn = 0, acrossCurv = 0, where = '';
    // down the back, from the lower flank of the olecranon (3 cm below its point) to 12 cm below the elbow's centre, at every 0.5 cm across
    for (let u = -3.5; u <= 3.501; u += 0.5) {
      const p = []; for (let t = 3; t <= 12.001; t += step) p.push(backQ(tE + t, u));
      for (let i = n; i + n < p.length; i++) { const tn = turn(p[i - n], p[i], p[i + n]), cv = Math.abs(p[i + 1] - 2 * p[i] + p[i - 1]) / (step * step); if (tn > alongTurn) { alongTurn = tn; where = `along u ${u} t ${3 + i * step}`; } alongCurv = Math.max(alongCurv, cv); }
    }
    // across the back, at every 0.5 cm down
    for (let t = 3; t <= 12.001; t += 0.5) {
      const p = []; for (let u = -3.5; u <= 3.001; u += step) p.push(backQ(tE + t, u));
      for (let i = n; i + n < p.length; i++) { acrossTurn = Math.max(acrossTurn, turn(p[i - n], p[i], p[i + n])); acrossCurv = Math.max(acrossCurv, Math.abs(p[i + 1] - 2 * p[i] + p[i - 1]) / (step * step)); }
    }
    // (the old code: along 32.5 degrees and a curvature of 19.4 per cm at u -1.5, 3.6 cm below; across 63.8 degrees and 55 per cm at 4 cm below; the new: 4, 0.2, 20 and 1.2)
    expect(alongTurn, `along ${where}`).toBeLessThan(20);
    expect(alongCurv, 'along: curvature').toBeLessThan(1);
    expect(acrossTurn, 'across').toBeLessThan(25);
    expect(acrossCurv, 'across: curvature').toBeLessThan(2.5);
  }, 60000);
  it('the forearm is full in its upper third and tapers to a wrist that is wider from front to back than across (the palm hangs facing the thigh: its breadth is front to back)', () => {
    expect(perim(A.levels.forearm) - perim(A.levels.wrist), 'forearm against wrist').toBeGreaterThan(10);
    const w = A.levels.wrist;
    expect(front(w) + back(w) - (outer(w) + inner(w)), 'wrist breadth minus depth').toBeGreaterThan(0.8);
    // the ulna's head is a knob behind the wrist (just above the hand)
    expect(back(A.tW - 1.5) - back(A.tW - 6), 'ulna head').toBeGreaterThan(0.3);
  });
  it('the deltoid is a cap: deeper from front to back than the arm above the elbow, and its top is no higher than the shoulder point', () => {
    expect(front(6) + back(6) - (front(26) + back(26)), 'deltoid depth against the arm above the elbow').toBeGreaterThan(2);
    for (let z = 20; z <= 27; z += 1) expect(topAt(0, z, 135, 160), `shoulder top at z ${z}`).toBeLessThan(L.acromion[1] + 1.5);
  });
  it('6s19: the front of the shoulder is one broad surface from the pectoral onto the deltoid: along horizontal lines at y 136, 138 and 140 (z 12 to 23, 0.5 cm apart) the front surface never climbs more than 0.5 cm out of a hollow, and the deltoid is not proud of the pectoral by more than 0.5 cm', () => {
    // the front surface: the smallest x inside the body on a line along x (the body faces -x); where the line meets no body (the gap between the arm and the trunk) the surface is taken
    // as 2 cm behind the middle plane, so a slit counts as a deep hollow. Before 6s19: at y 138 the front ran 6.7 (z 14), 6.1, 5.2, 4.7 (z 17), 5.0, 5.3, 5.7, 6.0 (z 21): a groove
    // 1.3 cm deep and a knob (the deltoid's front head) on its outer side; at y 140 it climbed 0.2 cm; at y 136 a slit ran through the body at z 15 (the armpit's gap began 2 cm too high)
    const frontX = (y, z) => { for (let x = -20; x < 12; x += 0.05) if (sd(x, y, z) < 0) return -x; return -2; };
    const report = [];
    for (const y of [136, 138, 140]) {
      const zs = [], f = []; for (let z = 12; z <= 23.0001; z += 0.5) { zs.push(z); f.push(frontX(y, z)); }
      let floor = Infinity, floorZ = 0, rise = 0, riseZ = 0;
      for (let i = 0; i < zs.length; i++) { if (f[i] < floor) { floor = f[i]; floorZ = zs[i]; } if (f[i] - floor > rise) { rise = f[i] - floor; riseZ = floorZ; } }
      const pec = f[zs.indexOf(14)];
      let crest = -Infinity; for (let i = 0; i < zs.length; i++) if (zs[i] >= 17) crest = Math.max(crest, f[i]);
      report.push(`y ${y}: climbs ${rise.toFixed(2)} from z ${riseZ}, deltoid ${(crest - pec).toFixed(2)} in front of the pectoral at z 14`);
      expect(rise, `y ${y}: the front surface climbs ${rise.toFixed(2)} cm out of the hollow at z ${riseZ}`).toBeLessThan(0.5);
      expect(crest - pec, `y ${y}: the deltoid's front is ${(crest - pec).toFixed(2)} cm in front of the pectoral`).toBeLessThan(0.5);
    }
    console.log('front of the shoulder: ' + report.join('; '));
  }, 60000);
});
