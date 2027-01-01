// Moves the baked leaflets and cords through the beat (step mv-3a; plans/heart/mv-3-beat.md). Used by the browser's runtime, the bake
// (cordSolve.js) and the tests: plain numbers, no three.js and no generators. The meshes stay the ones baked at 0.35 open; this only moves
// their vertices. Nothing here solves or searches. In the browser the vertices are moved by moveShader.js (the same maths in the vertex
// shader): each frame only frame() runs here, which works out what changes with the moment and packs it for a texture. apply() moves the
// vertices in script, for the tests, the bake and the camera's distance.
//
//  - Leaflets: each vertex carries its place (u, v). A small table holds the leaflets' middle surface at seven openings (motionData.js). The
//    vertex goes with the surface under it, turned as the surface turns there. The ring's move is added: all of its travel, and its change
//    of size weighted toward the ring (none from v = 0.55 on), so that the meeting zones do not move into each other when the ring narrows.
//  - Cords: each vertex carries its strand and how far along it. A strand is a run of segments (trunk, branch, twig), each a few points. The
//    bake has worked out where those points are at some moments of the beat (cordSolve.js); here they are only interpolated in time, and the
//    vertex goes with its segment, turned as the segment turns. The last millimetres are carried with the leaflet's surface.
//  - Where they meet what only the warp moves (the leaflets' hinge at the ring and the curtain, the cords' roots and their caps on the
//    muscles and the wall), the vertices go exactly as the warp takes them, so that no join opens.
import { smooth, warp } from '../../kit/heart/warp.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// the rotation (row-major 3x3) that takes unit vector a to unit vector b by the shortest way
function turn(ax, ay, az, bx, by, bz, out) {
  const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz;
  const k = 1 / (1 + Math.max(c, -0.99));
  out[0] = vx * vx * k + c; out[1] = vx * vy * k - vz; out[2] = vx * vz * k + vy;
  out[3] = vy * vx * k + vz; out[4] = vy * vy * k + c; out[5] = vy * vz * k - vx;
  out[6] = vz * vx * k - vy; out[7] = vz * vy * k + vx; out[8] = vz * vz * k + c;
}

export const HINGE = 0.06;          // of the way from the ring to the edge: over this the leaflet goes over from the ring's move to its own
export const ROOT = [2.5, 5.5];     // mm along a cord from its root: all with the warp up to the first, none from the second
export const TEXELS = 256;          // the width of the texture that frame() fills
const RING_REACH = 0.55;   // the ring's change of size fades out by this far from the ring toward the edge: the rough zones stay put

// the leaflets' middle surface at a moment: its points, the move of each from the baked surface (D) and the turn there (R), and its normal
export function leafletSurface(motion, leafTable) {
  const { poses, nu, nv } = motion, NN = nu * nv, ref = motion.ref;
  const surf = new Float64Array(NN * 3), surf0 = new Float64Array(NN * 3), D = new Float64Array(NN * 3), R = new Float64Array(NN * 9);
  for (let n = 0; n < NN * 3; n++) surf0[n] = leafTable[ref * NN * 3 + n];

  // the frame of a surface at every node: along v, the normal, and the third to them (columns of a rotation)
  const frames = (S, F) => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = ((i + nu - 1) % nu * nv + j) * 3, b = ((i + 1) % nu * nv + j) * 3, c = (i * nv + Math.max(0, j - 1)) * 3, d = (i * nv + Math.min(nv - 1, j + 1)) * 3;
      let ux = S[b] - S[a], uy = S[b + 1] - S[a + 1], uz = S[b + 2] - S[a + 2], vx = S[d] - S[c], vy = S[d + 1] - S[c + 1], vz = S[d + 2] - S[c + 2];
      let l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const o = (i * nv + j) * 9;
      F[o] = vx; F[o + 1] = vy; F[o + 2] = vz; F[o + 3] = nx; F[o + 4] = ny; F[o + 5] = nz;
      F[o + 6] = ny * vz - nz * vy; F[o + 7] = nz * vx - nx * vz; F[o + 8] = nx * vy - ny * vx;
    }
  };
  const F0 = new Float64Array(NN * 9), F = new Float64Array(NN * 9);
  frames(surf0, F0);

  function update(s) {
    let p = 0;
    while (p < poses.length - 2 && poses[p + 1] < s.open) p++;
    const t = clamp((s.open - poses[p]) / (poses[p + 1] - poses[p])), a = p * NN * 3, b = (p + 1) * NN * 3;
    for (let i = 0; i < nu; i++) {
      const r = (ref * NN + i * nv) * 3, sx = (s.ap - 1) * leafTable[r], sz = (s.side - 1) * leafTable[r + 2];
      for (let j = 0; j < nv; j++) {
        const n = (i * nv + j) * 3, k = Math.max(0, 1 - j / (nv - 1) / RING_REACH) ** 2;
        surf[n] = leafTable[a + n] * (1 - t) + leafTable[b + n] * t + sx * k;
        surf[n + 1] = leafTable[a + n + 1] * (1 - t) + leafTable[b + n + 1] * t - s.travel;
        surf[n + 2] = leafTable[a + n + 2] * (1 - t) + leafTable[b + n + 2] * t + sz * k;
        for (let c = 0; c < 3; c++) D[n + c] = surf[n + c] - surf0[n + c];
      }
    }
    frames(surf, F);
    for (let n = 0; n < NN; n++) {
      const o = n * 9;   // F F0^T: the columns of F are F[o..o+2], F[o+3..o+5], F[o+6..o+8]
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[o + r * 3 + c] = F[o + r] * F0[o + c] + F[o + 3 + r] * F0[o + 3 + c] + F[o + 6 + r] * F0[o + 6 + c];
    }
  }

  // the cell of the table at (u, v): four nodes and their weights
  const cell = (u, v) => {
    const x = (u - Math.floor(u)) * nu, y = clamp(v) * (nv - 1), i = Math.floor(x) % nu, j = Math.min(nv - 2, Math.floor(y)), fx = x - Math.floor(x), fy = y - j, i2 = (i + 1) % nu;
    return { n: [i * nv + j, i2 * nv + j, i * nv + j + 1, i2 * nv + j + 1], w: [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy] };
  };
  const at = (A, c, size, out) => {
    for (let k = 0; k < size; k++) out[k] = A[c.n[0] * size + k] * c.w[0] + A[c.n[1] * size + k] * c.w[1] + A[c.n[2] * size + k] * c.w[2] + A[c.n[3] * size + k] * c.w[3];
    return out;
  };
  return { nu, nv, surf, surf0, D, R, F, F0, update, cell, at };
}

// the four moments of the table round `ms` and their weights (a cubic through the moments, which need not be evenly spaced)
export function timeWeights(knots, period, ms) {
  const M = knots.length, x = ((ms % period) + period) % period, t = i => knots[((i % M) + M) % M] + Math.floor(i / M) * period;
  let i = M - 1;
  while (i > 0 && knots[i] > x) i--;
  const h = t(i + 1) - t(i), s = (x - t(i)) / h, s2 = s * s, s3 = s2 * s;
  const a = (s3 - 2 * s2 + s) * h / (t(i + 1) - t(i - 1)), b = (s3 - s2) * h / (t(i + 2) - t(i));
  return { i: [i - 1, i, i + 1, i + 2].map(k => ((k % M) + M) % M), w: [-a, 2 * s3 - 3 * s2 + 1 - b, 3 * s2 - 2 * s3 + a, b] };
}

// where things are in the texture that frame() fills (the shaders are written from these numbers): the leaflets' table of nu x nv nodes, so
// many strands and points of the cords' segments
export function textureLayout(nu, nv, strands, points) {
  const NN = nu * nv, layout = { nodes: 0, strands: 3 * NN, rest: 3 * NN + 4 * strands };
  layout.now = layout.rest + points;
  layout.rows = Math.ceil((layout.now + points) / TEXELS);
  return layout;
}

// data: { motion (extra.motion), leafTable, cordRest, cordTable }; rest: { anterior, posterior, cords: { position, normal, uv } } (the baked
// arrays, which are only read: pass copies if apply() writes over them)
export function createMotion({ motion, leafTable, cordRest, cordTable }, rest) {
  const { knots, period, segments, leaves } = motion, points = cordRest.length / 3;
  const S = leafletSurface(motion, leafTable), { D, R, surf0, cell, at } = S;

  // ----- each vertex's place, once -----
  const sheets = ['anterior', 'posterior'].map(name => {
    const m = rest[name], count = m.position.length / 3, idx = new Int32Array(count * 4), w = new Float32Array(count * 4), off = new Float32Array(count * 3);
    const tmp = [0, 0, 0];
    for (let q = 0; q < count; q++) {
      const c = cell(m.uv[q * 2], m.uv[q * 2 + 1]);
      idx.set(c.n, q * 4); w.set(c.w, q * 4);
      at(surf0, c, 3, tmp);
      for (let k = 0; k < 3; k++) off[q * 3 + k] = m.position[q * 3 + k] - tmp[k];
    }
    return { name, m, count, idx, w, off };
  });

  const strands = leaves.map(([u, v, ins, chain]) => ({ u, v, ins, chain, cell: cell(u, v), end: at(surf0, cell(u, v), 3, [0, 0, 0]), D: [0, 0, 0], R: new Float64Array(9) }));

  // the cords' vertices: the two points of the table each lies between (a segment's), how far between, and its offset from the baked
  // segment there. `turnAt`: the two points on each side, whose directions give the turn
  const cords = (() => {
    const m = rest.cords, count = m.position.length / 3, point = new Int32Array(count * 4), f = new Float32Array(count), off = new Float32Array(count * 3), offEnd = new Float32Array(count * 3), wEnd = new Float32Array(count), strand = new Int32Array(count);
    for (let q = 0; q < count; q++) {
      const s = Math.round(m.uv[q * 2]), T = strands[s], g = m.uv[q * 2 + 1];
      let c = 0;
      while (c < T.chain.length - 1 && g > segments[T.chain[c]][3]) c++;
      const [first, n, g0, g1] = segments[T.chain[c]], x = clamp((g - g0) / (g1 - g0 || 1)) * (n - 1), i = Math.min(n - 2, Math.floor(x)), t = x - i;
      point.set([first + Math.max(0, i - 1), first + i, first + i + 1, first + Math.min(n - 1, i + 2)], q * 4);
      strand[q] = s; f[q] = t; wEnd[q] = smooth(T.ins - 6, T.ins - 2, g);
      for (let k = 0; k < 3; k++) {
        off[q * 3 + k] = m.position[q * 3 + k] - (cordRest[(first + i) * 3 + k] * (1 - t) + cordRest[(first + i + 1) * 3 + k] * t);
        offEnd[q * 3 + k] = m.position[q * 3 + k] - T.end[k];
      }
    }
    return { m, count, point, f, off, offEnd, wEnd, strand };
  })();

  // the move of every point of the cords' segments at a moment
  const move = new Float64Array(points * 3);
  function cordPoints(ms) {
    const { i, w } = timeWeights(knots, period, ms), a = i[0] * points * 3, b = i[1] * points * 3, c = i[2] * points * 3, d = i[3] * points * 3;
    for (let n = 0; n < points * 3; n++) move[n] = cordTable[a + n] * w[0] + cordTable[b + n] * w[1] + cordTable[c + n] * w[2] + cordTable[d + n] * w[3] - cordRest[n];
  }

  function moveSheet(h, out) {
    const { m, count, idx, w, off } = h, pos = out.position, nrm = out.normal, T = [0, 0, 0, 0, 0, 0, 0, 0, 0], d = [0, 0, 0];
    for (let q = 0; q < count; q++) {
      const a = idx[q * 4], b = idx[q * 4 + 1], c = idx[q * 4 + 2], e = idx[q * 4 + 3], wa = w[q * 4], wb = w[q * 4 + 1], wc = w[q * 4 + 2], we = w[q * 4 + 3];
      for (let k = 0; k < 3; k++) d[k] = D[a * 3 + k] * wa + D[b * 3 + k] * wb + D[c * 3 + k] * wc + D[e * 3 + k] * we;
      for (let k = 0; k < 9; k++) T[k] = R[a * 9 + k] * wa + R[b * 9 + k] * wb + R[c * 9 + k] * wc + R[e * 9 + k] * we;
      const q3 = q * 3, ox = off[q3], oy = off[q3 + 1], oz = off[q3 + 2], nx = m.normal[q3], ny = m.normal[q3 + 1], nz = m.normal[q3 + 2];
      for (let k = 0; k < 3; k++) {
        const o = [ox, oy, oz][k];
        pos[q3 + k] = m.position[q3 + k] + d[k] + T[k * 3] * ox + T[k * 3 + 1] * oy + T[k * 3 + 2] * oz - o;
        nrm[q3 + k] = T[k * 3] * nx + T[k * 3 + 1] * ny + T[k * 3 + 2] * nz;
      }
    }
  }

  // the vertices that go with the warp: which, and how much
  const glued = (m, weight) => {
    const at = [], w = [];
    for (let q = 0; q < m.position.length / 3; q++) { const k = weight(m.uv[q * 2 + 1]); if (k > 0) { at.push(q); w.push(k); } }
    return { at: Int32Array.from(at), w: Float32Array.from(w) };
  };
  const hinge = sheets.map(h => glued(h.m, v => 1 - smooth(0, HINGE, v))), roots = glued(rest.cords, g => 1 - smooth(...ROOT, g));
  const P3 = [0, 0, 0], W3 = [0, 0, 0];
  function glue({ at, w }, m, out, state) {
    const pos = out.position, nrm = out.normal;
    for (let i = 0; i < at.length; i++) {
      const q3 = at[i] * 3, k = w[i];
      P3[0] = m.position[q3]; P3[1] = m.position[q3 + 1]; P3[2] = m.position[q3 + 2];
      warp(P3, state, W3);
      // (the warp turns these places little: the normal goes back toward the baked one)
      for (let c = 0; c < 3; c++) { pos[q3 + c] += k * (W3[c] - pos[q3 + c]); nrm[q3 + c] += k * (m.normal[q3 + c] - nrm[q3 + c]); }
    }
  }

  // blend: how far from the baked cords toward the table's moment (for the start of the motion)
  function moveCords(out, blend) {
    const { m, count, point, f, off, offEnd, wEnd, strand } = cords, pos = out.position, nrm = out.normal, T = new Float64Array(9), P = cordRest;
    for (let q = 0; q < count; q++) {
      const a = point[q * 4] * 3, b = point[q * 4 + 1] * 3, c = point[q * 4 + 2] * 3, d = point[q * 4 + 3] * 3, t = f[q], q3 = q * 3, e = wEnd[q], E = strands[strand[q]];
      let x = (P[c] - P[a]) * (1 - t) + (P[d] - P[b]) * t, y = (P[c + 1] - P[a + 1]) * (1 - t) + (P[d + 1] - P[b + 1]) * t, z = (P[c + 2] - P[a + 2]) * (1 - t) + (P[d + 2] - P[b + 2]) * t;
      let u = x + (move[c] - move[a]) * (1 - t) + (move[d] - move[b]) * t, v = y + (move[c + 1] - move[a + 1]) * (1 - t) + (move[d + 1] - move[b + 1]) * t, w = z + (move[c + 2] - move[a + 2]) * (1 - t) + (move[d + 2] - move[b + 2]) * t;
      const l = Math.hypot(x, y, z) || 1, n = Math.hypot(u, v, w) || 1;
      turn(x / l, y / l, z / l, u / n, v / n, w / n, T);
      const ox = off[q3], oy = off[q3 + 1], oz = off[q3 + 2], ex = offEnd[q3], ey = offEnd[q3 + 1], ez = offEnd[q3 + 2], nx = m.normal[q3], ny = m.normal[q3 + 1], nz = m.normal[q3 + 2];
      for (let k = 0; k < 3; k++) {
        let p = m.position[q3 + k] + move[b + k] * (1 - t) + move[c + k] * t + T[k * 3] * ox + T[k * 3 + 1] * oy + T[k * 3 + 2] * oz - [ox, oy, oz][k];
        let o = T[k * 3] * nx + T[k * 3 + 1] * ny + T[k * 3 + 2] * nz;
        if (e > 0) {
          const M = E.R;
          p += e * (m.position[q3 + k] + E.D[k] + M[k * 3] * ex + M[k * 3 + 1] * ey + M[k * 3 + 2] * ez - [ex, ey, ez][k] - p);
          o += e * (M[k * 3] * nx + M[k * 3 + 1] * ny + M[k * 3 + 2] * nz - o);
        }
        pos[q3 + k] = m.position[q3 + k] + blend * (p - m.position[q3 + k]); nrm[q3 + k] = m.normal[q3 + k] + blend * (o - m.normal[q3 + k]);
      }
    }
  }

  // what the moment asks of the table and the points; -> how far the cords have come from the baked ones
  let now = null;
  function moment(state) {
    S.update(state);
    for (const T of strands) { at(D, T.cell, 3, T.D); at(R, T.cell, 9, T.R); }
    const blend = state.ms === undefined ? 0 : state.blend ?? 1;
    if (blend > 0) cordPoints(state.ms); else move.fill(0);
    now = blend;
    return blend;
  }

  // ----- for the shaders -----
  // One texture, TEXELS wide, of four numbers a texel. From `nodes`: three for each node of the leaflets' table (the rows of its turn,
  // and in the fourth numbers its move). From `strands`: four for each strand (the same, then the place of its insertion on the baked
  // surface). From `rest` and `now`: one for each point of the cords' segments, as baked and at the moment.
  const NN = S.nu * S.nv, layout = textureLayout(S.nu, S.nv, strands.length, points);
  const texels = new Float32Array(layout.rows * TEXELS * 4);
  const turnAndMove = (at_, R_, r, D_, d) => {
    for (let k = 0; k < 3; k++) { const o = (at_ + k) * 4; texels[o] = R_[r + k * 3]; texels[o + 1] = R_[r + k * 3 + 1]; texels[o + 2] = R_[r + k * 3 + 2]; texels[o + 3] = D_[d + k]; }
  };
  strands.forEach((T, i) => texels.set(T.end, (layout.strands + i * 4 + 3) * 4));
  for (let n = 0; n < points; n++) for (let c = 0; c < 3; c++) texels[(layout.rest + n) * 4 + c] = cordRest[n * 3 + c];
  function frame(state) {
    const blend = moment(state);
    for (let n = 0; n < NN; n++) turnAndMove(layout.nodes + n * 3, R, n * 9, D, n * 3);
    for (let i = 0; i < strands.length; i++) turnAndMove(layout.strands + i * 4, strands[i].R, 0, strands[i].D, 0);
    for (let n = 0; n < points; n++) for (let c = 0; c < 3; c++) texels[(layout.now + n) * 4 + c] = cordRest[n * 3 + c] + move[n * 3 + c];
    return blend;
  }

  return {
    frame, texels, layout,
    table: { nu: S.nu, nv: S.nv },
    // each vertex's place, as the shader takes it: of the leaflets the offset from the table's baked surface; of the cords the four points
    // of the table round it, how far it is between the middle two, how much it goes with its leaflet at the end, and its strand
    attributes: () => ({
      anterior: { aOff: [sheets[0].off, 3] }, posterior: { aOff: [sheets[1].off, 3] },
      cords: { aPoint: [Float32Array.from(cords.point), 4], aCord: [Float32Array.from({ length: cords.count * 3 }, (_, i) => [cords.f, cords.wEnd, cords.strand][i % 3][(i / 3) | 0]), 3] },
    }),
    // for the ray tests (pick.js), at the moment of the last frame() or apply(): the leaflets' middle surface (a point for each node of the
    // table) and the cords' centre lines, with a radius for each point of the segments
    surface: () => S.surf,
    lines() {
      const out = new Float32Array(points * 3);
      for (let n = 0; n < points * 3; n++) out[n] = cordRest[n] + now * move[n];
      return out;
    },
    segments,
    radii() {
      const sum = new Float64Array(points), times = new Float64Array(points), { count, point, f, off } = cords;
      for (let q = 0; q < count; q++) {
        const r = Math.hypot(off[q * 3], off[q * 3 + 1], off[q * 3 + 2]);
        for (const [p, w] of [[point[q * 4 + 1], 1 - f[q]], [point[q * 4 + 2], f[q]]]) { sum[p] += w * r; times[p] += w; }
      }
      return Float32Array.from(sum, (x, n) => (times[n] ? x / times[n] : 0));
    },
    // write the three meshes' positions and normals at `state` (beat.js: it names its moment `ms`; `blend`, if given, how far the cords
    // have come from the baked ones) into out = { anterior, posterior, cords: { position, normal } }
    apply(state, out) {
      const blend = moment(state);
      sheets.forEach((h, i) => { moveSheet(h, out[h.name]); glue(hinge[i], h.m, out[h.name], state); });
      moveCords(out.cords, blend);
      glue(roots, cords.m, out.cords, state);
    },
    // for the tests: the strands' centre lines (the segments' points) at the last state applied and their lengths against their own
    strands: () => strands.map(T => {
      const line = [], g = [];
      let l = 0, own = 0;
      for (const id of T.chain) {
        const [first, n, g0, g1] = segments[id];
        for (let i = line.length ? 1 : 0; i < n; i++) {
          const k = (first + i) * 3;
          for (let c = 0; c < 3; c++) line.push(cordRest[k + c] + now * move[k + c]);
          g.push(g0 + (g1 - g0) * i / (n - 1));
          if (i) {
            l += Math.hypot(...[0, 1, 2].map(c => cordRest[k + c] - cordRest[k - 3 + c] + now * (move[k + c] - move[k - 3 + c])));
            own += Math.hypot(...[0, 1, 2].map(c => cordRest[k + c] - cordRest[k - 3 + c]));
          }
        }
      }
      return { ratio: l / own, line, ins: T.ins, u: T.u, v: T.v, count: g.length, g };
    }),
  };
}
