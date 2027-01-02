// The row check (step sk-1): build a bone, measure it on its mesh, compare with the row; and see that it lies inside the skin.
import { buildBone, BUDGET } from './index.js';
import { slice, rayHits, span, range, middle, fitSphere, fitCircle, fitLine, fitCurve, vertices, add, sub, mul, dot, cross, unit } from './measure.js';
import { PLACE } from './place.js';
import { bodyFrame, bodySd } from '../body/index.js';

const deg = 180 / Math.PI, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const TOLERANCE = 0.02;
const FLOOR = { mm: 0.15, deg: 0.3 };   // (a mesh of 60 000 triangles is no finer than this)

// what the thighbone's mesh says for each number of its row. `dry` is the bare bone (as measured on a skeleton or a scan), `living` with cartilage.
export function measureFemur(dry, living, row) {
  const v = Object.fromEntries(Object.entries(row.numbers).map(([k, n]) => [k, n.v])), L = v.maxLength, lm = dry.landmarks, P = vertices(dry);
  const got = {};
  // the head: a ball fitted to its inner two thirds (the pit left out)
  let H = lm.head, R = lm.headRadius;
  for (let it = 0; it < 3; it++) {
    const fit = fitSphere(P.filter(p => Math.abs(dist(p, H) - R) < 1.2 && dot(sub(p, H), lm.neckToHead) > 0.15 * R && dist(p, lm.pit) > 11));
    H = fit.centre; R = fit.radius;
  }
  got.headDiameter = 2 * R;
  // greatest length: the head against the inner condyle
  const headSide = P.filter(p => p[1] > H[1] - R / 2 && dist(p, H) < R + 1.5), foot = P.filter(p => p[1] < 20 && p[2] < 0);
  got.maxLength = headSide.reduce((m, a) => foot.reduce((n, b) => Math.max(n, dist(a, b)), m), 0);
  // the neck's line: from the head's middle through the middles of the neck's sections
  const up = [0, 1, 0];
  let e = mul(lm.neckToHead, -1), pN, qN;
  const near = t => { const o = add(H, mul(e, t)); return slice(dry, o, e).filter(p => dist(p, o) < 23); };   // (the neck only: the trochanter lies further out)
  const frameOf = () => { pN = unit(sub(up, mul(e, dot(up, e)))); qN = cross(pN, e); };
  for (let it = 0; it < 4; it++) {
    frameOf();
    let sum = [0, 0, 0], n = 0;
    for (let t = R + 0.6; t < R + 5.5; t += 1) {
      const s = near(t), o = add(H, mul(e, t)), q = s.map(p => sub(p, o));
      sum = add(sum, unit(sub(add(o, add(mul(pN, middle(q, pN)), mul(qN, middle(q, qN)))), H))); n++;
    }
    e = unit(mul(sum, 1 / n));
  }
  frameOf();
  let narrow = Infinity;
  for (let t = R + 0.6; t < 40; t += 0.5) narrow = Math.min(narrow, span(near(t), pN));
  got.neckDiameter = narrow;
  const hits = rayHits(dry, H, e);
  got.upperEpiphysealLength = hits[hits.length - 1] + R;
  // the shaft: the middles of its sections give its lean and its bow
  const level = y => slice(dry, [0, y, 0], up);
  const mids = [];
  for (let y = 0.22 * L; y <= 0.72 * L; y += 6) { const s = level(y); mids.push([y, middle(s, [1, 0, 0]), middle(s, [0, 0, 1])]); }
  const lean = fitLine(mids.map(m => [m[0], m[2]]))[0], axis = unit([0, 1, lean]);
  got.bowRadius = fitCircle(mids.map(m => [m[0], m[1]])).radius;
  const toHead = mul(e, -1);
  got.neckShaftAngle = 180 - Math.acos(dot(toHead, axis)) * deg;
  // the turn forward: against the line across the back of the two condyles
  const hindmost = sign => P.filter(p => p[1] < 45 && p[2] * sign > 5).reduce((a, p) => (p[0] > a[0] ? p : a));
  const med = hindmost(-1), lat = hindmost(1), toMid = unit([med[0] - lat[0], 0, med[2] - lat[2]]), forward = [toMid[2], 0, -toMid[0]];
  const across = sub(toHead, mul(axis, dot(toHead, axis)));
  got.anteversion = Math.atan2(dot(across, forward), dot(across, toMid)) * deg;
  // the lower end
  const low = P.filter(p => p[1] < 75);
  got.bicondylarWidth = span(low, [0, 0, 1]);
  got.medialCondyleDepth = span(P.filter(p => p[1] < 60 && p[2] < -10), [1, 0, 0]);
  got.lateralCondyleDepth = span(P.filter(p => p[1] < 60 && p[2] > 10), [1, 0, 0]);
  for (const [name, f] of [['Supracondylar', 0.2], ['35', 0.35], ['Mid', 0.5], ['65', 0.65], ['Subtrochanteric', 0.8]]) {
    const s = level(f * L);
    got['shaftWidth' + name] = span(s, [0, 0, 1]) / Math.hypot(1, lean);
    got['shaftDepth' + name] = span(s, [1, 0, 0]);
  }
  // the notch, at half its height (15 mm above the condyles' underside)
  const from = [24, 15, lm.notchMiddle];
  got.notchWidth = rayHits(dry, from, [0, 0, 1])[0] + rayHits(dry, from, [0, 0, -1])[0];
  const behind = [med[0] + 12, 15, lm.notchMiddle];
  got.notchDepth = med[0] - (behind[0] - rayHits(dry, behind, [-1, 0, 0])[0]);
  // cartilage: how much further out the living bone's surface is, on the head's upper inner face and under the inner condyle
  const dir = unit(add(toHead, mul(pN, 0.7)));
  got.headCartilage = rayHits(living, H, dir)[0] - rayHits(dry, H, dir)[0];
  const lowest = m => Math.min(...vertices(m).filter(p => p[2] < 0 && p[1] < 10).map(p => p[1]));
  got.condyleCartilage = lowest(dry) - lowest(living);
  return got;
}

// what the third lumbar vertebra's mesh says for each number of its row. Lengths are taken on the bare bone, on the left side where paired.
export function measureL3(dry, living, row) {
  const v = Object.fromEntries(Object.entries(row.numbers).map(([k, n]) => [k, n.v])), lm = dry.landmarks, P = vertices(dry);
  const got = {}, dx = v.upperPlateDepth / 2, h = v.posteriorHeight / 2;
  const both = (o, d, m = dry) => rayHits(m, o, d)[0] + rayHits(m, o, mul(d, -1))[0];
  // the end plates, within 4 mm of each: width near the middle of the body, depth on the midline
  for (const [name, sign] of [['upper', 1], ['lower', -1]]) {
    const plate = P.filter(p => p[1] * sign > h - 4);
    got[name + 'PlateWidth'] = span(plate.filter(p => p[0] > -8 && p[0] < 6), [0, 0, 1]);
    got[name + 'PlateDepth'] = span(plate.filter(p => Math.abs(p[2]) < 1.5 && p[0] < dx + 5), [1, 0, 0]);
  }
  got.anteriorHeight = span(P.filter(p => Math.abs(p[2]) < 2.5 && p[0] < -dx + 3.5), [0, 1, 0]);
  got.posteriorHeight = span(P.filter(p => Math.abs(p[2]) < 2.5 && p[0] > dx - 3.5 && p[0] < dx - 0.5), [0, 1, 0]);
  // the canal and the pedicles
  const [xP, yP, zP] = lm.pedicle, cosT = Math.cos(v.pedicleTransverseAngle / deg);
  got.interpedicularDistance = 2 * rayHits(dry, [xP, yP, 0], [0, 0, 1])[0];
  got.canalWidth = 2 * rayHits(dry, [lm.canalMiddle, yP, 0], [0, 0, 1])[0];
  got.pedicleWidth = both(lm.pedicle, [0, 0, 1]) * cosT;
  got.pedicleHeight = both(lm.pedicle, [0, 1, 0]);
  // the pedicle's line, from the middles of two of its sections
  const mid = (o, c) => { const d = [0, 0, 0]; d[c] = 1; return o[c] + (rayHits(dry, o, d)[0] - rayHits(dry, o, mul(d, -1))[0]) / 2; };
  const slant = c => Math.atan((mid(lm.pedicleBehind, c) - mid(lm.pedicleBefore, c)) / (lm.pedicleBehind[0] - lm.pedicleBefore[0])) * deg;
  got.pedicleTransverseAngle = slant(2);
  got.pedicleSagittalAngle = slant(1);
  const wall = rayHits(dry, [dx - 5, 4.5, 0], [1, 0, 0]);
  got.canalDepth = wall[1] - wall[0];
  got.laminaHeight = both(lm.lamina, [0, 1, 0]);
  got.laminaThickness = both(lm.lamina, lm.laminaNormal);
  // the processes
  const spinous = P.filter(p => Math.abs(p[2]) < 8 && p[0] > dx + 16), tip = range(spinous, [1, 0, 0])[1];
  got.spinousLength = tip;
  const xS = v.spinousLength - 10, xT = v.spinousLength - 17;
  got.spinousHeight = 58 - rayHits(dry, [xS, 18, 0], [0, -1, 0])[0] - rayHits(dry, [xS, -40, 0], [0, 1, 0])[0];
  got.spinousThickness = both([xT, 18 - rayHits(dry, [xT, 18, 0], [0, -1, 0])[0] - 2.2, 0], [0, 0, 1]);
  got.transverseSpan = span(P, [0, 0, 1]);
  const sweep = v.transverseSweep / deg;
  got.transverseHeight = both(lm.transverse, [0, 1, 0]);
  got.transverseThickness = both(lm.transverse, [Math.cos(sweep), 0, -Math.sin(sweep)]);
  // the joint faces: the vertices that carry cartilage
  const faces = P.filter((p, i) => dry.joint[i] > 0.5 && p[2] > 0), across = lm.facetAcross;
  const angles = [];
  for (const [name, face, n, sign] of [['superior', faces.filter(p => p[1] > -3), lm.superiorNormal, 1], ['inferior', faces.filter(p => p[1] < -6), lm.inferiorNormal, -1]]) {
    const [low, high] = range(face, [0, 1, 0]);
    got[name + 'FacetLength'] = high - low;
    got[name + 'FacetWidth'] = span(face, across);
    // its middle part (the edges are rounded away from the face's own curve)
    const centre = middle(face, across), band = face.filter(p => Math.abs(p[1] - (low + high) / 2) < 3 && Math.abs(dot(p, across) - centre) < 0.36 * got[name + 'FacetWidth']);
    const [a, tilt] = fitCurve(band.map(p => [dot(p, across) - centre, dot(p, n)]));
    got[name === 'superior' ? 'superiorFacetDepth' : 'inferiorFacetConvexity'] = sign * a * (got[name + 'FacetWidth'] / 2) ** 2;
    const border = face.filter(p => (name === 'superior' ? p[1] > high - 1.6 : p[1] < low + 1.6));
    got[name + 'InterfacetWidth'] = 2 * middle(border, [0, 0, 1]);
    angles.push((Math.atan2(across[2], across[0]) - sign * Math.atan(tilt)) * deg);
  }
  got.interfacetHeight = range(faces.filter(p => p[1] > -3), [0, 1, 0])[1] - range(faces.filter(p => p[1] < -6), [0, 1, 0])[0];
  got.facetTransverseAngle = (angles[0] + angles[1]) / 2;
  const behind = sub(lm.superiorFace, mul(lm.superiorNormal, 3));
  got.facetCartilage = rayHits(living, behind, lm.superiorNormal)[0] - rayHits(dry, behind, lm.superiorNormal)[0];
  return got;
}
export const MEASURE = { femur: measureFemur, l3: measureL3 };
// numbers of a row that are not the bone's own: the gap to the next bone (it sets the bone's place)
const NEIGHBOUR = ['discHeightBelow'];

// how deep under the skin the bone lies at its shallowest (cm; negative = it pokes out), and where
export function depthUnderSkin(bone, row, side = 'left') {
  const frame = bodyFrame(), place = PLACE[row.id](bone, frame, side);
  let least = Infinity, at = null;
  for (const p of vertices(bone)) {
    const q = place(p), d = -bodySd(q[0], q[1], q[2], frame);
    if (d < least) { least = d; at = q; }
  }
  return { least, at };
}

// { rows: [{ key, unit, want, got, off, ok }], triangles: { got, budget }, skin }
export function checkBone(row, { side = 'left' } = {}) {
  const dry = buildBone(row, { side: 'left', cartilage: false }), living = buildBone(row, { side: 'left' });
  const got = MEASURE[row.id](dry, living, row);
  const rows = Object.entries(row.numbers).filter(([k]) => k in got).map(([key, n]) => {
    const off = got[key] - n.v;
    return { key, unit: n.unit, want: n.v, got: got[key], off, ok: Math.abs(off) <= Math.max(TOLERANCE * Math.abs(n.v), FLOOR[n.unit]) };
  });
  const missing = Object.keys(row.numbers).filter(k => !(k in got) && !row.numbers[k].shape && !NEIGHBOUR.includes(k));
  return { rows, missing, triangles: { got: living.index.length / 3, budget: BUDGET[row.id] }, skin: depthUnderSkin(side === 'left' ? living : buildBone(row, { side }), row, side) };
}
