// Moves the baked leaflets and cords through the beat (step mv-3a; plans/heart/mv-3-beat.md). Used by the browser's runtime and by the tests:
// plain numbers, no three.js and no generators. The meshes stay the ones baked at 0.35 open; this only moves their vertices.
//
//  - Leaflets: each vertex carries its place (u, v). A small table holds the leaflets' middle surface at eight openings (motionData.js). The
//    vertex goes with the surface under it, turned as the surface turns there. The ring's move is added: all of its travel, and its change
//    of size weighted toward the ring (none from v = 0.55 on), so that the meeting zones do not move into each other when the ring narrows.
//  - Cords: each vertex carries its strand (a path from the muscle or the wall to one insertion) and how far along it. A strand's root moves
//    with the muscle (warp.js), its end with the leaflet, in between in proportion; where strands share a stretch they share the move. A cord
//    that would come out shorter than it is bows, so that it keeps its length. The last millimetres are carried with the leaflet's surface.
import { warp, smooth } from '../../kit/heart/warp.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const BOW_MAX = 14;   // mm
const RING_REACH = 0.55;   // the ring's change of size fades out by this far from the ring toward the edge: the rough zones stay put

// the rotation (row-major 3x3) that takes unit vector a to unit vector b by the shortest way
function turn(ax, ay, az, bx, by, bz, out, at) {
  const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz;
  const k = 1 / (1 + Math.max(c, -0.99));
  out[at] = vx * vx * k + c; out[at + 1] = vx * vy * k - vz; out[at + 2] = vx * vz * k + vy;
  out[at + 3] = vy * vx * k + vz; out[at + 4] = vy * vy * k + c; out[at + 5] = vy * vz * k - vx;
  out[at + 6] = vz * vx * k - vy; out[at + 7] = vz * vy * k + vx; out[at + 8] = vz * vz * k + c;
}

// data: { motion (extra.motion), leafTable, cordPath }; rest: { anterior, posterior, cords: { position, normal, uv } } (the baked arrays,
// which are only read: pass copies if apply() writes over them)
export function createMotion({ motion, leafTable, cordPath }, rest) {
  const { poses, nu, nv, leaves, nodes, trees } = motion, NN = nu * nv, ref = motion.ref;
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
      F.set([vx, vy, vz, nx, ny, nz, ny * vz - nz * vy, nz * vx - nx * vz, nx * vy - ny * vx], (i * nv + j) * 9);
    }
  };
  const F0 = new Float64Array(NN * 9), F = new Float64Array(NN * 9);
  frames(surf0, F0);

  function leafletState(s) {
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

  // the strands' centre lines: samples [x, y, z, g]
  const strands = leaves.map(([u, v, ins, start, count, chain]) => ({
    u, v, ins, start, count, chain, cell: cell(u, v), end: at(surf0, cell(u, v), 3, [0, 0, 0]),
    D: [0, 0, 0], R: new Float64Array(9), C: new Float64Array(count * 3), B: new Float64Array(count * 3), W: new Float64Array(count), V: new Float64Array(count), rot: new Float64Array(count * 9), length: 0,
  }));
  const P = k => [cordPath[k * 4], cordPath[k * 4 + 1], cordPath[k * 4 + 2]], G = k => cordPath[k * 4 + 3];
  // how much of a segment from sample i to i + 1 counts toward the strand's length: up to its insertion
  const share = (S, i) => clamp((S.ins - G(S.start + i)) / (G(S.start + i + 1) - G(S.start + i) || 1));
  for (const S of strands) for (let i = 0; i + 1 < S.count; i++) { const a = P(S.start + i), b = P(S.start + i + 1); S.length += share(S, i) * Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }

  for (const S of strands) {
    const fork = nodes[S.chain[S.chain.length - 1][0]][0];
    for (let i = 0; i < S.count; i++) { const t = (G(S.start + i) - fork) / (S.ins - fork || 1); S.V[i] = t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0; }
    S.from = 0; S.to = S.count - 1;   // the samples of its own stretch: from the last fork to the insertion
    while (S.from < S.count - 1 && G(S.start + S.from) < fork) S.from++;
    while (S.to > 0 && G(S.start + S.to) > S.ins) S.to--;
  }

  const cords = (() => {
    const m = rest.cords, count = m.position.length / 3, strand = new Int32Array(count), seg = new Int32Array(count), f = new Float32Array(count), off = new Float32Array(count * 3), offEnd = new Float32Array(count * 3), wEnd = new Float32Array(count);
    for (let q = 0; q < count; q++) {
      const S = strands[Math.round(m.uv[q * 2])], g = m.uv[q * 2 + 1];
      let i = 0;
      while (i < S.count - 2 && G(S.start + i + 1) < g) i++;
      const t = clamp((g - G(S.start + i)) / (G(S.start + i + 1) - G(S.start + i) || 1));
      strand[q] = Math.round(m.uv[q * 2]); seg[q] = i; f[q] = t;
      wEnd[q] = smooth(S.ins - 6, S.ins - 2, g);
      for (let k = 0; k < 3; k++) {
        const c = cordPath[(S.start + i) * 4 + k] * (1 - t) + cordPath[(S.start + i + 1) * 4 + k] * t;
        off[q * 3 + k] = m.position[q * 3 + k] - c;
        offEnd[q * 3 + k] = m.position[q * 3 + k] - S.end[k];
      }
    }
    return { m, count, strand, seg, f, off, offEnd, wEnd };
  })();

  const N = nodes.map(([a, mean, parent, leafIds, tree]) => ({ a, mean, parent, leafIds, tree, start: [0, 0, 0], target: [0, 0, 0], w0: 0 }));
  const along = (n, g) => clamp((g - n.a) / (n.mean - n.a || 1));
  const bowAt = (n, g) => (n.parent < 0 ? Math.sin(Math.PI * along(n, g)) : n.w0 * (1 - along(n, g)));
  const bow = new Float64Array(trees.length);

  function cordState(s) {
    for (const S of strands) { at(D, S.cell, 3, S.D); at(R, S.cell, 9, S.R); }
    for (const n of N) {   // (a node's parent comes before it)
      for (let k = 0; k < 3; k++) n.target[k] = n.leafIds.reduce((sum, i) => sum + strands[i].D[k], 0) / n.leafIds.length;
      if (n.parent < 0) {
        const root = trees[n.tree].slice(0, 3), to = warp(root, s);
        for (let k = 0; k < 3; k++) n.start[k] = to[k] - root[k];
        n.w0 = 0;
      } else {
        const p = N[n.parent], t = along(p, n.a);
        for (let k = 0; k < 3; k++) n.start[k] = p.start[k] + (p.target[k] - p.start[k]) * t;
        n.w0 = bowAt(p, n.a);
      }
    }
    for (const S of strands) {
      const trunk = N[S.chain[0][0]];
      for (let i = 0; i < S.count; i++) {
        const k = S.start + i, g = G(k), p = P(k);
        let c = 0;
        while (c < S.chain.length - 1 && g > S.chain[c][1]) c++;
        const n = N[S.chain[c][0]], t = along(n, g);
        const own = g < trunk.a + 4 ? smooth(trunk.a, trunk.a + 4, g) : 1, free = own < 1 ? warp(p, s) : null;
        for (let x = 0; x < 3; x++) {
          const d = n.start[x] + (n.target[x] - n.start[x]) * t;
          S.C[i * 3 + x] = p[x] + (free ? (free[x] - p[x]) * (1 - own) + d * own : d);
        }
        S.W[i] = bowAt(n, g) * own;
      }
    }
    // the bows. A cord that would come out shorter than it is bows, to keep its length. First each tree as a whole, only as far as brings the
    // strand that has least slack to its own length; then each strand on the stretch past its last fork, by what it still lacks
    const byTree = trees.map(() => []);
    for (const S of strands) byTree[N[S.chain[0][0]].tree].push(S);
    // the strand's length against its own, bowed by A times the weights W along `dir`
    const ratio = (S, W, dir, A) => {
      let l = 0;
      for (let i = 0; i + 1 < S.count; i++) {
        const dw = A * (W[i + 1] - W[i]), a = i * 3, b = a + 3;
        l += share(S, i) * Math.hypot(S.C[b] - S.C[a] + dw * dir[0], S.C[b + 1] - S.C[a + 1] + dw * dir[1], S.C[b + 2] - S.C[a + 2] + dw * dir[2]);
      }
      return l / S.length;
    };
    const solve = f => { if (f(0) >= 1) return 0; let lo = 0, hi = BOW_MAX; for (let i = 0; i < 11; i++) { const mid = (lo + hi) / 2; if (f(mid) < 1) lo = mid; else hi = mid; } return (lo + hi) / 2; };
    // a strand that would come out longer than it is gives up some of its own curve: its stretch past the last fork goes toward a straight line
    const straighten = (S, ratio) => {
      const dir = [1, 0, 0], none = S.V.map(() => 0);
      if (ratio(S, none, dir, 0) <= 1 || S.to - S.from < 2) return;
      const was = S.C.slice(S.from * 3, S.to * 3 + 3), line = was.map((x, k) => {
        const i = Math.floor(k / 3), c = k % 3, t = (G(S.start + S.from + i) - G(S.start + S.from)) / (G(S.start + S.to) - G(S.start + S.from));
        return was[c] + (was[was.length - 3 + c] - was[c]) * t;
      });
      const blend = k => { for (let n = 0; n < was.length; n++) S.C[S.from * 3 + n] = was[n] + (line[n] - was[n]) * k; };
      let lo = 0, hi = 1;
      for (let i = 0; i < 11; i++) { const mid = (lo + hi) / 2; blend(mid); if (ratio(S, none, dir, 0) > 1) lo = mid; else hi = mid; }
      blend(hi);
    };
    const add = (S, W, dir, A) => { for (let i = 0; i < S.count; i++) for (let x = 0; x < 3; x++) S.C[i * 3 + x] += A * W[i] * dir[x]; };
    byTree.forEach((list, t) => {
      const dir = trees[t].slice(3, 6);
      const A = solve(a => Math.max(...list.map(S => ratio(S, S.W, dir, a))));
      bow[t] = A;
      for (const S of list) { add(S, S.W, dir, A); const own = solve(a => ratio(S, S.V, dir, a)); add(S, S.V, dir, own); bow[t] = Math.max(bow[t], A + own); straighten(S, ratio); }
    });
    // how each stretch of a strand has turned
    for (const S of strands) {
      for (let i = 0; i < S.count; i++) {
        const a = Math.max(0, i - 1), b = Math.min(S.count - 1, i + 1);
        let x = cordPath[(S.start + b) * 4] - cordPath[(S.start + a) * 4], y = cordPath[(S.start + b) * 4 + 1] - cordPath[(S.start + a) * 4 + 1], z = cordPath[(S.start + b) * 4 + 2] - cordPath[(S.start + a) * 4 + 2];
        let u = S.C[b * 3] - S.C[a * 3], v = S.C[b * 3 + 1] - S.C[a * 3 + 1], w = S.C[b * 3 + 2] - S.C[a * 3 + 2];
        const l = Math.hypot(x, y, z) || 1, m = Math.hypot(u, v, w) || 1;
        turn(x / l, y / l, z / l, u / m, v / m, w / m, S.rot, i * 9);
      }
    }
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

  function moveCords(out) {
    const { m, count, strand, seg, f, off, offEnd, wEnd } = cords, pos = out.position, nrm = out.normal, T = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let q = 0; q < count; q++) {
      const S = strands[strand[q]], i = seg[q], t = f[q], q3 = q * 3, e = wEnd[q];
      for (let k = 0; k < 9; k++) T[k] = S.rot[i * 9 + k] * (1 - t) + S.rot[i * 9 + 9 + k] * t;
      const ox = off[q3], oy = off[q3 + 1], oz = off[q3 + 2], ex = offEnd[q3], ey = offEnd[q3 + 1], ez = offEnd[q3 + 2], nx = m.normal[q3], ny = m.normal[q3 + 1], nz = m.normal[q3 + 2];
      for (let k = 0; k < 3; k++) {
        let p = S.C[i * 3 + k] * (1 - t) + S.C[i * 3 + 3 + k] * t + T[k * 3] * ox + T[k * 3 + 1] * oy + T[k * 3 + 2] * oz;
        let n = T[k * 3] * nx + T[k * 3 + 1] * ny + T[k * 3 + 2] * nz;
        if (e > 0) {
          const E = S.R, o = [ex, ey, ez][k];
          p += e * (m.position[q3 + k] + S.D[k] + E[k * 3] * ex + E[k * 3 + 1] * ey + E[k * 3 + 2] * ez - o - p);
          n += e * (E[k * 3] * nx + E[k * 3 + 1] * ny + E[k * 3 + 2] * nz - n);
        }
        pos[q3 + k] = p; nrm[q3 + k] = n;
      }
    }
  }

  return {
    // write the three meshes' positions and normals at `state` (beat.js) into out = { anterior, posterior, cords: { position, normal } }
    apply(state, out) {
      leafletState(state);
      cordState(state);
      for (const h of sheets) moveSheet(h, out[h.name]);
      moveCords(out.cords);
    },
    // for the tests: the strands' centre lines at the last state applied, their lengths against their own, and each tree's bow
    strands: () => strands.map(S => {
      let l = 0;
      for (let i = 0; i + 1 < S.count; i++) l += share(S, i) * Math.hypot(S.C[i * 3 + 3] - S.C[i * 3], S.C[i * 3 + 4] - S.C[i * 3 + 1], S.C[i * 3 + 5] - S.C[i * 3 + 2]);
      return { ratio: l / S.length, line: S.C, ins: S.ins, tree: N[S.chain[0][0]].tree, u: S.u, v: S.v, count: S.count, g: Array.from({ length: S.count }, (_, i) => G(S.start + i)) };
    }),
    bows: () => Array.from(bow),
  };
}
