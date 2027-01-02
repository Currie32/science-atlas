// A bone's field must be continuous (step sk-1): a piece that begins or ends at once leaves a step or a dash on the bone. Walk short straight
// lines along the surface in steps of 0.25 mm; where a step changes much more than its neighbours, halve it again and again: a steep slope
// shrinks with the step, a jump does not. Pure; every bone's test runs it.
const STEP = 0.25, SMALL = 0.004;   // mm

// the jumps found near the mesh's vertices: [{ at, size }], `size` in mm of the field
export function fieldJumps(sd, { positions: P, normals: N }, { every = 1, half = 5 } = {}) {
  const out = [], f = new Float64Array(2 * half + 1), n = 2 * half;
  for (let i = 0; i < P.length; i += 3 * every) {
    for (let axis = 0; axis < 3; axis++) {
      // the axis laid into the surface (down the bone, across it and round it)
      const u = [0, 0, 0];
      u[axis] = 1;
      const k = N[i + axis];
      u[0] -= k * N[i]; u[1] -= k * N[i + 1]; u[2] -= k * N[i + 2];
      const L = Math.hypot(u[0], u[1], u[2]);
      if (L < 0.35) continue;
      const point = s => [P[i] + u[0] / L * s, P[i + 1] + u[1] / L * s, P[i + 2] + u[2] / L * s];
      const value = s => { const q = point(s); return sd(q[0], q[1], q[2]); };
      for (let j = 0; j <= n; j++) f[j] = value((j - half) * STEP);
      for (let j = 0; j < n; j++) {
        const here = f[j + 1] - f[j];
        const beside = ((j > 0 ? f[j] - f[j - 1] : f[j + 2] - f[j + 1]) + (j < n - 1 ? f[j + 2] - f[j + 1] : f[j] - f[j - 1])) / 2;
        if (Math.abs(here - beside) < SMALL * 2) continue;
        let a = (j - half) * STEP, b = a + STEP, fa = f[j], fb = f[j + 1];
        for (let it = 0; it < 14 && Math.abs(fb - fa) > SMALL; it++) {
          const m = (a + b) / 2, fm = value(m);
          if (Math.abs(fm - fa) > Math.abs(fb - fm)) { b = m; fb = fm; } else { a = m; fa = fm; }
        }
        if (Math.abs(fb - fa) > SMALL) out.push({ at: point((a + b) / 2), size: Math.abs(fb - fa) });
      }
    }
  }
  return out;
}
// the jumps gathered by place: [{ at, size (the largest), count }], largest first
export function jumpPlaces(jumps, cell = 8) {
  const places = new Map();
  for (const j of jumps) {
    const key = j.at.map(q => Math.round(q / cell)).join();
    const p = places.get(key);
    if (!p) places.set(key, { at: j.at, size: j.size, count: 1 });
    else { p.count++; if (j.size > p.size) { p.size = j.size; p.at = j.at; } }
  }
  return [...places.values()].sort((a, b) => b.size - a.size);
}
