// Pictures of a built bone without a browser (step sk-1): a small triangle rasteriser, six sides and close-ups, grey, lit from the upper left.
// For looking at the shape while the generator is made.  node scripts/draw-bone.mjs <id> <out.png> [--side=right] [--joint] [--dry]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { png } from './guide/draw.mjs';
import { buildBone } from '../src/lib/explorer/kit/bone/index.js';

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const L = Math.hypot(...a) || 1; return [a[0] / L, a[1] / L, a[2] / L]; };

// one view of the mesh into the picture: `to` toward the eye, `up`, the middle of the view (mm), `mm` per panel height, the panel [x, y, w, h]
export function drawView(img, W, mesh, { to, up, centre, mm, panel: [px, py, pw, ph], joint = false }) {
  const c = unit(to), u = unit(up.map((q, i) => q - dot(up, c) * c[i])), r = cross(u, c), k = ph / mm;
  const L = unit([0, 1, 2].map(i => -0.55 * r[i] + 0.65 * u[i] + 0.55 * c[i]));
  const depth = new Float32Array(pw * ph).fill(-Infinity);
  const { positions: P, normals: N, index: I } = mesh, n = P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const q = [P[i * 3] - centre[0], P[i * 3 + 1] - centre[1], P[i * 3 + 2] - centre[2]];
    X[i] = pw / 2 + dot(q, r) * k; Y[i] = ph / 2 - dot(q, u) * k; Z[i] = dot(q, c);
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], d = I[t + 2];
    const area = (X[b] - X[a]) * (Y[d] - Y[a]) - (Y[b] - Y[a]) * (X[d] - X[a]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[d]))), x1 = Math.min(pw - 1, Math.ceil(Math.max(X[a], X[b], X[d])));
    const y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[d]))), y1 = Math.min(ph - 1, Math.ceil(Math.max(Y[a], Y[b], Y[d])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const w1 = ((x + 0.5 - X[a]) * (Y[d] - Y[a]) - (y + 0.5 - Y[a]) * (X[d] - X[a])) / area;
      const w2 = ((X[b] - X[a]) * (y + 0.5 - Y[a]) - (Y[b] - Y[a]) * (x + 0.5 - X[a])) / area;
      const w0 = 1 - w1 - w2;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const z = w0 * Z[a] + w1 * Z[b] + w2 * Z[d];
      if (z <= depth[y * pw + x]) continue;
      depth[y * pw + x] = z;
      const m = unit([0, 1, 2].map(i => w0 * N[a * 3 + i] + w1 * N[b * 3 + i] + w2 * N[d * 3 + i]));
      const s = 0.22 + 0.68 * Math.max(0, dot(m, L)) + 0.1 * (0.5 + 0.5 * dot(m, c));
      const j = joint && mesh.joint ? w0 * mesh.joint[a] + w1 * mesh.joint[b] + w2 * mesh.joint[d] : 0;
      const o = ((py + y) * W + px + x) * 3;
      img[o] = Math.min(255, s * (205 - 45 * j)); img[o + 1] = Math.min(255, s * (205 - 15 * j)); img[o + 2] = Math.min(255, s * (205 + 15 * j));
    }
  }
}
// averaged 2 x 2 (smooth edges)
export function halve(img, W, H) {
  const out = new Uint8Array((W / 2) * (H / 2) * 3);
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) for (let c = 0; c < 3; c++)
    out[(y * W / 2 + x) * 3 + c] = (img[(2 * y * W + 2 * x) * 3 + c] + img[(2 * y * W + 2 * x + 1) * 3 + c] + img[((2 * y + 1) * W + 2 * x) * 3 + c] + img[((2 * y + 1) * W + 2 * x + 1) * 3 + c]) / 4;
  return out;
}
// a grid of views: rows of [{ to, up, centre, mm, w }], each row `h` pixels high
export function sheet(mesh, rows, opts = {}) {
  const W = Math.max(...rows.map(r => r.views.reduce((s, v) => s + v.w, 0))) * 2, H = rows.reduce((s, r) => s + r.h, 0) * 2;
  const img = new Uint8Array(W * H * 3).fill(28);
  let y = 0;
  for (const row of rows) {
    let x = 0;
    for (const v of row.views) { drawView(img, W, mesh, { ...v, ...opts, panel: [x, y, v.w * 2, row.h * 2] }); x += v.w * 2; }
    y += row.h * 2;
  }
  return png(W / 2, H / 2, halve(img, W, H));
}

export const SHEETS = {
  l3: () => {
    const Y = [0, 1, 0], C = [16, -3, 0], F = [-1, 0, 0];
    const view = (to, up = Y, mm = 92, centre = C, w = 520) => ({ to, up, centre, mm, w });
    return [
      { h: 420, views: [view([0, 1, 0], F), view([0, 0, 1]), view([1, 0, 0])] },
      { h: 420, views: [view([-1, 0, 0]), view([0, -1, 0], F), view([1, 0.6, 0.8])] },
      { h: 420, views: [view([-0.7, 0.8, 1]), view([1, -0.4, 0.7]), view([1, 0.9, -0.3], Y, 70, [27, 3, 6])] },
    ];
  },
  femur: b => {
    const Y = [0, 1, 0], mid = [2, 236, 12], top = b.landmarks.head[1];
    const front = [-1, 0, 0], back = [1, 0, 0], out = [0, 0, 1], inner = [0, 0, -1];
    const long = to => ({ to, up: Y, centre: mid, mm: 500, w: 190 });
    const upper = to => ({ to, up: Y, centre: [0, top - 40, 20], mm: 150, w: 400 });
    const lower = to => ({ to, up: Y, centre: [4, 45, 0], mm: 130, w: 400 });
    return [
      { h: 900, views: [long(front), long(back), long(out), long(inner), { to: [-1, 0, -1], up: Y, centre: mid, mm: 500, w: 190 }, { to: [1, 0, -1], up: Y, centre: mid, mm: 500, w: 190 }, { to: [1, 0, 1], up: Y, centre: mid, mm: 500, w: 190 }, { to: [-1, 0, 1], up: Y, centre: mid, mm: 500, w: 190 }] },
      { h: 380, views: [upper(front), upper(back), upper(inner), upper(out)] },
      { h: 380, views: [lower(front), lower(back), lower(inner), lower(out)] },
      { h: 380, views: [{ to: [0, 1, 0], up: [-1, 0, 0], centre: [0, top, 20], mm: 130, w: 400 }, { to: [0, -1, 0], up: [-1, 0, 0], centre: [4, 0, 0], mm: 110, w: 400 }, { to: [1, -0.9, -0.2], up: Y, centre: [6, 20, 0], mm: 120, w: 400 }, { to: [0.5, 0.35, -0.8], up: Y, centre: [0, top - 35, 20], mm: 130, w: 400 }] },
    ];
  },
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [id, out] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const flag = n => process.argv.includes(`--${n}`);
  const row = (await import(`../src/lib/explorer/kit/bone/rows/${id}.js`)).default;
  const bone = buildBone(row, { side: flag('side=right') ? 'right' : row.side, cartilage: !flag('dry') });
  writeFileSync(out, sheet(bone, SHEETS[id](bone), { joint: flag('joint') }));
  console.log(`${id}: ${bone.index.length / 3} triangles (marched ${bone.marched}) -> ${out}`);
}
