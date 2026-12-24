// The hand: palm, fingers, thumb, nails, knuckles (handPiece, handSd).
// Frame: cm from the wrist centre; a along the arm toward the fingertips, b along x (negative = the thumb side), c toward the body (+c the palm).
// Tests: hand.test.js.
import { smin, tubeSd } from '../sdf.js';
import { sstep, chain, ellipsoid, smax, superEllipse2, chainSd } from './math.js';

// ---- the hand (steps 6s2, 6s5) ----
// Local axes of the hand, in cm, from the wrist centre: a along the arm's direction u = (0, uy, uz) (toward the fingertips), b along x (negative
// = forward = the thumb side), c along w = (0, -uz, uy), which points toward the body: the palm faces the thigh, so +c is the palm side, -c the back
// of the hand. The sizes marked "shape" are the artist's choices (a hand atlas's usual proportions), not measurements; the measured ones are
// handLength (wrist to the tip of the middle finger, reached by solving the finger's length below) and handBreadth (the palm's width at the knuckles).
// the nail plate of a digit (step 6s51): a thin rounded rectangle on the back of its last segment, a little flatter across than the finger, so it stands proud at its sides and its free edge by
// about 0.05 to 0.1 cm (the grid's cell is 0.25 cm: the step is soft). hl, hw: the half length and half width (the sourced sizes, see handPiece). The plate lies with its free edge 0.2 cm short of
// the finger's end (the pulp shows beyond it; shape), and the paint of skinColours reads this place. `o` is the middle of the plate's top, `end` the finger's end along the segment.
const NAIL_PROUD = 0.03, NAIL_CURVE = 0.55, NAIL_THICK = 0.32;
function nailOf(ch, hl, hw, s) {
  const g = ch.seg[ch.seg.length - 1];
  const tip = (ch.tip[0] - g.A[0]) * g.d[0] + (ch.tip[1] - g.A[1]) * g.d[1] + (ch.tip[2] - g.A[2]) * g.d[2];
  const t = tip + 0.85 * g.r1[0] + 0.2 * g.r1[2] - 0.2 * s - hl;   // the plate's middle along the last segment
  const at = q => { const k = Math.max(0, Math.min(1, q / g.L)); return [g.r0[0] + (g.r1[0] - g.r0[0]) * k, g.r0[2] + (g.r1[2] - g.r0[2]) * k]; };
  const [rb, rk] = at(t), drop = rk * (1 - Math.sqrt(1 - Math.min(0.9, (hw / rb) ** 2)));   // how far the finger's own section has fallen at the plate's side
  const top = rk + NAIL_PROUD * s;
  return { o: [0, 1, 2].map(k => g.A[k] + g.d[k] * t - g.m[k] * top), d: g.d, s: g.s, m: g.m, A: g.A, t, hl, hw, curve: NAIL_CURVE * drop / (hw * hw), top: NAIL_PROUD * s, back: [g.L, g.r0[2], g.r1[2]], r: [hl, hw, NAIL_THICK * s / 2] };
}
// the creases across the pad side of a digit: thin ellipsoids [centre, frame d, s, m, half sizes] carved out. `at` lists [segment, fraction along it, depth of the cut]:
// the fingers' creases at the PIP and DIP joints (the end of segment 1 and of segment 3) and the digit-base crease (6s29: a little way along the first segment)
function creasesOf(ch, at) {
  return at.map(([i, t, dep]) => {
    const g = ch.seg[i], rb = g.r0[0] + (g.r1[0] - g.r0[0]) * t, rp = g.r0[1] + (g.r1[1] - g.r0[1]) * t;
    return { o: [0, 1, 2].map(k => g.A[k] + g.d[k] * g.L * t + g.m[k] * rp * 1.04), d: g.d, s: g.s, m: g.m, r: [0.34, rb * 0.78, dep] };
  });
}
// a finger: its MCP joint at (a0, b0, c0), segments lens, each segment turned from the one before by bends (degrees, toward the palm), the whole drifting sideways
// by `lean` per unit length; sec = rows [half width, pad depth, back depth] for the 4 joints (MCP, PIP, DIP, tip); the shaft between two joints is thinner than its joints.
// 6s29: shaft[k] = [width, pad depth, back depth] of the shaft of segment k, each a factor of its two joints' mean (width, back) or the larger pad depth (shape): the PIP and DIP
// joints are knuckles a little wider and higher on the back than the shafts either side of them (the fingers were equal tubes), the pads between the creases full.
const SHAFT = [[0.90, 1.0, 0.90], [0.88, 1.0, 0.90], [0.94, 1.0, 0.95]];
function finger(p0, lens, bendsDeg, lean, sec) {
  const nodes = [p0], rows = [sec[0]];
  let cur = [...p0], ang = 0;
  for (let k = 0; k < lens.length; k++) {
    // 6s14: the turn at a joint is spread over the half segment before it and the one after it (half of the bend each side of the joint), so a finger curves through its
    // joints and does not bend in a sharp step between straight pieces
    const a0 = ang, a1 = ang + bendsDeg[k] * Math.PI / 180, ends = [(a0 + a1) / 2, a1];
    const a = sec[k], b = sec[k + 1], sh = SHAFT[k];
    for (let h = 0; h < 2; h++) {
      const d = [Math.cos(ends[h]), lean, Math.sin(ends[h])], l = Math.hypot(d[0], d[1], d[2]), len = lens[k] / 2;
      const nx = [cur[0] + d[0] / l * len, cur[1] + d[1] / l * len, cur[2] + d[2] / l * len];
      nodes.push(nx);
      // the middle of the shaft: narrower than the mean of its two joints (the joints show as knuckles), its pad full on the palm side
      rows.push(h === 0 ? [(a[0] + b[0]) / 2 * sh[0], Math.max(a[1], b[1]) * sh[1], (a[2] + b[2]) / 2 * sh[2]] : b);
      cur = nx;
    }
    ang = a1;
  }
  return { nodes, rows, ang };
}
// 6s51: the knuckles (depth of each metacarpal head's middle back of the hand's middle plane, index to little) and the valleys between them [the finger before it, depth, a of full depth, a of the fade, a of the end]
const HEADS = [-0.84, -0.805, -0.82, -0.82], VALLEY_W = 0.72, VALLEYS = [[0, 0.22, 8.6, 9.0, 9.75], [1, 0.37, 9.0, 9.4, 10.8], [2, 0.44, 8.4, 8.4, 9.45]];
// how far back of the hand's true surface the field is read at (a, b) (cm; positive sinks the back)
function valleyDepth(a, b, H) {
  let v = 0;
  for (const [bv, dep, w, a0, a1, a2, a3] of H.valleys) {
    if (a <= a0 || a >= a3) continue;
    const t = (b - bv) / w;
    v += dep * sstep((a - a0) / (a1 - a0)) * (1 - sstep((a - a2) / (a3 - a2))) * Math.exp(-t * t);
  }
  return v;
}
export function handPiece(wrist, u, F, s) {
  const HL = F.handLength, HB = F.handBreadth, w = [0, -u[2], u[1]];
  const k = (r, f) => r.map(v => v * f * s);
  // sections per joint [half width, half depth on the pad side, half depth on the back] (shape): the joint PIP and DIP knuckles are wider than the shaft; the tip's pad is full and its back is thin (the nail)
  const sec = [[1.0, 1.0, 0.95], [1.0, 0.88, 0.97], [0.86, 0.76, 0.82], [0.64, 0.84, 0.46]];
  // fingers: [name, MCP a, MCP b, length relative to the middle finger, sideways drift per unit length, bend of each segment from the one before (deg), size of the finger, MCP c] (all shape):
  // a relaxed hand: the curl grows from the index to the little finger
  const spec = [
    ['index', 9.25, -3.30, 0.885, -0.01, [11, 29, 12], 0.97, -0.30],
    ['middle', 9.70, -1.12, 1.00, 0.0, [13, 32, 13], 1.00, -0.30],
    ['ring', 9.20, 1.06, 0.975, 0.01, [14, 34, 14], 0.93, -0.25],
    ['little', 8.40, 3.15, 0.81, 0.0, [17, 40, 14], 0.80, -0.4],   // 6s51: the little finger's knuckle 0.25 cm farther back and bent 17 (not 21) degrees at it, so the back falls from its knuckle in one line (0.26 cm per half cm, was 0.37)
  ];
  const prop = [0.47, 0.30, 0.23];
  // the middle finger's length: its tip (the end of the last section, with the extent of its cap along the arm) is handLength from the wrist along the arm
  const mid = spec[1], unit = finger([0, 0, 0], prop, mid[5], mid[4], sec.map(r => k(r, mid[6]).map(v => v / s)));
  const tipA = unit.nodes[unit.nodes.length - 1][0], lastRow = unit.rows[unit.rows.length - 1];
  const dA = Math.cos(unit.ang), mA = -Math.sin(unit.ang), cap = Math.hypot(0.85 * lastRow[0] * 0 + (0.85 * lastRow[0] + 0.2 * lastRow[2]) * dA, lastRow[2] * mA);
  const Lmid = (HL / s - mid[1] - cap) / tipA;
  const fingers = spec.map(([name, a, b, f, lean, bd, sz, c0]) => {
    const L = Lmid * f, g = finger([a * s, b * s, c0 * s], prop.map(p => p * L * s), bd, lean, sec.map(r => k(r, sz)));
    const ch = chain(g.nodes, g.rows, [0, 0, 1]);
    return { name, ch, creases: creasesOf(ch, [[0, name === 'little' ? 1.0 : 0.85, 0.18], [1, 1, 0.19], [3, 1, 0.18]]).map(cr => ({ ...cr, r: cr.r.map(v => v * s) })), a0: a * s, b0: b * s, sz };
  });
  // the thumb: its metacarpal inside the thenar pad, rising at the side of the palm, then two visible segments; it points forward (-b) and down the hand, its pad toward the
  // fingers (+b), its nail facing sideways (-b): a quarter turn from the fingers' nails
  const tn = [[1.7, -1.3, 0.9], [3.5, -2.2, 1.4], [5.5, -3.9, 1.7], [7.4, -4.8, 1.9], [9.5, -5.35, 1.6], [11.6, -5.4, 1.6], [13.6, -5.4, 1.5]].map(p => p.map(v => v * s));
  const tr = [[1.3, 1.2, 1.1], [1.3, 1.15, 1.05], [1.25, 1.1, 1.0], [1.12, 1.0, 0.9], [1.06, 0.98, 0.9], [1.0, 0.98, 0.72], [0.74, 0.84, 0.46]].map(r => r.map(v => v * s));
  const thumbCh = chain(tn, tr, [0, 0.92, 0.38]);
  // 6s51 (6s50): the nail plates have the sourced half widths and lengths (li-2025) on the index, middle and ring; the thumb and the little finger have the three fingers' mean share of the
  // digit's width (at 0.46 along its last segment) and mean length over width
  const SIZED = { index: 'Index', middle: 'Middle', ring: 'Ring' };
  const widthAt = ch => { const g = ch.seg[ch.seg.length - 1]; return g.r0[0] + (g.r1[0] - g.r0[0]) * 0.46; };
  let kw = 0, kl = 0;
  for (const f of fingers) if (SIZED[f.name]) { kw += F['nailWidth' + SIZED[f.name]] / 2 / widthAt(f.ch) / 3; kl += F['nailLength' + SIZED[f.name]] / F['nailWidth' + SIZED[f.name]] / 3; }
  const plate = (ch, name) => { const hw = SIZED[name] ? F['nailWidth' + SIZED[name]] / 2 : kw * widthAt(ch); return nailOf(ch, SIZED[name] ? F['nailLength' + SIZED[name]] / 2 : kl * hw, hw, s); };
  for (const f of fingers) f.nail = plate(f.ch, f.name);
  return {
    o: [...wrist], u: [...u], w, HL, HB, s, yTop: wrist[1] + 5.0 * s,   // 6s8: above this height the hand is left out (it is more than 2 cm from the palm there, so the forearm's blend does not see it)
    // the palm: knots [a, half breadth, half thickness]; it is widest (handBreadth) at the knuckles
    palm: [[-0.8 * s, 2.9 * s, 2.05 * s], [1.5 * s, 3.4 * s, 1.95 * s], [4.5 * s, 3.95 * s, 1.75 * s], [7.4 * s, HB / 2, 1.45 * s], [9.2 * s, HB / 2 - 0.03 * s, 1.25 * s]],
    palmEnd: 10.6 * s,
    // the thumb ball (thenar) and the little-finger ball (hypothenar) on the palm side, the pads under the knuckles, the muscle of the thumb's web on the back [cx(a), cy(b), cz(c), rx, ry, rz, blend]
    bulges: [
      [3.8 * s, -2.5 * s, 1.5 * s, 3.4 * s, 2.2 * s, 1.5 * s, 1.2 * s],
      [4.2 * s, 2.9 * s, 1.05 * s, 3.1 * s, 1.35 * s, 1.0 * s, 1.0 * s],
      [6.6 * s, -3.3 * s, -0.6 * s, 2.4 * s, 1.3 * s, 0.8 * s, 0.9 * s],
      [7.4 * s, -4.0 * s, 1.0 * s, 2.3 * s, 1.2 * s, 1.1 * s, 0.8 * s],
      ...spec.map(([, a, b]) => [(a - 0.8) * s, b * s, -0.2 * s, 1.0 * s, 1.0 * s, 0.7 * s, 1.0 * s]),
      // 6s29: the heads of the metacarpals, a soft bump over each MCP joint on the back of the hand's far edge (low when the fingers hang relaxed; they stand out as a row of knuckles, not one arc)
      // 6s51: each head's depth is its own (HEADS: cm back of the hand's middle plane), so the knuckles stand 0.28 to 0.45 cm above the valleys beside them
      ...spec.map(([, a, b, , , , sz], i) => [(a - 0.2) * s, b * s, HEADS[i] * s, 1.1 * s, 0.9 * sz * s, 0.64 * s, 0.4 * s]),
    ],
    // 6s51: the valleys between the metacarpal heads: along the back of the hand the skin sinks between two knuckles (at the mean of their b), from 6.5 cm on, deepest near the knuckles,
    // and fades where the fingers part. [b of the valley, depth cm, width cm, a where it starts, a of full depth, a where it starts to fade, a where it ends] (shape)
    valleys: VALLEYS.map(([i, dep, a1, a2, a3]) => [(spec[i][2] + spec[i + 1][2]) / 2 * s, dep * s, VALLEY_W * s, 6.5 * s, a1 * s, a2 * s, a3 * s]),
    // the hollow of the palm (carved) between the two balls
    hollow: [5.2 * s, 0.2 * s, 3.1 * s, 2.7 * s, 1.9 * s, 1.5 * s],
    // the extensor tendons on the back of the hand: from the wrist to each knuckle (tubes [a, b, c, ...] and radii)
    tendons: spec.map(([, a, b]) => ({ P: [1.5 * s, b * 0.62 * s, -1.5 * s, (a - 1.2) * s, b * s, -1.15 * s], R: [0.3 * s, 0.3 * s] })),
    // the webs between the fingers (skin joining their bases)
    webs: [...[0, 1, 2].map(i => { const A = spec[i], B = spec[i + 1]; return [(Math.min(A[1], B[1]) + 1.0) * s, (A[2] + B[2]) / 2 * s, 0.05 * s, 1.8 * s, 1.0 * s, 0.85 * s, 0.6 * s]; }),
      // 6s14: the web between the thumb and the index (the first dorsal interosseous and the adductor): it fills the space beside the index up to about the thumb's MCP joint, so the free thumb starts level with the index knuckle and the cleft is short and rounded
      [9.5 * s, -4.55 * s, 0.95 * s, 1.5 * s, 1.2 * s, 1.35 * s, 0.9 * s]],
    fingers, thumb: thumbCh, thumbNail: plate(thumbCh, 'thumb'),
  };
}
// an ellipsoid in the frame of a crease or a plate: [o (centre), d, s, m, r (half sizes along d, s, m)]
function frameSd(a, b, c, n) {
  const x = a - n.o[0], y = b - n.o[1], z = c - n.o[2];
  return ellipsoid(x * n.d[0] + y * n.d[1] + z * n.d[2], x * n.s[0] + y * n.s[1] + z * n.s[2], x * n.m[0] + y * n.m[1] + z * n.m[2], 0, 0, 0, n.r[0], n.r[1], n.r[2]);
}
// the nail plate (nailOf): under its top (which follows the finger's back along the segment and curves a little across), inside a rounded rectangle, and no thicker than NAIL_THICK
function nailSd(a, b, c, n) {
  const x = a - n.A[0], y = b - n.A[1], z = c - n.A[2];
  const q = x * n.d[0] + y * n.d[1] + z * n.d[2], u = q - n.t, v = x * n.s[0] + y * n.s[1] + z * n.s[2], w = -(x * n.m[0] + y * n.m[1] + z * n.m[2]);
  const [L, k0, k1] = n.back, rk = k0 + (k1 - k0) * (q < 0 ? 0 : q > L ? 1 : q / L), top = rk + n.top - n.curve * v * v;
  const rc = 0.5 * Math.min(n.hl, n.hw), ex = Math.abs(u) - n.hl + rc, ey = Math.abs(v) - n.hw + rc;
  const rr = Math.hypot(ex > 0 ? ex : 0, ey > 0 ? ey : 0) + Math.min(Math.max(ex, ey), 0) - rc;
  return smax(smax(w - top, rr, 0.12), top - 2 * n.r[2] - w, 0.12);
}
const HAND_DOME = 0.45, HAND_N = 2.8, HAND_DOME_A0 = -3, HAND_DOME_RAMP = 7, HAND_START = 3.5, HAND_END_R = 2.6, HAND_WRIST_W = 0.8;   // HAND_WRIST_W: the plate is this much wider at the wrist (the forearm's breadth, with the ulna's head) and the same from 1.5 cm along the hand   // HAND_START: cm before the wrist (was 0.8) where the plate ends, so it runs into the forearm   // cm of the plate's dome; how much wider than thick the plate's rounded edges are
export function handSd(x, y, az, H) {
  const dy = y - H.o[1], dz = az - H.o[2], a = dy * H.u[1] + dz * H.u[2], b = x - H.o[0], cw = dy * H.w[1] + dz * H.w[2], s = H.s;
  // 6s51: on the back of the hand (cw < 0) the field is read a little farther back between the knuckles, so the skin sinks there
  const c = cw < 0 ? cw - valleyDepth(a, b, H) * sstep(-cw / (0.7 * s)) : cw;
  const e = Math.max(-(HAND_START + 0.5) * s - a, a - H.HL - 2 * s, -9 * s - b, b - 9 * s, -7 * s - c, c - 8 * s);
  // far from the hand: the nearest point of the hand is at least this far (the hand lies inside this box). 6s8: only beyond 2 cm, so the pop between this bound and the
  // true distance (a jump of up to a centimetre) lies where the forearm's blend (1.6 cm) cannot see it: with the limit at 0.5 cm it made a dark ring round the wrist.
  if (e > 2.0 * s) return e;
  // the palm: a rounded box whose breadth and thickness follow the knots, ended round at the knuckles
  const K = H.palm; let i = 0;
  const ac = a < K[0][0] ? K[0][0] : a > K[K.length - 1][0] ? K[K.length - 1][0] : a;
  while (i < K.length - 2 && ac > K[i + 1][0]) i++;
  const t = sstep((ac - K[i][0]) / (K[i + 1][0] - K[i][0])), hb = K[i][1] + (K[i + 1][1] - K[i][1]) * t + HAND_WRIST_W * s * sstep((1.5 * s - a) / (3 * s)), ht = K[i][2] + (K[i + 1][2] - K[i][2]) * t;
  // 6s14: the plate is domed across the hand (its middle line 0.3 cm toward the back, the palm hollowed by as much) and its sides are fully rounded, so the back has no flat top with an edge
  // 6s24: the plate's section is a superellipse (HAND_N, the foot's kind of section: its curvature starts at nothing at the top and grows to the sides, with no flat top and no edge where
  // the turning suddenly starts: the rounded box's quarter circles started at 0.7 per cm, a rim round the back of the hand), domed HAND_DOME cm toward the back from 3 cm before the wrist
  // on (a dome that ended at the wrist's end cap stood 0.4 cm above the forearm: a ridge across the wrist)
  const rb0 = Math.min(Math.abs(b) / hb, 1), cs = -HAND_DOME * s * (1 - rb0 * rb0) * sstep((a - HAND_DOME_A0 * s) / (HAND_DOME_RAMP * s));
  const d2 = superEllipse2(b, c - cs, hb, ht, HAND_N);
  // the far end is an arc (the knuckle line: the middle finger's base is the furthest, the index and the little finger's are nearer the wrist)
  const rb = Math.min(Math.abs(b) / (H.HB / 2), 1), da = Math.max(-HAND_START * s - a, a - H.palmEnd - (HAND_END_R - 1.8) * s + 3.2 * s * rb * rb);
  const r1 = HAND_END_R * s, u1 = d2 + r1, u2 = da + r1;   // the corners of the palm are rounded
  let d = Math.hypot(u1 > 0 ? u1 : 0, u2 > 0 ? u2 : 0) + Math.min(Math.max(u1, u2), 0) - r1;
  for (const e2 of H.bulges) d = smin(d, ellipsoid(a, b, c, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const e2 of H.webs) d = smin(d, ellipsoid(a, b, c, e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]), e2[6]);
  for (const tn of H.tendons) d = smin(d, tubeSd(a, b, c, tn.P, tn.R), 0.3 * s);
  const hl = H.hollow; d = smax(d, -ellipsoid(a, b, c, hl[0], hl[1], hl[2], hl[3], hl[4], hl[5]), 1.0 * s);
  // 6s14: the fingers are joined to each other with a small blend (their clefts stay open) and then to the palm with a wide one (soft roots, no sharp grooves)
  let df = 1e9;
  for (const f of H.fingers) {
    let g = smin(chainSd(a, b, c, f.ch), nailSd(a, b, c, f.nail), 0.1 * s);
    for (const cr of f.creases) g = smax(g, -frameSd(a, b, c, cr), 0.2 * s);
    df = smin(df, g, 0.2 * s);
  }
  d = smin(d, df, 0.5 * s);
  return smin(smin(d, chainSd(a, b, c, H.thumb), 0.5 * s), nailSd(a, b, c, H.thumbNail), 0.1 * s);
}
