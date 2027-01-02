// The thighbone (step sk-1): a field from a row of numbers (rows/femur.js). The bone's own frame, in mm, for the LEFT bone (the right is its mirror
// image): y up with 0 at the condyles' underside (the two condyles level, as when standing), x back (+) and front (-), z outward (+, lateral)
// and toward the midline (-), 0 midway between the condyles. The row's numbers set the sizes and angles; the outlines and the places of the
// lumps are our own drawing of the bone's shape. Pure functions.
import { smin, smax, curveRows, section, clamp, add, sub, mul, dot, cross, unit, smoothClosed, plate, bar, blob, ball, joinPieces, sectionReach, planeReach, firstInside } from '../field.js';
import { sstep } from '../../body/math.js';
import { makeNoise3 } from '../../noise.js';

const RAD = Math.PI / 180;
const LEAN = 7 * RAD;   // the shaft against the vertical when both condyles are level (our stance: 5 to 6 degrees off the line hip to knee)
const POST_MED = 38.7, POST_LAT = 34.2;   // how far back each condyle reaches (the difference turns the line across them, as in the bone)
const noise = makeNoise3('femur');

// the condyles' outlines seen from the side: [x from the front (0) to the back (1), y]
const MEDIAL = [[0.54, 0], [0.72, 2.5], [0.87, 9], [0.97, 18], [1, 27], [0.97, 36], [0.87, 42], [0.72, 45], [0.54, 50], [0.30, 52], [0.15, 47], [0.045, 37], [0, 27], [0.04, 17], [0.16, 8], [0.35, 2]];
const LATERAL = [[0.57, 0], [0.76, 2], [0.90, 8], [0.98, 17], [1, 25], [0.965, 33], [0.875, 39], [0.69, 43], [0.48, 50], [0.26, 55], [0.11, 50], [0.02, 38], [0, 26], [0.055, 15], [0.20, 6], [0.38, 1.5]];
// an outline stretched so that it spans exactly `depth` from `back`, its lowest point at y = 0
function condyleOutline(shape, back, depth) {
  const s = smoothClosed(shape, 6);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
  for (let i = 0; i < s.length; i += 2) { x0 = Math.min(x0, s[i]); x1 = Math.max(x1, s[i]); y0 = Math.min(y0, s[i + 1]); }
  return shape.map(([x, y]) => [back - depth * (x1 - x) / (x1 - x0), y - y0]);
}

// the heights (as shares of the length, from the knee end) at which the row gives the shaft's width and depth
export const LEVELS = [['Supracondylar', 0.2], ['35', 0.35], ['Mid', 0.5], ['65', 0.65], ['Subtrochanteric', 0.8]];

export default function femur(row, { cartilage = true } = {}) {
  const v = Object.fromEntries(Object.entries(row.numbers).map(([k, n]) => [k, n.v]));
  const L = v.maxLength, R = v.headDiameter / 2, T = Math.tan(LEAN), cosL = Math.cos(LEAN);

  // ---- the shaft's axis: the lean and the forward bow (an arc of the row's radius over the middle) ----
  const Y0 = 60, Y1 = 420, ym = (Y0 + Y1) / 2, half = (Y1 - Y0) / 2, Rb = v.bowRadius;
  // (past the arc's ends the slope fades out over 40 mm, so that there is no crease)
  const slope = half / Math.sqrt(Rb * Rb - half * half), FADE = 40;
  const xc = y => {
    const u = y - ym, over = Math.min(Math.abs(u) - half, FADE);
    return over < 0 ? -(Math.sqrt(Rb * Rb - u * u) - Math.sqrt(Rb * Rb - half * half)) : slope * (over - over * over / (2 * FADE));
  };
  const zc = y => T * (y < 20 ? 0 : y < 60 ? (y - 20) ** 2 / 80 : y - 40);

  // ---- the shaft: its section at each height ----
  // [y, width, depth (with the rough line), the rough line's height, how flat the two back faces, squareness]
  // `fix`: what each of the five levels is drawn wider, deeper and further back than its number, so that the finished bone (ridges and all) measures it
  const fix = LEVELS.map(() => [0, 0, 0]);
  const at = (i, ridge, flat, square) => [LEVELS[i][1] * L, v['shaftWidth' + LEVELS[i][0]] + fix[i][0], v['shaftDepth' + LEVELS[i][0]] + fix[i][1], ridge, flat, square, fix[i][2]];
  let sections;
  const setSections = () => {
    sections = curveRows([
      [16, 70, 33, 0, 0, 2.6, 0], [30, 74, 35, 0, 0, 2.6, 0], [46, 68, 36, 0, 0, 2.6, 0], [66, 55, 34, 0, 0, 2.5, 0],
      at(0, 0.3, 0, 2.4), at(1, 2.4, 1.2, 2.2), at(2, 4.2, 2.2, 2.1), at(3, 3.4, 1.4, 2.1), at(4, 0.5, 0, 2.2),
      [406, 33, 29, 0, 0, 2.2, 0], [420, 31, 26, 0, 0, 2.2, 0], [436, 28, 24, 0, 0, 2.2, 0],
    ]);
  };
  setSections();
  const NU = Math.cos(52 * RAD), NV = Math.sin(52 * RAD);
  const sec = [0, 0, 0, 0, 0, 0];
  const shaftSd = top => (x, y, z) => {
    const yy = clamp(y, 16, top);
    sections(yy, sec);
    const W = sec[0], D = sec[1], h = Math.max(sec[2], 0), c = sec[3], n = sec[4];
    const u = x - xc(yy) - sec[5], w = (z - zc(yy)) * cosL, a = (D - h) / 2, b = W / 2, uu = u + h / 2;
    let d = section(uu, w, a, b, n);
    // the rough line and the two flat back faces fade in with their own size; the ends are rounded off inside what they run into
    if (h > 0) d += sstep(h / 1.2) * (smin(d, Math.hypot(u - (D / 2 - 4), w) - 4, 6) - d);
    if (c > 0) d += sstep(c) * (smax(d, uu * NU + Math.abs(w) * NV - (Math.hypot(a * NU, b * NV) - c), 5) - d);
    return smax(d, Math.max(16 - y, y - top), 12);
  };
  // a point on the shaft's surface: at height y, at `f` of the half width to the side (+ outward), on the back; `deep` mm under the surface
  const surface = shaftSd(1e9);
  const on = (y, f, deep = 0) => {
    sections(y, sec);
    const z = zc(y) + f * sec[0] / 2 / cosL;
    let lo = 0, hi = 40;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (surface(xc(y) + sec[5] + m, y, z) < 0) lo = m; else hi = m; sections(y, sec); }
    return [xc(y) + sec[5] + lo - deep, y, z];
  };
  // a raised line on the shaft: points [y, f], radius r each, standing `proud` mm out of the surface
  const ridge = (at, r, proud, end = []) => bar([...at.map(([y, f], i) => on(y, f, r[i] - (i ? proud : -0.4))), ...end], r);   // (it rises out of the surface: no knob where it starts)

  // ---- the lower end ----
  const medOut = condyleOutline(MEDIAL, POST_MED, v.medialCondyleDepth), latOut = condyleOutline(LATERAL, POST_LAT, v.lateralCondyleDepth);
  const toFront = x => clamp(-x / 28, 0, 1);
  const medZ = x => -22 + 7 * toFront(x), latZ = x => 23 - 2.5 * toFront(x), medW = 14.5, latW = 16;
  const condM = plate({ outline: medOut, zc: medZ, hw: medW, r: 13.5 });   // rounded almost to a half circle from side to side
  const condL = plate({ outline: latOut, zc: latZ, hw: latW, r: 14 });
  const bridge = plate({ outline: [[20, 30], [19, 14], [8, 9], [-4, 8], [-14, 11], [-20, 21], [-21.5, 31], [-19, 43], [-9, 53], [12, 50]], zc: 1.5, hw: 13, r: 6 });
  const condyleSd = (x, y, z) => smin(smin(condM.sd(x, y, z), condL.sd(x, y, z), 2), bridge.sd(x, y, z), 3);
  const condyles = { sd: condyleSd, box: [condM.box[0].map((m, i) => Math.min(m, condL.box[0][i], bridge.box[0][i])), condM.box[1].map((m, i) => Math.max(m, condL.box[1][i], bridge.box[1][i]))], k: 8 };
  // the epicondyles (their tips give the width across the lower end), the small bump for the adductor above the inner one
  const W2 = v.bicondylarWidth / 2;
  let epiM, epiL;
  const setEpicondyles = off => {
    epiM = { ...blob([7, 32, -(W2 - 11 + off)], [19, 18, 11]), k: 9 };
    epiL = { ...blob([3, 30, W2 - 10 + off], [18, 17, 10]), k: 9 };
  };
  let epiOff = 0;
  setEpicondyles(epiOff);
  const adductor = { ...blob([9, 55, -28], [5, 10, 5]), k: 7 };
  // the notch between the condyles: an arch in section, open downward and backward, its roof rising toward the back
  const notchFront = POST_MED - v.notchDepth, ZN = 0.5;
  let notchHalf = v.notchWidth / 2;
  const notchSd = (x, y, z) => {
    const w = Math.abs(z - ZN), roof = 14 + clamp(x - notchFront, 0, 30) * 0.5;
    const arch = y > roof ? (Math.hypot(w / notchHalf, (y - roof) / 14) - 1) * notchHalf : w - notchHalf;
    return smax(arch, notchFront - x, 7);
  };
  const notch = { sd: notchSd, box: [[notchFront - 2, -22, ZN - v.notchWidth / 2 - 8], [60, 70, ZN + v.notchWidth / 2 + 8]], cut: true, k: 5 };   // (a box that holds it at any width it is set to)
  // the groove the kneecap runs in, down the front and round the underside, nearer the inner side of the higher outer lip
  const groove = { ...bar([[-36, 52, 5], [-36, 36, 3], [-33, 20, 2], [-27, 7, 1.5], [-15, -8, 0.5]], [12, 12.5, 12, 11, 10]), cut: true, k: 9 };
  // the popliteus' groove and the hollow above the trochlea's front
  const popliteus = { ...blob([19, 19, W2 - 0.5], [11, 3.5, 4], [unit([1, 0.7, 0]), unit([-0.7, 1, 0]), [0, 0, 1]]), cut: true, k: 4 };

  // ---- the upper end: its frame ----
  // the line across the back of the condyles, and the neck's heading: toward the midline, turned forward by the anteversion
  const line = unit([POST_LAT - POST_MED, 0, latZ(POST_LAT) - medZ(POST_MED)]);
  const toMid = mul(line, -1), forward = [toMid[2], 0, -toMid[0]];
  const axis = unit([0, 1, T]);   // the shaft's direction
  let uN, e, pN, qN, neckFix = [0, 0];   // corrections to the angle with the shaft and the turn forward (degrees)
  const aim = () => {
    const turn = (v.anteversion + neckFix[1]) * RAD, heading = add(mul(toMid, Math.cos(turn)), mul(forward, Math.sin(turn)));
    const across = unit(sub(heading, mul(axis, dot(heading, axis)))), beta = (180 - v.neckShaftAngle - neckFix[0]) * RAD;
    uN = unit(add(mul(axis, Math.cos(beta)), mul(across, Math.sin(beta))));   // from the shaft to the head
    e = mul(uN, -1);
    pN = unit(sub(axis, mul(uN, dot(axis, uN))));   // up, square to the neck
    qN = cross(uN, pN);
  };
  aim();
  const back = mul(forward, -1);

  const upper = (Qy, neck) => {
    const Q = [xc(Qy), Qy, zc(Qy)], H = add(Q, mul(uN, neck)), yH = H[1], xs = Q[0], zs = Q[2];
    // the neck: flattened front to back; its upper edge short and straight, its lower edge long, curving down into the shaft
    const narrow = v.neckDiameter / 2;
    const nr = curveRows([[6, 18, 18.5, 15], [R + 1, narrow, narrow, 13], [34, narrow + 0.3, narrow + 0.8, 13], [44, 18, 21, 14], [neck + 6, 19, 29, 15.5]]);
    const o = [0, 0, 0];
    const neckSd = (x, y, z) => {
      const dx = x - H[0], dy = y - H[1], dz = z - H[2];
      const t = dx * e[0] + dy * e[1] + dz * e[2], tt = clamp(t, 6, neck + 6);
      const p = dx * pN[0] + dy * pN[1] + dz * pN[2], q = dx * qN[0] + dy * qN[1] + dz * qN[2];
      nr(tt, o);
      return smax(smax(section(p, q, p > 0 ? o[0] : o[1], o[2], 2.15), t - neck - 3, 10), 6 - t, 4);
    };
    const neckBox = [[-1, -1, -1], [1, 1, 1]].map((s, i) => [0, 1, 2].map(c => (i ? Math.max : Math.min)(H[c], H[c] + e[c] * (neck + 6)) + s[c] * 34));
    // the head and its small pit, a little below and behind the middle
    const head = ball(H, R);
    const pit = unit(add(add(mul(uN, 0.9), mul(pN, -0.32)), mul(back, 0.22)));
    const pitAt = add(H, mul(pit, R + 4.6));
    const pitAcross = unit(cross(pit, qN));
    const fovea = blob(pitAt, [7.4, 8, 6.4], [pit, pitAcross, cross(pit, pitAcross)]);
    // the greater trochanter: a square block standing up beside the neck, its top level with the head's middle; the back corner is its tip
    const gtOut = [[-15, -12], [-9, -5], [2, -4], [12, -1], [19, 0], [24, -6], [23, -17], [19, -30], [17, -46], [12, -62], [0, -68], [-12, -63], [-17, -50], [-18, -30]]
      .map(([x, y]) => [xs + x, yH + y]);
    const gtZ = (x, y) => zs + 9.5 - 1.5 * sstep((y - yH + 24) / 24) - 3.5 * sstep((yH - 44 - y) / 20);
    const troch = plate({ outline: gtOut, zc: gtZ, hw: (x, y) => 12.5 - 1.5 * sstep((y - yH + 24) / 24) - 2.5 * sstep((yH - 42 - y) / 24), r: 9 });
    // the hollow on its inner side, behind the neck
    const fossa = blob([xs + 11, yH - 12, zs - 5], [9, 14, 8.5]);
    // the ridge at the back between the two trochanters, the line at the front
    const lt = [xs + 7, yH - 50, zs - 10], ltTip = [xs + 13, yH - 49.5, zs - 18.5];
    const ltSwell = blob([xs + 7, yH - 49, zs - 9], [9, 13, 10]);
    const ltCone = bar([lt, ltTip], [12.5, 7]);
    const crest = bar([[xs + 19, yH - 5, zs + 9], [xs + 18, yH - 18, zs + 1], [xs + 17.5, yH - 31, zs - 5], [xs + 14, yH - 41, zs - 10], [xs + 10, yH - 50, zs - 13]], [5, 5.5, 6.8, 4.5, 4]);
    const front = bar([[xs - 12, yH - 13, zs + 9], [xs - 14.5, yH - 30, zs], [xs - 13.5, yH - 42, zs - 9], [xs - 10, yH - 54, zs - 12]], [3.4, 2.8, 2.6, 2.4]);
    // the rough line's two arms at the top: outward to the buttock muscle's rough patch below the greater trochanter, inward round below the lesser one
    const gluteal = ridge([[0.65 * L, 0.12], [345, 0.36], [372, 0.55], [394, 0.6]], [3.5, 4, 4.5, 4, 4], 1.4, [[xs + 13, yH - 48, zs + 11]]);
    const spiral = ridge([[0.65 * L, -0.15], [348, -0.45], [370, -0.72]], [2.6, 2.4, 2.4, 2.4, 2.4], 0.8, [[xc(388) - 3, 388, zc(388) - 14], [xs - 11, yH - 53, zs - 11]]);
    const pectineal = ridge([[345, -0.08], [376, -0.35]], [2.4, 2.6, 3.4], 0.9, [lt]);
    return {
      Q, H, pitAt, pit, lt, ltTip, neckSd,
      pieces: [
        { sd: neckSd, box: neckBox, k: 5 }, { ...troch, k: 7 }, { ...ltSwell, k: 7 }, { ...ltCone, k: 7 }, { ...crest, k: 5 }, { ...front, k: 6 },
        { ...gluteal, k: 6 }, { ...spiral, k: 5 }, { ...pectineal, k: 5 }, { ...fossa, cut: true, k: 4 }, { ...head, k: 2.5 }, { ...fovea, cut: true, k: 3 },
      ],
    };
  };

  // the lines that part from the rough line above the knee, round the flat triangle at the back
  const supraM = ridge([[0.4 * L, -0.08], [150, -0.36], [115, -0.6], [82, -0.72]], [2.6, 2.6, 2.6, 2.8, 3], 0.8, [[9, 58, -27]]);
  const supraL = ridge([[0.4 * L, 0.08], [150, 0.4], [115, 0.64], [82, 0.72]], [3.2, 3.4, 3.4, 3.6, 4], 1.1, [[9, 48, 32]]);

  const build = (Qy, neck) => {
    const up = upper(Qy, neck);
    const shaft = shaftSd(Qy - 4);
    const pieces = [
      { sd: shaft, box: [[-45, 6, -50], [48, Qy + 20, 70]] }, condyles, epiM, epiL, adductor, { ...supraM, k: 6 }, { ...supraL, k: 6 },
      ...up.pieces, groove, notch, popliteus,
    ];
    return { ...up, ...joinPieces(pieces) };
  };

  // the two numbers left open are set so that the row's own are met: the neck's length from the head's inner end to the outer side along the
  // neck's line, and the height of the neck's root from the greatest length (head to inner condyle)
  let Qy = 420, neck = 54, bone;
  const low = [];
  for (let i = 0; i < medOut.length; i++) if (medOut[i][1] < 16) for (const w of [-medW + 6, -4, 0, 4]) low.push([medOut[i][0], medOut[i][1], medZ(medOut[i][0]) + w]);
  for (let it = 0; it < 4; it++) {
    bone = build(Qy, neck);
    // the neck's length
    let far = 0;
    for (let s = 40; s < 125; s += 0.2) { const p = add(bone.H, mul(e, s)); if (bone.sd(p[0], p[1], p[2]) < 0) far = s; }
    neck = clamp(neck + v.upperEpiphysealLength - R - far, 44, 64);
    bone = build(Qy, neck);
    // the height of the neck's root
    const len = Math.max(...low.map(p => Math.hypot(...sub(bone.H, p)))) + R;
    Qy += (L - len) * (L / bone.H[1]);
    // the neck's line through the middles of its sections
    {
      const H = bone.H;
      let d = e;
      const mid = t => { const o = add(H, mul(d, t)), p = unit(sub(axis, mul(d, dot(axis, d)))), q = cross(p, d); const a = planeReach(bone.sd, o, p, q), b = planeReach(bone.sd, o, q, p); return add(add(o, mul(p, (a[0] + a[1]) / 2)), mul(q, (b[0] + b[1]) / 2)); };
      for (let k = 0; k < 3; k++) {
        let sum = [0, 0, 0];
        for (let t = R + 0.6; t < R + 5.5; t += 1) sum = add(sum, unit(sub(mid(t), H)));
        d = unit(sum);
      }
      const got = mul(d, -1), across = sub(got, mul(axis, dot(got, axis)));
      const more = (i, by) => { neckFix[i] = clamp(neckFix[i] + by, -6, 6); };
      more(0, v.neckShaftAngle - (180 - Math.acos(dot(got, axis)) / RAD));
      more(1, v.anteversion - Math.atan2(dot(across, forward), dot(across, toMid)) / RAD);
    }
    const at15 = [24, 15, ZN], wide = [1, -1].map(sign => firstInside(bone.sd, at15, [0, 0, sign], 40) ?? 0);
    notchHalf += (v.notchWidth - wide[0] - wide[1]) / 2;
    aim();
    // the shaft's sections and the width across the epicondyles
    LEVELS.forEach(([name, f], i) => {
      const y = f * L, mid = [xc(y), y, zc(y)];
      const [x0, x1] = sectionReach(bone.sd, y, 0, mid), [z0, z1] = sectionReach(bone.sd, y, 2, mid);
      fix[i][0] += v['shaftWidth' + name] - (z1 - z0) * cosL;
      fix[i][1] += v['shaftDepth' + name] - (x1 - x0);
      fix[i][2] += xc(y) - (x0 + x1) / 2;
    });
    setSections();
    let across = [Infinity, -Infinity];
    for (let y = 22; y <= 44; y += 2) { const r = sectionReach(bone.sd, y, 2, [5, y, 0], 16, 60); across = [Math.min(across[0], r[0]), Math.max(across[1], r[1])]; }
    epiOff += (v.bicondylarWidth - (across[1] - across[0])) / 2;
    setEpicondyles(epiOff);
  }
  bone = build(Qy, neck);

  // ---- the joint faces: where cartilage lies (0..1), and its thickness ----
  const H = bone.H;
  const headFace = (x, y, z) => {
    const dx = x - H[0], dy = y - H[1], dz = z - H[2], r = Math.hypot(dx, dy, dz);
    if (r > R + 5) return 0;
    const m = (dx * uN[0] + dy * uN[1] + dz * uN[2]) / (r || 1);
    return sstep((m + 0.25) / 0.3) * sstep((R + 5 - r) / 2) * sstep((Math.hypot(x - bone.pitAt[0], y - bone.pitAt[1], z - bone.pitAt[2]) - 8) / 7);
  };
  // how high the cartilage reaches at each distance from the front: high over the kneecap's groove, low at the sides between, higher round the back
  const faceTop = curveRows([[-32, 46], [-20, 46], [-12, 40], [-4, 18], [8, 14], [16, 30], [28, 37], [40, 37]]), edge = [0];
  const condyleFace = (x, y, z) => {
    if (y > 58) return 0;
    const near = sstep((v.condyleCartilage + 5 - condyleSd(x, y, z)) / 3);
    if (!near) return 0;
    // the side faces are bare, and so is the back of the notch's walls; behind, the face ends where the condyle turns up into the flat of the shaft
    const side = z < ZN ? sstep((z - medZ(x) + medW - 2) / 4) : sstep((latZ(x) + latW - 2 - z) / 4);
    faceTop(x, edge);
    // the edge is rounded over each condyle, not a straight line, and higher over the outer lip in front
    const across = Math.min(Math.abs(z - medZ(x)), Math.abs(z - latZ(x))) / medW;
    const round = 5 * Math.min(across * across, 1) * (sstep((x - 6) / 8) + sstep((-4 - x) / 8));
    return near * side * sstep((edge[0] + clamp(z, 0, 15) * 0.5 * sstep((3 - x) / 8) - round - y) / 5) * sstep((notchSd(x, y, z) - 0.5) / 2.5);
  };
  const joint = (x, y, z) => Math.max(headFace(x, y, z), condyleFace(x, y, z));
  const thickness = (x, y, z) => Math.max(v.headCartilage * headFace(x, y, z), v.condyleCartilage * condyleFace(x, y, z));

  // roughened places, where muscles and ligaments hold: small irregular lumps, a few tenths of a mm
  const rough = [
    [[xc(240) + 15, 240, zc(240)], [9, 110, 9], 0.3],   // the rough line
    [[xc(375) + 12, 378, zc(375) + 10], [12, 28, 12], 0.45],   // the gluteal tuberosity
    [[bone.Q[0] + 3, H[1] - 26, bone.Q[2] + 20], [26, 34, 12], 0.3],   // the greater trochanter's outer face
    [[bone.Q[0] + 13, H[1] - 30, bone.Q[2] - 4], [12, 30, 16], 0.25],
    [bone.ltTip, [11, 13, 11], 0.3],
    [[8, 33, -W2 + 3], [18, 22, 12], 0.2], [[5, 30, W2 - 3], [18, 22, 12], 0.2],
  ];
  const roughen = (x, y, z) => {
    let amp = 0;
    for (const [c, r, a] of rough) {
      const q = ((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2;
      if (q < 1) amp = Math.max(amp, a * sstep((1 - q) * 1.5));
    }
    return amp ? amp * (noise(x * 0.38, y * 0.17, z * 0.38) + 0.5 * noise(x * 0.8, y * 0.4, z * 0.8)) : 0;
  };

  const dry = (x, y, z) => { const d = bone.sd(x, y, z); return d > 3 ? d : d + roughen(x, y, z) * sstep((3 - d) / 1.5); };
  const sd = cartilage ? (x, y, z) => { const d = dry(x, y, z); return d > 6 || d < -6 ? d : d - thickness(x, y, z) * sstep((6 - Math.abs(d)) / 2.5); } : dry;
  const box = [[-48, -8, -58], [52, H[1] + R + 6, Math.max(bone.Q[2] + 34, 60)]];
  return {
    sd, box, joint,
    // what the checks start from
    landmarks: { head: H, headRadius: R, neckToHead: uN, neckRoot: bone.Q, pit: bone.pitAt, lesserTrochanter: bone.ltTip, notchFront, notchMiddle: ZN, shaftTop: 0.82 * L },
  };
}
