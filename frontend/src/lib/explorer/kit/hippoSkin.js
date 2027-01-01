// The outer surface of the hippocampal solid (step hr-4): where its swellings, teeth and warts are, and what its skin looks like.
// Everything here lives on the surface's own two coordinates, in units of 1.2 mm: `a` along the long axis from the front of the head,
// and `b` round the outline of the section (hippoSection.js), from where the ventricle side starts at the lower outer corner, over the
// top to the inner side (the fimbria lies at about b = 15.7), down into the sulcus (the dentate gyrus, b 21 to 23), and back along the
// pial side of the subiculum and the parahippocampal gyrus. kit/hippoOrgan.js reads the shapes; paintSkin() the colours. Pure.
import { makeNoise3 } from './noise.js';
import { createRng } from '../rng.js';
import { OUTLINE, OUTLINE_ARC } from './hippoSection.js';

export const LENGTH = 35.5;        // organ length along its curved axis, units: 42.6 mm (4 to 5 cm in people, patra-2018)
export const S_CUT = 0.52;         // where the slice is, as a fraction of the length (the body, behind the head)
export const A_CUT = S_CUT * LENGTH;

// the arc length from the first outline point to each point, and all the way round
export const ARC_B = (() => {
  const out = [0];
  for (let i = 1; i < OUTLINE.length; i++) out.push(out[i - 1] + Math.hypot(OUTLINE[i][0] - OUTLINE[i - 1][0], OUTLINE[i][1] - OUTLINE[i - 1][1]));
  return out;
})();
export const B_TOTAL = ARC_B[ARC_B.length - 1] + Math.hypot(OUTLINE[0][0] - OUTLINE[OUTLINE.length - 1][0], OUTLINE[0][1] - OUTLINE[OUTLINE.length - 1][1]);
const firstB = arc => ARC_B[OUTLINE_ARC.indexOf(arc)];
const B_DG = firstB('dg'), B_SUB = firstB('sub'), B_PH = firstB('ph');

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

const noise = makeNoise3(57);

// ---------- the size of the section along the organ ----------
// factor on the outline at s (fraction of the length): a big rounded head, the body, a thin tail that thins out to a rounded end
export function radiusAt(s) {
  let f = 1;
  f += 0.32 * smooth(0.02, 0.12, 0.34 - s) * smooth(0.0, 0.1, s);     // head: wider
  f -= 0.42 * smooth(0.62, 0.95, s) + 0.09 * smooth(0.86, 1.0, s);    // tail: narrower, and thinner again at its end under the fimbria
  const eh = 0.15, et = 0.11;                                          // rounded ends
  if (s < eh) f *= Math.sqrt(Math.max(0, 1 - ((eh - s) / eh) ** 2));
  if (s > 1 - et) f *= Math.sqrt(Math.max(0, 1 - ((s - (1 - et)) / et) ** 2));
  return Math.max(0, f);
}

// ---------- the digitations of the head (the toes of the pes hippocampi) ----------
// Three swellings of uneven size side by side on the ventricle side of the head, running forwards and a little inwards, parted by
// two shallow sulci: adults have one to three digitations (piccirilli-2026, the adult classes) or three or four (patra-2018).
const SWELLS = [[6.6, 1.5, 0.75], [10.3, 1.6, 1.2], [13.9, 1.4, 0.85]];   // [b, half width, height]
const GROOVES = [[8.5, 0.75, 1.05], [12.15, 0.66, 0.85], [4.4, 0.85, 0.4]];   // [b, half width, depth]; the last parts the outer swelling from the side
const headWeight = a => smooth(14.6, 8.5, a);
// the sulci drift towards the inner side as they run forwards, and wander
const drift = (a, b) => b - 0.2 * (7.5 - a) - 0.55 * noise(a * 0.33, 3.1, 0.7) - 0.18 * noise(a * 1.1, b * 0.35, 4);
export function digitations(a, b) {
  const hw = headWeight(a);
  if (hw <= 0) return { d: 0, groove: 0 };
  const q = drift(a, b);
  let d = 0, groove = 0;
  for (const [c, w, h] of SWELLS) d += h * bell(q, c, w);
  for (const [c, w, h] of GROOVES) { const g = bell(q, c, w); d -= h * g; groove = Math.max(groove, g * Math.min(1, h * 1.6)); }
  // the sulci and swellings have faded out 4 mm before the front pole (3.3 units), which is one rounded dome: run into it, they
  // would meet in a star of creases
  const round = smooth(3.4, 8, a);
  return { d: d * hw * round, groove: groove * hw * round };
}

// ---------- the uncus ----------
// the front of the head turns towards the midline and hooks back: how much of the way out (towards +x of the section) and back
export function uncus(a, b) {
  const k = bell(a, 6, 3) * bell(b, 17, 3.6) * smooth(1.2, 4.5, a);
  return { out: 1.3 * k, back: 0.9 * k };
}

// ---------- the teeth of the dentate gyrus (margo denticulatus) ----------
// The free edge of the dentate gyrus below the fimbria is a row of little rounded teeth, 1.7 to 4 mm wide (mean 2.4) where it is
// well developed, parted by small vessels, largest in the middle and fading to both ends (haladaj-2019). Seen from the inner side.
export const TEETH = (() => {
  const rng = createRng('dentes'), list = [];
  for (let a = 9.5; a < 31.5;) {
    const w = rng.range(1.35, 2.5), h = rng.range(0.7, 1.25);
    list.push({ a0: a, a1: a + w, h });
    a += w;
  }
  return list;
})();
const toothEnvelope = a => smooth(9.5, 13.5, a) * smooth(31.5, 25, a) * (0.72 + 0.4 * bell(a, 20, 6));
// round the outline the margin takes the inner face below the fimbria, down to the sulcus
export const MARGIN_B = [17.55, 21.9];
export function teeth(a, b) {
  const [b0, b1] = MARGIN_B;
  if (b < b0 - 1 || b > b1 + 0.8 || a < 9.5 || a > 31.5) return { d: 0, window: 0, crest: 0 };
  const q = a + 0.22 * (b - 19.6) + 0.14 * noise(a * 1.3, b * 1.1, 9);
  const t = TEETH.find(x => q >= x.a0 && q < x.a1) || TEETH[TEETH.length - 1];
  const u = clamp01((q - t.a0) / (t.a1 - t.a0)), across = clamp01((b - b0) / (b1 - b0));
  // a rounded bead: domed along the organ and across the margin, a narrow furrow between two beads
  const dome = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)), round = Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2));
  const env = toothEnvelope(a), inside = smooth(b0 - 0.3, b0 + 0.3, b) * smooth(b1 + 0.4, b1 - 0.2, b);
  // the furrow between the fimbria's side and the margin
  const sulcus = 0.14 * bell(b, b0 - 0.1, 0.55) * smooth(0.05, 0.4, env);
  // the furrows' ends are not ruled: the margin comes and goes with the teeth
  return { d: env * inside * (0.66 * t.h * dome * round - 0.24 + 0.1 * round) - sulcus, window: inside * smooth(0.0, 0.8, env), crest: dome * round * t.h };
}

// ---------- the warts of the entorhinal cortex ----------
// The front half of the entorhinal cortex has a bumpy surface, seen with the naked eye: the verrucae hippocampi (insausti-2017).
export function warts(a, b) {
  const w = smooth(18, 9, a) * smooth(2.4, 4.4, a) * smooth(B_PH - 0.3, B_PH + 2, b) * smooth(B_TOTAL - 0.5, B_TOTAL - 4, b);
  if (w <= 0) return { d: 0, top: 0 };
  const n = noise.fbm(a * 0.95, b * 0.95, 5.5, 2), top = smooth(0.02, 0.45, n);
  return { d: w * (0.22 * top - 0.03), top: w * top };
}

// ---------- the colours ----------
// linear RGB of the base tones (the brain and body levels use them as vertex colours; the hippocampus's own picture is painted in them)
const TONE = {
  alveus: [0.84, 0.77, 0.65],   // the thick white sheet: cream
  grey: [0.56, 0.385, 0.36],    // grey matter, fresh: pinkish grey (also where the white sheet is thin)
  dentate: [0.50, 0.345, 0.32],
  pia: [0.62, 0.45, 0.39],      // the pial surface of the subiculum and the gyrus
};
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
// the fibres of the alveus run obliquely to the fimbria and on backwards, from both sides of it: `field(da, db)` is taken in each
// of the two directions and the two are blended across a band, so that no line shows where they meet
const towardsFimbria = (b, field) => {
  const inner = smooth(14.6, 17, b) * smooth(37, 34.6, b);
  return (inner < 1 ? (1 - inner) * field(0.5, 0.866) : 0) + (inner > 0 ? inner * field(0.5, -0.866) : 0);
};
// the streaks of the fibre bundles at a point: -1 to 1, long along the fibres
function streaks(a, b) {
  return towardsFimbria(b, (da, db) => {
    const along = a * da + b * db, across = a * db - b * da + 0.5 * noise(a * 0.3, b * 0.3, 2);
    return 0.62 * noise(along * 0.22, across * 2.6, 1.5) + 0.38 * noise(along * 0.55, across * 7.5, 8.5);
  });
}
// how thick the white sheet is at a point: thickest where the fibres gather into the fimbria, thin on the outer side and in patches
function sheet(a, b) {
  const patches = towardsFimbria(b, (da, db) => noise.fbm((a * da + b * db) * 0.13, (a * db - b * da) * 0.55, 3.3, 3));
  return clamp01(0.7 + 0.34 * bell(b, 15.7, 4.2) - 0.3 * smooth(7.5, 2.5, b) * smooth(2, 8, a) + 0.38 * patches - 0.2 * digitations(a, b).groove);
}
// the tone at a point of the (a, b) surface, before the ends and the join round the outline are smoothed over
function rawTone(a, bb) {
  const white = mix(TONE.grey, TONE.alveus, 0.2 + 0.8 * sheet(a, bb));
  const st = streaks(a, bb);
  let c = white.map(v => v * (1 + 0.17 * st));
  // the margin of the white sheet against the dentate gyrus, the dentate gyrus, the pial side
  const t = teeth(a, bb);
  // (at the front the sulcus is closed: nothing of the dentate gyrus or its shade shows there)
  const open = smooth(5, 10.5, a);
  const toDg = open * smooth(B_DG - 0.5, B_DG + 0.3, bb) * smooth(B_SUB + 0.3, B_SUB - 0.3, bb);
  const dg = TONE.dentate.map(v => v * (0.45 + 0.75 * Math.min(1, t.crest)) * (1 + 0.14 * noise(a * 2.6, bb * 2.6, 3)));
  c = mix(c, dg, Math.max(toDg * 0.8, t.window));
  // the toes of the head: a shade in the sulci between them
  const g = digitations(a, bb).groove;
  c = c.map(v => v * (1 - 0.14 * g));
  const w = warts(a, bb);
  const pia = TONE.pia.map(v => v * (1 + 0.1 * noise.fbm(a * 0.55, bb * 0.55, 7, 3) + 0.06 * noise(a * 3.1, bb * 3.1, 2) + 0.13 * w.top));
  // the pial side begins at the fissure and ends in the soft groove beside the gyrus, where the ventricle side starts again
  // (that edge wanders, and widely over the rounded front end, where no ruled line may run)
  const edge = bb + (0.6 + 1.8 * smooth(9, 2, a)) * noise.fbm(a * 0.6, bb * 0.3, 6.2, 3);
  const front = smooth(10, 3, a), inner = bb + 3 * front * noise.fbm(a * 0.6, bb * 0.3, 1.9, 3);
  const toPia = smooth(B_SUB - 0.3 - 3 * front, B_SUB + 0.3 + 2 * front, inner) * smooth(B_TOTAL + 0.9 + 2 * front, B_TOTAL - 1.8 - 2 * front, edge);
  c = mix(c, pia, toPia);
  // deep in the mouth of the sulcus less light arrives
  const deep = bell(bb, B_SUB, 1.0);
  return c.map(v => clamp01(v * (1 - 0.28 * deep * open)));
}

// The base colour (no vessels) at a point, linear RGB. Two places of the (a, b) surface are not places of the organ and must not show:
// the join round the outline (b = 0 and b = B_TOTAL are one line: the two sides are faded into each other), and the two ends,
// where every b meets in one point (a fan of streaks and colours showed there): the tone turns into one soft mottled tone whose
// noise is laid on a round chart about the tip.
const WRAP = 2.4;
export function skinTone(a, b) {
  const bb = ((b % B_TOTAL) + B_TOTAL) % B_TOTAL;
  let c = rawTone(a, bb);
  const near = Math.min(bb, B_TOTAL - bb);
  if (near < WRAP) {
    const t = 0.5 * (1 - near / WRAP), other = rawTone(a, bb < WRAP ? bb + B_TOTAL : bb - B_TOTAL);
    c = mix(c, other, t);
  }
  const head = smooth(6.5, 1.2, a), tail = smooth(LENGTH - 9, LENGTH - 2, a), w = Math.max(head, tail);
  if (w > 0) {
    const d = head >= tail ? a : LENGTH - a, t = bb / B_TOTAL * Math.PI * 2;
    const x = d * Math.cos(t), y = d * Math.sin(t), m = 0.07 * noise.fbm(x * 0.8, y * 0.8, head >= tail ? 2.2 : 9.4, 3);
    let end = mix(TONE.grey, TONE.alveus, head >= tail ? 0.62 : 0.72);
    // the tail's end is not one ball of cream: the gyrus's grey-pink pia runs round its lower side (b about 34 on the chart
    // about the tip) and goes over softly into the white sheet above
    if (tail > head) end = mix(end, TONE.pia, smooth(-1.9, 1.9, x * 0.17 - y * 0.985 + 0.6 * noise(x * 0.5, y * 0.5, 4)));
    end = end.map(v => v * (1 + m + 0.05 * noise(x * 3.1, y * 3.1, 2)));
    c = mix(c, end, w);
  }
  return c;
}

// ---------- the vessels ----------
// Trees, each line a list of [a, b, half width in units, (how much of it shows)] with its parent (null for a trunk) and the point of
// the parent it leaves from.
//  - Veins on the alveus (the ventricle's side): a vein that wanders in the groove between the fimbria and the dentate gyrus, half
//    hidden there, which about a dozen trunks join at a slant, mostly in pairs and at uneven distances, forking two to four times
//    (the layout: Rosenblum 2023 citing Duvernoy; widths 0.05 to 0.2 mm). Two of them follow the sulci of the head.
//  - Arteries: pial trunks come out of the groove at the gyrus's outer edge (the collateral sulcus) and cross its pial side; three
//    of them go on up into the fissure (the hippocampal arteries, Spallazzi 2019: 0.5 mm, 0.2 to 0.8), which runs along it both ways
//    and gives the small straight arteries between the teeth of the dentate gyrus. Their side branches are 0.15 mm and less.
// The widths at a fork follow Murray's rule (the cubes add up). How far apart the trees stand has no source: our estimate.
export const MM_PER_UNIT = 1.2;
const END_W = 0.04 / 2 / MM_PER_UNIT;   // the thinnest branch, 0.04 mm wide
export const GROOVE_B = 17.4;           // the groove beside the fimbria
export const FISSURE_B = 22.4;          // the floor of the mouth of the sulcus, below the teeth
export const FEEDER_A = [9.6, 19.9, 27.4];   // front (head, uncus), middle and back (body, tail)
export const OUTER_B = B_TOTAL + 3.3;   // the groove at the gyrus's outer edge, counted on past the join round the outline
const SIDE_W = 0.15 / 2 / MM_PER_UNIT;  // the widest side branch of an artery
const metric = a => Math.max(0.2, radiusAt(Math.min(1, Math.max(0, a / LENGTH))));   // how much of a unit of b is a unit on the surface at a

// the sulcus of the head that a vein follows: the b whose drift lands on the groove
const sulcusB = (a, c) => { let b = c; for (let k = 0; k < 4; k++) b += c - drift(a, b); return b + 0.18 * noise(a * 1.7, c, 1); };

// distance between two segments on the surface (b scaled to units there); 0 when they cross
export function segmentGap(p0, p1, q0, q1) {
  const f = metric((p0[0] + p1[0]) / 2);
  const ax = p0[0], ay = p0[1] * f, bx = p1[0], by = p1[1] * f, cx = q0[0], cy = q0[1] * f, dx = q1[0], dy = q1[1] * f;
  const side = (ox, oy, px, py, x, y) => (px - ox) * (y - oy) - (py - oy) * (x - ox);
  if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return 0;
  const point = (px, py, x0, y0, x1, y1) => {
    const ux = x1 - x0, uy = y1 - y0, t = clamp01(((px - x0) * ux + (py - y0) * uy) / (ux * ux + uy * uy || 1));
    return Math.hypot(px - x0 - ux * t, py - y0 - uy * t);
  };
  return Math.min(point(ax, ay, cx, cy, dx, dy), point(bx, by, cx, cy, dx, dy), point(cx, cy, ax, ay, bx, by), point(dx, dy, ax, ay, bx, by));
}

export function vesselLines() {
  const rng = createRng('hippo-vessels'), lines = [];
  const VEIN = [124, 60, 88], ARTERY = [156, 84, 84], DEEP = [112, 36, 40];
  const add = (kind, pts, parent, at, extra) => { lines.push({ kind, pts, parent, at, ...extra }); return lines.length - 1; };
  // is a step of a growing line clear of every other line of its kind? (`from` is where it left its parent)
  const clear = (kind, p, q, w, self, parent, from) => {
    const f = metric(p[0]);
    for (let n = 0; n < lines.length; n++) {
      const l = lines[n];
      if (l.kind !== kind) continue;
      for (let k = 0; k + 1 < l.pts.length; k++) {
        const r0 = l.pts[k], r1 = l.pts[k + 1];
        if (Math.abs(r0[0] - p[0]) > 2 && Math.abs(r1[0] - p[0]) > 2) continue;
        if (n === self && k >= l.pts.length - 4) continue;
        const near = (n === parent || n === self) && Math.hypot(r0[0] - from[0], (r0[1] - from[1]) * f) < (n === parent && kind === 'vein' && l.role === 'collector' ? 2.4 : 0.9);
        const gap = segmentGap(p, q, r0, r1);
        if (near) { if (gap === 0 && !(p[0] === from[0] && p[1] === from[1])) return false; continue; }   // only the first step touches it
        if (gap < w + r0[2] + 0.16) return false;
      }
    }
    return true;
  };
  // a wandering line from (a, b), heading `ang` on the surface, drawn back towards `home`, about `len` units long; it turns aside
  // from its neighbours and stops where it cannot, or where `inside` says the surface it belongs to ends
  const grow = (kind, a, b, ang, home, len, w, parent, at, inside, extra) => {
    const from = [a, b], n = add(kind, [[a, b, w]], parent, at, extra), h = 0.28;
    let turn = 0;
    for (let i = 0; i < len / h; i++) {
      turn = turn * 0.6 + rng.range(-0.2, 0.2);
      ang += turn + (home - ang) * Math.min(0.14, 0.015 + i * (parent === 0 ? 0.012 : 0.06));   // (a tributary keeps its slant a while)
      let ok = null;
      for (const c of [0, 0.35, -0.35, 0.7, -0.7]) {
        const q = [a + Math.cos(ang + c) * h, b + Math.sin(ang + c) * h / metric(a), w];
        if (inside(q[0], q[1]) && clear(kind, [a, b, w], q, w, n, parent, from)) { ok = q; ang += c; break; }
      }
      if (!ok) break;
      lines[n].pts.push(ok); [a, b] = ok;
    }
    return n;
  };
  // give line n up to `count` side branches; each takes `k` of the width there, and the line keeps the rest (Murray)
  const fork = (n, count, { first, gap, lenOf, angle, inside, level, allow, keepEnd = 7, maxW = 1 }) => {
    const l = lines[n], f = () => metric(l.pts[0][0]);
    let next = first, run = 0, made = 0, sideSign = rng.next() < 0.5 ? 1 : -1;
    const kids = [];
    for (let i = 1; i < l.pts.length - keepEnd && made < count; i++) {
      run += Math.hypot(l.pts[i][0] - l.pts[i - 1][0], (l.pts[i][1] - l.pts[i - 1][1]) * f());
      if (run < next || (allow && !allow(l.pts[i]))) continue;
      const w = l.pts[i][2], k = Math.min(rng.range(0.56, 0.72), maxW * rng.range(0.75, 1) / w);
      if (w * k < END_W * 1.15) break;
      const dir = Math.atan2((l.pts[i + 1][1] - l.pts[i - 1][1]) * metric(l.pts[i][0]), l.pts[i + 1][0] - l.pts[i - 1][0]);
      sideSign = rng.next() < 0.8 ? -sideSign : sideSign;
      const ang = dir + sideSign * rng.range(angle[0], angle[1]);
      const m = grow(l.kind, l.pts[i][0], l.pts[i][1], ang, dir + sideSign * 0.45, lenOf(), w * k, n, i, inside, { colour: l.colour, alpha: l.alpha * 0.92, level });
      if (lines[m].pts.length < 5 && !(l.kind === 'artery' && lines[m].pts.length > 3)) { lines.pop(); continue; }
      const keep = Math.cbrt(1 - k ** 3);
      for (let j = i + 1; j < l.pts.length; j++) l.pts[j][2] *= keep;
      kids.push(m); made++;
      next = run + rng.range(gap[0], gap[1]);
    }
    return kids;
  };

  // ----- veins on the alveus -----
  const inAlveus = (a, b) => a > 1.8 && a < LENGTH - 2.6 && b > 3.6 && b < GROOVE_B - 0.25;
  // where the trunks join: the two that take the head's sulci, then mostly in pairs, at uneven steps back along the body and the tail
  const starts = [11.7, 14.3];
  for (let a = 16.2; a < 31.2;) {
    starts.push(a);
    if (rng.next() < 0.75) { const b = a + rng.range(0.9, 1.15); if (b < 31.2) starts.push(b); a = b + rng.range(2.1, 3.6); }
    else a += rng.range(1.6, 2.6);
  }
  const widths = starts.map(() => rng.range(0.1, 0.2) / 2 / MM_PER_UNIT);
  widths[0] = 0.19 / 2 / MM_PER_UNIT; widths[1] = 0.18 / 2 / MM_PER_UNIT;
  // the collecting vein: it wanders in and out of the groove under the fimbria's edge, its width changing, at most 0.5 mm
  const grooveB = a => GROOVE_B - 0.4 + 0.62 * noise(a * 0.4, 2.2, 7) + 0.16 * noise(a * 1.3, 4.1, 1);
  const grooveW = a => Math.min(0.5 / 2 / MM_PER_UNIT, Math.cbrt(0.05 ** 3 + starts.reduce((s, x, i) => s + (x >= a - 0.01 ? widths[i] ** 3 : 0), 0)) * (1.15 + 0.38 * noise(a * 0.85, 6.4, 3)));
  const groovePts = [];
  const stops = [...new Set([...starts, ...Array.from({ length: 82 }, (_, i) => 7.6 + i * 0.3)])].filter(a => a <= 31.8).sort((p, q) => p - q);
  for (const a of stops) groovePts.push([a, grooveB(a), grooveW(a), 1 - 0.7 * smooth(-0.05, 0.4, noise(a * 0.5, 9.3, 5))]);
  const groove = add('vein', groovePts, null, null, { colour: VEIN, alpha: 0.62, role: 'collector' });
  let twin = null;   // (the first of a pair: the second slants and turns off a little further back, so that the two part)
  const trunks = starts.map((a, t) => {
    const at = groovePts.findIndex(p => p[0] === a), w = Math.min(widths[t], groovePts[at][2]), b = groovePts[at][1];
    if (t < 2) {
      // over to its sulcus and forwards along it
      const c = GROOVES[t === 0 ? 1 : 0][0], turnAt = a - (t === 0 ? 2.1 : 3.2), pts = [[a, b, w]];
      const to = sulcusB(turnAt, c);
      for (let i = 1; i <= 18; i++) { const u = i / 18, e = u * u * (3 - 2 * u); pts.push([a + (turnAt - a) * u, b + (to - b) * Math.sin(u * Math.PI / 2) + 0.3 * noise(u * 5, t, 3) * e * (1 - e) * 3, w]); }
      pts[pts.length - 1] = [turnAt, to, w];
      for (let x = turnAt - 0.28; x > 4.4; x -= 0.28) pts.push([x, sulcusB(x, c), w]);
      return add('vein', pts, groove, at, { colour: VEIN, alpha: 0.72, role: 'trunk', level: 0 });
    }
    // it joins at a slant (the blood runs forwards) and turns out over the white sheet, each its own way
    const paired = twin && a - twin.a < 1.3, len = rng.range(8.5, 16);
    const heading = paired ? twin.heading + rng.range(0.22, 0.4) : -Math.PI / 2 + rng.range(-0.3, 0.2), slant = paired ? twin.slant + rng.range(0.05, 0.15) : -Math.PI / 2 + rng.range(0.65, 0.95);
    twin = paired ? null : { a, heading, slant };
    return grow('vein', a, b, slant, heading, len, w, groove, at, inAlveus, { colour: VEIN, alpha: rng.range(0.6, 0.74), role: 'trunk', level: 0 });
  });
  // the forks, the trunks first, so that the thicker branches take the room
  const outOfGroove = p => p[1] < 15.4;   // (above that the fimbria lies over them)
  let branches = [];
  for (const n of trunks) branches.push(...fork(n, n === trunks[0] || n === trunks[1] ? 4 : 2 + Math.floor(rng.next() * 3), { first: rng.range(2.2, 3.4), gap: [1.3, 3.2], lenOf: () => rng.range(2.2, 6.5), angle: [0.6, 1.15], inside: inAlveus, level: 1, allow: outOfGroove }));
  for (let level = 2; level <= 3; level++) {
    const more = [];
    for (const n of branches) more.push(...fork(n, level === 2 ? 3 : 2, { first: rng.range(0.4, 1.1), gap: [0.6, 1.5], lenOf: () => rng.range(1.2, 3.4) / (level - 1), angle: [0.6, 1.2], inside: inAlveus, level, allow: outOfGroove, keepEnd: 3 }));
    branches = more;
  }

  // ----- arteries: the pial trees, three of them feeding the fissure -----
  const inPia = (a, b) => a > 2.6 && a < LENGTH - 3 && b > 23.6 && b < OUTER_B + 0.5;
  const along = (w, p, q, bend, seed) => {   // a wandering path from p to q
    const n = Math.max(6, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.28));
    return Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n, s = Math.sin(u * Math.PI);
      return [p[0] + (q[0] - p[0]) * u + bend * s + (0.6 * noise(u * 5, seed, 3) + 0.22 * noise(u * 17, seed, 5)) * Math.min(1, 3 * s), p[1] + (q[1] - p[1]) * u + 0.18 * noise(u * 7, seed, 9) * s, w];
    });
  };
  const feeders = FEEDER_A.map((a, k) => {
    const pts = along(rng.range(0.41, 0.48) / 2 / MM_PER_UNIT, [a + rng.range(1.8, 3.2), OUTER_B - rng.range(0, 0.6)], [a, FISSURE_B], rng.range(1.2, 2.4) * (k === 1 ? -1 : 1), k);
    return add('artery', pts, null, null, { colour: ARTERY, alpha: 0.6, role: 'feeder', level: 0 });
  });
  const pial = [];
  for (const a of [4.4, 8, 14.6, 17.6, 24.6, 28.2, 32.2]) {
    const w = rng.range(0.29, 0.4) / 2 / MM_PER_UNIT;
    pial.push(grow('artery', a + rng.range(-0.5, 0.5), OUTER_B - rng.range(0, 0.8), -Math.PI / 2 + rng.range(-0.9, 0.9), -Math.PI / 2 + rng.range(-0.6, 0.6), rng.range(11, 21), w, null, null, inPia, { colour: ARTERY, alpha: rng.range(0.52, 0.58), role: 'pial', level: 0 }));
  }
  // the longitudinal artery: from each feeder's end both ways along the fissure, meeting its neighbour halfway (an anastomosis)
  const halves = [];
  const meet = [7.4, (FEEDER_A[0] + FEEDER_A[1]) / 2, (FEEDER_A[1] + FEEDER_A[2]) / 2, 30.6];
  const fissureB = a => FISSURE_B + 0.26 * noise(a * 0.7, 1, 2) * smooth(0, 1, Math.min(...FEEDER_A.map(x => Math.abs(a - x))));
  FEEDER_A.forEach((a, k) => {
    const end = lines[feeders[k]].pts.length - 1, wide = lines[feeders[k]].pts[end][2] / Math.cbrt(2);
    for (const way of [-1, 1]) {
      const to = meet[k + (way > 0 ? 1 : 0)], n = Math.round(Math.abs(to - a) / 0.35), outer = to === meet[0] || to === meet[3];
      const pts = Array.from({ length: n + 1 }, (_, i) => {
        const u = i / n, x = a + (to - a) * u;
        const w = wide + ((outer ? END_W * 1.6 : 0.095) - wide) * (outer ? u * u : u);
        return [x, i === 0 ? lines[feeders[k]].pts[end][1] : fissureB(x), w];
      });
      halves.push(add('artery', pts, feeders[k], end, { colour: DEEP, alpha: 0.9, role: 'fissure', level: 1 }));
    }
  });
  // the small straight arteries that leave it, up each groove between two teeth
  TEETH.forEach((t, i) => {
    if (toothEnvelope(t.a0) < 0.12 || t.a0 < meet[0] + 0.4 || t.a0 > meet[3] - 0.4) return;
    const end = MARGIN_B[0] + 1.6 + 1.1 * Math.abs(noise(i * 1.7, 2, 3));
    // the groove at height b
    const grooveA = b => t.a0 - 0.22 * (b - 19.6) + 0.14 * noise(t.a0 * 3, b * 2.2, 6);
    let best = null;
    for (const n of halves) lines[n].pts.forEach((p, j) => { const d = Math.abs(p[0] - grooveA(p[1])); if (!best || d < best.d) best = { n, j, d }; });
    const p = lines[best.n].pts[best.j], w = Math.min(0.046, p[2] * 0.6) * rng.range(0.8, 1);
    const pts = [[p[0], p[1], w]];
    for (let k = 1; k <= 8; k++) { const u = k / 8, b = p[1] + (end - p[1]) * u; pts.push([p[0] + (grooveA(b) - p[0]) * Math.min(1, u * 2.5), b, w * (1 - 0.45 * u)]); }
    add('artery', pts, best.n, best.j, { colour: DEEP, alpha: 0.8, role: 'twig', level: 2 });
  });
  // the branches over the pia, fine ones, and theirs
  const outOfSulcus = p => p[1] > 24.6 && p[1] < OUTER_B - 1.6;
  let sprigs = [];
  for (const n of [...feeders, ...pial]) sprigs.push(...fork(n, 8, { first: rng.range(1.6, 2.8), gap: [0.8, 2], lenOf: () => rng.range(2.5, 7), angle: [0.6, 1.15], inside: inPia, level: 1, allow: outOfSulcus, keepEnd: 4, maxW: SIDE_W }));
  for (let level = 2; level <= 3; level++) {
    const more = [];
    for (const n of sprigs) more.push(...fork(n, level === 2 ? 4 : 2, { first: rng.range(0.5, 1.1), gap: [0.6, 1.4], lenOf: () => rng.range(1.4, 4) / (level - 1), angle: [0.6, 1.2], inside: inPia, level, allow: outOfSulcus, keepEnd: 3 }));
    sprigs = more;
  }

  // the feeders have lost width to their branches since: the fissure's halves take what is left (the cubes add up at the junction)
  for (const n of halves) {
    const l = lines[n], left = lines[l.parent].pts[l.at][2] / Math.cbrt(2), f = left / l.pts[0][2];
    l.pts.forEach((p, i) => { p[2] *= f + (1 - f) * i / (l.pts.length - 1); });
  }
  // every free end thins to the finest branch (the fissure's halves meet each other, and the feeders end in them)
  lines.forEach(l => {
    if (l.role === 'collector') { for (let k = 0; k < 4; k++) l.pts[k][2] *= 0.45 + 0.13 * k; return; }
    if (l.role === 'feeder' || l.role === 'fissure' || l.role === 'twig') return;
    const m = l.pts.length, last = Math.max(0, ...lines.filter(c => c.parent === lines.indexOf(l)).map(c => c.at));
    const run = Math.min(l.role === 'pial' ? 14 : 6, m - 1 - last);   // (not past the last branch, which must not be wider than what carries it)
    for (let k = 0; k < run; k++) { const p = l.pts[m - 1 - k], u = k / run; p[2] = END_W + (p[2] - END_W) * u; }
  });
  // the pial trunks come up out of the sulcus at the outer edge: faint where they begin
  for (const l of lines) l.fade = l.role === 'feeder' || l.role === 'pial' ? 9 : 0;
  return lines;
}

// ---------- the picture ----------
const toByte = v => Math.round(255 * clamp01(v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));   // linear to sRGB
// The skin as an RGBA picture, `w` texels along `a` (0 to LENGTH) and `h` round `b` (0 to B_TOTAL; row 0 is b = 0).
export function paintSkin(w, h) {
  const data = new Uint8Array(w * h * 4);
  const du = LENGTH / w, dv = B_TOTAL / h;
  // the base tones on a coarser grid (they are soft), except the fibre streaks and grain, which need each texel
  for (let j = 0; j < h; j++) {
    const b = (j + 0.5) * dv;
    for (let i = 0; i < w; i++) {
      const c = skinTone((i + 0.5) * du, b), o = (j * w + i) * 4;
      data[o] = toByte(c[0]); data[o + 1] = toByte(c[1]); data[o + 2] = toByte(c[2]); data[o + 3] = 255;
    }
  }
  // vessels: each segment covers the texels within its width on the surface (soft edges: they lie under a clear lining), the
  // darkest cover wins; the finest are faint
  const cover = new Float32Array(w * h), rgb = new Uint8Array(w * h * 3);
  const SOFT = 0.032;
  for (const { pts, colour, alpha, fade } of vesselLines()) {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a0, b0, r0, v0 = 1] = pts[k], [a1, b1, r1, v1 = 1] = pts[k + 1];
      const f = metric((a0 + a1) / 2);
      const dx = a1 - a0, dy = (b1 - b0) * f, l2 = dx * dx + dy * dy || 1, reach = Math.max(r0, r1) + SOFT + du;
      for (let j = Math.floor((Math.min(b0, b1) - reach / f) / dv); j <= Math.ceil((Math.max(b0, b1) + reach / f) / dv); j++) {
        const jj = ((j % h) + h) % h, y = ((j + 0.5) * dv - b0) * f;
        for (let i = Math.max(0, Math.floor((Math.min(a0, a1) - reach) / du)); i <= Math.min(w - 1, Math.ceil((Math.max(a0, a1) + reach) / du)); i++) {
          const x = (i + 0.5) * du - a0, t = clamp01((x * dx + y * dy) / l2);
          const d = Math.hypot(x - dx * t, y - dy * t), r = r0 + (r1 - r0) * t;
          const thin = 0.5 + 0.5 * smooth(0.012, 0.055, r), born = fade ? smooth(0, fade, k + t) : 1;
          const cov = alpha * thin * born * (v0 + (v1 - v0) * t) * clamp01((r + SOFT - d) / (2 * SOFT));
          const o = jj * w + i;
          if (cov > cover[o]) { cover[o] = cov; rgb[o * 3] = colour[0]; rgb[o * 3 + 1] = colour[1]; rgb[o * 3 + 2] = colour[2]; }
        }
      }
    }
  }
  for (let o = 0; o < w * h; o++) if (cover[o] > 0) for (let q = 0; q < 3; q++) data[o * 4 + q] = Math.round(data[o * 4 + q] + (rgb[o * 3 + q] - data[o * 4 + q]) * cover[o]);
  return data;
}
