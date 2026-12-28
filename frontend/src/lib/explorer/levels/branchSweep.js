// The branch tubes of a grown neuron, swept from the branches' centre lines and radii, as typed arrays: what a level package holds only
// as a recipe (the codec 'branch' in format.js; "A whole neuron" and "Inside a neuron"). Pure: no three.js, no DOM, no Node modules and
// no generator, so the decode worker makes them.
//
// This is the one home of the rule: kit/neuronMesh.js builds its own geometry through `sweepBranches` (and makes the recipes, `pieces`),
// so a package's tubes are the generator's tubes. branchSweep.test.js holds the frames and the end balls against three.js and
// kit/pyramidal.js.
//
// A recipe is a list of pieces, drawn one after the other:
//   tube  [branch, first ring, last ring, sides, o?]   a ring of sides + 1 vertices at each point of the branch (the last lies on the first).
//         o.e   rings before this one are drawn 0.8 of their radius (the stretch hidden inside the soma surface)
//         o.c   close the far end with a short two-ring cap
//         o.f   [from, length]: from ring `from` the tube fades out over `length` rings (the cut end of the axon)
//   ball  [branch, detail]   an icosahedron of 1.02 x the branch's end radius at its end (where a branch forks)
// The vertex values: aR is the radius the shader thins by, aShade the colour's place between thin and thick, aFade 1 but at the cut end.

// The points of the lines are sent on one grid, a power of two in micrometres (bake.js, an array with `grid`): 1/2048 µm, under half a
// nanometre, so that a tube swept from the sent points is where the generator's was (at 16 bits, an exponent for each number, a point a
// millimetre out on the axon was 16 nm off; this also packs smaller).
export const LINE_GRID = -11;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const shadeOf = r => Math.pow(clamp((r - 0.2) / 1.8), 0.65);

// the frame of every point of a line (tangent, normal, binormal), by parallel transport; the same rule, and the same rounding, as
// kit/pyramidal.js `frames`, so that a ring of points around a branch and the base of a spine on it agree
export function branchFrames(P, n) {
  const T = new Float32Array(n * 3), N = new Float32Array(n * 3), B = new Float32Array(n * 3);
  let nx = 0, ny = 0, nz = 1;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    let tx = P[c * 3] - P[a * 3], ty = P[c * 3 + 1] - P[a * 3 + 1], tz = P[c * 3 + 2] - P[a * 3 + 2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    if (i === 0 && Math.abs(tz) > 0.9) { nx = 1; ny = 0; nz = 0; }
    const d = nx * tx + ny * ty + nz * tz;
    nx -= d * tx; ny -= d * ty; nz -= d * tz;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    T[i * 3] = tx; T[i * 3 + 1] = ty; T[i * 3 + 2] = tz;
    N[i * 3] = nx; N[i * 3 + 1] = ny; N[i * 3 + 2] = nz;
    B[i * 3] = ty * nz - tz * ny; B[i * 3 + 1] = tz * nx - tx * nz; B[i * 3 + 2] = tx * ny - ty * nx;
  }
  return { T, N, B };
}

// the unit icosahedron, each face cut in (detail + 1) x (detail + 1) triangles, as three.js IcosahedronGeometry(1, detail) lays its
// vertices (one for each corner of each triangle), rounded to Float32 like its attribute
const BALL_FACES = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
const balls = new Map();
export function ballVertices(detail) {
  if (balls.has(detail)) return balls.get(detail);
  const t = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const lerp = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
  const out = [], cols = detail + 1;
  const push = v => { const k = 1 / (Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1); out.push(v[0] * k, v[1] * k, v[2] * k); };
  for (let f = 0; f < BALL_FACES.length; f += 3) {
    const a = V[BALL_FACES[f]], b = V[BALL_FACES[f + 1]], c = V[BALL_FACES[f + 2]], grid = [];
    for (let i = 0; i <= cols; i++) {
      const aj = lerp(a, c, i / cols), bj = lerp(b, c, i / cols), rows = cols - i;
      grid[i] = [];
      for (let j = 0; j <= rows; j++) grid[i][j] = j === 0 && i === cols ? aj : lerp(aj, bj, j / rows);
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < 2 * (cols - i) - 1; j++) {
      const k = Math.floor(j / 2);
      if (j % 2 === 0) { push(grid[i][k + 1]); push(grid[i + 1][k]); push(grid[i][k]); }
      else { push(grid[i][k + 1]); push(grid[i + 1][k + 1]); push(grid[i + 1][k]); }
    }
  }
  const made = new Float32Array(out);
  balls.set(detail, made);
  return made;
}

const isBall = p => p.length === 2;
const ringsOf = p => p[2] - p[1] + 1 + (p[4]?.c ? 2 : 0);
export const branchIndexType = vertices => (vertices > 65535 ? 'uint32' : 'uint16');   // as three.js setIndex picks it
// how many vertices and indices a recipe has
export function branchCounts(pieces) {
  let vertices = 0, indices = 0;
  for (const p of pieces) {
    if (isBall(p)) { const n = 60 * (p[1] + 1) * (p[1] + 1); vertices += n; indices += n; continue; }
    const n = ringsOf(p), sides = p[3];
    vertices += n * (sides + 1); indices += (n - 1) * sides * 6;
  }
  return { vertices, indices };
}

// branches: [{ P (x, y, z flat), R, n }], `pieces` as above -> { position, normal, index, aR, aShade, aFade }
export function sweepBranches(pieces, branches) {
  const { vertices, indices } = branchCounts(pieces);
  const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3);
  const aR = new Float32Array(vertices), aShade = new Float32Array(vertices), aFade = new Float32Array(vertices);
  const index = new (branchIndexType(vertices) === 'uint32' ? Uint32Array : Uint16Array)(indices);
  const framed = new Map();
  let v = 0, k = 0;
  const vert = (x, y, z, nx, ny, nz, r, shade, fade) => {
    position[v * 3] = x; position[v * 3 + 1] = y; position[v * 3 + 2] = z;
    normal[v * 3] = nx; normal[v * 3 + 1] = ny; normal[v * 3 + 2] = nz;
    aR[v] = r; aShade[v] = shade; aFade[v] = fade; v++;
  };
  for (const piece of pieces) {
    const b = branches[piece[0]];
    if (!b) throw new Error(`sweepBranches: there is no branch ${piece[0]}`);
    if (isBall(piece)) {
      const e = b.n - 1, c0 = b.P[e * 3], c1 = b.P[e * 3 + 1], c2 = b.P[e * 3 + 2], r = b.R[e] * 1.02, shade = shadeOf(r), p = ballVertices(piece[1]), first = v;
      for (let i = 0; i < p.length; i += 3) vert(c0 + p[i] * r, c1 + p[i + 1] * r, c2 + p[i + 2] * r, p[i], p[i + 1], p[i + 2], r, shade, 1);
      for (let i = first; i < v; i++) index[k++] = i;
      continue;
    }
    const [id, i0, i1, sides, o = {}] = piece;
    if (!(i0 >= 0 && i1 < b.n && i1 >= i0)) throw new Error(`sweepBranches: rings ${i0} to ${i1} are not in branch ${id}`);
    let f = framed.get(id);
    if (!f) framed.set(id, f = branchFrames(b.P, b.n));
    const { T, N, B } = f, ring = sides + 1, base = v;
    const emit = (x, y, z, i, r, rr, fade) => {
      const shade = shadeOf(rr);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const nx = N[i * 3] * c + B[i * 3] * s, ny = N[i * 3 + 1] * c + B[i * 3 + 1] * s, nz = N[i * 3 + 2] * c + B[i * 3 + 2] * s;
        vert(x + nx * r, y + ny * r, z + nz * r, nx, ny, nz, rr, shade, fade);
      }
    };
    for (let i = i0; i <= i1; i++) {
      let r = b.R[i];
      if (o.e !== undefined && i < o.e) r *= 0.8;
      const fade = o.f ? (i < o.f[0] ? 1 : clamp(1 - (i - o.f[0]) / o.f[1])) : 1;
      emit(b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2], i, r, r, fade);
    }
    if (o.c) {   // a short tapering end, so that a thin branch is closed
      const r = b.R[i1];
      for (const [s, w] of [[0.25, 0.7], [0.5, 0]]) {
        const rr = Math.max(0.001, r * w);
        emit(b.P[i1 * 3] + T[i1 * 3] * r * s * 2, b.P[i1 * 3 + 1] + T[i1 * 3 + 1] * r * s * 2, b.P[i1 * 3 + 2] + T[i1 * 3 + 2] * r * s * 2, i1, rr, r, 1);
      }
    }
    for (let q = 0; q < ringsOf(piece) - 1; q++) for (let j = 0; j < sides; j++) {
      const a = base + q * ring + j, c = a + ring;
      index[k++] = a; index[k++] = a + 1; index[k++] = c; index[k++] = c; index[k++] = a + 1; index[k++] = c + 1;
    }
  }
  return { position, normal, index, aR, aShade, aFade };
}

// the branches of a package: the lines' points and radii, one branch after the other, `counts` points to each
export function branchesFrom(line, radius, counts) {
  let at = 0;
  const out = counts.map(n => { const b = { P: line.subarray(at * 3, (at + n) * 3), R: radius.subarray(at, at + n), n }; at += n; return b; });
  if (at * 3 !== line.length || at !== radius.length) throw new Error(`branches: ${at} points are counted, ${line.length / 3} are there`);
  return out;
}
