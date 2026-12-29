// Where the cords arrive (step mv-1c): the cords' fibres run on into the leaflet as relief of the leaflet's own surface, not as separate
// pieces laid on it. From where a cord touches the ventricular face a rounded ridge rises to the cord's own height and splits into strands
// that fan out, fork, now and then join, and sink into the leaflet over several millimetres; a low broad mound round the touching point is
// the tendon spreading out. reliefAt(u, v) says how far the face stands out there, how much of it is tendon (for the colour) and where it
// lies across the fibres (for their fine lines). It is a function of the leaflet's own (u, v), so it follows `open`. Pure and seeded;
// 1 unit = 1 mm. No source gives these shapes: they are our own, from photographs of human valves.
import { createRng } from '../../rng.js';
import { leafletPoint, leafletLength, wrapU, smooth, commissureDistance } from './mitralLeaflets.js';
import { noise, clamp, len, sub } from './mitralSurface.js';

// per kind: strands, the half angle of the fan (degrees), their length (mm)
const FAN = {
  rough: { n: 3, spread: 30, length: [2.6, 5.0] },
  strut: { n: 4, spread: 44, length: [4.2, 8.0] },
  commissural: { n: 3, spread: 48, length: [2.2, 3.8] },
  basal: { n: 3, spread: 34, length: [2.6, 4.6], lift: 1.25 },
};
export const FOOT_HEIGHT = 1.2;   // the ridge stands this many cord radii out where the cord touches the face

const profile = q => { if (q >= 1) return 0; const a = 1 - q * q; return a * Math.sqrt(a); };   // a rounded ridge with a soft foot

// one strand: points with half width and height along it
function path(x0, y0, th, reach, w0, w1, h0, rng, bend = 0.3, wig = 0.09, fade = 0.95) {
  const n = Math.max(4, Math.ceil(reach / 0.45)), pts = [], ph = rng.next() * 6;
  let x = x0, y = y0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ x, y, w: w0 + (w1 - w0) * t, h: h0 * Math.pow(Math.max(0, 1 - t), fade) * (1 + 0.12 * Math.sin(ph * 2 + t * 9)), t });
    const ang = th * (bend + (1 - bend) * smooth(0, 0.7, t)) + wig * Math.sin(ph + t * 8) * Math.min(1, 3 * t);
    x += Math.sin(ang) * reach / n; y += Math.cos(ang) * reach / n;
  }
  return pts;
}
// a strand's way in from under the cord: it rises out of nothing on the free side of the touching point, so that no strand has a blunt start
function lead(strand, from, rise = 1) {
  const p = strand[0], n = 4, head = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    head.push({ x: p.x * (0.3 + 0.7 * t), y: from + (p.y - from) * t, w: p.w * (0.45 + 0.55 * t), h: p.h * rise * smooth(0, 1, t), t: 0 });
  }
  return [...head, ...strand];
}

// the strands of one arrival, in its own coordinates: x across the leaflet, y along the way the fibres run (away from the free cord)
function strandsOf(a, room) {
  const rng = createRng('mitral-fan-' + a.seed), F = FAN[a.kind], r = a.r, H = FOOT_HEIGHT * r * (F.lift ?? 1);
  const spread = F.spread * Math.PI / 180, out = [];
  const F0 = a.foot;
  const n = F.n + (rng.chance(0.3) ? 1 : 0);
  const main = [];
  for (let k = 0; k < n; k++) {
    const th = -spread + 2 * spread * (k + 0.5) / n + rng.range(-0.16, 0.16);
    const reach = Math.min((1 - 0.25 * Math.abs(th) / spread) * rng.range(F.length[0], F.length[1]), room);
    const s = path(Math.sin(th) * r * 0.5, 0.25, th, reach, r * rng.range(1.0, 1.3), 0.22, H * rng.range(0.75, 0.95), rng);
    main.push({ s, th, reach });
    out.push(lead(s, -F0 * 0.35));
  }
  // most strands fork on the way; a few send a short bridge to their neighbour
  for (let k = 0; k < main.length; k++) {
    const m = main[k];
    if (m.reach > 1.6 && rng.chance(0.8)) {
      const i = Math.round((0.28 + rng.next() * 0.3) * (m.s.length - 1)), at = m.s[i], side = rng.chance(0.5) ? 1 : -1;
      const th = m.th + side * rng.range(0.3, 0.55);
      const child = path(at.x, at.y, th, Math.min(m.reach * rng.range(0.35, 0.6), Math.max(0.5, room - at.y)), at.w * 0.8, 0.16, at.h * 0.85, rng, 0.45, 0.14, 0.8);
      out.push(child);
    }
    if (k + 1 < main.length && rng.chance(0.4)) {
      const p = m.s[Math.round(0.25 * (m.s.length - 1))], o = main[k + 1].s, q = o[Math.round(0.6 * (o.length - 1))];
      const n2 = 5, mid = [];
      for (let i = 0; i <= n2; i++) {
        const t = i / n2, bow = 0.3 * Math.sin(Math.PI * t);
        mid.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t + bow, w: 0.28 + 0.1 * (1 - t), h: (p.h * (1 - t) + q.h * t) * 0.62 * (0.5 + 0.5 * Math.sin(Math.PI * (0.1 + 0.8 * t))), t });
      }
      out.push(mid);
    }
  }
  return out;
}

// Where the cord lies on the face, the face takes its shape: a ridge a little bigger than the cord's flattened section, in the same place, so
// that the cord goes into it with no edge; it runs on past the cord's end and sinks away. From the samples of the cord's end (a.feet,
// mitralCords.js): { y along the fibres, w half width, top height }.
function trunkOf(a) {
  const F = a.foot, out = [];
  for (let i = 0; i + 1 < a.feet.length; i++) {
    const p = a.feet[i], q = a.feet[i + 1];
    for (let k = 0; k < 5; k++) {
      const t = k / 5, r = p.r + (q.r - p.r) * t, e = p.e + (q.e - p.e) * t, y = p.y + (q.y - p.y) * t, lift = p.lift + (q.lift - p.lift) * t, b = r / Math.sqrt(e);
      out.push({ y, w: r * Math.sqrt(e) * 1.3, top: Math.max(0, lift + b) * 0.85 * smooth(-0.85 * F, -0.45 * F, y) });
    }
  }
  // past the cord's end the ridge runs on at the cord's own height, so that no hollow lies behind the end, and sinks away over 3 mm
  const last = out[out.length - 1], h0 = Math.max(last.top, 0.8 * a.r);
  for (let i = out.length - 1; i >= 0 && out[i].y > -0.3 * F; i--) out[i].top = Math.max(out[i].top, h0);
  for (let k = 1; k <= 10; k++) out.push({ y: last.y + k * 0.3, w: last.w * (1 - 0.03 * k), top: h0 * (1 - smooth(0, 1, k / 10)) });
  return out;
}
// the height of the cord's ridge at (x, y): its round section, and a soft foot (the fillet) at each side
function trunkHeight(trunk, x, y) {
  if (y <= trunk[0].y || y >= trunk[trunk.length - 1].y) return 0;
  let i = 0;
  while (trunk[i + 1].y < y) i++;
  const p = trunk[i], q = trunk[i + 1], t = (y - p.y) / (q.y - p.y || 1);
  const w = p.w + (q.w - p.w) * t, top = p.top + (q.top - p.top) * t, d = Math.abs(x);
  return d < w ? top * Math.pow(1 - (d / w) ** 2, 0.85) : 0;
}

// the whole relief of one set of arrivals, at `open`
export function buildRelief(arrivals, open) {
  const items = arrivals.map(a => {
    const e = 0.002, span = len(sub(leafletPoint(a.u + e, a.v, open), leafletPoint(a.u - e, a.v, open))) / (2 * e) || 1;
    const L = leafletLength(a.u), way = a.kind === 'basal' ? -1 : 1;
    // the fibres may not run over the ring or over the free edge
    const room = Math.max(1.0, (way > 0 ? a.v * L : (1 - a.v) * L) - 0.5);
    const strands = strandsOf(a, room), trunk = trunkOf(a), wide = Math.max(...trunk.map(p => p.w));
    const box = [-wide, wide, trunk[0].y, trunk[trunk.length - 1].y];
    for (const s of strands) for (const p of s) { box[0] = Math.min(box[0], p.x - p.w); box[1] = Math.max(box[1], p.x + p.w); box[2] = Math.min(box[2], p.y - p.w); box[3] = Math.max(box[3], p.y + p.w); }
    const mound = { rx: a.r * 3.6, ry: a.r * 5.6, h: a.r * (a.kind === 'strut' ? 0.95 : 0.7) };
    box[0] = Math.min(box[0], -mound.rx); box[1] = Math.max(box[1], mound.rx); box[2] = Math.min(box[2], -mound.ry + 1.2 * a.r); box[3] = Math.max(box[3], mound.ry + 1.2 * a.r);
    return { a, span, L, way, strands, trunk, wide, box, mound, ph: (a.u * 137.1 + a.v * 61.7) % 6.283 };
  });

  // where (u, v) lies for one arrival, or null when it is out of its reach
  const local = (it, u, v) => {
    const x = wrapU(u - it.a.u) * it.span;
    if (x < it.box[0] || x > it.box[1]) return null;
    const y = it.way * (it.a.v - v) * it.L;
    return y < it.box[2] || y > it.box[3] ? null : [x, y];
  };

  // { h: mm the face stands out, k: 0..1 how much tendon, fib: the fine lines across the fibres, -1..1 }
  function at(u, v) {
    let sum = 0, best = 0, across = 0, phase = 0, mound = 0;
    for (const it of items) {
      const q = local(it, u, v);
      if (!q) continue;
      const [x, y] = q;
      const mx = x / it.mound.rx, my = (y - 1.2 * it.a.r) / it.mound.ry, m = mx * mx + my * my;
      if (m < 1) mound += (it.mound.h * (1 - m) * (1 - m)) ** 4;
      const c = trunkHeight(it.trunk, x, y);
      if (c > 0) { sum += c * c; if (c > best) { best = c; across = x; phase = it.ph; } }
      for (let si = 0; si < it.strands.length; si++) {
        const s = it.strands[si];
        let own = 0, side = 0;
        for (let i = 0; i + 1 < s.length; i++) {
          const p = s[i], n = s[i + 1], dx = n.x - p.x, dy = n.y - p.y, L2 = dx * dx + dy * dy || 1e-9;
          const t = clamp(((x - p.x) * dx + (y - p.y) * dy) / L2);
          const ex = x - p.x - dx * t, ey = y - p.y - dy * t, d2 = ex * ex + ey * ey;
          const w = p.w + (n.w - p.w) * t;
          if (d2 >= w * w) continue;
          const val = (p.h + (n.h - p.h) * t) * profile(Math.sqrt(d2) / w);
          if (val > own) { own = val; side = (ex * dy - ey * dx) / Math.sqrt(L2); }
        }
        if (own > 0) {
          sum += own * own * 0.8;
          if (own > best) { best = own; across = side; phase = it.ph + si * 2.1; }
        }
      }
    }
    // the ridges (a soft union, so that neighbours flow into one another) on the low broad mound of the tendon
    const under = Math.sqrt(Math.sqrt(mound)), ridge = Math.sqrt(sum);
    // lower over the thin fan of the commissure, where the surface turns
    const h = (0.45 + 0.55 * smooth(0.0, 0.045, commissureDistance(u))) * Math.min(Math.sqrt(ridge * ridge + under * under), Math.max(best, under) + 0.35 * Math.min(best, under) + 0.08 * ridge);
    const k = smooth(0.025, 0.21, h);
    const fib = k > 0 ? Math.cos(across * 2 * Math.PI / 0.5 + phase + 2.5 * noise(u * 90, v * 14, 7.7)) * smooth(0.03, 0.16, best) : 0;
    return { h, k, fib };
  }

  // does any ridge or mound come within `margin` mm of (u, v)? (for the mesh: where it must be fine, and how fine: 2 where a cord goes
  // into the face, 1 where only its fibres or the mound are)
  function near(u, v, margin) {
    let fine = 0;
    for (const it of items) {
      const x = wrapU(u - it.a.u) * it.span;
      if (x < it.box[0] - margin || x > it.box[1] + margin) continue;
      const y = it.way * (it.a.v - v) * it.L;
      if (y < it.box[2] - margin || y > it.box[3] + margin) continue;
      // where the cord goes in
      if (Math.abs(y) < 1.1 && trunkHeight(it.trunk, Math.max(0, Math.abs(x) - margin), y) > 0.04) return 2;
      if (fine) continue;
      if (trunkHeight(it.trunk, Math.max(0, Math.abs(x) - margin), y) > 0.04) fine = 1;
      for (const s of it.strands) {
        for (let i = 0; i + 1 < s.length && !fine; i++) {
          const p = s[i], n = s[i + 1], dx = n.x - p.x, dy = n.y - p.y, L2 = dx * dx + dy * dy || 1e-9;
          const t = clamp(((x - p.x) * dx + (y - p.y) * dy) / L2);
          const d = Math.hypot(x - p.x - dx * t, y - p.y - dy * t), w = p.w + (n.w - p.w) * t, height = p.h + (n.h - p.h) * t;
          if (d < w + margin && height > 0.06) fine = 1;
        }
      }
      if (!fine && (x / (it.mound.rx * 0.8 + margin)) ** 2 + ((y - 1.2 * it.a.r) / (it.mound.ry * 0.8 + margin)) ** 2 < 1) fine = 1;
    }
    return fine;
  }
  return { at, near };
}
