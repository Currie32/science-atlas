// Round open tubes swept along centre lines, as typed arrays: what a level package holds only as a recipe (the codec 'tube' in
// format.js; the hippocampus fibres). Pure: no three.js, no DOM, no Node modules, so the decode worker makes them.
// The rule is that of kit/tube.js tubeGeometry(points, radius, sides, false): a ring of sides + 1 vertices at each point (the last
// lies on the first), its frame carried along from the one before, and two triangles for each side between two rings.
// sweep.test.js holds the two against each other.

// how many vertices and indices `tubes` tubes of `points` points and `sides` sides have
export const sweptCounts = (tubes, points, sides) => ({ vertices: tubes * points * (sides + 1), indices: tubes * (points - 1) * sides * 6 });
export const sweptIndexType = vertices => (vertices > 65535 ? 'uint32' : 'uint16');

// line: Float32Array of tubes * points * 3, one tube after the other. -> { position, normal, index }, the tubes in order.
export function sweepTubes(line, points, radius, sides) {
  const tubes = line.length / (points * 3);
  if (!Number.isInteger(tubes) || points < 2 || sides < 3) throw new Error(`sweepTubes: ${line.length} numbers are not lines of ${points} points`);
  const { vertices, indices } = sweptCounts(tubes, points, sides);
  const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3);
  const index = new (sweptIndexType(vertices) === 'uint32' ? Uint32Array : Uint16Array)(indices);
  const ring = sides + 1;
  let v = 0, k = 0;
  for (let f = 0; f < tubes; f++) {
    const first = v / 3;
    let nx = 0, ny = 0, nz = 1, px = 0, py = 0, pz = 0;   // the frame's first side, and the tangent before
    for (let i = 0; i < points; i++) {
      const o = (f * points + i) * 3;
      const a = i === points - 1 ? o - 3 : o, b = i === 0 ? o + 3 : i === points - 1 ? o : o + 3, c = i === 0 || i === points - 1 ? a : o - 3;
      let tx = line[b] - line[c], ty = line[b + 1] - line[c + 1], tz = line[b + 2] - line[c + 2];
      if (tx * tx + ty * ty + tz * tz < 1e-14) { if (px || py || pz) { tx = px; ty = py; tz = pz; } else { tx = 0; ty = 1; tz = 0; } }
      let l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
      tx *= l; ty *= l; tz *= l;
      if (i === 0 && Math.abs(tz) > 0.9) { nx = 1; nz = 0; }
      const d = -(nx * tx + ny * ty + nz * tz);
      nx += tx * d; ny += ty * d; nz += tz * d;
      l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= l; ny *= l; nz *= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      for (let j = 0; j <= sides; j++, v += 3) {
        const t = (j / sides) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
        const ux = nx * cs + bx * sn, uy = ny * cs + by * sn, uz = nz * cs + bz * sn;
        position[v] = line[o] + ux * radius; position[v + 1] = line[o + 1] + uy * radius; position[v + 2] = line[o + 2] + uz * radius;
        normal[v] = ux; normal[v + 1] = uy; normal[v + 2] = uz;
      }
      px = tx; py = ty; pz = tz;
    }
    for (let i = 0; i < points - 1; i++) for (let j = 0; j < sides; j++) {
      const a = first + i * ring + j, b = a + ring;
      index[k++] = a; index[k++] = b; index[k++] = a + 1; index[k++] = b; index[k++] = b + 1; index[k++] = a + 1;
    }
  }
  return { position, normal, index };
}
