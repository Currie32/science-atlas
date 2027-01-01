// How near the camera may come to the valve (step mv-1d): the cords' surface and their fibres running into the leaflet are built to be seen
// from about KEEP mm or farther, so the camera is kept that far from every part (a closer look comes later). Run in the browser, from the
// package's own meshes: the parts are marked in a grid of voxels, everything nearer to them than KEEP is solid (so are the hollows that
// cannot be reached from outside, so that there is no pocket to be caught in), and distance(p) is what the engine's free camera asks a place
// with a solid (engine/freecam.js, nav.distance): below 0 inside it, its slope pointing out; outside, the distance to the nearest part.
// Plain numbers, no three.js.
//
// The heart beats (mv-3a): no part may ever reach the camera. It is kept off the parts as baked by their own reach (as before), and off
// every place a part comes to in the beat by BEAT_KEEP: the same reach there would close the chamber, which narrows by a third and more
// (so, at the narrowest, the camera inside is nearer to the wall than when it stands still). Which voxels hold such a place the bake works
// out (swept.js) and sends as one bit each; here they are only marked.

export const KEEP = 25;    // mm
export const WALL_KEEP = 11;   // mm: the muscles, the wall, its meshwork and the sheets round the valve hold up closer (mv-2; nearer, their
// facets show). With 25 mm from the muscles there would be no room in the chamber at all, and much over 11 mm from the wall none either.
export const FINE = ['anterior', 'posterior', 'cords'];   // the meshes kept KEEP away; all others WALL_KEEP
export const BEAT_KEEP = 4;   // mm: what every part keeps from the camera where the beat takes it (keepOffBeating)
const CELL = 2.5;          // mm: a voxel
const PAD = KEEP + 10;

// squared distance (in voxels) of every voxel to the nearest one where `at` is true (of which there must be one): one pass along each axis
// (Felzenszwalb, Huttenlocher; along the first, where there are only marks, a sweep each way will do). Whole numbers, and FAR (more than
// any in the grid) for none yet. This runs while the level opens, so it is written for speed.
const FAR = 1 << 29;
function distanceTransform(at, n) {
  const [nx, ny, nz] = n, out = new Int32Array(at.length);
  for (let start = 0; start < at.length; start += nx) {
    for (let i = 0, d = FAR; i < nx; i++) { d = at[start + i] ? 0 : d + 1; out[start + i] = d; }
    for (let i = nx - 1, d = FAR; i >= 0; i--) {
      d = at[start + i] ? 0 : d + 1;
      const q = Math.min(d, out[start + i]);
      out[start + i] = q < nx ? q * q : FAR;
    }
  }
  const max = Math.max(ny, nz), f = new Int32Array(max), v = new Int32Array(max), z = new Float64Array(max + 1);
  const line = (start, step, len) => {
    let least = FAR, most = 0;
    for (let q = 0; q < len; q++) { const x = out[start + q * step]; f[q] = x; if (x < least) least = x; if (x > most) most = x; }
    if (least >= FAR || most === 0) return;   // nothing to pass on along this line
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < len; q++) {
      while (z[j + 1] < q) j++;
      out[start + q * step] = (q - v[j]) * (q - v[j]) + f[v[j]];
    }
  };
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) line(i + nx * ny * k, nx, ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) line(i + nx * j, nx * ny, nz);
  return out;
}

// the box round lists of x, y, z -> { lo, hi }
export function boundsOf(lists, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]) {
  for (const P of lists) for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { const x = P[i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  return { lo, hi };
}
// the grid of voxels over a box: where its first one is and how many there are along each axis
export function gridOf({ lo, hi }) {
  const origin = lo.map(x => x - PAD), n = origin.map((x, k) => Math.ceil((hi[k] + PAD - x) / CELL) + 1);
  return { origin, n, total: n[0] * n[1] * n[2] };
}
// 1 in every voxel of the grid that holds a point of the lists
export function voxels(lists, { origin, n: [nx, ny], total }) {
  const at = new Uint8Array(total);
  for (const P of lists) for (let i = 0; i < P.length; i += 3) {
    const a = Math.round((P[i] - origin[0]) / CELL), b = Math.round((P[i + 1] - origin[1]) / CELL), c = Math.round((P[i + 2] - origin[2]) / CELL);
    at[a + nx * (b + ny * c)] = 1;
  }
  return at;
}

// positions: arrays of x, y, z (one per mesh) of the valve's parts, kept `keep` away, of the wall's, kept `wallKeep` away; swept: the
// places anything moves to, kept `sweptKeep` away, as swept.js gives them: { lo, hi (their box), bits (one a voxel of the grid over all,
// the lowest of a byte first) } -> distance({ x, y, z })
export function keepOff(positions, walls = [], swept = null, keep = KEEP, wallKeep = WALL_KEEP, sweptKeep = BEAT_KEEP) {
  const box = boundsOf([...positions, ...walls]);
  if (swept) boundsOf([swept.lo, swept.hi], box.lo, box.hi);
  const grid = gridOf(box), { origin, n, total } = grid, [nx, ny, nz] = n;
  const marked = list => distanceTransform(voxels(list, grid), n);
  const near = marked(positions), nearWall = walls.length ? marked(walls) : null;
  let nearSwept = null;
  if (swept) {
    if (swept.bits.length !== Math.ceil(total / 8)) throw new Error('the swept places are of another grid than the parts');
    const at = new Uint8Array(total);
    for (let i = 0; i < total; i++) at[i] = (swept.bits[i >> 3] >> (i & 7)) & 1;
    nearSwept = distanceTransform(at, n);
  }
  // how much room there is beyond each one's reach, and the distance to the nearest of all
  const room = new Float32Array(total), nearest = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const a = Math.sqrt(near[i]) * CELL, b = nearWall ? Math.sqrt(nearWall[i]) * CELL : 1e6, c = nearSwept ? Math.sqrt(nearSwept[i]) * CELL : 1e6;
    room[i] = Math.min(a - keep, b - wallKeep, c - sweptKeep); nearest[i] = Math.min(a, b);   // (the near plane goes by the parts as baked)
  }
  // free: far enough from every part, and joined to the outside of the grid
  const free = new Uint8Array(total), queue = new Int32Array(total);
  let tail = 0;
  const take = i => { if (!free[i] && room[i] >= 0) { free[i] = 1; queue[tail++] = i; } };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1) take(i + nx * (j + ny * k));
  for (let head = 0; head < tail; head++) {
    const q = queue[head], i = q % nx, j = Math.floor(q / nx) % ny, k = Math.floor(q / (nx * ny));
    if (i) take(q - 1); if (i < nx - 1) take(q + 1);
    if (j) take(q - nx); if (j < ny - 1) take(q + nx);
    if (k) take(q - nx * ny); if (k < nz - 1) take(q + nx * ny);
  }
  const depth = distanceTransform(free, n);
  const value = new Float32Array(total);
  for (let i = 0; i < total; i++) value[i] = free[i] ? room[i] : -Math.sqrt(depth[i]) * CELL;

  return p => {
    const c = [p.x, p.y, p.z].map((x, k) => (x - origin[k]) / CELL), t = c.map((x, k) => Math.min(n[k] - 1.001, Math.max(0, x)));
    const out = Math.hypot(c[0] - t[0], c[1] - t[1], c[2] - t[2]) * CELL;
    const [i, j, k] = t.map(Math.floor), [fx, fy, fz] = t.map(x => x - Math.floor(x));
    let s = 0, d = 0;
    for (let q = 0; q < 8; q++) {
      const a = q & 1, b = (q >> 1) & 1, e = q >> 2, w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (e ? fz : 1 - fz), at = i + a + nx * (j + b + ny * (k + e));
      s += w * value[at]; d += w * nearest[at];
    }
    // (outside: the true distance, so that the near plane and the flight speed go by it; never near 0)
    return s < 0 && !out ? s - 0.5 : d + out;
  };
}
