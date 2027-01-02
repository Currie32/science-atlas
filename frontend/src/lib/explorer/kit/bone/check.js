// The row check (step sk-1): build a bone, measure it on its mesh, compare with the row; and see that it lies inside the skin.
import { buildBone, BUDGET } from './index.js';
import { slice, rayHits, span, middle, fitSphere, fitCircle, fitLine, vertices, add, sub, mul, dot, cross, unit } from './measure.js';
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
export const MEASURE = { femur: measureFemur };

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
  const missing = Object.keys(row.numbers).filter(k => !(k in got));
  return { rows, missing, triangles: { got: living.index.length / 3, budget: BUDGET[row.id] }, skin: depthUnderSkin(side === 'left' ? living : buildBone(row, { side }), row, side) };
}
