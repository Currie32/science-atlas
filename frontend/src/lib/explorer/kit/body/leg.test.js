// Guards leg.js on the whole skin (bodySd): sections, circumferences, gap between the thighs, knee, calf.
import { describe, it, expect, vi } from 'vitest';
import { sd, F, bottomAt, frame } from './testHelpers.js';
import { legSd } from './leg.js';

vi.setConfig({ testTimeout: 60000 });   // (many tests here read the body's field thousands of times, 2 to 14 s each: under a parallel load the slower ones passed the default 5 s, 17, 23 and 24 Dec 2026)

// Step 6s9: the leg is a loft of oval sections with the muscles and the bones, not a tube. The sections are measured on the skin (bodySd) in a horizontal plane, from
// the leg's axis point outward along rays until the first point outside (so the other leg, where the thighs are near each other, is never reached).
describe('the leg: sections, circumferences and surface anatomy', () => {
  const axisZ = y => y > F.kneeHeight ? 7.6 + 0.4 * (y - F.kneeHeight) / (F.trochanterionHeight - F.kneeHeight) : 7.2 + 0.4 * (y - 8.49) / (F.kneeHeight - 8.49);   // the legs' axis (bodyFrame: hip, knee, ankle)
  // the distance from the axis to the skin along the angle a in the plane at height y (a = 0: toward the back (+x), pi/2: outward (+z))
  const ext = (y, a, cx = 0.2) => { const cz = axisZ(y); let lo = 0, hi = 0; while (sd(cx + Math.cos(a) * hi, y, cz + Math.sin(a) * hi) < 0 && hi < 20) { lo = hi; hi += 0.1; } for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (sd(cx + Math.cos(a) * m, y, cz + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
  const perim = (y, n = 180) => { let P = 0, prev = null; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI, r = ext(y, a), p = [Math.cos(a) * r, Math.sin(a) * r]; if (prev) P += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; } return P; };
  const back = (y, dz = 0) => { const cz = axisZ(y) + dz; let x = 0.2; while (sd(x, y, cz) < 0 && x < 20) x += 0.02; return x; };            // the skin behind the axis, at the side offset dz
  const front = (y, dz = 0) => { const cz = axisZ(y) + dz; let x = 0.2; while (sd(x, y, cz) < 0 && x > -20) x -= 0.02; return x; };         // the skin in front
  const levels = { upperThigh: 78, lowerThigh: 52.5 };   // shape: the level of the survey's thigh circumferences, 6.6 cm under the crotch (the legs part at the crotch, about 84.4 cm: step 6s11) and 3.3 cm over the middle of the kneecap. ANSUR II measures the upper thigh at the lowest point of the gluteal furrow, which is here about 83 cm (the bottom of the gluteal mass), so 78 cm is under it, on the thigh alone
  it('the circumferences of the upper thigh, the lower thigh, the calf (its fullest part) and the ankle (its narrowest part) are the surveyed ones (ANSUR II, 1 cm), measured on the skin', () => {
    expect(Math.abs(perim(levels.upperThigh) - F.upperThighCircumference), `upper thigh ${perim(levels.upperThigh)}`).toBeLessThan(1);
    expect(Math.abs(perim(levels.lowerThigh) - F.lowerThighCircumference), `lower thigh ${perim(levels.lowerThigh)}`).toBeLessThan(1);
    let calf = 0, calfY = 0; for (let y = 28; y <= 44; y += 1) { const p = perim(y, 90); if (p > calf) { calf = p; calfY = y; } }
    expect(Math.abs(calf - F.calfCircumference), `calf ${calf} at ${calfY}`).toBeLessThan(1);
    let ankle = 1e9, ankleY = 0; for (let y = 10; y <= 20; y += 1) { const p = perim(y, 90); if (p < ankle) { ankle = p; ankleY = y; } }
    expect(Math.abs(ankle - F.ankleCircumference), `ankle ${ankle} at ${ankleY}`).toBeLessThan(1);
  });
  it('the legs do not touch below 83 cm: there is a gap on the midline at every height from the ankle up, and the inner thigh at 77 cm is off the midline', () => {
    for (let y = 10; y <= 83; y += 1) expect(sd(0.1, y, 0), `a gap between the legs at ${y}`).toBeGreaterThan(0);
    let gap = 0; for (let z = 0; z < 6; z += 0.02) { if (sd(0.2, 77, z) < 0) { gap = z; break; } } expect(gap, 'the inner thigh at 77 cm is off the midline').toBeGreaterThan(0.4);
  });
  it('the gap between the legs closes at the surveyed crotch height (ANSUR II crotchHeight 84.59 cm, 0.5 cm), step 6s11: the lowest point of the skin on the midline between the thighs, and no torso slab hangs lower', () => {
    let low = Infinity;
    for (let x = -12; x <= 12; x += 0.1) { const y = bottomAt(x, 0, 70, 100); if (y < low) low = y; }
    expect(Math.abs(low - F.crotchHeight), `the legs part at ${low}`).toBeLessThan(0.5);
    // the closure is a small arch, not a ledge: the inner thighs leave the midline smoothly, 2 cm and 4 cm under it
    let g2 = 0, g4 = 0;
    for (let z = 0; z < 6; z += 0.02) { if (!g2 && sd(0.2, low - 2, z) < 0) g2 = z; if (!g4 && sd(0.2, low - 4, z) < 0) g4 = z; }
    expect(g2, 'the gap 2 cm under the crotch').toBeGreaterThan(0.3);
    expect(g4, 'the gap 4 cm under the crotch').toBeGreaterThan(0.5);
  });
  it('6s21: the gap between the thighs is a round arch at its top and opens steadily downward: the half width is at least 0.64 cm 1 cm under it and 0.9 cm 2 cm under it, the narrowest width grows with every cm from y 82 to y 60 (no stretch of 4 cm near one width), and it is at least 2.5 cm at y 78 and 2.9 at y 74', () => {
    // the inner surface at (x, y): the first z from the midline outward with the skin inside; the gap's width there is twice that. Before 6s21 the gap was 1.56 (y 82), 1.56, 1.44 (y 80), 1.40, 1.44 (y 78), 1.60, 1.88 (y 76), 2.00,
    // 2.08 (y 74), 2.24, 2.20 (y 72), 2.12 (y 70), 2.16 (y 68), 2.24, 2.36 (y 64), 2.56 (y 62), 2.84 (y 60): two parallel walls from y 83 to y 77 (narrowing from y 82 to y 79) and a stretch of 12 cm between y 74 and y 62 that opened by 0.3 cm
    const inner = (x, y) => { for (let z = 0; z < 12; z += 0.02) if (sd(x, y, z) < 0) return z; return 12; };
    const gap = y => { let g = Infinity; for (let x = -12; x <= 12; x += 0.25) g = Math.min(g, 2 * inner(x, y)); return g; };
    const g = {}; for (let y = 60; y <= 82; y += 1) g[y] = gap(y);
    const list = Object.keys(g).map(Number).sort((a, b) => b - a).map(y => `${y}: ${g[y].toFixed(2)}`).join(', ');
    console.log('6s21 the gap between the thighs (cm), by height: ' + list);
    for (let y = 61; y <= 82; y++) expect(g[y] - g[y - 1], `the gap narrows going down from y ${y} (${g[y].toFixed(2)}) to y ${y - 1} (${g[y - 1].toFixed(2)}): ${list}`).toBeLessThan(0.05);
    for (let y = 64; y <= 82; y++) expect(g[y - 4] - g[y], `the gap opens by only ${(g[y - 4] - g[y]).toFixed(2)} cm in the 4 cm from y ${y} to y ${y - 4}: ${list}`).toBeGreaterThan(0.1);
    expect(g[78], `the gap at y 78 is ${g[78].toFixed(2)}: ${list}`).toBeGreaterThan(2.5);
    expect(g[74], `the gap at y 74 is ${g[74].toFixed(2)}: ${list}`).toBeGreaterThan(2.9);
    expect(g[82], `the gap at y 82 is ${g[82].toFixed(2)}`).toBeLessThan(2.5);   // (a narrow inverted V, not a wide one)
    // the arch: from the lowest point of the roof of the gap (the lowest skin over each x on the midline) down, the half width grows like a circle's. Before 6s21 it was 0.16, 0.28, 0.38, 0.54, 0.68, 0.78 cm at 0.2, 0.4, 0.6, 1.0, 1.5, 2.0 cm
    // under that point: a cusp (and the roof was a ridge along x, 84.20 at x 0 and 84.54 at x -4 and 6, so a pointed peak was seen from the front and a pink bulb above it: the roof of the tunnel)
    const roof = x => { for (let y = 80; y <= 95; y += 0.02) if (sd(x, y, 0) < 0) return y; return 99; };
    let top = Infinity; for (let x = -8; x <= 8; x += 0.5) top = Math.min(top, roof(x));
    const half = h => { let b = Infinity; for (let x = -12; x <= 12; x += 0.25) b = Math.min(b, inner(x, top - h)); return b; };
    const arch = [0.2, 0.4, 0.6, 1, 1.5, 2].map(h => `${h}: ${half(h).toFixed(2)}`).join(', ');
    console.log(`6s21 the roof of the gap is at ${top.toFixed(2)}; half width by depth under it: ${arch}`);
    expect(half(1), `the half width 1 cm under the roof: ${arch}`).toBeGreaterThan(0.64);
    expect(half(2), `the half width 2 cm under the roof: ${arch}`).toBeGreaterThan(0.9);
  });
  it('6s21: the knee has no crease or cut: round it (y 44 to 56) the surface\'s normal turns by under 36 degrees per cm on the inner and back side (from 30 degrees round from the front to the back), and under 62 anywhere (the kneecap\'s and the patellar tendon\'s own edges)', () => {
    // the surface's normal (from the gradient of the skin's field) at points on rays from the leg's axis, every 3 degrees round and 0.5 cm up; the turn is the angle between the normals of two neighbours over the distance between them.
    // a is measured round the axis from the back (0) through the inner side (-90) to the front (+-180). Before 6s21: on the inner back (a -33, y 51.5) 59 degrees per cm: the inner hamstring tendon was a rod 1.8 cm across standing 0.8 cm out
    // and the hollow behind the knee cut into its flank; at the front (a 174, y 46) 103: the strip of the patellar tendon between its two hollows was a ridge 2 cm across with a sharp foot. The inner side alone is the first number.
    const cz = y => y > F.kneeHeight ? 7.6 + 0.4 * (y - F.kneeHeight) / (F.trochanterionHeight - F.kneeHeight) : 7.2 + 0.4 * (y - 8.49) / (F.kneeHeight - 8.49);
    const rad = (y, a) => { const c = cz(y); let lo = 0, hi = 0; while (sd(0.2 + Math.cos(a) * hi, y, c + Math.sin(a) * hi) < 0 && hi < 20) { lo = hi; hi += 0.1; } for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (sd(0.2 + Math.cos(a) * m, y, c + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
    const pt = (y, a) => { const r = rad(y, a), c = cz(y); return [0.2 + Math.cos(a) * r, y, c + Math.sin(a) * r]; };
    const nrm = p => { const e = 0.02, v = [sd(p[0] + e, p[1], p[2]) - sd(p[0] - e, p[1], p[2]), sd(p[0], p[1] + e, p[2]) - sd(p[0], p[1] - e, p[2]), sd(p[0], p[1], p[2] + e) - sd(p[0], p[1], p[2] - e)], l = Math.hypot(...v); return v.map(c => c / l); };
    const ang = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]))) * 180 / Math.PI;
    const deg = Math.PI / 180, da = 3 * deg, dy = 0.5;
    let inner = 0, innerAt = '', all = 0, allAt = '';
    for (let y = 44; y <= 56; y += dy) for (let k = 0; k < 120; k++) {
      const a = -Math.PI + k * da, p = pt(y, a), n = nrm(p), pa = pt(y, a + da), py = pt(y + dy, a);
      const t = Math.max(ang(n, nrm(pa)) / Math.hypot(pa[0] - p[0], pa[2] - p[2]), ang(n, nrm(py)) / Math.hypot(py[0] - p[0], py[1] - p[1], py[2] - p[2]));
      const at = `y ${y}, a ${Math.round(a / deg)}`;
      if (t > all) { all = t; allAt = at; }
      if (a >= -150 * deg && a <= -10 * deg && t > inner) { inner = t; innerAt = at; }
    }
    console.log(`6s21 the knee: the normal turns at most ${inner.toFixed(1)} degrees per cm on the inner and back side (${innerAt}), ${all.toFixed(1)} anywhere (${allAt})`);
    expect(inner, `the normal turns ${inner.toFixed(1)} degrees per cm on the inner side at ${innerAt}`).toBeLessThan(36);
    expect(all, `the normal turns ${all.toFixed(1)} degrees per cm at ${allAt}`).toBeLessThan(62);
  }, 60000);
  it('the thigh is oval, deeper from front to back than across, and flatter on the inside than the outside', () => {
    const y = 68, cz = axisZ(y);
    expect(front(y) < -8 && back(y) > 7.5, 'depth of the thigh at 68 cm').toBe(true);
    const depth = back(y) - front(y), width = ext(y, Math.PI / 2) + ext(y, -Math.PI / 2);
    expect(depth - width, 'depth minus width at 68 cm').toBeGreaterThan(2);
    expect(ext(y, Math.PI / 2) - ext(y, -Math.PI / 2), `the outer half is wider than the inner (centre ${cz})`).toBeGreaterThan(0.5);
  });
  it('the knee: the kneecap stands out in front, the patellar tendon runs down from it with a hollow on each side, the knee is narrower than the thigh above it and wider than the leg just below it, and behind it is hollow (the popliteal fossa)', () => {
    const cap = front(F.kneeHeight + 0.2, 0.3);
    expect(front(44, 0.3) - cap, 'the kneecap stands in front of the tibia below it').toBeGreaterThan(0.8);
    // (6s55: was > 1, which only the two carved hollows beside the tendon reached, and they read as two dark dimples; without them the tendon stands out by the strap itself and the shape of the loft)
    expect(front(45.5, 2.2) - front(45.5, 0.3), 'the patellar tendon stands in front of the leg beside it').toBeGreaterThan(0.35);
    const w = y => ext(y, Math.PI / 2) + ext(y, -Math.PI / 2);
    // (6s52: was w(knee) - w(58) > -0.5, which guarded the old column-like leg; on a lean man the thigh is wider than the knee)
    expect(w(58) - w(F.kneeHeight), 'the knee against the lower thigh').toBeGreaterThan(1);
    expect(w(F.kneeHeight) - w(44), 'the knee against the leg just below it').toBeGreaterThan(0.4);
    expect(back(56) - back(F.kneeHeight - 1.2), 'the hamstrings against the popliteal fossa').toBeGreaterThan(0.3);
    expect(back(38) - back(F.kneeHeight - 1.2), 'the calf against the popliteal fossa').toBeGreaterThan(0.5);
  });
  it('the calf: a belly behind (the gastrocnemius, its inner head the bigger and lower), narrowing into the Achilles tendon, which stands out between two hollows above the heel; the front of the shin is straight', () => {
    expect(back(36) - back(18), 'calf belly against the lower leg').toBeGreaterThan(2.8);
    const y = 15, mid = back(y), side = Math.min(back(y, -2.3), back(y, 2.3));
    expect(mid - side, 'the Achilles tendon against the leg beside it').toBeGreaterThan(0.5);
    expect(Math.min(back(36, -2.4), back(36, 2.6)), 'both heads of the gastrocnemius stand out behind at 36 cm').toBeGreaterThan(6.5);
    expect(Math.abs(front(40) - front(12)), 'the shin runs nearly straight (front edge, 40 cm against 12 cm)').toBeLessThan(2.5);
  });
  // 6s52: the outline from the front (the silhouette: the outermost and innermost skin over the whole depth of the leg, at a height), widths in cm. Before: 13.86 at y 71, 13.27 at 65, 10.82 at the calf (35), 7.4 at the ankle (13),
  // and the girth fell by 1.85 cm in one cm of height at y 17 to 20 (the ends of the soleus ellipsoids). Widths are shape, not sourced.
  const silhouette = y => {
    let lo = Infinity, hi = -Infinity;
    const cz = axisZ(y), inside = (x, z) => sd(x, y, z) < 0;
    for (let x = -12; x <= 12; x += 0.25) {
      let z = 0.02; while (z < cz + 2 && !inside(x, z)) z += 0.25;
      if (inside(x, z)) { let a = z - 0.25, b = z; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (inside(x, m)) b = m; else a = m; } lo = Math.min(lo, b); }
      z = 21; while (z > cz - 2 && !inside(x, z)) z -= 0.25;
      if (inside(x, z)) { let a = z, b = z + 0.25; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (inside(x, m)) a = m; else b = m; } hi = Math.max(hi, a); }
    }
    return hi - lo;
  };
  it('6s52: from the front the thigh is wide and tapers to a narrow knee, the calf swells below it and the leg narrows to a slim ankle', () => {
    const w = {}; for (const y of [71, 65, 50, 44, 35, 26, 13]) w[y] = silhouette(y);
    const list = Object.entries(w).map(([y, v]) => `${y}: ${v.toFixed(2)}`).join(', ');
    console.log('6s52 the leg\'s width from the front (cm), by height: ' + list);
    for (const [y, lo, hi] of [[71, 15.0, 16.0], [65, 14.2, 15.2], [50, 10.9, 11.8], [35, 11.2, 12.0], [13, 6.2, 7.0]]) {
      expect(w[y], `width at ${y}: ${list}`).toBeGreaterThan(lo); expect(w[y], `width at ${y}: ${list}`).toBeLessThan(hi);
    }
    expect(w[65] - w[50], `the thigh against the knee: ${list}`).toBeGreaterThan(2.5);
    expect(w[35] - w[44], `the calf against the leg above it: ${list}`).toBeGreaterThan(0.6);
    expect(w[35] - w[26], `the calf against the leg below it: ${list}`).toBeGreaterThan(1.8);
  });
  it('6s52: one taper from the calf to the ankle: the girth never rises going down from y 30 to 14 and never falls by more than 1.35 cm in any cm of height', () => {
    const P = []; for (let y = 30; y >= 14; y -= 1) P.push([y, perim(y, 120)]);
    const list = P.map(([y, p]) => `${y}: ${p.toFixed(2)}`).join(', ');
    console.log('6s52 the girth from y 30 to 14 (cm): ' + list);
    for (let i = 1; i < P.length; i++) {
      const fall = P[i - 1][1] - P[i][1];
      expect(fall, `the girth rises going down at y ${P[i][0]}: ${list}`).toBeGreaterThan(-0.02);
      expect(fall, `the girth falls ${fall.toFixed(2)} cm between y ${P[i - 1][0]} and ${P[i][0]}: ${list}`).toBeLessThan(1.35);
    }
  });
  // 6s55: the lower thigh hung over the kneecap (the four front muscles ended over the joint). Before, at y 53 to 47 the front stepped back 1.60 (z 7.6, the kneecap), 3.14 (z 5, inner) and 3.83 (z 10.5, outer),
  // and beside the patellar tendon at y 46 (z 5 and 10.8) the skin lay at -3.32 and -2.51, two hollows.
  it('6s55: the front of the knee: from y 53 to 47 the skin steps back by under 0.6 at the kneecap and under 1.8 at its inner and outer sides; the kneecap is in front of both sides; the hollows beside the tendon are shallow', () => {
    const frontAt = (y, z) => { let x = 0.2; while (sd(x, y, z) < 0 && x > -20) x -= 0.02; return x; };
    const steps = {}; for (const [n, z] of [['kneecap', 7.6], ['inner', 5], ['outer', 10.5]]) steps[n] = frontAt(47, z) - frontAt(53, z);
    const list = Object.entries(steps).map(([n, v]) => `${n}: ${v.toFixed(2)}`).join(', ');
    console.log('6s55 the step back from y 53 to 47 (cm): ' + list);
    expect(steps.kneecap, list).toBeLessThan(0.6);
    expect(steps.inner, list).toBeLessThan(1.8);
    expect(steps.outer, list).toBeLessThan(1.8);
    const cap = frontAt(49.6, 7.6), inner = frontAt(49.6, 5), outer = frontAt(49.6, 10.5);
    expect(inner - cap, `the kneecap ${cap.toFixed(2)} against the inner side ${inner.toFixed(2)}`).toBeGreaterThan(0.3);
    expect(outer - cap, `the kneecap ${cap.toFixed(2)} against the outer side ${outer.toFixed(2)}`).toBeGreaterThan(0.3);
    const beside = [frontAt(46, 5), frontAt(46, 10.8)];
    expect(Math.max(...beside), `beside the patellar tendon at y 46: ${beside.map(v => v.toFixed(2))}`).toBeLessThan(-3.6);
  });
  it('6s54: the leg\'s field has no step where a muscle\'s or a hollow\'s window ends (near the skin, across every half centimetre of height, it changes by under 0.002 cm in 0.0002; before: 0.076 at y 86 under the rectus femoris, a bright line at the groin)', () => {
    const s = frame.scale; let worst = 0, at = '';
    for (let Y = 8; Y <= 95; Y += 0.5) for (let x = -12; x <= 12; x += 1) for (let z = 1; z <= 17; z += 1) {
      const d = legSd(x, Y * s, z, s); if (Math.abs(d) > 0.8) continue;
      const j = Math.abs(legSd(x, (Y + 1e-4) * s, z, s) - legSd(x, (Y - 1e-4) * s, z, s));
      if (j > worst) { worst = j; at = `x ${x} y ${Y} z ${z}`; }
    }
    console.log(`6s54: the largest step of the leg's field ${worst.toFixed(5)} ${at}`);
    expect(worst, at).toBeLessThan(0.002);
  }, 120000);
});
