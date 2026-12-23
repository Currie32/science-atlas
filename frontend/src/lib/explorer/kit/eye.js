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

// The margins of the lids (6s26): the edge of the opening in the skin is a rim of the skin's own, drawn as a thin tube round the almond of the opening, lying on the globe: the upper margin dark
// (the line of the lashes), the lower margin the pink of the lid's edge. The skin is meshed in cells of 2.5 mm, which cannot hold an edge 1.5 mm thick: its cut edge is ragged, and this rim is the
// edge. `open` is EYE_OPEN of kit/body.js ({ y, z, a, hu, hl, tilt }: the two circles through the corners, in the frame tilted by `tilt`). Returns { position, normal, color, index } in cm about the
// middle of the globe (the same frame as eyeGeometry's), `scale` the body's scale.
export const LID_COLOURS = { lash: [0.025, 0.017, 0.013], margin: [0.34, 0.13, 0.095] };
export function lidGeometry(EYE, open, { scale = 1, segments = 96, around = 8, radius = 0.075 } = {}) {
  const [X, Y, Z] = EYE.r, ct = Math.cos(open.tilt), st = Math.sin(open.tilt);
  const Ru = (open.a ** 2 + open.hu ** 2) / (2 * open.hu), Rl = (open.a ** 2 + open.hl ** 2) / (2 * open.hl), ua = open.a - 0.07;
  const path = [];   // the closed loop: the upper margin from the inner corner to the outer, then the lower margin back
  const point = (u, v) => {
    const dz = u * ct - v * st, dy = u * st + v * ct, y = open.y + dy - EYE.c[1], z = open.z + dz - EYE.c[2];
    const s = Math.max(0.0, 1 - (y / Y) ** 2 - (z / Z) ** 2), a = Math.max(X * Math.sqrt(s) + 0.03, 0.42);
    return [-a, y, z];
  };
  const n = segments / 2;
  for (let i = 0; i <= n; i++) { const u = -ua + 2 * ua * i / n; path.push({ p: point(u, open.hu - Ru + Math.sqrt(Ru * Ru - u * u) - 0.04), up: 1, t: Math.abs(u) / ua }); }
  for (let i = 1; i < n; i++) { const u = ua - 2 * ua * i / n; path.push({ p: point(u, Rl - open.hl - Math.sqrt(Rl * Rl - u * u) + 0.04), up: 0, t: Math.abs(u) / ua }); }
  const M = path.length, position = new Float32Array(M * around * 3), normal = new Float32Array(position.length), color = new Float32Array(position.length), index = [];
  for (let i = 0; i < M; i++) {
    const a = path[(i + M - 1) % M].p, b = path[(i + 1) % M].p, c = path[i].p;
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    // outward: the way out of the globe (the ellipsoid's normal at the point), made square to the tangent
    let nx = (c[0] + 0) / (X * X), ny = c[1] / (Y * Y), nz = c[2] / (Z * Z); nx = -Math.abs(nx) - 1e-3; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; const l2 = Math.hypot(nx, ny, nz) || 1; nx /= l2; ny /= l2; nz /= l2;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    // the lash line: the upper margin is dark between its ends (fading toward the corners); the lower is the pink of the lid's edge
    const w = path[i].up ? 1 - Math.pow(path[i].t, 6) : 0, col = [0, 1, 2].map(k => LID_COLOURS.margin[k] + (LID_COLOURS.lash[k] - LID_COLOURS.margin[k]) * w);
    // toward the outer corner (6s45) the skin is thin over the side of the globe and its cut edge is ragged: the rim is thicker there, so that no white of the eye shows outside it
    const taper = 1 - 0.2 * Math.pow(path[i].t, 4) + 0.45 * sstep((c[2] - 0.45) / 0.4);   // a little thinner toward the inner corner, where the two margins meet and close
    for (let k = 0; k < around; k++) {
      const th = TAU * k / around, ca = Math.cos(th), sa = Math.sin(th), o = (i * around + k) * 3, r = radius * taper;
      const qx = nx * ca + bx * sa, qy = ny * ca + by * sa, qz = nz * ca + bz * sa;
      position[o] = c[0] + qx * r; position[o + 1] = c[1] + qy * r; position[o + 2] = c[2] + qz * r;
      normal[o] = qx; normal[o + 1] = qy; normal[o + 2] = qz; color[o] = col[0]; color[o + 1] = col[1]; color[o + 2] = col[2];
    }
  }
  for (let i = 0; i < M; i++) for (let k = 0; k < around; k++) {
    const a = i * around + k, b = i * around + (k + 1) % around, c = ((i + 1) % M) * around + k, d = ((i + 1) % M) * around + (k + 1) % around;
    index.push(a, b, c, b, d, c);
  }
  const out = { position, normal, color, index: Uint16Array.from(index) };
  if (scale !== 1) for (let i = 0; i < position.length; i++) position[i] *= scale;
  return out;
}
