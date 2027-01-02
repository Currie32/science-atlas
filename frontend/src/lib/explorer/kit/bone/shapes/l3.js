// The third lumbar vertebra (step sk-1): a field from a row of numbers (rows/l3.js). The bone's own frame, in mm: the origin in the middle of
// its body, y up, x back (+) and front (-), z to the left (+). It is symmetrical: everything is drawn for the left half and mirrored. The row's
// numbers set the sizes and angles; the outlines and the places of the lumps are our own drawing of the bone's shape. Pure functions.
import { smax, clamp, smoothClosed, polygonSd, roundedSlab, plate, blob, joinPieces } from '../field.js';
import { jointFace, flatBar, roughPlaces, surfaces, tuner, exitAt, hitAlong } from '../parts.js';
import { range, span, middle, fitCurve, dot } from '../measure.js';
import { sstep } from '../../body/math.js';
import { makeNoise3 } from '../../noise.js';

const RAD = Math.PI / 180;
const noise = makeNoise3('l3');

// the body seen from above, for its left half: [back (+1) to front (-1) as a share of half the depth, out as a share of half the width]
const HALF = [[-1, 0], [-0.95, 0.34], [-0.77, 0.68], [-0.45, 0.91], [0.02, 1], [0.46, 0.95], [0.82, 0.8], [1.05, 0.57], [1.09, 0.32], [1.02, 0.12]];
const kidney = (depth, width) => smoothClosed([...HALF, [1, 0], ...HALF.slice(1).reverse().map(([x, z]) => [x, -z])].map(([x, z]) => [x * depth / 2, z * width / 2]));

export default function l3(row, { cartilage = true } = {}) {
  const t = tuner(row), v = t.v, u = t.use;
  const xBack = () => v.upperPlateDepth / 2;   // the back of the body at the midline
  const cosT = Math.cos(v.pedicleTransverseAngle * RAD);
  // where things are measured: the pedicles' narrow middle, just behind the body, and the canal half way through its depth
  const xPed = xBack() + 4, xCanal = xBack() + v.canalDepth / 2;
  let sa = 0, ca = 1;
  const SUP_TOP = 20, SUP_X = 32, INF_X = 34;

  const build = () => {
    // ---- the body: two kidney-shaped end plates, its sides and front drawn in between them, the rims raised round sunken rough plates ----
    const up = kidney(u('upperPlateDepth'), u('upperPlateWidth')), down = kidney(u('lowerPlateDepth'), u('lowerPlateWidth'));
    const hf = u('anteriorHeight') / 2, hb = u('posteriorHeight') / 2, dx = v.upperPlateDepth / 2;
    const half = x => hf + (hb - hf) * clamp((x + dx) / (2 * dx), 0, 1);
    const bodySd = (x, y, z) => {
      const h = half(x), s = clamp(y / (2 * h) + 0.5, 0, 1);
      const plan = polygonSd(x, z, down) * (1 - s) + polygonSd(x, z, up) * s;
      const waist = v.waist * (1 - 0.75 * sstep((x - 5) / 9)) * Math.max(0, 1 - (y / h) ** 2);
      const sink = v.endPlateSink * sstep((-plan - 3) / 4.5);
      return smax(plan + waist, Math.abs(y) - (h - sink), 2.2);
    };
    const body = { sd: bodySd, box: [[-dx - 5, -hb - 3, -v.lowerPlateWidth / 2 - 4], [dx + 5, hb + 3, v.lowerPlateWidth / 2 + 4]] };

    // ---- the pedicles: high on the body, going back and a little apart ----
    const pw = u('pedicleWidth') / 2, ph = u('pedicleHeight') / 2, yPed = v.posteriorHeight / 2 - v.pedicleHeight / 2 - 0.3;
    const zPed = u('interpedicularDistance') / 2 + v.pedicleWidth / 2 / cosT;
    const tanT = Math.tan(u('pedicleTransverseAngle') * RAD), tanS = Math.tan(u('pedicleSagittalAngle') * RAD);
    const pedAt = x => [x, yPed + tanS * (x - xPed), zPed + tanT * (x - xPed)];
    const pedicle = flatBar([pedAt(dx - 6), pedAt(dx + 1.5), pedAt(xPed), pedAt(30)], [[ph * 1.08, pw], [ph, pw], [ph, pw], [ph * 0.75, pw * 0.9]]);

    // ---- the laminae: a sloping roof over the canal, from the midline to the pedicles' ends ----
    const lt = u('laminaThickness') / 2, lh = u('laminaHeight') / 2, yLam = -3.4;
    const x0 = xBack() + u('canalDepth') + v.laminaThickness / 2;
    const run = [[x0, 0], [x0 - 1.1, 3.5], [x0 - 3.4, 8.5], [x0 - 5.8, 12.5], [29.5, 16], [27, 18]];
    const line = (x, z) => {
      let best = 1e9;
      for (let i = 0; i + 1 < run.length; i++) {
        const [ax, az] = run[i], ex = run[i + 1][0] - ax, ez = run[i + 1][1] - az;
        const f = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
        best = Math.min(best, Math.hypot(x - ax - ex * f, z - az - ez * f));
      }
      return best;
    };
    const lamina = { sd: (x, y, z) => roundedSlab(line(x, z) - lt, y - yLam, lh, 1.8), box: [[22, yLam - lh - 2, -3], [x0 + lt + 2, yLam + lh + 2, 23]] };

    // ---- the spinous process: a tall hatchet, its lower back edge thick and rough ----
    const tip = u('spinousLength'), low = u('spinousHeight') - v.spinousHeight, th = u('spinousThickness') / 2;
    const spinous = plate({
      outline: [[x0 - 0.5, 4.5], [41, 3], [50, 1], [tip - 6, -0.5], [tip - 1.5, -4], [tip, -10], [tip - 1.5, -17], [tip - 5.5, -22 - low], [tip - 11, -23 - low], [tip - 17, -18 - low * 0.7], [41, -13.5], [x0 - 0.5, -11.5]],
      zc: 0,
      hw: (x, y) => th + 1.7 * sstep((x - 45) / 12) * sstep((-9 - y) / 9),
      r: Math.min(th, 2.8),
    });

    // ---- the transverse processes: thin, out and a little back ----
    const zTip = u('transverseSpan') / 2 - v.transverseThickness / 2, rh = u('transverseHeight') / 2, rt = u('transverseThickness') / 2;
    const tp = z => [25.5 + Math.tan(v.transverseSweep * RAD) * (z - 17), 2.5 + 0.08 * (z - 17), z];
    const transverse = flatBar([tp(16), tp(22), tp(31), tp(zTip)], [[7, rt * 1.5], [rh * 1.15, rt], [rh, rt], [rh * 0.74, rt * 0.62]]);
    const accessory = blob([tp(20)[0] + 2.4, -0.5, 19.5], [2.6, 3, 2.4]);

    // ---- the joint processes ----
    sa = Math.sin(u('facetTransverseAngle') * RAD); ca = Math.cos(u('facetTransverseAngle') * RAD);
    const bL = u('superiorFacetLength') / 2, bW = u('superiorFacetWidth') / 2;
    // the upper faces are hollow and look back and inward; their top borders' middles stand as far apart as the row says
    const supShape = { t: [ca, 0, sa], s: [0, 1, 0], n: [sa, 0, -ca], halfWidth: bW, halfLength: bL, hollow: u('superiorFacetDepth'), thick: 6.4, round: 2.8 };
    const topMid = shape => {
      const f = jointFace({ ...shape, centre: [0, 0, 0] });
      let lo = 1e9, hi = -1e9;
      for (let a = -shape.halfWidth; a <= shape.halfWidth; a += 0.25) {
        if (Math.abs(a / shape.halfWidth) ** 2.6 + 0.9 ** 2.6 > 1) continue;
        const z = f.point(a, shape.halfLength * 0.9)[2];
        lo = Math.min(lo, z); hi = Math.max(hi, z);
      }
      return (lo + hi) / 2;
    };
    const supC = [SUP_X, SUP_TOP - v.superiorFacetLength / 2, u('superiorInterfacetWidth') / 2 - topMid(supShape)];
    const sup = jointFace({ ...supShape, centre: supC });
    const behind = (f, c, a, y, w) => [c[0] + f.t[0] * a + f.n[0] * w, y, c[2] + f.t[2] * a + f.n[2] * w];
    const supRoot = flatBar([behind(supShape, supC, 0.5, supC[1] + 2, -6), behind(supShape, supC, 0, supC[1] - 6, -6), [29, yPed, 17.8]], [[4.6, 3.6], [5, 4], [3.6, 3.6]], [1, 0, 0]);
    const mammillary = blob(behind(supShape, supC, 4.8, supC[1] + 1, -8), [3.4, 5.2, 2.8]);
    // the lower faces bulge and look forward and outward, hanging below the body
    const iL = u('inferiorFacetLength') / 2, iW = u('inferiorFacetWidth') / 2;
    const infShape = { t: [ca, 0, sa], s: [0, 1, 0], n: [-sa, 0, ca], halfWidth: iW, halfLength: iL, hollow: -u('inferiorFacetConvexity'), thick: 5.4, round: 2.6 };
    const infC = [INF_X, SUP_TOP - u('interfacetHeight') + v.inferiorFacetLength / 2, u('inferiorInterfacetWidth') / 2 - topMid(infShape)];
    const inf = jointFace({ ...infShape, centre: infC });
    const infRoot = flatBar([behind(infShape, infC, 0, infC[1] - 1, -4.2), behind(infShape, infC, -1, infC[1] + 8, -4.4), [x0 - 6, -2, 12.5]], [[4.4, 2.8], [5.4, 3.2], [5, 2.6]], [1, 0, 0]);

    // the solid part of the arch between an upper and a lower joint process of one side
    const pars = flatBar([[29.5, yPed - 1.5, 16], [x0 - 4.5, yLam - 2, 13.5], behind(infShape, infC, 0, infC[1] + 2, -4)], [[4.4, 3.6], [4.6, 3], [4, 2.6]], [1, 0, 0]);

    // ---- the canal: a rounded triangle, cut clean through, so that no blend of the arch's pieces fills it ----
    const edge = u('canalWidth') / 2, most = v.interpedicularDistance / 2, apex = xBack() + v.canalDepth;
    const side = [[xBack() + 1.2, 6], [xBack() + 2.2, 9.6], [xPed - 2, most - 0.5], [xPed, most], [xCanal, edge], [xCanal + 2.6, edge - 2.4], [apex - 2.6, 5.6], [apex - 0.6, 2.4]];
    const ring = smoothClosed([[xBack() + 0.7, 0], ...side, [apex, 0], ...side.slice().reverse().map(([x, z]) => [x, -z])], 4);
    const canal = { sd: (x, y, z) => polygonSd(x, z, ring), box: [[xBack(), -34, -most - 1], [apex + 1, 28, most + 1]] };

    // ---- the openings for its vessels ----
    const veins = blob([dx + 0.8, -1.5, 0], [4.5, 2.6, 3.6]);
    // (small slits, unevenly placed)
    const hole = (c, a, b) => blob(c, [a, b, a]);
    const holes = [hole([-dx + 3.4, 1.5, 11.5], 1.4, 0.8), hole([-6.5, -3, 20.3], 1.2, 0.7), hole([-dx + 1.6, -4.5, 4.5], 1, 0.6), hole([5, 2.5, 19.8], 0.9, 0.6), hole([-dx + 2.2, -1, 6.8], 0.8, 0.5), hole([-1, -2.2, 20.6], 0.8, 0.5)];

    const joined = joinPieces([
      body, { ...pedicle, k: 2.5 }, { ...lamina, k: 4 }, { ...spinous, k: 3.5 }, { ...transverse, k: 4 }, { ...accessory, k: 2.5 },
      { ...supRoot, k: 3 }, { ...sup, k: 3.5 }, { ...mammillary, k: 3 }, { ...pars, k: 4 }, { ...infRoot, k: 4.5 }, { ...inf, k: 3.5 },
      { ...canal, cut: true, k: 1.2 }, { ...sup.clear, k: 1.8 }, { ...inf.clear, k: 1.8 }, { ...veins, cut: true, k: 1.2 }, ...holes.map(h => ({ ...h, cut: true, k: 0.8 })),
    ]);
    const sd = (x, y, z) => joined.sd(x, y, Math.abs(z));
    const axis = x => [x, yPed + tanS * (x - xPed), zPed + tanT * (x - xPed)];
    return { sd, sup, inf, supC, infC, yPed, zPed, axis, x0, yLam, run, tp };
  };

  // ---- the tuning: measure the field as the row defines each number, and correct what went in ----
  const measure = b => {
    const { sd } = b, dx = v.upperPlateDepth / 2, h = v.posteriorHeight / 2;
    // the end plates: width near the middle, depth on the midline, each the widest within 4 mm of the plate
    for (const [name, sign] of [['upper', 1], ['lower', -1]]) {
      let wide = -1e9, front = 1e9, back = -1e9;
      for (let y = h - 4; y <= h; y += 0.5) {
        for (let x = -7; x <= 5; x += 2) { const z = hitAlong(sd, [x, sign * y, 45], 2, -1); if (z !== null) wide = Math.max(wide, z); }
        const f = hitAlong(sd, [-45, sign * y, 0], 0, 1), k = hitAlong(sd, [dx + 6, sign * y, 0], 0, -1);
        if (f !== null) front = Math.min(front, f);
        if (k !== null && k < dx + 5) back = Math.max(back, k);
      }
      t.got(name + 'PlateWidth', 2 * wide);
      t.got(name + 'PlateDepth', back - front);
    }
    // heights at the front and back of the midline
    for (const [key, xs] of [['anteriorHeight', [-dx + 1, -dx + 2, -dx + 3]], ['posteriorHeight', [dx - 3, dx - 2, dx - 1]]]) {
      let top = -1e9, bottom = 1e9;
      for (const x of xs) for (const z of [0, 2]) {
        top = Math.max(top, hitAlong(sd, [x, 18, z], 1, -1) ?? -1e9);
        bottom = Math.min(bottom, hitAlong(sd, [x, -18, z], 1, 1) ?? 1e9);
      }
      t.got(key, top - bottom);
    }
    // the canal and the pedicles
    const pc = [xPed, b.yPed, b.zPed];
    t.got('interpedicularDistance', 2 * hitAlong(sd, [xPed, b.yPed, 0], 2, 1));
    t.got('pedicleWidth', (exitAt(sd, pc, [0, 0, 1]) + exitAt(sd, pc, [0, 0, -1])) * cosT);
    t.got('pedicleHeight', exitAt(sd, pc, [0, 1, 0]) + exitAt(sd, pc, [0, -1, 0]));
    // its line, from the middles of its sections at two places
    const mid = (x, c) => { const o = b.axis(x), d = [0, 0, 0]; d[c] = 1; return o[c] + (exitAt(sd, o, d) - exitAt(sd, o, d.map(q => -q))) / 2; };
    for (const [key, c] of [['pedicleTransverseAngle', 2], ['pedicleSagittalAngle', 1]]) t.got(key, Math.atan((mid(xPed + 0.5, c) - mid(xPed - 1.5, c)) / 2) / RAD);
    t.got('canalWidth', 2 * hitAlong(sd, [xCanal, b.yPed, 0], 2, 1));
    const inBody = [xBack() - 5, 4.5, 0], wall = inBody[0] + exitAt(sd, inBody, [1, 0, 0]);
    t.got('canalDepth', hitAlong(sd, [wall + 1, 4.5, 0], 0, 1) - wall);
    const L = lamina(b);
    t.got('laminaHeight', exitAt(sd, L.point, [0, 1, 0]) + exitAt(sd, L.point, [0, -1, 0]));
    t.got('laminaThickness', exitAt(sd, L.point, L.normal) + exitAt(sd, L.point, [-L.normal[0], 0, -L.normal[2]]));
    // the processes
    let tip = -1e9;
    for (let y = -16; y <= -4; y += 1) tip = Math.max(tip, hitAlong(sd, [90, y, 0], 0, -1) ?? -1e9);
    t.got('spinousLength', tip);
    const xS = v.spinousLength - 10, top = hitAlong(sd, [xS, 18, 0], 1, -1), bottom = hitAlong(sd, [xS, -40, 0], 1, 1);
    t.got('spinousHeight', top - bottom);
    t.got('spinousThickness', 2 * hitAlong(sd, [v.spinousLength - 17, hitAlong(sd, [v.spinousLength - 17, 18, 0], 1, -1) - 2.2, 20], 2, -1));
    let span = -1e9;
    for (let x = 25; x <= 40; x += 1) for (let y = -1; y <= 8; y += 1) span = Math.max(span, hitAlong(sd, [x, y, 60], 2, -1) ?? -1e9);
    t.got('transverseSpan', 2 * span);
    const p = b.tp(31), sw = v.transverseSweep * RAD, across = [Math.cos(sw), 0, -Math.sin(sw)];
    t.got('transverseHeight', exitAt(sd, p, [0, 1, 0]) + exitAt(sd, p, [0, -1, 0]));
    t.got('transverseThickness', exitAt(sd, p, across) + exitAt(sd, p, [-across[0], 0, -across[2]]));
  };
  // the joint faces, as the row defines them, on the points of each built face
  const measureFaces = b => {
    const across = [ca, 0, sa], angles = [], ys = {};
    for (const [name, f, n, sign] of [['superior', b.sup, [sa, 0, -ca], 1], ['inferior', b.inf, [-sa, 0, ca], -1]]) {
      const face = f.points(b.sd);
      const [low, high] = range(face, [0, 1, 0]);
      ys[name] = [low, high];
      t.got(name + 'FacetLength', high - low);
      const width = span(face, across), centre = middle(face, across);
      t.got(name + 'FacetWidth', width + (name === 'inferior' ? 0.15 : 0));   // (the simplified mesh reads this face that much wider than its field)
      const band = face.filter(p => Math.abs(p[1] - (low + high) / 2) < 3 && Math.abs(dot(p, across) - centre) < 0.36 * width);
      const [a, tilt] = fitCurve(band.map(p => [dot(p, across) - centre, dot(p, n)]));
      t.got(name === 'superior' ? 'superiorFacetDepth' : 'inferiorFacetConvexity', sign * a * (width / 2) ** 2);
      t.got(name + 'InterfacetWidth', 2 * middle(face.filter(p => (name === 'superior' ? p[1] > high - 1.6 : p[1] < low + 1.6)), [0, 0, 1]));
      angles.push(Math.atan2(sa, ca) / RAD - sign * Math.atan(tilt) / RAD);
    }
    t.got('interfacetHeight', ys.superior[1] - ys.inferior[0]);
    t.got('facetTransverseAngle', (angles[0] + angles[1]) / 2);
  };
  // the middle of the left lamina where it is measured, and the way through it
  const lamina = b => {
    const [ax, az] = b.run[1], [bx, bz] = b.run[2], f = (6 - az) / (bz - az), L = Math.hypot(bx - ax, bz - az);
    return { point: [ax + (bx - ax) * f, b.yLam, 6], normal: [(bz - az) / L, 0, -(bx - ax) / L] };
  };

  let b = build();
  for (let pass = 0; pass < 5; pass++) { measure(b); measureFaces(b); b = build(); }

  const face = (x, y, z) => Math.max(b.sup.mask(x, y, Math.abs(z)), b.inf.mask(x, y, Math.abs(z)));
  const H = v.posteriorHeight / 2;
  const rough = roughPlaces([
    // the end plates (porous), the spinous process' lower back edge, the processes' tips and the bumps
    [[0, H, 0], [15, 4, 20], 0.35], [[0, -H, 0], [15, 4, 21], 0.35],
    [[v.spinousLength - 4, -17, 0], [9, 12, 7], 0.45], [[v.spinousLength - 14, -19, 0], [9, 7, 7], 0.35],
    [[b.tp(40)[0], 4, 40], [6, 7, 6], 0.25], [[31, 12, 19], [5, 7, 5], 0.2],
  ], noise);
  const { dry, living } = surfaces(b.sd, (x, y, z) => rough(x, y, Math.abs(z)), (x, y, z) => v.facetCartilage * face(x, y, z));
  const box = [[-v.lowerPlateDepth / 2 - 6, -30, -v.transverseSpan / 2 - 3], [v.spinousLength + 4, 24, v.transverseSpan / 2 + 3]];
  const L = lamina(b);
  return {
    sd: cartilage ? living : dry, box, joint: face,
    // what the checks start from
    landmarks: {
      bodyHeight: v.posteriorHeight, discBelow: v.discHeightBelow, tip: v.spinousLength,
      pedicle: [xPed, b.yPed, b.zPed], pedicleBefore: b.axis(xPed - 1.5), pedicleBehind: b.axis(xPed + 0.5), canalMiddle: xCanal, lamina: L.point, laminaNormal: L.normal, transverse: b.tp(31),
      superiorFace: b.sup.point(0, 0), superiorNormal: [sa, 0, -ca], inferiorFace: b.inf.point(0, 0), inferiorNormal: [-sa, 0, ca], facetAcross: [ca, 0, sa],
    },
  };
}
