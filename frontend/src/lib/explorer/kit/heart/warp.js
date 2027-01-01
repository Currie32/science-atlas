// One smooth warp of space for the beating left heart (step mv-3a; plans/heart/mv-3-beat.md): where a point of the baked (still) heart is
// at a moment of the beat. Plain arithmetic and smoothsteps from the position alone, no data and no randomness, so that part 2 can write the
// same function in the shaders of the wall, meshwork, muscles, floor of the atrium and curtain. No imports: the browser's runtime may use it.
// The same function is written a second time below in GLSL (WARP_GLSL), for the shaders of the parts that only the warp moves; both
// read their numbers from the constants here, and levels/mitralValve/warp.test.js checks that the two give the same point.
// p' = warp(p, state), state = { travel (mm), ap, side (ring scale), squeeze (0 filled .. 1 emptied), heads (how far the muscles'
// heads have drawn up, 0 .. 1) } as beat.js gives. 1 unit = 1 mm,
// y up, the ring near y = 0, the inner tip at y = -97, the long axis x = z = 0.
//
//  - along the axis: the ring comes down by `travel`, the tip does not move; in between the share grows with height, half at the muscle bases
//    (y = -52), so that the muscles shorten (measured: about a quarter);
//  - across: the outside of a real ventricle hardly moves in, so what is set is the outer skin's move: one smooth curve along the height,
//    none at the ring, OUTER.move round the middle, none at the tip (our figure). The chamber's side follows from the wall's volume (each
//    ring of tissue keeps it, so the wall thickens as it shortens): the narrowing begins at the ring and is whole by about y = -40, some
//    8 mm (inner width about 53 -> 36 mm; Kawel-Boehm 2020: 35);
//  - the ring's own size (ap, side) scales the points near it, front to back and side to side;
//  - each papillary muscle is carried by the move of its own axis: its base as the wall there, its heads toward the ring and toward the other
//    muscle (our figures, from what keeps the cords' length: plan, "Next round"). The move goes over into the wall's across a wide band
//    (BLEND), so that the warp never folds the tissue over itself where the two moves differ most.

// how the ring's travel is shared out along the axis (monotone cubic through y = -97, -52, -8): 0 at the tip, 1 at and above the ring
const Y = [-97, -52, -8], L = [0, 0.5, 1], M = [0, 0.012, 0];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// [share of the travel at height y, its slope]
export function travelShare(y) {
  if (y <= Y[0]) return [0, 0];
  if (y >= Y[2]) return [1, 0];
  const i = y < Y[1] ? 0 : 1, h = Y[i + 1] - Y[i], s = (y - Y[i]) / h, s2 = s * s, s3 = s2 * s;
  const v = L[i] * (2 * s3 - 3 * s2 + 1) + M[i] * h * (s3 - 2 * s2 + s) + L[i + 1] * (3 * s2 - 2 * s3) + M[i + 1] * h * (s3 - s2);
  const d = (L[i] * (6 * s2 - 6 * s) + M[i] * h * (3 * s2 - 4 * s + 1) + L[i + 1] * (6 * s - 6 * s2) + M[i + 1] * h * (3 * s2 - 2 * s)) / h;
  return [v, d];
}

// the chamber's compact inner radius at depth h (the same numbers as ventricleShape.js, which the test compares)
export const CHAMBER = { radius: 26.5, full: 28, apex: 97 };
export function chamberRadius(h) {
  if (h <= CHAMBER.full) return CHAMBER.radius;
  const k = clamp((h - CHAMBER.full) / (CHAMBER.apex - CHAMBER.full));
  return CHAMBER.radius * Math.pow(Math.max(0, 1 - Math.pow(k, 1.8)), 0.7);
}

// the outer skin's move inward when the ventricle has emptied (mm at radius chamberRadius + wall), by height: one curve with one top
export const OUTER = { wall: 8.5, move: 3.3, ring: 0, peak: -45, tip: -97 };
export const outerMove = y => OUTER.move * smooth(OUTER.ring, OUTER.peak, y) * smooth(OUTER.tip, OUTER.peak, y);

// the move of the wall (axis and across; not the muscles, not the ring's size)
function wallMove(x, y, z, s, out) {
  const [share, slope] = travelShare(y);
  const y2 = y - s.travel * share;
  const r = Math.hypot(x, z);
  let x2 = x, z2 = z;
  const stretch = 1 - s.travel * slope, move = s.squeeze * outerMove(y);
  if (r > 1e-6 && (move > 0 || stretch < 1)) {
    // the outer skin's radius after its move, and from it the chamber's side a2: the wall between them keeps its volume
    const a = Math.max(chamberRadius(-y), 8), R = a + OUTER.wall, R2 = R - move;
    const a2 = Math.sqrt(Math.max(1, R2 * R2 - (R * R - a * a) / stretch)), d = a - a2, k = Math.min(r, a + 3) / a;
    const inner = r * (1 - (d / a) * (1.25 - 0.25 * k * k));
    const wall = Math.sqrt(Math.max(0, a2 * a2 + (r * r - a * a) / stretch));
    const r2 = r >= a + 3 ? wall : mix(inner, wall, smooth(a - 3, a + 3, r));
    x2 = x * (r2 / r); z2 = z * (r2 / r);
  }
  out[0] = x2 - x; out[1] = y2 - y; out[2] = z2 - z;
  return out;
}

// the two muscles (the same places as mitralMuscles.js, which the test compares): base, fork and the middle of the two heads, as baked (the
// heads are drawn 2.8 mm low at 0.35 open); `heads`: the move of the heads relative to the ring when the ventricle has emptied
export const MUSCLE_AXES = [
  { which: 'al', base: [8, -52, 20], fork: [7, -37, 14], top: [4.5, -26.55, 10.9], heads: [-1.5, 5.5, -2.2] },
  { which: 'pm', base: [8, -52, -20], fork: [7.5, -36.5, -13.5], top: [6, -25.6, -10.5], heads: [-0.5, 5.5, 3] },
];

// move of a muscle axis at height y: the base as the wall there, the heads as given, going over between them
function muscleMove(m, y, s, out) {
  wallMove(m.base[0], m.base[1], m.base[2], s, out);
  const k = smooth(m.base[1], m.top[1], y);
  out[0] = mix(out[0], s.heads * m.heads[0], k);
  out[1] = mix(out[1], -s.travel + s.heads * m.heads[1], k);
  out[2] = mix(out[2], s.heads * m.heads[2], k);
  return out;
}

// where a muscle's axis is at height y (its x and z)
function axisAt(m, y) {
  const lo = y < m.fork[1] ? m.base : m.fork, hi = y < m.fork[1] ? m.fork : m.top;
  const t = clamp((y - lo[1]) / (hi[1] - lo[1]));
  return [mix(lo[0], hi[0], t), mix(lo[2], hi[2], t)];
}

// where a muscle's move goes over into the wall's: by distance from its axis (mm, all of it inside, none outside), by height, and by how far
// into the wall (mm beyond its compact inner face: the outer wall is not pulled, or it would stand out in a ledge where it does not narrow)
export const BLEND = { dist: [4, 24], low: [-74, -52], high: [-14, -3], wall: [2, 10] };

const TMP = [0, 0, 0];
export function warp(p, s, out = [0, 0, 0]) {
  const x = p[0], y = p[1], z = p[2];
  wallMove(x, y, z, s, out);
  // the ring's size: near its height, and out to a little beyond it
  const r = Math.hypot(x, z), w = (1 - smooth(5, 20, Math.abs(y))) * (1 - smooth(24, 36, r));
  if (w > 0) { out[0] += w * (s.ap - 1) * x; out[2] += w * (s.side - 1) * z; }
  // a papillary muscle and its cords' roots are carried with its axis (not squashed by the move across), and swell a little as they shorten
  for (const m of MUSCLE_AXES) {
    if (y < BLEND.low[0] || y > BLEND.high[1]) break;
    const [ax, az] = axisAt(m, y), dist = Math.hypot(x - ax, z - az);
    const face = Math.max(chamberRadius(-y), 8);
    const wm = (1 - smooth(...BLEND.dist, dist)) * smooth(...BLEND.low, y) * (1 - smooth(...BLEND.high, y)) * (1 - smooth(face + BLEND.wall[0], face + BLEND.wall[1], Math.hypot(x, z)));
    if (wm <= 0) continue;
    muscleMove(m, y, s, TMP);
    const swell = 0.1 * s.squeeze * smooth(-52, -40, y) * (1 - smooth(-30, -18, y));
    out[0] = mix(out[0], TMP[0] + (x - ax) * swell, wm);
    out[1] = mix(out[1], TMP[1], wm);
    out[2] = mix(out[2], TMP[2] + (z - az) * swell, wm);
  }
  out[0] += x; out[1] += y; out[2] += z;
  return out;
}

// ----- the same in GLSL -----
// WARP_GLSL keeps to numbers, plain arithmetic and the parts of a vector, one at a time (no sums of vectors), so that the test can run it
// as JavaScript. Uniforms: uRing = (travel, ap, side), uEmpty = (squeeze, heads). In the still state it returns the point as it came, so
// that the still picture is the baked one to the last bit.
const f = x => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const v3 = a => `vec3(${a.map(f).join(', ')})`;
const muscle = m => `d = wMuscle(p, d, ${v3(m.base)}, ${v3(m.fork)}, ${v3(m.top)}, ${v3(m.heads)});`;
export const WARP_GLSL = `
uniform vec3 uRing;
uniform vec2 uEmpty;
float wSmooth(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
vec2 wShare(float y) {
  if (y <= ${f(Y[0])}) return vec2(0.0, 0.0);
  if (y >= ${f(Y[2])}) return vec2(1.0, 0.0);
  bool low = y < ${f(Y[1])};
  float y0 = low ? ${f(Y[0])} : ${f(Y[1])};
  float h = low ? ${f(Y[1] - Y[0])} : ${f(Y[2] - Y[1])};
  float l0 = low ? ${f(L[0])} : ${f(L[1])};
  float l1 = low ? ${f(L[1])} : ${f(L[2])};
  float m0 = low ? ${f(M[0])} : ${f(M[1])};
  float m1 = low ? ${f(M[1])} : ${f(M[2])};
  float s = (y - y0) / h;
  float s2 = s * s;
  float s3 = s2 * s;
  float v = l0 * (2.0 * s3 - 3.0 * s2 + 1.0) + m0 * h * (s3 - 2.0 * s2 + s) + l1 * (3.0 * s2 - 2.0 * s3) + m1 * h * (s3 - s2);
  float g = (l0 * (6.0 * s2 - 6.0 * s) + m0 * h * (3.0 * s2 - 4.0 * s + 1.0) + l1 * (6.0 * s - 6.0 * s2) + m1 * h * (3.0 * s2 - 2.0 * s)) / h;
  return vec2(v, g);
}
float wChamber(float h) {
  if (h <= ${f(CHAMBER.full)}) return ${f(CHAMBER.radius)};
  float k = clamp((h - ${f(CHAMBER.full)}) / ${f(CHAMBER.apex - CHAMBER.full)}, 0.0, 1.0);
  return ${f(CHAMBER.radius)} * pow(max(0.0, 1.0 - pow(k, 1.8)), 0.7);
}
vec3 wWall(float x, float y, float z) {
  vec2 share = wShare(y);
  float y2 = y - uRing.x * share.x;
  float r = length(vec2(x, z));
  float x2 = x;
  float z2 = z;
  float stretch = 1.0 - uRing.x * share.y;
  float move = uEmpty.x * ${f(OUTER.move)} * wSmooth(${f(OUTER.ring)}, ${f(OUTER.peak)}, y) * wSmooth(${f(OUTER.tip)}, ${f(OUTER.peak)}, y);
  if (r > 0.000001 && (move > 0.0 || stretch < 1.0)) {
    float a = max(wChamber(-y), 8.0);
    float rOut = a + ${f(OUTER.wall)};
    float rNow = rOut - move;
    float a2 = sqrt(max(1.0, rNow * rNow - (rOut * rOut - a * a) / stretch));
    float dr = a - a2;
    float k = min(r, a + 3.0) / a;
    float inner = r * (1.0 - (dr / a) * (1.25 - 0.25 * k * k));
    float wall = sqrt(max(0.0, a2 * a2 + (r * r - a * a) / stretch));
    float r2 = r >= a + 3.0 ? wall : mix(inner, wall, wSmooth(a - 3.0, a + 3.0, r));
    x2 = x * (r2 / r);
    z2 = z * (r2 / r);
  }
  return vec3(x2 - x, y2 - y, z2 - z);
}
vec3 wMuscle(vec3 p, vec3 d, vec3 base, vec3 fork, vec3 top, vec3 heads) {
  bool under = p.y < fork.y;
  float loX = under ? base.x : fork.x;
  float loY = under ? base.y : fork.y;
  float loZ = under ? base.z : fork.z;
  float hiX = under ? fork.x : top.x;
  float hiY = under ? fork.y : top.y;
  float hiZ = under ? fork.z : top.z;
  float t = clamp((p.y - loY) / (hiY - loY), 0.0, 1.0);
  float ax = mix(loX, hiX, t);
  float az = mix(loZ, hiZ, t);
  float dist = length(vec2(p.x - ax, p.z - az));
  float wm = (1.0 - wSmooth(${f(BLEND.dist[0])}, ${f(BLEND.dist[1])}, dist)) * wSmooth(${f(BLEND.low[0])}, ${f(BLEND.low[1])}, p.y) * (1.0 - wSmooth(${f(BLEND.high[0])}, ${f(BLEND.high[1])}, p.y));
  float face = max(wChamber(-p.y), 8.0);
  wm = wm * (1.0 - wSmooth(face + ${f(BLEND.wall[0])}, face + ${f(BLEND.wall[1])}, length(vec2(p.x, p.z))));
  if (wm <= 0.0) return d;
  vec3 w = wWall(base.x, base.y, base.z);
  float k = wSmooth(base.y, top.y, p.y);
  float mx = mix(w.x, uEmpty.y * heads.x, k);
  float my = mix(w.y, -uRing.x + uEmpty.y * heads.y, k);
  float mz = mix(w.z, uEmpty.y * heads.z, k);
  float swell = 0.1 * uEmpty.x * wSmooth(-52.0, -40.0, p.y) * (1.0 - wSmooth(-30.0, -18.0, p.y));
  return vec3(mix(d.x, mx + (p.x - ax) * swell, wm), mix(d.y, my, wm), mix(d.z, mz + (p.z - az) * swell, wm));
}
vec3 beatWarp(vec3 p) {
  if (uRing.x == 0.0 && uRing.y == 1.0 && uRing.z == 1.0 && uEmpty.x == 0.0 && uEmpty.y == 0.0) return p;
  vec3 d = wWall(p.x, p.y, p.z);
  float r = length(vec2(p.x, p.z));
  float w = (1.0 - wSmooth(5.0, 20.0, abs(p.y))) * (1.0 - wSmooth(24.0, 36.0, r));
  d = vec3(d.x + w * (uRing.y - 1.0) * p.x, d.y, d.z + w * (uRing.z - 1.0) * p.z);
  if (p.y >= ${f(BLEND.low[0])} && p.y <= ${f(BLEND.high[1])}) {
    ${MUSCLE_AXES.map(muscle).join('\n    ')}
  }
  return vec3(p.x + d.x, p.y + d.y, p.z + d.z);
}
`;
// the normal of the warped surface: from the warp of two close points along the surface (after WARP_GLSL; `at` is beatWarp(p))
export const WARP_NORMAL_GLSL = `
vec3 beatNormal(vec3 p, vec3 n, vec3 at) {
  if (uRing.x == 0.0 && uRing.y == 1.0 && uRing.z == 1.0 && uEmpty.x == 0.0 && uEmpty.y == 0.0) return n;
  vec3 t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 u = cross(n, t);
  return normalize(cross(beatWarp(p + 0.1 * t) - at, beatWarp(p + 0.1 * u) - at));
}
`;
// the uniforms' values for a state of the beat (beat.js)
export const warpValues = s => ({ ring: [s.travel, s.ap, s.side], empty: [s.squeeze, s.heads] });
