// How near the camera may come to the valve (step mv-1d): the cords' surface and their fibres running into the leaflet are built to be seen
// from about KEEP mm or farther, so the camera is kept that far from every part (a closer look comes later). Run in the browser, from the
// package's own meshes: the parts are marked in a grid of voxels, everything nearer to them than KEEP is solid (so are the hollows that
// cannot be reached from outside, so that there is no pocket to be caught in), and distance(p) is what the engine's free camera asks a place
// with a solid (engine/freecam.js, nav.distance): below 0 inside it, its slope pointing out; outside, the distance to the nearest part.
// Plain numbers, no three.js.
import { warp } from '../../kit/heart/warp.js';
import { beat } from '../../kit/heart/beat.js';

export const KEEP = 25;    // mm
export const WALL_KEEP = 11;   // mm: the muscles, the wall, its meshwork and the sheets round the valve hold up closer (mv-2; nearer, their
// facets show). With 25 mm from the muscles there would be no room in the chamber at all, and much over 11 mm from the wall none either.
export const FINE = ['anterior', 'posterior', 'cords'];   // the meshes kept KEEP away; all others WALL_KEEP
export const BEAT_KEEP = 4;   // mm: what every part keeps from the camera where the beat takes it (keepOffBeating)
const CELL = 2.5;          // mm: a voxel
const PAD = KEEP + 10;

// squared distance (in voxels) of every voxel to the nearest one where `at` is true: one pass along each axis (Felzenszwalb, Huttenlocher)
function distanceTransform(at, n) {
  const [nx, ny, nz] = n, out = new Float64Array(at.length);
  for (let i = 0; i < at.length; i++) out[i] = at[i] ? 0 : 1e12;
  const max = Math.max(nx, ny, nz), f = new Float64Array(max), v = new Int32Array(max), z = new Float64Array(max + 1);
  const line = (start, step, len) => {
    for (let q = 0; q < len; q++) f[q] = out[start + q * step];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < len; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < len; q++) {
      while (z[j + 1] < q) j++;
      out[start + q * step] = (q - v[j]) ** 2 + f[v[j]];
    }
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) line(nx * (j + ny * k), 1, nx);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) line(i + nx * ny * k, nx, ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) line(i + nx * j, nx * ny, nz);
  return out;
}

// positions: arrays of x, y, z (one per mesh) of the valve's parts, kept `keep` away, of the wall's, kept `wallKeep` away, and of places
// anything moves to, kept `sweptKeep` away -> distance({ x, y, z })
export function keepOff(positions, walls = [], swept = [], keep = KEEP, wallKeep = WALL_KEEP, sweptKeep = BEAT_KEEP) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const P of [...positions, ...walls, ...swept]) for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]); }
  const origin = lo.map(x => x - PAD), n = origin.map((x, k) => Math.ceil((hi[k] + PAD - x) / CELL) + 1), [nx, ny, nz] = n, total = nx * ny * nz;
  const marked = list => {
    const at = new Uint8Array(total);
    for (const P of list) for (let i = 0; i < P.length; i += 3) {
      const a = Math.round((P[i] - origin[0]) / CELL), b = Math.round((P[i + 1] - origin[1]) / CELL), c = Math.round((P[i + 2] - origin[2]) / CELL);
      at[a + nx * (b + ny * c)] = 1;
    }
    return distanceTransform(at, n);
  };
  const near = marked(positions), nearWall = walls.length ? marked(walls) : null, nearSwept = swept.length ? marked(swept) : null;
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

// The heart beats (mv-3a): no part may ever reach the camera. It is kept off the parts as baked by their own reach (as before), and off
// every place a part comes to in the beat by BEAT_KEEP: the same reach there would close the chamber, which narrows by a third and more
// (so, at the narrowest, the camera inside is nearer to the wall than when it stands still). The places are the parts' at a few moments
// (MOMENTS, ms: shut, mid contraction, its end, as the valve opens, wide open, the pause), thinned to one point in each small cell, which
// is all the voxels need.
export const MOMENTS = [0, 150, 324, 424, 504, 693];
const THIN = 1.25;   // mm
function thin(positions, cell = THIN) {
  const seen = new Set(), out = [];
  for (const P of positions) for (let i = 0; i < P.length; i += 3) {
    const k = ((Math.floor(P[i] / cell) + 512) * 1024 + Math.floor(P[i + 1] / cell) + 512) * 1024 + Math.floor(P[i + 2] / cell) + 512;
    if (!seen.has(k)) { seen.add(k); out.push(P[i], P[i + 1], P[i + 2]); }
  }
  return Float32Array.from(out);
}
// positions: { name: baked positions } of every mesh; motion, rest: as motion.js takes them (the leaflets' and cords' moves) -> distance()
export function keepOffBeating(positions, motion, rest) {
  const names = Object.keys(positions), of = fine => names.filter(n => FINE.includes(n) === fine).map(n => positions[n]);
  const wall = thin(of(false)), swept = [], p = [0, 0, 0], q = [0, 0, 0];
  const out = Object.fromEntries(Object.entries(rest).map(([n, a]) => [n, { position: a.position.slice(), normal: a.normal.slice() }]));
  for (const ms of MOMENTS) {
    const s = beat(ms), W = new Float32Array(wall.length);
    for (let i = 0; i < wall.length; i += 3) { p[0] = wall[i]; p[1] = wall[i + 1]; p[2] = wall[i + 2]; warp(p, s, q); W.set(q, i); }
    motion.apply(s, out);
    swept.push(W, ...FINE.map(n => out[n].position));
  }
  return keepOff(of(true), of(false), [thin(swept)]);
}
