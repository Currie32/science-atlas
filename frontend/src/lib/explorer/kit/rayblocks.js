// A coarse layer in front of ray tests on many small things (the sphere impostors' spheres, the copies of an InstancedMesh): the things are
// cut into blocks of BLOCK consecutive ones, the blocks into groups of GROUP, and each has one box. A ray tests the groups' boxes, then the
// blocks' of a group it meets, and only then the things of a block it meets, which are visited in their own order (so a list of hits comes
// out as a plain loop over all of them would make it). A thing with radius <= 0 is in no box; a block of such things costs one test.
// Consecutive, not sorted by place: neighbours in these lists are close in space, and the order stays.
export const BLOCK = 32, GROUP = 32;

// room for `n` things. A box is 7 numbers: min x y z, max x y z, the largest radius in it (-1 = empty).
export function createRayBlocks(n) {
  const nb = Math.ceil(n / BLOCK);
  return { cap: n, box: new Float64Array(nb * 7), grp: new Float64Array(Math.ceil(nb / GROUP) * 7) };
}

// positions `pos` (x y z per thing, about the frame the rays are given in) and radii `rad` of the first `n` things. One pass. When only
// the things [first, end) changed since the last fill, only their blocks (and those blocks' groups) are made again.
export function fillRayBlocks(B, n, pos, rad, first = 0, end = n) {
  const { box, grp } = B, nb = Math.ceil(n / BLOCK), k0 = Math.floor(first / BLOCK), k1 = Math.min(nb, Math.ceil(end / BLOCK));
  for (let k = k0; k < k1; k++) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, big = -1;
    for (let i = k * BLOCK, stop = Math.min(n, i + BLOCK); i < stop; i++) {
      const r = rad[i];
      if (!(r > 0)) continue;
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
      if (x - r < x0) x0 = x - r;
      if (y - r < y0) y0 = y - r;
      if (z - r < z0) z0 = z - r;
      if (x + r > x1) x1 = x + r;
      if (y + r > y1) y1 = y + r;
      if (z + r > z1) z1 = z + r;
      if (r > big) big = r;
    }
    const q = k * 7;
    box[q] = x0; box[q + 1] = y0; box[q + 2] = z0; box[q + 3] = x1; box[q + 4] = y1; box[q + 5] = z1; box[q + 6] = big;
  }
  for (let g = Math.floor(k0 / GROUP); g * GROUP < k1; g++) {
    const q = g * 7;
    for (let c = 0; c < 3; c++) { grp[q + c] = Infinity; grp[q + 3 + c] = -Infinity; }
    grp[q + 6] = -1;
    for (let k = g * GROUP, stop = Math.min(nb, k + GROUP); k < stop; k++) {
      const p = k * 7;
      if (box[p + 6] < 0) continue;
      for (let c = 0; c < 3; c++) { if (box[p + c] < grp[q + c]) grp[q + c] = box[p + c]; if (box[p + 3 + c] > grp[q + 3 + c]) grp[q + 3 + c] = box[p + 3 + c]; }
      if (box[p + 6] > grp[q + 6]) grp[q + 6] = box[p + 6];
    }
  }
}

// does the ray (from o, with 1/direction i) meet box `q` of `a`, grown on every side by `grow` times its largest radius plus `pad`?
function meets(a, q, ox, oy, oz, ix, iy, iz, grow, pad) {
  if (a[q + 6] < 0) return false;
  const e = a[q + 6] * grow + pad;
  const ax = (a[q] - e - ox) * ix, bx = (a[q + 3] + e - ox) * ix;
  const ay = (a[q + 1] - e - oy) * iy, by = (a[q + 4] + e - oy) * iy;
  const az = (a[q + 2] - e - oz) * iz, bz = (a[q + 5] + e - oz) * iz;
  const near = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0);
  return Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)) >= near;
}

// calls visit(first, end) for the things of every block the ray meets, in order. `ray` (THREE.Ray) is in the frame of the positions;
// `grow` widens the boxes by a part of their radii (0 when the radii are exact).
export function visitRayBlocks(B, n, ray, grow, visit) {
  const { box, grp } = B, o = ray.origin, d = ray.direction, nb = Math.ceil(n / BLOCK);
  const ix = d.x === 0 ? 1e300 : 1 / d.x, iy = d.y === 0 ? 1e300 : 1 / d.y, iz = d.z === 0 ? 1e300 : 1 / d.z;
  // a little room for rounding, more the farther the ray starts from the things
  const pad = 1e-7 * (Math.abs(o.x) + Math.abs(o.y) + Math.abs(o.z)) + 1e-9;
  for (let g = 0, k = 0; k < nb; g++) {
    const end = Math.min(nb, k + GROUP);
    if (!meets(grp, g * 7, o.x, o.y, o.z, ix, iy, iz, grow + 1e-6, pad)) { k = end; continue; }
    for (; k < end; k++) if (meets(box, k * 7, o.x, o.y, o.z, ix, iy, iz, grow + 1e-6, pad)) visit(k * BLOCK, Math.min(n, (k + 1) * BLOCK));
  }
}
