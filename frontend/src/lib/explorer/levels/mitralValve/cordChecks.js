// The checks the valve's test makes of its cords (step mv-1b). Test code only: nothing that draws imports it. A cord is a chain of tubes
// ({ pts, r, kind }); each must grow out of a muscle (its signed distance) or, for a basal cord, the wall behind the ring, or out of another
// tube, and each must end inside a leaflet or inside another tube.
import { leafletPoint, leafletThickness } from '../../kit/heart/mitralLeaflets.js';
import { theta, ringAt, innerRadius } from '../../kit/heart/ventricleShape.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const TOLERANCE = 0.2;   // mm

// how far p is outside the tube (negative: inside)
function outsideTube(p, t) {
  let best = Infinity;
  for (let i = 0; i + 1 < t.pts.length; i++) {
    const a = t.pts[i], b = t.pts[i + 1], ab = b.map((v, k) => v - a[k]), q = p.map((v, k) => v - a[k]);
    const s = Math.max(0, Math.min(1, (q[0] * ab[0] + q[1] * ab[1] + q[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
    best = Math.min(best, Math.hypot(q[0] - ab[0] * s, q[1] - ab[1] * s, q[2] - ab[2] * s) - (t.r[i] + (t.r[i + 1] - t.r[i]) * s));
  }
  return best;
}

// how far p is outside the ventricle's wall under the ring (kit/heart/ventricleShape.js: its inner face and its top)
function outsideWall(p) {
  const t = theta(p[0], p[2]), h = -p[1];
  return Math.max(innerRadius(t, h) - Math.hypot(p[0], p[2]), ringAt(t).top - h, 0);
}

// the leaflets' middle surface as points, to ask how far a point is outside a leaflet's face
function leafletDistance(open, offset) {
  const grid = [];
  for (let i = 0; i < 800; i++) for (let j = 0; j <= 160; j++) grid.push([i / 800, j / 160, leafletPoint(i / 800, j / 160, open)]);
  return p => {
    let best = Infinity, at = null;
    for (const g of grid) {
      const q = g[2], d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      if (d < best) { best = d; at = g; }
    }
    return Math.sqrt(best) - (offset ? offset(at[0], at[1], at[2]) : leafletThickness(at[0], at[1]) / 2);
  };
}

export function cordFaults(tubes, muscles, open, offset) {
  const outLeaf = leafletDistance(open, offset);
  const rooted = t => muscles.some(sd => sd(...t.pts[0]) <= TOLERANCE) || (t.kind === 'basal' && outsideWall(t.pts[0]) <= TOLERANCE);
  const reached = new Set(), queue = tubes.filter(rooted);
  queue.forEach(t => reached.add(t));
  while (queue.length) {
    const parent = queue.pop();
    for (const t of tubes) if (!reached.has(t) && outsideTube(t.pts[0], parent) <= TOLERANCE) { reached.add(t); queue.push(t); }
  }
  const at = p => p.map(v => +v.toFixed(1)).join(',');
  const rootless = tubes.filter(t => !rooted(t) && !tubes.some(o => o !== t && outsideTube(t.pts[0], o) <= TOLERANCE)).map(t => at(t.pts[0]));
  const loose = tubes.filter(t => !reached.has(t)).map(t => at(t.pts[0]));
  const ends = [];
  for (const t of tubes) {
    const p = t.pts[t.pts.length - 1];
    if (tubes.some(o => o !== t && outsideTube(p, o) <= TOLERANCE)) continue;
    if (outLeaf(p) > TOLERANCE) ends.push(at(p));
  }
  return { rootless, loose, ends };
}

// the mean width (mm) of each kind of cord over its free middle (not the flare at a muscle, not the foot on a leaflet), by length
export function cordWidths(tubes) {
  const kinds = { marginal: ['rough', 'commissural'], basal: ['basal'], strut: ['strut'] };
  const out = {};
  for (const [name, list] of Object.entries(kinds)) {
    let total = 0, sum = 0, thinnest = Infinity, widest = 0;
    for (const t of tubes.filter(x => list.includes(x.kind))) {
      const end = t.ins ? t.free : t.pts.length - 1;
      let d = 0;
      const acc = t.pts.map((p, i) => { if (i) d += dist(p, t.pts[i - 1]); return d; });
      for (let i = 1; i <= end; i++) {
        if (acc[i - 1] < 2.5 || acc[i] > acc[end] - 1) continue;
        const l = acc[i] - acc[i - 1], w = t.r[i - 1] + t.r[i];
        total += l; sum += l * w; thinnest = Math.min(thinnest, w); widest = Math.max(widest, w);
      }
    }
    out[name] = { mean: sum / total, thinnest, widest };
  }
  return out;
}
