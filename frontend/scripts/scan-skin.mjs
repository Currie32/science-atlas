// The skin scan (step 6s31): one check for the whole skin, run on every body step. It scores the skin mesh everywhere with five measures and says where
// each is bad, by region, so a seam, ledge, crease, facet or speck anywhere shows at once instead of waiting for a review.
//   1. facet     per triangle: the worst angle (degrees) between the corners' normals blended across the triangle and the field's own normal, at its middle and its three edge middles (the 6s24 measure)
//   2. crease    per vertex: how fast the field's normal turns toward each mesh neighbour (degrees per cm), the worst kept (a crease or a ledge turns fast)
//   3. edge      per vertex: the sharpest angle (degrees) between the two triangles on an edge of the vertex (edges of a triangle under EDGE_MIN_AREA mm2, the simplifier's slivers that come and go at random, are left out)
//   4. flipped   per triangle: when its own normal points against the field's normal at its middle (the 6s8 specks): its area in mm2 times how far it points against (the cosine); 0 for a good triangle
//   5. layer     per vertex: 0.6 cm minus the depth, going inward along the normal, at which the field is outside again (0 when it stays inside to 0.6 cm): two near-coincident surfaces (the 6s24 wrist ridge)
// The pure function `scanSkin` is used by the test (levels/body/skin.test.js) and by this script's command line:
//   from frontend/:  npm run heavy -- node scripts/scan-skin.mjs [--name=<name>] [--root=<checkout>] [--write-baseline] [--quiet]
//   --name       output folder name: <checks>/scan/<name>/ holds scan.json and scan.md (default: the branch name)
//   --root       the checkout to scan (default: this one): its kit/body.js and levels/body/skin.js build the skin (used on old commits, in a throwaway worktree)
//   --write-baseline   writes levels/body/skin-scan.baseline.json from this scan (THE ONE COMMAND that regenerates the baseline after a step that changes the skin: `npm run heavy -- node scripts/scan-skin.mjs --write-baseline`)
// Regions, limits and the allow-list (the real sharp places: lips, nostrils, nails ...) are below and in levels/body/skin-scan.allow.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKIN_DIR = join(HERE, '..', 'src', 'lib', 'explorer', 'levels', 'body');
export const ALLOW_FILE = join(SKIN_DIR, 'skin-scan.allow.json');
export const BASELINE_FILE = join(SKIN_DIR, 'skin-scan.baseline.json');

// The limits of each measure: `low` is where a place starts to count in the region's number (the test lets a region's count grow by a small margin), `high` is where a new
// place outside the allow-list fails the test at once. Set from what the scan measured on the skin as it was before five fixes (plans/whole-body/6s31-skin-scan.md, part 2).
export const LIMITS = {
  facet: { low: 14, high: 25, unit: 'deg' },
  crease: { low: 250, high: 400, unit: 'deg/cm' },
  edge: { low: 80, high: 95, unit: 'deg' },
  flipped: { low: 1.5, high: 3, unit: 'mm2' },
  layer: { low: 0.15, high: 0.3, unit: 'cm' },
};
// What the test (compareBaseline) holds each measure to. `newSpot`: a new high spot (not near a known one) fails the test, when it has at least `minSize` places over the low limit in its cell. `margin`: a region's count over the
// low limit may grow by this much (a fraction of the baseline's, at least `min`). Measured on 20 Dec 2026 (plans/whole-body/6s31-skin-scan.md, part 3) from two bakes of nearly the same skin (the marching cubes grid moved by
// 0.005 cm): crease, facet and layer hold still (no new high spot, counts within a few), but the mesh's own slivers do not: `edge` (two triangles on an edge at over 95 degrees) and `flipped` come and go at random places with
// every bake (4 to 9 new ones each time, 160 to 178 degrees and up to 100 mm2), so they are held by the count of a whole region with a wide margin and never fail the test one by one (they are listed in the report).
export const RULES = {
  facet: { newSpot: true, minSize: 4, margin: { frac: 0.5, min: 12 } },
  crease: { newSpot: true, minSize: 1, margin: { frac: 0.3, min: 4 } },
  layer: { newSpot: true, minSize: 1, margin: { frac: 0.3, min: 3 } },
  edge: { newSpot: false, margin: { frac: 0.6, min: 10 } },
  flipped: { newSpot: false, margin: { frac: 1, min: 4 } },
};
export const MEASURES = Object.keys(LIMITS);
export const LAYER_DEPTH = 0.6, LAYER_STEP = 0.05, CREASE_STEP = 0.1, MIN_STEP = 0.02, SPOT_CELL = 2, EDGE_MIN_AREA = 2;

// ---- the regions: from the body's frame (landmarks and figures), the names the realism loop uses; left (+z) and right (-z) for all but the head and neck. The fingers and toes are regions of their own: their rounded tips and clefts
// (allowed as sharp places) must not hide a fault in the back of the hand or the sole
export const REGION_NAMES = ['head', 'neck', 'shoulder', 'chest', 'belly', 'back', 'upperArm', 'elbow', 'forearm', 'hand', 'fingers', 'hips', 'thigh', 'knee', 'calf', 'ankle', 'foot', 'toes'];   // (the fingers: from half the hand's length beyond the wrist; the toes: the front of the foot from 11 cm in front of the ankle's heel line)
export function makeRegions(frame) {
  const L = frame.landmarks, F = frame.figures, st = frame.stature, s = frame.scale ?? 1;
  const [, dy, dz] = frame.arm.dir, sh = L.shoulder;
  const chinY = frame.chin[1], supra = F.suprasternaleHeight;
  const along = p => (p[1] - sh[1]) * dy + (p[2] - sh[2]) * dz;
  const tElbow = along(L.elbow), tWrist = along(L.wrist);
  const heelX = L.heel[0], ankleX = L.ankle[0];
  return (x, y, z) => {
    const az = Math.abs(z), side = z >= 0 ? '_L' : '_R';
    // the head and neck
    if (y >= chinY - 0.8) return (y >= 158 * s || az > 7.5 || x < -3.5) ? 'head' : 'neck';
    // the arm: along the axis from the shoulder joint (t), and the distance from the axis
    const vx = x - sh[0], vy = y - sh[1], vz = az - sh[2], t = vy * dy + vz * dz, perp = Math.hypot(vx, vy - t * dy, vz - t * dz);
    if (perp < 6.8 && t > 9 && y < sh[1]) {
      if (t >= tWrist) return (t - tWrist > 0.5 * F.handLength ? 'fingers' : 'hand') + side;
      if (t > tElbow + 4) return 'forearm' + side;
      if (t >= tElbow - 4) return 'elbow' + side;
      return 'upperArm' + side;
    }
    if (y > 126 * s && (Math.hypot(vx, vy, vz) < 11 || (az >= 8.5 && y > supra - 6 * s))) return 'shoulder' + side;
    if (y >= supra - 1.5 * s) return 'neck';
    // the trunk and the legs
    if (y >= 97 * s) return x < 0 ? (y >= 116 * s ? 'chest' : 'belly') + side : 'back' + side;
    if (y >= 82 * s) return 'hips' + side;
    if (y < 6.5 * s || (y < 17.5 * s && x < ankleX - 5 && x > heelX - 40)) return (x < L.toe[0] + 11 * s ? 'toes' : 'foot') + side;
    if (y < 14 * s) return 'ankle' + side;
    if (y < 44 * s) return 'calf' + side;
    if (y < 57 * s) return 'knee' + side;
    return 'thigh' + side;
  };
}

// ---- the views of shoot-body.mjs a spot can be seen from (the left side, +z; the body is the same on the right). [camera, target], as in that script's V.
export const VIEWS = {
  front: [[-260, 115, 30], [0, 115, 0]], back: [[200, 125, 0], [0, 118, 0]], side: [[0, 110, 260], [0, 110, 0]], side3q: [[-150, 115, 150], [0, 110, 0]], back3q: [[150, 125, -150], [0, 115, 0]],
  chest: [[-95, 132, 20], [0, 130, 0]], abdomen: [[-110, 100, 25], [0, 100, 0]], backclose: [[100, 125, -15], [0, 125, 0]], backlow: [[100, 95, -15], [0, 95, 0]], neckbase: [[-50, 146, 12], [0, 143, 6]], axilla: [[70, 128, 55], [0, 130, 12]],
  handback: [[0, 82, 76], [0, 75, 36.5]], handpalm: [[-20, 66, 17], [0, 74, 37]], handthumb: [[-42, 77, 36.5], [0, 75, 36.5]], handpinky: [[42, 77, 36.5], [0, 75, 36.5]], handtips: [[-8, 47, 38], [0, 68, 36.5]],
  foottop: [[-26, 52, 12], [-9, 2, 7.2]], footinner: [[-60, 3.2, 0.2], [-6, 3.4, 4.5]], footouter: [[-9, 7, 52], [-9, 4, 7.2]], footback: [[40, 10, 14], [2, 4, 7.2]], toefront: [[-46, 6.5, 6.5], [-24, 1.4, 6.5]], toeouter: [[-26, 3.5, 24], [-24, 1.3, 6.5]],
  face: [[-52, 160.5, 0], [0, 160.5, 0]], profile: [[0, 160.5, 52], [0, 160.5, 0]], face3q: [[-38, 161, 38], [0, 160.5, 0]], nostril: [[-17, 150.5, 2], [-9.6, 158.6, 0.5]], mouthclose: [[-22, 157, 0], [-9, 156.6, 0]], jaw3q: [[-30, 154, 40], [-6, 154, 2]],
  eyeclose: [[-17, 164, 3.2], [-8, 164, 3.2]], temple: [[-26, 167, 24], [0, 165, 5]], cheek: [[-18, 158, 24], [-4, 157, 3]], neckclose: [[-30, 148.5, 8], [-4, 148, 0]], neckside: [[-6, 148.5, 34], [-4, 148, 0]], earclose: [[2, 163, 34], [1.5, 162.5, 6.5]],
  headback: [[60, 165, 0], [0, 165, 0]], headtop: [[-25, 235, 5], [0, 165, 0]], shoulderfront: [[-45, 138, 19], [0, 138, 19]], shoulder: [[-60, 142, 70], [0, 138, 18]], shoulderback: [[60, 142, 70], [0, 138, 18]],
  armfront: [[-85, 110, 60], [0, 110, 30]], armside: [[0, 110, 115], [0, 110, 30]], armback: [[85, 112, 60], [0, 110, 30]], elbowback: [[60, 113, 30], [0, 111, 27]], elbowinner: [[-45, 113, 6], [0, 111, 27]], elbowfront: [[-60, 113, 36], [0, 111, 27]],
  wristfront: [[-28, 92, 46], [0, 86, 34]], wristback: [[28, 92, 46], [0, 86, 34]], wristinner: [[-22, 92, 14], [0, 86, 34]],
  thighfront: [[-105, 80, 20], [0, 80, 0]], thighside: [[0, 80, 115], [0, 80, 0]], hips: [[70, 95, 85], [0, 95, 0]], thighback: [[105, 78, 20], [0, 78, 0]],
  kneefront: [[-80, 55, 20], [0, 52, 8]], kneeside: [[0, 55, 90], [0, 52, 8]], kneeback: [[80, 55, 20], [0, 52, 8]], calfside: [[0, 30, 85], [0, 30, 8]], calfback: [[80, 32, 20], [0, 30, 8]],
  kneeinner: [[-34, 52, -0.4], [0, 52, 6]], leg3q: [[-90, 48, 70], [0, 46, 8]], leg3qb: [[90, 48, 70], [0, 46, 8]], buttockclose: [[48, 92, 9], [0, 92, 9]], hipsclose: [[30, 94, 52], [0, 93, 12]],
  flank: [[0, 108, 150], [0, 108, 0]], bellyside: [[-30, 116, 70], [-12, 114, 8]], crotchup: [[-70, 66, 0], [0, 86, 0]], crotchupb: [[70, 66, 0], [0, 86, 0]], crotchside: [[0, 86, 60], [0, 86, 0]],
  ankleouter: [[-6, 11, 30], [0, 8, 7.2]], heelclose: [[20, 9, 20], [3, 5, 7.2]], footarch: [[-6.5, 1.2, -2.8], [-6.5, 2.2, 7.2]],
};
// the view of VIEWS that shows the point best: close to its target and facing the camera (a point facing away from a camera is not seen from it)
export function nearestView(p, n) {
  let best = '', bs = 1e18;
  for (const [name, [c, t]] of Object.entries(VIEWS)) {
    const cx = c[0] - p[0], cy = c[1] - p[1], cz = c[2] - Math.abs(p[2]), cl = Math.hypot(cx, cy, cz) || 1;
    const facing = (cx * n[0] + cy * n[1] + cz * Math.sign(p[2] || 1) * n[2]) / cl;
    const sc = Math.hypot(p[0] - t[0], p[1] - t[1], Math.abs(p[2]) - t[2]) + (facing < 0.3 ? 1000 * (0.3 - facing) : 0);
    if (sc < bs) { bs = sc; best = name; }
  }
  return best;
}

// ---- the allow-list: real sharp places. { name, why, box: {min, max} | ellipsoid: {c, r}, measures?: [...] }, on |z| (the body is symmetric)
export function loadAllow(file = ALLOW_FILE) { return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).entries : []; }
export function allowedBy(allow, p, measure) {
  const x = p[0], y = p[1], z = Math.abs(p[2]);
  for (const e of allow) {
    if (e.measures && !e.measures.includes(measure)) continue;
    if (e.box ? x >= e.box.min[0] && x <= e.box.max[0] && y >= e.box.min[1] && y <= e.box.max[1] && z >= e.box.min[2] && z <= e.box.max[2]
      : ((x - e.ellipsoid.c[0]) / e.ellipsoid.r[0]) ** 2 + ((y - e.ellipsoid.c[1]) / e.ellipsoid.r[1]) ** 2 + ((z - e.ellipsoid.c[2]) / e.ellipsoid.r[2]) ** 2 <= 1) return e.name;
  }
  return null;
}

const DEG = 180 / Math.PI;
const angleBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * DEG;

// ---- the scan. mesh: { position, normal, index }; sd: (x, y, z) => the body's signed distance (negative inside); frame: bodyFrame().
// Returns { vertices: V, triangles: T, region: per-vertex names, triRegion, score: { facet: Float32Array(T), flipped: Float32Array(T), crease, edge, layer: Float32Array(V) }, spots, regions }.
export function scanSkin({ mesh, sd, frame, allow = loadAllow(), limits = LIMITS, edgeMinArea = EDGE_MIN_AREA }) {
  const P = mesh.position, N = mesh.normal, I = mesh.index, V = P.length / 3, T = I.length / 3, regionOf = makeRegions(frame);
  const fieldN = (x, y, z, out) => {
    const h = 0.03, a = sd(x + h, y, z) - sd(x - h, y, z), b = sd(x, y + h, z) - sd(x, y - h, z), c = sd(x, y, z + h) - sd(x, y, z - h), l = Math.hypot(a, b, c) || 1;
    out[0] = a / l; out[1] = b / l; out[2] = c / l; return out;
  };
  const nv = new Float32Array(V * 3), tmp = [0, 0, 0];
  for (let v = 0; v < V; v++) { fieldN(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], tmp); nv[v * 3] = tmp[0]; nv[v * 3 + 1] = tmp[1]; nv[v * 3 + 2] = tmp[2]; }
  const vRegion = new Array(V);
  for (let v = 0; v < V; v++) vRegion[v] = regionOf(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);

  // per triangle: the facet score and the flip
  const facet = new Float32Array(T), flipped = new Float32Array(T), tRegion = new Array(T), gn = new Float32Array(T * 3), centre = new Float32Array(T * 3), area = new Float32Array(T);
  const W = [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]], q = [0, 0, 0], bl = [0, 0, 0];
  for (let t = 0; t < T; t++) {
    const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, c = I[3 * t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    let fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    gn[3 * t] = fx; gn[3 * t + 1] = fy; gn[3 * t + 2] = fz;
    area[t] = fl * 50;   // mm2 (fl is twice the area in cm2)
    let worst = 0;
    for (let k = 0; k < 4; k++) {
      const w = W[k], x = w[0] * P[a] + w[1] * P[b] + w[2] * P[c], y = w[0] * P[a + 1] + w[1] * P[b + 1] + w[2] * P[c + 1], z = w[0] * P[a + 2] + w[1] * P[b + 2] + w[2] * P[c + 2];
      fieldN(x, y, z, q);
      bl[0] = w[0] * N[a] + w[1] * N[b] + w[2] * N[c]; bl[1] = w[0] * N[a + 1] + w[1] * N[b + 1] + w[2] * N[c + 1]; bl[2] = w[0] * N[a + 2] + w[1] * N[b + 2] + w[2] * N[c + 2];
      const bll = Math.hypot(bl[0], bl[1], bl[2]) || 1;
      worst = Math.max(worst, Math.acos(Math.min(1, (bl[0] * q[0] + bl[1] * q[1] + bl[2] * q[2]) / bll)) * DEG);
      if (k === 0) { centre[3 * t] = x; centre[3 * t + 1] = y; centre[3 * t + 2] = z; const dot = fx * q[0] + fy * q[1] + fz * q[2]; if (dot < 0) flipped[t] = -dot * fl * 50; }   // the area of the triangle in mm2 (fl is twice its area in cm2) times how far it points against
    }
    facet[t] = worst; tRegion[t] = regionOf(centre[3 * t], centre[3 * t + 1], centre[3 * t + 2]);
  }

  // per vertex: the crease (the field's normal turning toward each neighbour) and the sharp edge (the angle between the two triangles on an edge)
  const crease = new Float32Array(V), edge = new Float32Array(V), layer = new Float32Array(V);
  const first = new Map();   // undirected edge key -> the first triangle on it
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const a = I[3 * t + k], b = I[3 * t + (k + 1) % 3], lo = Math.min(a, b), hi = Math.max(a, b), key = lo * V + hi, other = first.get(key);
    if (other === undefined) { first.set(key, t); continue; }
    // the crease: the field's normal sampled along the edge every CREASE_STEP cm or less (a crease or step narrower than the mesh's triangles still turns the normal over a few samples), the worst turn per cm goes to the nearer end
    const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2], L = Math.hypot(ex, ey, ez) || 1e-6, n = Math.max(1, Math.ceil(L / CREASE_STEP));
    let prev = [nv[a * 3], nv[a * 3 + 1], nv[a * 3 + 2]];
    for (let i = 1; i <= n; i++) {
      const cur = i === n ? [nv[b * 3], nv[b * 3 + 1], nv[b * 3 + 2]] : fieldN(P[a * 3] + ex * i / n, P[a * 3 + 1] + ey * i / n, P[a * 3 + 2] + ez * i / n, [0, 0, 0]);
      const rate = angleBetween(prev, cur) / Math.max(L / n, MIN_STEP), at = i - 0.5 < n / 2 ? a : b;
      if (rate > crease[at]) crease[at] = rate;
      prev = cur;
    }
    if (area[t] >= edgeMinArea && area[other] >= edgeMinArea) {
      const dih = angleBetween([gn[3 * t], gn[3 * t + 1], gn[3 * t + 2]], [gn[3 * other], gn[3 * other + 1], gn[3 * other + 2]]);
      edge[a] = Math.max(edge[a], dih); edge[b] = Math.max(edge[b], dih);
    }
  }
  // two layers: inward along the field's normal, 0.05 to 0.6 cm: the depth where the field turns outside again (zero or more), as 0.6 minus that depth
  for (let v = 0; v < V; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = nv[v * 3], ny = nv[v * 3 + 1], nz = nv[v * 3 + 2];
    let prev = sd(x, y, z), prevT = 0;
    for (let d = LAYER_STEP; d <= LAYER_DEPTH + 1e-9; d += LAYER_STEP) {
      const f = sd(x - nx * d, y - ny * d, z - nz * d);
      if (f > 0) { const at = prevT + (d - prevT) * (prev < 0 ? -prev / (f - prev) : 0); layer[v] = LAYER_DEPTH - Math.max(at, 0); break; }
      prev = f; prevT = d;
    }
  }

  // the spots: the places over the low limit, per measure, in cells of SPOT_CELL cm (the allowed and the not allowed apart); the worst vertex or triangle of a cell names its position, and `size` counts what is over the low limit in it
  const spots = [], score = { facet, flipped, crease, edge, layer };
  for (const m of MEASURES) {
    const lim = limits[m], perTri = m === 'facet' || m === 'flipped', arr = score[m], cells = new Map(), n = perTri ? T : V;
    for (let i = 0; i < n; i++) {
      const val = arr[i]; if (!(val >= lim.low)) continue;
      const p = perTri ? [centre[3 * i], centre[3 * i + 1], centre[3 * i + 2]] : [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], al = allowedBy(allow, p, m);
      const key = `${Math.floor(p[0] / SPOT_CELL)},${Math.floor(p[1] / SPOT_CELL)},${Math.floor(p[2] / SPOT_CELL)}|${al || ''}`;
      let g = cells.get(key); if (!g) cells.set(key, g = { n: 0, val: -1, at: -1, p, al });
      g.n++; if (val > g.val) { g.val = val; g.at = i; g.p = p; }
    }
    for (const g of cells.values()) {
      const v0 = perTri ? I[3 * g.at] : g.at, region = perTri ? tRegion[g.at] : vRegion[g.at];
      spots.push({ measure: m, region, pos: g.p.map(v => +v.toFixed(2)), value: +g.val.toFixed(2), size: g.n, level: g.val >= lim.high ? 'high' : 'low', allowed: g.al, view: nearestView(g.p, [nv[v0 * 3], nv[v0 * 3 + 1], nv[v0 * 3 + 2]]) });
    }
  }
  const rank = s => Math.min(3, s.value / limits[s.measure].high) + s.value / limits[s.measure].high / 1000;   // (a flipped speck of 20 mm2 is worth 7 high limits: counted as 3, so it does not bury every other spot)
  spots.sort((a, b) => rank(b) - rank(a));

  // the heat per vertex, for HEAT in shoot-body.mjs: the worst measure of the vertex (a triangle's value goes to its three vertices) on a scale where 1 is the low limit and 2 the high limit (below the low limit: the
  // value over the low limit); `heat` counts the places outside the allow-list, `heatAllowed` the ones inside it (painted blue)
  const heat = new Float32Array(V), heatAllowed = new Float32Array(V);
  const level = (m, val) => { const lim = limits[m]; return val < lim.low ? val / lim.low : lim.high > lim.low ? 1 + Math.min(1, (val - lim.low) / (lim.high - lim.low)) : 2; };
  const put = (v, m, val, p) => { const k = level(m, val), arr = allowedBy(allow, p, m) ? heatAllowed : heat; if (k > arr[v]) arr[v] = k; };
  for (let t = 0; t < T; t++) { const p = [centre[3 * t], centre[3 * t + 1], centre[3 * t + 2]]; for (let k = 0; k < 3; k++) { put(I[3 * t + k], 'facet', facet[t], p); if (flipped[t]) put(I[3 * t + k], 'flipped', flipped[t], p); } }
  for (let v = 0; v < V; v++) { const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; for (const m of ['crease', 'edge', 'layer']) put(v, m, score[m][v], p); }
  // per region: the counts over each limit (of vertices, or of triangles for facet and flipped), the allowed ones kept apart, the worst value, and the triangles in the region
  const regions = {};
  const reg = name => regions[name] ??= { triangles: 0, vertices: 0, measures: Object.fromEntries(MEASURES.map(m => [m, { overLow: 0, overHigh: 0, allowedLow: 0, allowedHigh: 0, worst: 0 }])) };
  for (let v = 0; v < V; v++) reg(vRegion[v]).vertices++;
  for (let t = 0; t < T; t++) reg(tRegion[t]).triangles++;
  const tally = (name, m, val, p) => {
    const lim = limits[m], r = reg(name).measures[m]; r.worst = Math.max(r.worst, +val.toFixed(2));
    if (val < lim.low) return;
    const al = allowedBy(allow, p, m);
    if (al) { r.allowedLow++; if (val >= lim.high) r.allowedHigh++; } else { r.overLow++; if (val >= lim.high) r.overHigh++; }
  };
  for (let t = 0; t < T; t++) { const p = [centre[3 * t], centre[3 * t + 1], centre[3 * t + 2]]; tally(tRegion[t], 'facet', facet[t], p); tally(tRegion[t], 'flipped', flipped[t], p); }
  for (let v = 0; v < V; v++) { const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; for (const m of ['crease', 'edge', 'layer']) tally(vRegion[v], m, score[m][v], p); }
  return { vertices: V, triangles: T, region: vRegion, triRegion: tRegion, score, heat, heatAllowed, spots, regions };
}

// ---- the baseline: per region and measure the counts over the low and high limits outside the allow-list and the worst value, and the high spots that are known
export function baselineOf(scan) {
  const out = { vertices: scan.vertices, triangles: scan.triangles, limits: LIMITS, regions: {}, highSpots: [] };
  for (const name of Object.keys(scan.regions).sort()) {
    const r = scan.regions[name];
    out.regions[name] = { triangles: r.triangles, vertices: r.vertices, ...Object.fromEntries(MEASURES.map(m => [m, { overLow: r.measures[m].overLow, overHigh: r.measures[m].overHigh, worst: r.measures[m].worst }])) };
  }
  for (const s of scan.spots) if (s.level === 'high' && !s.allowed && RULES[s.measure].newSpot) out.highSpots.push({ measure: s.measure, region: s.region, pos: s.pos, value: s.value, view: s.view });
  return out;
}
// The problems of `scan` against `baseline` (the rules of RULES): a new high spot outside the allow-list (not within `near` cm of a known one of the same measure), or a region's count over a low limit grown by more than its
// margin. Returns an array of messages (empty: all well).
export function compareBaseline(scan, baseline, { near = 2.5, rules = RULES } = {}) {
  const problems = [], unit = m => (m === 'facet' || m === 'flipped' ? 'triangles' : 'vertices');
  for (const s of scan.spots) {
    const rule = rules[s.measure];
    if (s.level !== 'high' || s.allowed || !rule.newSpot || s.size < rule.minSize) continue;
    const known = baseline.highSpots.some(k => k.measure === s.measure && Math.hypot(k.pos[0] - s.pos[0], k.pos[1] - s.pos[1], Math.abs(k.pos[2]) - Math.abs(s.pos[2])) <= near);
    if (!known) problems.push(`${s.region}: a new ${s.measure} spot of ${s.value} ${LIMITS[s.measure].unit} (high limit ${LIMITS[s.measure].high}) at (${s.pos.join(', ')}) cm, ${s.size} ${unit(s.measure)} over the low limit there; look at it in the view \`${s.view}\` (or add it to levels/body/skin-scan.allow.json if it is a real feature)`);
  }
  for (const [name, r] of Object.entries(scan.regions)) {
    const b = baseline.regions[name];
    for (const m of MEASURES) {
      const now = r.measures[m].overLow, was = b ? b[m].overLow : 0, room = Math.max(rules[m].margin.min, Math.ceil(was * rules[m].margin.frac));
      if (now > was + room) problems.push(`${name}: ${m} over its low limit (${LIMITS[m].low} ${LIMITS[m].unit}) at ${now} ${unit(m)}, the baseline has ${was} (room ${room}); worst ${r.measures[m].worst}; see the region's spots in scan.md`);
    }
  }
  return problems;
}

// ---- the reports
function reportMd(scan, name) {
  const lines = [`# Skin scan: ${name}`, '', `${scan.vertices} vertices, ${scan.triangles} triangles. Limits (low / high): ` + MEASURES.map(m => `${m} ${LIMITS[m].low} / ${LIMITS[m].high} ${LIMITS[m].unit}`).join('; ') + '.', '',
    'Counts are vertices (crease, edge, layer) or triangles (facet, flipped) over the limit, outside the allow-list; "worst" is over everything.', ''];
  const names = Object.keys(scan.regions).sort((a, b) => scan.regions[b].triangles - scan.regions[a].triangles);
  lines.push('| region | triangles | ' + MEASURES.map(m => `${m} low/high (worst)`).join(' | ') + ' |', '|---|---|' + MEASURES.map(() => '---').join('|') + '|');
  for (const n of names) { const r = scan.regions[n]; lines.push(`| ${n} | ${r.triangles} | ` + MEASURES.map(m => `${r.measures[m].overLow}/${r.measures[m].overHigh} (${r.measures[m].worst})`).join(' | ') + ' |'); }
  lines.push('', '## Worst five spots per region', '');
  for (const n of names) {
    const mine = scan.spots.filter(s => s.region === n).slice(0, 5);
    if (!mine.length) continue;
    lines.push(`### ${n}`);
    for (const s of mine) lines.push(`- ${s.measure} ${s.value} ${LIMITS[s.measure].unit} (${s.level}${s.allowed ? `, allowed: ${s.allowed}` : ''}) at (${s.pos.join(', ')}), ${s.size} over low, view \`${s.view}\``);
    lines.push('');
  }
  return lines.join('\n');
}

// ---- the command line
async function main() {
  const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
  const root = resolve(arg('root') || join(HERE, '..'));
  let name = arg('name');
  if (!name) { try { name = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim().replace(/[^\w.-]/g, '_'); } catch { name = 'scan'; } }
  const body = await import(pathToFileURL(join(root, 'src/lib/explorer/kit/body.js')).href), skinMod = await import(pathToFileURL(join(root, 'src/lib/explorer/levels/body/skin.js')).href);
  const frame = body.bodyFrame();
  const t0 = Date.now(), mesh = skinMod.skinMesh(frame), t1 = Date.now();
  const scan = scanSkin({ mesh, sd: (x, y, z) => body.bodySd(x, y, z, frame), frame });
  const { checksDir } = await import('./checks-dir.mjs');
  const outDir = join(checksDir(), 'scan', name);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'scan.json'), JSON.stringify({ name, vertices: scan.vertices, triangles: scan.triangles, limits: LIMITS, regions: scan.regions, spots: scan.spots }, null, 1));
  writeFileSync(join(outDir, 'scan.md'), reportMd(scan, name));
  // the per-vertex scores for HEAT=<scan.json> in shoot-body.mjs: the vertex count and the scores, in the mesh's own order
  writeFileSync(join(outDir, 'heat.json'), JSON.stringify({ vertices: scan.vertices, triangles: scan.triangles, limits: LIMITS, position: Array.from(mesh.position, v => +v.toFixed(3)), heat: Array.from(scan.heat, v => +v.toFixed(2)), heatAllowed: Array.from(scan.heatAllowed, v => +v.toFixed(2)) }));
  if (process.argv.includes('--write-baseline')) writeFileSync(BASELINE_FILE, JSON.stringify(baselineOf(scan), null, 1) + '\n');
  if (!process.argv.includes('--quiet')) console.log(reportMd(scan, name).split('\n').slice(0, 60).join('\n'));
  console.log(`scan: ${scan.vertices} vertices, ${scan.triangles} triangles; skin built in ${((t1 - t0) / 1000).toFixed(1)} s, scanned in ${((Date.now() - t1) / 1000).toFixed(1)} s; written to ${outDir}${process.argv.includes('--write-baseline') ? '; baseline written' : ''}`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
