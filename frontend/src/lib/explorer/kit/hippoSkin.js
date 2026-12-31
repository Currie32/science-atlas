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
  // the sulci shallow out over the rounded front end, so that the toes are round, not pinched
  const round = 0.2 + 0.8 * smooth(1.5, 6.5, a);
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
  const w = smooth(18, 9, a) * smooth(0.8, 2.6, a) * smooth(B_PH - 0.3, B_PH + 2, b) * smooth(B_TOTAL - 0.5, B_TOTAL - 4, b);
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
// the base colour (no vessels) at a point, linear RGB
export function skinTone(a, b) {
  const bb = ((b % B_TOTAL) + B_TOTAL) % B_TOTAL;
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

// ---------- the vessels ----------
// thin polylines in (a, b) with a width, seeded: fine veins on the alveus running towards the fimbria, small arteries, the pial
// arteries of the gyrus, the longitudinal artery along the fissure and the little vessels between the teeth of the dentate gyrus.
export function vesselLines() {
  const rng = createRng('hippo-vessels'), lines = [];
  // a wandering line from (a, b) in direction `ang`, `len` units long, tapering from width w
  const walk = (a, b, ang, len, w, colour, alpha, branches, curl = 1.3) => {
    const pts = [[a, b, w]], steps = Math.max(3, Math.round(len / 0.2));
    let dir = ang, turn = 0;
    for (let i = 1; i <= steps; i++) {
      turn = turn * 0.55 + rng.range(-curl, curl) * 0.45;
      dir += turn * 0.8 + (ang - dir) * 0.22;
      a += Math.cos(dir) * len / steps; b += Math.sin(dir) * len / steps;
      const width = w * (1 - 0.6 * i / steps);
      pts.push([a, b, width]);
      if (branches > 0 && i > 1 && i < steps - 1 && rng.next() < 0.11) walk(a, b, dir + (rng.next() < 0.5 ? -1 : 1) * rng.range(0.6, 1.2), len * rng.range(0.22, 0.45), width * 0.62, colour, alpha * 0.85, branches - 1, curl * 1.1);
    }
    lines.push({ pts, colour, alpha });
  };
  const VEIN = [132, 70, 92], ARTERY = [164, 62, 58], DEEP = [112, 36, 40];
  // veins on the alveus: from the outer side to the fimbria (direction +b, drifting backwards)
  for (let a = 1.5; a < LENGTH - 1.5; a += rng.range(1.9, 4.2)) {
    walk(a, rng.range(14.4, 15.8), -Math.PI / 2 - rng.range(0.15, 0.85), rng.range(4, 11), rng.range(0.045, 0.085), VEIN, rng.range(0.28, 0.48), 2);
  }
  // very fine red vessels scattered over the alveus
  for (let i = 0; i < 260; i++) walk(rng.range(0.5, LENGTH - 0.5), rng.range(0.5, 18.5), rng.range(0, 6.28), rng.range(0.5, 1.8), rng.range(0.016, 0.028), ARTERY, rng.range(0.22, 0.42), 1, 2);
  // the sulci between the toes of the head carry vessels
  for (const [c] of GROOVES.slice(0, 2)) {
    const pts = [];
    for (let a = 1.6; a <= 13; a += 0.25) {
      // the b whose drift lands on the groove
      let b = c;
      for (let k = 0; k < 4; k++) b += c - drift(a, b);
      pts.push([a, b + 0.22 * noise(a * 1.7, c, 1), 0.05 * smooth(13.4, 7, a) + 0.012]);
    }
    lines.push({ pts, colour: VEIN, alpha: 0.45 });
  }
  // the pial arteries of the gyrus: trunks along it with branches over its surface
  for (const [b0, w] of [[28.4, 0.1], [33.5, 0.08], [39.5, 0.095]]) {
    for (let a = rng.range(0, 3); a < LENGTH - 2; a += rng.range(5, 9)) walk(a, b0 + rng.range(-1.6, 1.6), rng.range(-0.4, 0.4), rng.range(5, 10), w * rng.range(0.8, 1.15), ARTERY, rng.range(0.4, 0.62), 2, 1);
  }
  for (let i = 0; i < 190; i++) walk(rng.range(0.5, LENGTH - 0.5), rng.range(B_PH, B_TOTAL - 0.5), rng.range(0, 6.28), rng.range(0.6, 2.2), rng.range(0.018, 0.032), i % 3 ? ARTERY : VEIN, rng.range(0.28, 0.5), 1, 2);
  // the longitudinal artery in the fissure, under the teeth, and one vessel up each groove between two teeth
  walk(7, B_SUB - 0.55, 0.02, 25, 0.13, DEEP, 0.85, 0, 0.35);
  for (const t of TEETH) {
    if (toothEnvelope(t.a0) < 0.12) continue;
    const pts = [];
    for (let k = 0; k <= 9; k++) {
      const b = B_SUB - 0.5 - (B_SUB - 0.5 - MARGIN_B[0] - 0.9) * k / 9;
      pts.push([t.a0 - 0.22 * (b - 19.6) + 0.14 * noise(t.a0 * 3, b * 2.2, 6), b, 0.06 * (1 - 0.6 * k / 9)]);
    }
    lines.push({ pts, colour: DEEP, alpha: 0.75 });
  }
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
  // vessels: each segment covers the texels within its width (soft edge), the darkest cover wins
  const cover = new Float32Array(w * h), rgb = new Uint8Array(w * h * 3);
  for (const { pts, colour, alpha } of vesselLines()) {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a0, b0, r0] = pts[k], [a1, b1, r1] = pts[k + 1];
      const dx = a1 - a0, dy = b1 - b0, l2 = dx * dx + dy * dy || 1, reach = Math.max(r0, r1) + du;
      for (let j = Math.floor((Math.min(b0, b1) - reach) / dv); j <= Math.ceil((Math.max(b0, b1) + reach) / dv); j++) {
        const jj = ((j % h) + h) % h, y = (j + 0.5) * dv;
        for (let i = Math.max(0, Math.floor((Math.min(a0, a1) - reach) / du)); i <= Math.min(w - 1, Math.ceil((Math.max(a0, a1) + reach) / du)); i++) {
          const x = (i + 0.5) * du, t = clamp01(((x - a0) * dx + (y - b0) * dy) / l2);
          const d = Math.hypot(x - a0 - dx * t, y - b0 - dy * t), r = r0 + (r1 - r0) * t;
          const cov = alpha * clamp01((r - d) / (du * 2) + 0.5);
          const o = jj * w + i;
          if (cov > cover[o]) { cover[o] = cov; rgb[o * 3] = colour[0]; rgb[o * 3 + 1] = colour[1]; rgb[o * 3 + 2] = colour[2]; }
        }
      }
    }
  }
  for (let o = 0; o < w * h; o++) if (cover[o] > 0) for (let q = 0; q < 3; q++) data[o * 4 + q] = Math.round(data[o * 4 + q] + (rgb[o * 3 + q] - data[o * 4 + q]) * cover[o]);
  return data;
}
