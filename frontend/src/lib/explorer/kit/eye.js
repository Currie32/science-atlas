// The human eyeball (step 6s26), as its own object: the left eye of the whole-body level (the right is its mirror in z). Pure maths, no randomness (the iris' fibres
// are a fixed sum of sines): the same input gives the same bytes.
//
// Two meshes, in the body's axes (cm; the eye looks toward -x), at the centre of the globe `c` of kit/body.js EYE:
//  - `globe` (opaque, vertex colours): the sclera, the limbus (the dark ring where the sclera meets the cornea), the iris (brown, with the radial fibres, the paler ring round the pupil,
//    the dark ring at its edge) and the pupil. The sclera is an ellipsoid with the semi-axes of EYE.r (bekerman-2014); the iris lies 0.3 mm behind the plane of the limbus, as in life,
//    and its pupil edge a little forward of its root (the lens pushes it forward).
//  - `cornea` (a clear dome, drawn translucent and glossy): a spherical cap of radius EYE.corneaRadius, 11.77 mm across at its base (rufer-2005), standing 1.1 mm in front of the sclera's
//    sphere (the apex of the cornea is 1.27 cm from the middle of the globe: the axial length 24.1 mm with the 11.5 mm behind it).
// The surfaces are surfaces of revolution round the optical axis, built from one profile (a, rho): a toward the front, rho from the axis; the ellipsoid's three semi-axes
// squeeze the circle into the ellipse (y and z).
const TAU = Math.PI * 2;

// the colours (linear-ish sRGB hex, the artist's choice: an average man's eye is brown: about 4 in 10 men of European descent have brown eyes, more worldwide; no source: shape)
export const EYE_COLOURS = {
  sclera: [0.91, 0.88, 0.83], scleraEdge: [0.84, 0.76, 0.72],    // white, a little warm; the corners are a little pink
  limbus: [0.23, 0.19, 0.16],                                    // the dark ring where the sclera meets the cornea
  irisOuter: [0.20, 0.11, 0.06], irisMid: [0.33, 0.19, 0.095], irisInner: [0.48, 0.30, 0.15],   // dark brown at the edge, brown, a lighter brown round the pupil
  pupil: [0.015, 0.012, 0.012],
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sstep = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

// a surface of revolution from a profile of [a, rho, colourFn(phi) -> [r, g, b]] nodes (outward normals computed from the profile, then squeezed by the ellipsoid)
function revolve(profile, R, segments) {
  const rows = profile.length, position = new Float32Array(rows * (segments + 1) * 3), normal = new Float32Array(position.length), color = new Float32Array(position.length), index = [];
  const [, ry, rz] = R, mean = (ry + rz) / 2;   // the profile is in a circle of radius `mean` for rho; a is in the x semi-axis' units already
  for (let i = 0; i < rows; i++) {
    const prev = profile[Math.max(0, i - 1)], next = profile[Math.min(rows - 1, i + 1)];
    let ta = next[0] - prev[0], tr = next[1] - prev[1]; const tl = Math.hypot(ta, tr) || 1; ta /= tl; tr /= tl;
    const na = -tr, nr = ta;   // the normal in (a, rho): the profile runs from the back pole outward and forward, so (-tr, ta) points out of the surface
    for (let k = 0; k <= segments; k++) {
      const phi = TAU * k / segments, cp = Math.cos(phi), sp = Math.sin(phi), o = (i * (segments + 1) + k) * 3;
      const a = profile[i][0], rho = profile[i][1];
      position[o] = -a; position[o + 1] = rho * cp * (ry / mean); position[o + 2] = rho * sp * (rz / mean);
      // the normal of the squeezed surface: the inverse of the squeeze on the normal's axes
      let nx = -na, ny = nr * cp / (ry / mean), nz = nr * sp / (rz / mean); const l = Math.hypot(nx, ny, nz) || 1;
      normal[o] = nx / l; normal[o + 1] = ny / l; normal[o + 2] = nz / l;
      const c = profile[i][2](phi); color[o] = c[0]; color[o + 1] = c[1]; color[o + 2] = c[2];
    }
  }
  for (let i = 0; i < rows - 1; i++) for (let k = 0; k < segments; k++) {
    const a = i * (segments + 1) + k, b = a + 1, c = a + segments + 1, d = c + 1;
    index.push(a, c, b, b, c, d);
  }
  return { position, normal, color, index: Uint32Array.from(index) };
}

// the fibres of the iris: a fixed sum of sines round the pupil (a hash of the angle would need a random stream; this is smooth, and the same every time)
const fibre = (phi, f) => 0.5 + 0.5 * (0.55 * Math.sin(phi * 61 + 1.3 * f) + 0.3 * Math.sin(phi * 97 + 2.1 + f) + 0.15 * Math.sin(phi * 143 + 0.7 * f));

// -> { globe, cornea }: { position, normal, color?, index } of the left eye, in cm, centred on (0, 0, 0) of its own (the caller adds EYE.c * scale); `scale` is the body's scale
export function eyeGeometry(EYE, { scale = 1, segments = 64 } = {}) {
  const [X, Y, Z] = EYE.r, mean = (Y + Z) / 2, rLimbus = EYE.corneaDiameter / 2;
  // the sclera: from the back pole (theta 180) to the limbus (theta where rho = rLimbus), on the ellipsoid
  const thetaL = Math.asin(rLimbus / mean), aLimbus = X * Math.cos(thetaL);
  const profile = [];
  const nS = 20;
  for (let i = 0; i <= nS; i++) {
    const th = Math.PI - (Math.PI - thetaL) * i / nS, a = X * Math.cos(th), rho = mean * Math.sin(th);
    profile.push([a, rho, phi => {
      const corner = Math.pow(Math.abs(Math.sin(phi)), 10);   // toward the two corners (phi = 90 and 270 degrees: along z)
      const back = sstep((th - 1.2) / 1.2);   // toward the back: a little darker (in the shade of the lids)
      const c = mix(EYE_COLOURS.sclera, EYE_COLOURS.scleraEdge, 0.55 * corner * sstep((2.1 - th) / 1.2 + 0.2) + 0.1 * back);
      const v = 1 - 0.05 * back + 0.015 * Math.sin(phi * 23 + th * 9);   // a little unevenness
      return [c[0] * v, c[1] * v, c[2] * v];
    }]);
  }
  // the limbus: a thin ring, a step back to the root of the iris
  const aRoot = aLimbus - EYE.irisDepth;
  const limbus = () => EYE_COLOURS.limbus;
  profile[profile.length - 1][2] = () => mix(EYE_COLOURS.sclera, EYE_COLOURS.limbus, 0.55);
  profile.push([aLimbus + 0.0005, rLimbus * 0.995, limbus]);
  profile.push([aRoot + 0.005, rLimbus * 0.985, limbus]);
  // the iris: from its root to the edge of the pupil, in 10 rings; the colour along the radius and the fibres round it
  const rPupil = EYE.pupilRadius, aPupilEdge = aRoot + 0.045, nI = 8;
  for (let i = 0; i <= nI; i++) {
    const t = i / nI, rho = rLimbus * 0.985 + (rPupil - rLimbus * 0.985) * t, a = aRoot + (aPupilEdge - aRoot) * (0.15 * t + 0.85 * t * t);
    profile.push([a, rho, phi => {
      const f = fibre(phi, t * 5), g = fibre(phi * 1.7 + 3, t * 3);
      const base = t < 0.5 ? mix(EYE_COLOURS.irisOuter, EYE_COLOURS.irisMid, sstep(t / 0.5)) : mix(EYE_COLOURS.irisMid, EYE_COLOURS.irisInner, sstep((t - 0.5) / 0.4));
      const ring = t > 0.9 ? mix(base, EYE_COLOURS.limbus, sstep((t - 0.9) / 0.1)) : base;   // the dark edge of the pupil's rim
      const v = 0.78 + 0.34 * f + 0.1 * (g - 0.5);
      return [ring[0] * v, ring[1] * v, ring[2] * v];
    }]);
  }
  // the pupil: its edge a little darker, then black to the middle, a shallow dish
  profile.push([aPupilEdge - 0.006, rPupil * 0.98, () => EYE_COLOURS.pupil]);
  profile.push([aPupilEdge - 0.02, rPupil * 0.5, () => EYE_COLOURS.pupil]);
  profile.push([aPupilEdge - 0.03, 0, () => EYE_COLOURS.pupil]);
  const globe = revolve(profile, [X, Y, Z], segments);
  // the cornea: a cap of the sphere of radius corneaRadius whose base circle is the limbus; its apex stands sag in front of the sclera's sphere at the limbus
  const Rc = EYE.corneaRadius, sag = Rc - Math.sqrt(Rc * Rc - rLimbus * rLimbus), apex = aLimbus + sag, cc = [];
  const nC = 8, rEnd = rLimbus * 1.02;   // (a little past the limbus, where it is under the sclera's surface)
  for (let i = 0; i <= nC; i++) {
    const rho = rEnd * (1 - i / nC), a = apex - Rc + Math.sqrt(Rc * Rc - rho * rho);   // from the rim to the apex
    cc.push([a + 0.002, rho, () => [1, 1, 1]]);
  }
  const cornea = revolve(cc, [X, Y, Z], segments);   // (from the rim to the apex)
  const out = { globe, cornea, stats: { apex, aLimbus, aRoot, axialLength: X + apex, corneaSag: sag } };
  if (scale !== 1) for (const m of [globe, cornea]) for (let i = 0; i < m.position.length; i++) m.position[i] *= scale;
  return out;
}

// ---- the opening between the lids, and the inner corner (6s47) ----
// The palpebral fissure in the front plane: (u, v) about the point (open.z, open.y) turned by open.tilt, u toward the outer corner. It is the almond of the two circles through (+-a, 0)
// (the upper lid more curved than the lower) united with the tear lake's tail: past the globe the two margins run nearly parallel to a small round end (open.tail, a capsule from
// (u0, v0) to (u1, v1) of radius r0 to r). The skin's cut (kit/body.js eyeOpening) and the rim of the lids below both use this one outline; `grow` widens the tail only (the skin is cut a
// little wider there than the rim, whose tube covers the cut edge: the skin's 2.5 mm cells cannot hold a canal 3 mm wide).
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
export function openingSd(u, v, open, grow = 0) {
  const Ru = (open.a ** 2 + open.hu ** 2) / (2 * open.hu), Rl = (open.a ** 2 + open.hl ** 2) / (2 * open.hl);
  const almond = -smin(-(Math.hypot(u, v - open.hu + Ru) - Ru), -(Math.hypot(u, v + open.hl - Rl) - Rl), open.sharp);
  const t = open.tail, du = t.u1 - t.u0, dv = t.v1 - t.v0;
  let q = ((u - t.u0) * du + (v - t.v0) * dv) / (du * du + dv * dv); q = q < 0 ? 0 : q > 1 ? 1 : q;
  return smin(almond, Math.hypot(u - t.u0 - du * q, v - t.v0 - dv * q) - t.r0 - (t.r - t.r0) * q - grow, t.k);   // (a little narrower toward its end: r0 to r)
}

// The margins of the lids (6s26) and the inner corner of the eye (6s47), in one mesh.
//  - The rim: a thin tube round the outline of the opening. The upper margin dark (the line of the lashes, fading out before both corners: there are none along the tear lake), the lower
//    margin the pink of the lid's edge. The skin is meshed in cells of 2.5 mm, which cannot hold an edge 1.5 mm thick: its cut edge is ragged, and this rim is the edge. Over the globe it
//    lies on the globe; toward the inner corner it comes forward to the skin's own surface (`surface(y, z)`: the x of the skin's front beside the opening, cm), where the globe has ended.
//  - The tear lake: the pink floor behind the margins at the inner corner (conjunctiva), with the caruncle on it (a soft, slightly lumpy mound about 5 mm high and 3 mm wide, alfarhan-2025;
//    most of its height is behind the lids) and the semilunar fold, a thin paler crescent between it and the white (shape). Its lateral edge dives under the globe.
// `open` is EYE_OPEN of kit/body.js. Returns { position, normal, color, index } in cm about the middle of the globe (the same frame as eyeGeometry's), `scale` the body's scale, and
// { stats: { inner, outer } } the two corners (where the margins meet), { rim, lake } vertex counts and `mound` the caruncle's height over the floor per vertex of the lake.
export const LID_COLOURS = { lash: [0.025, 0.017, 0.013], margin: [0.34, 0.13, 0.095], canthus: [0.27, 0.095, 0.065], floor: [0.3, 0.075, 0.07], caruncle: [0.62, 0.17, 0.15], fold: [0.72, 0.42, 0.37] };
export const CARUNCLE = { z: 1.95, y: -0.175, rz: 0.165, ry: 0.27, h: 0.13 };   // (z from the midline, y from the middle of the globe; the sizes: alfarhan-2025, 5 mm high and 3 mm wide)
export function lidGeometry(EYE, open, { scale = 1, segments = 88, around = 6, radius = 0.075, surface } = {}) {
  const [X, Y, Z] = EYE.r, ct = Math.cos(open.tilt), st = Math.sin(open.tilt), tail = open.tail;
  const uIn = tail.u1 - tail.r, n = segments / 2;
  // the outer end: where the almond's margins meet (its tip is a little inside a, rounded by `sharp`)
  let lo = 0, hi = open.a; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (openingSd(m, 0, open) < 0) lo = m; else hi = m; }
  const uOut = lo - 0.002;
  const yz = (u, v) => [open.y + u * st + v * ct, open.z + u * ct - v * st];
  const globeX = (y, z) => { const s = 1 - ((y - EYE.c[1]) / Y) ** 2 - ((z - EYE.c[2]) / Z) ** 2; return EYE.c[0] - X * Math.sqrt(Math.max(0, s)); };
  const mid = u => u < tail.u0 ? tail.v0 + (tail.v1 - tail.v0) * Math.min(1, (u - tail.u0) / (tail.u1 - tail.u0)) : tail.v0 * Math.max(0, 1 - (u - tail.u0) / 0.3);
  // the outline's upper (side 1) or lower (side -1) v at u, by bisection from the middle line; over the almond the margin lies 0.04 inside it, along the tail on it
  const edge = (u, side) => {
    const c = mid(u); if (openingSd(u, c, open) >= 0) return c;
    let lo = c, hi = c + side * 0.9;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (openingSd(u, m, open) < 0) lo = m; else hi = m; }
    const v = lo - side * 0.04 * sstep((u - tail.u0) / 0.3) * sstep((uOut - u) / 0.2);   // (none at the two ends, where the margins meet)
    return side * (v - c) > 0 ? v : c;
  };
  // toward the inner corner the rim comes forward from the globe to the skin's surface just past the round end (the globe has ended there): one smooth line, not the field point by point (the
  // skin's cells would make it wave)
  const onGlobe = (u, v) => { const [y, z] = yz(u, v); return Math.min(globeX(y, z) - 0.03, EYE.c[0] - 0.42) - 0.055 * sstep((u - 0.9) / 0.12) * (1 - sstep((u - 1.1) / 0.07)); };   // (just before the outer tip a hair forward, not the tip itself: the skin's cells bridge the narrow end there)
  const uJoin = -0.5, [yEnd, zEnd] = yz(uIn - 0.08, tail.v1), xCorner = surface(yEnd, zEnd) + 0.12;
  const depthAt = (u, v, up) => u >= uJoin ? onGlobe(u, v) : xCorner + (onGlobe(uJoin, edge(uJoin, up ? 1 : -1)) - xCorner) * sstep((u - uIn) / (uJoin - uIn));
  const point = (u, v, x) => { const [y, z] = yz(u, v); return [x - EYE.c[0], y - EYE.c[1], z - EYE.c[2]]; };
  const path = [];   // the closed loop: the upper margin from the inner corner to the outer, then the lower margin back; closer together toward the two ends
  const uAt = i => uIn + (uOut - uIn) * (1 - Math.cos(Math.PI * i / n)) / 2;
  for (let i = 0; i <= n; i++) { const u = uAt(i), v = edge(u, 1); path.push({ u, v, up: 1 }); }
  for (let i = n - 1; i > 0; i--) { const u = uAt(i), v = edge(u, -1); path.push({ u, v, up: 0 }); }
  const depth = path.map(q => depthAt(q.u, q.v, q.up));
  path.forEach((q, i) => { q.p = point(q.u, q.v, depth[i]); });
  const M = path.length, position = [], normal = [], color = [], index = [];
  const blend = (a, b, t) => mix(a, b, t);
  for (let i = 0; i < M; i++) {
    const a = path[(i + M - 1) % M].p, b = path[(i + 1) % M].p, c = path[i].p;
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // outward: the way out of the globe (the ellipsoid's normal at the point), made square to the tangent
    let nx = c[0] / (X * X), ny = c[1] / (Y * Y), nz = c[2] / (Z * Z); nx = -Math.abs(nx) - 1e-3; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; const l2 = Math.hypot(nx, ny, nz) || 1; nx /= l2; ny /= l2; nz /= l2;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const { u, up } = path[i];
    // the lash line: the upper margin dark, fading out before the outer corner and, well before the tear lake, toward the inner one
    // (round the tear lake the margin is a little duller, nearer the skin beside it)
    const w = up ? (1 - Math.pow(Math.max(0, u / open.a), 6)) * sstep((u + 1.02) / 0.35) : 0, soft = 1 - sstep((u + 1.3) / 0.5), col = blend(blend(LID_COLOURS.margin, LID_COLOURS.canthus, soft), LID_COLOURS.lash, w);
    // toward the outer corner (6s45) the skin is thin over the side of the globe and its cut edge is ragged: the rim is thicker there; round the tear lake it is thinner (6s47)
    const taper = 0.62 + 0.38 * sstep((u + 1.15) / 0.6) + 0.45 * sstep((c[2] - 0.45) / 0.4) - 0.2 * Math.pow(Math.max(0, u / open.a), 4);
    for (let k = 0; k < around; k++) {
      const th = TAU * k / around, ca = Math.cos(th), sa = Math.sin(th), r = radius * taper;
      const qx = nx * ca + bx * sa, qy = ny * ca + by * sa, qz = nz * ca + bz * sa;
      position.push(c[0] + qx * r, c[1] + qy * r, c[2] + qz * r); normal.push(qx, qy, qz); color.push(col[0], col[1], col[2]);
    }
  }
  for (let i = 0; i < M; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + (k + 1) % around, c = ((i + 1) % M) * around + k, d = ((i + 1) % M) * around + (k + 1) % around;
    index.push(a, b, c, b, d, c);
  }
  // the tear lake: a grid over u (the inner end to past the semilunar fold) and v (across the canal and under both lids), its depth the margins' own, set a little back
  const rimX = u => {   // the mean depth of the two margins at u
    const at = up => { let best = null; for (let i = 0; i < M; i++) { const q = path[i]; if (q.up === up && (best === null || Math.abs(q.u - u) < Math.abs(path[best].u - u))) best = i; } const j = path[best].u < u ? best + (up ? 1 : -1) : best - (up ? 1 : -1), o = path[(j + M) % M]; const t = o.u === path[best].u ? 0 : Math.max(0, Math.min(1, (u - path[best].u) / (o.u - path[best].u))); return depth[best] + (depth[(j + M) % M] - depth[best]) * t; };
    return (at(1) + at(0)) / 2;
  };
  const NU = 18, NV = 11, lakeStart = position.length / 3, mound = [], grid = [];
  const u0 = uIn - 0.09, u1 = -0.62;
  for (let i = 0; i < NU; i++) {
    const u = u0 + (u1 - u0) * i / (NU - 1), base = rimX(Math.max(u, uIn + 0.02)) + 0.12;
    // across: just past the two margins (where the skin is cut), and under the lids where the caruncle is taller than the canal
    const uc = Math.max(u, uIn + 0.005), foot = 1 - ((yz(u, mid(u))[1] - CARUNCLE.z) / CARUNCLE.rz) ** 2, half = foot > 0 ? CARUNCLE.ry * Math.sqrt(foot) + 0.02 : 0, vc = EYE.c[1] + CARUNCLE.y - yz(u, 0)[0];
    const vTop = Math.max(edge(uc, 1) + 0.075, half > 0 ? vc + half : -9), vBot = Math.min(edge(uc, -1) - 0.075, half > 0 ? vc - half : 9);
    for (let k = 0; k < NV; k++) {
      const v = vBot + (vTop - vBot) * k / (NV - 1), [y, z] = yz(u, v);
      // lateral of the fold the floor dives under the globe
      const under = sstep((z - 2.28) / 0.2);
      let x = base + (globeX(y, z) + 0.05 - base) * under;
      // the caruncle: a mound, a little lumpy (a fixed sum of sines)
      const cz = (z - CARUNCLE.z) / CARUNCLE.rz, cy = (y - EYE.c[1] - CARUNCLE.y) / CARUNCLE.ry, q = cz * cz + cy * cy;
      const lump = 1 + 0.11 * Math.sin(y * 61 + z * 23) * Math.sin(z * 71 - y * 17);
      const h = q < 1 ? CARUNCLE.h * Math.sqrt(1 - q) * lump : 0;
      // the semilunar fold: a low ridge, its two ends curving toward the white
      const dy = y - EYE.c[1] - CARUNCLE.y, fz = z - (2.17 + 1.1 * dy * dy), fold = Math.exp(-((fz / 0.05) ** 2));
      x -= h + 0.035 * fold;
      // beyond the margins the lids cover it: there it stays behind the skin's surface
      const out = sstep((openingSd(u, v, open) - 0.015) / 0.03);
      if (out > 0 && surface) x += Math.max(0, surface(y, z) + 0.03 - x) * out;
      let col = blend(LID_COLOURS.floor, LID_COLOURS.fold, fold);
      col = blend(col, LID_COLOURS.caruncle, sstep(h / (0.5 * CARUNCLE.h)));
      const shade = 1 + 0.12 * (lump - 1) / 0.11 * (h > 0 ? 1 : 0.3);
      grid.push([x - EYE.c[0], y - EYE.c[1], z - EYE.c[2]]); mound.push(h); color.push(col[0] * shade, col[1] * shade, col[2] * shade);
    }
  }
  for (let i = 0; i < NU; i++) for (let k = 0; k < NV; k++) {
    const P = (a, b) => grid[Math.max(0, Math.min(NU - 1, a)) * NV + Math.max(0, Math.min(NV - 1, b))];
    const du = [0, 1, 2].map(j => P(i + 1, k)[j] - P(i - 1, k)[j]), dv = [0, 1, 2].map(j => P(i, k + 1)[j] - P(i, k - 1)[j]);
    let nx = du[1] * dv[2] - du[2] * dv[1], ny = du[2] * dv[0] - du[0] * dv[2], nz = du[0] * dv[1] - du[1] * dv[0]; const l = Math.hypot(nx, ny, nz) || 1, s = nx > 0 ? -1 / l : 1 / l;
    position.push(...grid[i * NV + k]); normal.push(nx * s, ny * s, nz * s);
  }
  for (let i = 0; i < NU - 1; i++) for (let k = 0; k < NV - 1; k++) {
    const a = lakeStart + i * NV + k, b = a + 1, c = a + NV, d = c + 1;
    index.push(a, c, b, b, c, d);   // (facing the front, -x)
  }
  const ends = i => { const p = path[i].p; return [p[0] + EYE.c[0], p[1] + EYE.c[1], p[2] + EYE.c[2]]; };
  const out = { position: Float32Array.from(position), normal: Float32Array.from(normal), color: Float32Array.from(color), index: Uint16Array.from(index), stats: { inner: ends(0), outer: ends(n) }, rim: M * around, lake: NU * NV, mound: Float32Array.from(mound) };
  if (scale !== 1) for (let i = 0; i < out.position.length; i++) out.position[i] *= scale;
  return out;
}
