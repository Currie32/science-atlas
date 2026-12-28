// Shared by the tests of the two neuron level packages (levels/neurons/neurons.test.js, levels/neuron/neuron.test.js): the scene
// as it was built in the page (a snapshot recorded from that code), the worst distance of a decoded mesh from the generator's, and
// the files a runtime reaches. Never imported by the browser.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { specifiers, resolveSpec, scanTree } from '../../../../scripts/import-graph.mjs';

const r6 = x => { const v = Math.round(x * 1e6) / 1e6; return Object.is(v, -0) ? 0 : v; };

// meshes (in the order the scene draws them), their materials and places, and which meshes each part is
export function sceneOf(built, PAL = {}) {
  const meshes = [];
  built.root.updateMatrixWorld(true);
  built.root.traverse(o => { if (o.isMesh || o.isPoints) meshes.push(o); });
  const palName = p => Object.keys(PAL).find(k => PAL[k] === p) || null;
  return JSON.parse(JSON.stringify({
    meshes: meshes.map(o => {
      const g = o.geometry, m = o.material;
      return {
        kind: o.isInstancedMesh ? 'instanced' : o.isPoints ? 'points' : 'mesh',
        triangles: g.index ? g.index.count / 3 : g.attributes.position.count / 3,
        ...(o.isInstancedMesh ? { capacity: o.instanceMatrix.count, count: o.count, ...(o.count <= 100 ? { matrices: [...o.instanceMatrix.array.subarray(0, o.count * 16)].map(x => Math.round(x * 1e4) / 1e4 || 0) } : {}) } : {}),
        material: {
          type: m.type, color: '#' + m.color.getHexString(), opacity: r6(m.opacity), transparent: !!m.transparent, side: m.side, roughness: r6(m.roughness ?? 0), depthWrite: m.depthWrite,
          ...(m.userData.pal ? { pal: palName(m.userData.pal), alpha: m.userData.alpha, minK: m.userData.uMinK.value } : {}),
        },
        renderOrder: o.renderOrder, visible: o.visible, position: o.position.toArray().map(r6), scale: o.scale.toArray().map(r6),
      };
    }),
    parts: built.parts.map(p => ({ id: p.id, name: p.name, body: p.body || null, meshes: p.objects.map(o => meshes.indexOf(o)) })),
  }));
}

// A branch tube swept by the decoder (codec 'branch') comes from points on a grid of 1/2048 µm (branchSweep.js LINE_GRID): its corners
// are within about a nanometre of the generator's, so it is judged as a mesh on a grid of 1/512 µm (meshError allows half a step).
export const SWEPT_STEP = 1 / 512;
// the step of a mesh's position grid in a manifest (0: none, its numbers have an exponent each)
export const gridStep = (manifest, name) => {
  const b = manifest.buffers.find(x => x.name === name);
  if (b.codec === 'branch') return SWEPT_STEP;
  return b.grid === undefined ? 0 : 2 ** b.grid;
};
// is a named array one the decoder makes with a swept branch tube (its aShade is worked out from the sent radius)?
export const isSwept = (manifest, name) => manifest.buffers.find(x => x.name === name).codec === 'branch';
export const SHADE_TOLERANCE = 2e-4;   // of 0..1: far below the colour's own rounding (1/2000)

// How far the decoded mesh is from the generator's, triangle for triangle and in order (the index codec may start a triangle at
// another corner): the worst corner as a share of what the format allows (positions half the step of the mesh's grid, `step`,
// or 2^-15 of the value without one, plus the weld's 1e-5; normals 0.05 degrees), and the largest distance of a corner in the
// mesh's units. src: { position, normal, index? }.
export function meshError(src, pos, nor, idx, step = 0) {
  const rel = 2 ** -15;
  const tris = (src.index ? src.index.length : src.position.length / 3) / 3;
  if (idx.length / 3 !== tris) throw new Error(`${idx.length / 3} triangles, the generator has ${tris}`);
  let worst = 0, far = 0;
  const off = (g, v) => {
    let w = 0;
    for (let k = 0; k < 3; k++) w = Math.max(w, Math.abs(pos[v * 3 + k] - src.position[g * 3 + k]) / ((step ? step * 0.501 : Math.abs(src.position[g * 3 + k]) * rel) + 2e-5));
    const a = [0, 1, 2].map(k => src.normal[g * 3 + k]), b = [0, 1, 2].map(k => nor[v * 3 + k]), l = Math.hypot(...a) * Math.hypot(...b);
    return Math.max(w, l > 1e-12 ? Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / l)) * 180 / Math.PI / 0.05 : 0);
  };
  const turns = [0, 0, 0];
  for (let t = 0; t < tris; t++) {
    const g = [0, 1, 2].map(k => (src.index ? src.index[t * 3 + k] : t * 3 + k));
    let best = Infinity, turn = 0;
    for (let r = 0; r < 3 && best > 1; r++) {
      const e = Math.max(...[0, 1, 2].map(k => off(g[k], idx[t * 3 + (k + r) % 3])));
      if (e < best) { best = e; turn = r; }
    }
    worst = Math.max(worst, best);
    turns[turn]++;
    for (let k = 0; k < 3; k++) { const v = idx[t * 3 + (k + turn) % 3]; far = Math.max(far, Math.hypot(pos[v * 3] - src.position[g[k] * 3], pos[v * 3 + 1] - src.position[g[k] * 3 + 1], pos[v * 3 + 2] - src.position[g[k] * 3 + 2])); }
  }
  return { worst, far, tris };
}

// every file under src/ that `entry` (a path below src/lib/explorer) reaches by imports, static or dynamic
export function reachedBy(entry) {
  const src = fileURLToPath(new URL('../../../', import.meta.url));
  const files = scanTree(src), known = new Set(files.keys()), seen = new Set(), stack = [`lib/explorer/${entry}`];
  if (!known.has(stack[0])) throw new Error(`${entry} is not a source file`);
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!/\.(js|jsx|mjs)$/.test(f)) continue;
    const text = readFileSync(src + f, 'utf8').replace(/^\s*\/\/.*$/gm, '');
    for (const s of specifiers(text)) { const r = resolveSpec(f, s, known); if (r) stack.push(r); }
  }
  return [...seen].map(f => f.replace('lib/explorer/', '')).sort();
}
// the generators a level package's runtime must not reach
export const GENERATORS = ['kit/pyramidal.js', 'kit/sdf.js', 'kit/noise.js', 'kit/membrane.js', 'kit/neuronMesh.js', 'kit/neuron.js', 'kit/tube.js', 'rng.js'];
