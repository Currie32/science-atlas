// Where the cords arrive (step mv-1b): on the leaflet's ventricular face each cord fans out into fine strands that run on as low ridges toward
// the ring and fade over several millimetres, with a thin web between them where they leave. Each strand is a narrow ribbon lying on the face,
// its edges sunk under it, so that it has no seam; its colour goes from the cord's to the leaflet's. The strut cords spread the widest. Pure
// and seeded; 1 unit = 1 mm. No source gives these shapes: they are our own, from photographs of human valves. Also the thin webs at the forks.
import { createRng } from '../../rng.js';
import { LEAFLET, wrapU } from './mitralLeaflets.js';
import { faceFrame, leafletColour, noise, C, mixc, mulc, clamp, add, sub, scl, cross, dot, len, unit, insertPoints } from './mitralSurface.js';

// per kind: how many strands, the half angle of the fan (degrees), their length (mm), the web's reach (mm)
const FAN = {
  rough: { n: 4, spread: 27, length: [2.2, 4.8], web: 2.3 },
  strut: { n: 7, spread: 46, length: [4.0, 7.4], web: 1.8 },
  commissural: { n: 3, spread: 22, length: [1.6, 3.2], web: 1.0 },
  basal: { n: 5, spread: 40, length: [2.4, 4.6], web: 2.4 },
};
const ACROSS = [-1.7, -0.9, 0, 0.9, 1.7], SINK = 0.13;
const profileAt = q => Math.pow(Math.max(0, 1 - (q / 1.7) ** 2), 1.6);

// a grid of points (nx by ny, row by row) into the mesh, each triangle turned to its own vertex's outward direction
function grid(out, nx, ny, at) {
  const first = out.P.length / 3, want = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const v = at(i, j);
    out.P.push(...v.p); out.COL.push(...v.c); want.push(v.n);
    if (out.NR) out.NR.push(...v.n);
  }
  const P = k => [out.P[k * 3], out.P[k * 3 + 1], out.P[k * 3 + 2]];
  for (let i = 0; i + 1 < nx; i++) for (let j = 0; j + 1 < ny; j++) {
    const a = first + i * ny + j, b = first + (i + 1) * ny + j;
    for (const t of [[a, b, b + 1], [a, b + 1, a + 1]]) {
      const f = cross(sub(P(t[1]), P(t[0])), sub(P(t[2]), P(t[0])));
      if (len(f) < 1e-9) continue;
      out.IDX.push(...(dot(f, want[t[0] - first]) >= 0 ? t : [t[0], t[2], t[1]]));
    }
  }
}

// the normal of a surface given as a function of two numbers, turned the same way as `up`
const normalOf = (f, a, b, da, db, up) => {
  const n = unit(cross(sub(f(a + da, b), f(a - da, b)), sub(f(a, b + db), f(a, b - db))));
  return len(n) ? (dot(n, up) < 0 ? scl(n, -1) : n) : up;
};

// the fan of one arrival
function fan(out, a, open, points) {
  const rng = createRng('mitral-fan-' + a.seed), F = FAN[a.kind], frame = faceFrame(a.u, a.v, open, points);
  const way = a.kind === 'basal' ? -1 : 1;   // basal cords come from the ring side and run on toward the edge
  const on = (x, y, lift) => frame.at(x, way * y, lift);
  const spread = F.spread * Math.PI / 180, cordC = mulc(C.cord, 1 + 0.06 * rng.range(-1, 1));
  const y0 = -0.55 * a.foot, x0 = 0;
  const room = Math.max(1.2, (way > 0 ? frame.room : frame.L - frame.room) - 0.6);
  const paint = (q, k) => {
    const leaf = leafletColour(q.u, q.v, false), streak = 1 + 0.09 * noise(q.p[0] * 2.4, q.p[1] * 2.4, q.p[2] * 2.4);
    return mixc(leaf, mulc(cordC, streak), k);
  };
  const strands = [];
  const n = F.n + (a.kind === 'strut' ? 0 : rng.chance(0.3) ? -1 : 0);
  for (let k = 0; k < n; k++) {
    const th = -spread + (2 * spread) * (k + 0.5) / n + rng.range(-0.12, 0.12);
    const reach = (1 - 0.3 * Math.abs(th) / spread) * rng.range(F.length[0], F.length[1]);
    strands.push({ th, reach: Math.min(reach, room + 0.5), h: a.r * rng.range(0.85, 1.25), ph: rng.next() * 6, wig: rng.range(0.05, 0.14), start: [x0 + Math.sin(th) * a.r * 0.5, y0 + rng.range(-0.2, 0.3)] });
  }
  // a few strands split once on the way
  for (const s of strands.slice()) if (rng.chance(0.45) && s.reach > 2) {
    const at = 0.4 + rng.next() * 0.2, th = s.th + (rng.chance(0.5) ? 1 : -1) * rng.range(0.22, 0.4);
    strands.push({ th, reach: s.reach * rng.range(0.4, 0.62), h: s.h * 0.6 * (1 - at * 0.6), ph: rng.next() * 6, wig: 0.06, start: [s.start[0] + Math.sin(s.th * (0.55 + 0.45 * at)) * s.reach * at, s.start[1] + Math.cos(s.th * (0.55 + 0.45 * at)) * s.reach * at] });
  }
  for (const s of strands) {
    const nx = Math.max(7, Math.round(s.reach / 0.4) + 3);
    const at = t => {
      const ang = s.th * (0.55 + 0.45 * t), w = s.wig * Math.sin(s.ph + t * 7) * Math.min(1, t * 3);
      return [s.start[0] + Math.sin(ang) * s.reach * t + Math.cos(ang) * w, s.start[1] + Math.cos(ang) * s.reach * t - Math.sin(ang) * w];
    };
    // the strand's surface as a function of how far along (t, 0..1) and across (q, in half widths)
    const surf = (t, q) => {
      const p = at(t), p2 = at(t + 0.05), p1 = at(t - 0.05);
      let tx = p2[0] - p1[0], ty = p2[1] - p1[1];
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const half = a.r * (0.75 - 0.5 * t) + 0.04, prof = profileAt(q);
      const h = s.h * 0.85 * Math.max(0, 1 - t) + 0.012, lift = h * prof - SINK * (1 - prof);
      return { ...on(p[0] - ty * q * half, p[1] + tx * q * half, lift), above: lift / (s.h * 0.85 + 0.012) };
    };
    grid(out, nx, ACROSS.length, (i, j) => {
      const t = i / (nx - 1), q = ACROSS[j], f = surf(t, q);
      const n = normalOf((u, v) => surf(u, v).p, t, q, 0.04, 0.12, f.n);
      // the colour goes by how far above the face it is, so that it is the leaflet's where it sinks into it
      return { p: f.p, n, c: paint(f, clamp((f.above - 0.2) / 0.75) * 0.95) };
    });
  }
  // the web: a thin veneer between the strands, its free edge dipping between them
  const na = 4 * strands.length + 1, nr = 5, angles = strands.slice(0, n).map(s => s.th);
  const lo = Math.min(...angles) - 0.12, hi = Math.max(...angles) + 0.12;
  const nw = Math.min(17, na);
  const web = (th, d) => {
    const near = Math.min(...angles.map(x => Math.abs(x - th)));
    const R = Math.min(room, F.web * (0.65 + 0.5 * Math.exp(-((near / 0.14) ** 2))) * (0.85 + 0.3 * noise(th * 3, a.u * 40, 0.7)));
    const lift = a.r * 0.45 * Math.pow(Math.max(0, 1 - d), 1.4) - SINK * d;
    return { ...on(x0 + Math.sin(th) * R * d, y0 - 0.1 + Math.cos(th) * R * d, lift), above: lift / (a.r * 0.45) };
  };
  grid(out, nw, nr, (i, j) => {
    const th = lo + (hi - lo) * i / (nw - 1), d = j / (nr - 1), f = web(th, d);
    const n = normalOf((u, v) => web(u, v).p, th, d, 0.06, 0.08, f.n);
    return { p: f.p, n, c: paint(f, clamp(f.above - 0.15) * 0.8) };
  });
}

export function arrivalGeometry(out, arrivals, open) {
  const points = insertPoints(arrivals, open);
  // none where the cord comes in at a commissure: the leaflet turns a tight corner there, and strands laid on it would stick out of it
  for (const a of arrivals) if (Math.abs(Math.abs(wrapU(a.u)) - LEAFLET.uc) > 0.028) fan(out, a, open, points);
}

// the thin webs at the forks: a membrane between two branches near where they part, its free edge hollow, two faces
const along = (pts, s) => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = len(sub(pts[i], pts[i - 1]));
    if (d + l >= s) return add(pts[i - 1], scl(sub(pts[i], pts[i - 1]), (s - d) / (l || 1)));
    d += l;
  }
  return pts[pts.length - 1];
};
export function webGeometry(out, webs) {
  const base = mixc(C.cord, C.cordTip, 0.45);
  webs.forEach((w, wi) => {
    const rng = createRng('mitral-web-' + wi), NS = 6, NT = 6, reach = w.reach * rng.range(0.8, 1.15);
    const pt = (i, j) => { const t = j / (NT - 1), s = reach * (i / (NS - 1)) * (1 - 0.6 * Math.sin(Math.PI * t)); return add(scl(along(w.a, s), 1 - t), scl(along(w.b, s), t)); };
    for (const side of [1, -1]) {
      grid(out, NS, NT, (i, j) => {
        const p = pt(i, j), a = pt(Math.min(NS - 1, i + 1), j), b = pt(Math.max(0, i - 1), j), c = pt(i, Math.min(NT - 1, j + 1)), d = pt(i, Math.max(0, j - 1));
        let n = unit(cross(sub(a, b), sub(c, d)));
        if (!len(n)) n = [0, 0, 1];
        const q = add(p, scl(n, side * 0.025));
        return { p: q, n: scl(n, side), c: mulc(base, 1 + 0.07 * noise(q[0] * 1.6, q[1] * 1.6, q[2] * 1.6)) };
      });
    }
  });
}
