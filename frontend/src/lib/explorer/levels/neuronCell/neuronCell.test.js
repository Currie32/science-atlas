// "Inside a neuron" as a level package (step perf-8, plans/performance/perf-8-neuroncell-package.md): the package is reproducible, fresh and
// under 2 MB; it holds the generator's meshes (same triangles in the same order, within the format's rounding); the built scene is the one
// the generator builds (bake.js buildSource, held by layout.snapshot.test.js to what the page built): same meshes, materials, parts and order,
// every drawn copy where it was; the cargo moves as it did; a pick and the pins answer the same; and the runtime reaches no generator.
import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { Buffer } from 'node:buffer';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as registry from '../../registry.js';
import { bakeLevel, indexEntry, inputFiles } from '../bake.js';
import { decodeData } from '../format.js';
import { loadLevelsForNode } from '../node.js';
import LEVELS from '../levels.json';
import GRAPH from '../../../../knowledge/parts/neuronCell.json';
import SOURCES from '../../../../knowledge/sources.json';
import PINS from '../../pins/neuronCell.json';
import { meshError, gridStep, isSwept, SHADE_TOLERANCE, reachedBy, GENERATORS } from '../packageChecks.js';
import * as LB from '../../labels.js';
import { DURATION } from '../../kit/cells/ca1Cargo.js';
import { computePoints } from '../../kit/cells/ca1Inside.js';
import { buildSource, sortedGrain, GRAIN_STEP } from './bake.js';
import { standIns } from './runtime.js';

await loadLevelsForNode();
const inflate = bytes => new Uint8Array(inflateRawSync(bytes));
let first, second, decoded, S, built;
beforeAll(async () => {
  first = await bakeLevel('neuronCell');
  second = await bakeLevel('neuronCell');
  decoded = await decodeData(first.manifest, first.data, { inflate, decoder: MeshoptDecoder });
  S = buildSource();
  built = registry.get('neuronCell').build();
}, 300000);

const rec = name => first.manifest.meshes.find(m => m.name === name);
const arr = name => decoded[first.manifest.arrays[name]];
const objectsOf = scene => { const out = []; scene.root.updateMatrixWorld(true); scene.root.traverse(o => { if (o.isMesh || o.isPoints) out.push(o); }); return out; };
const partIndexes = scene => { const list = objectsOf(scene); return scene.parts.map(p => [p.id, p.objects.map(o => list.indexOf(o))]); };
// how far a drawn copy of a mesh moved (µm): the eight corners of the shape's box, placed by each matrix
function worstMove(a, b) {
  a.geometry.computeBoundingBox();
  const bb = a.geometry.boundingBox, ma = new THREE.Matrix4(), mb = new THREE.Matrix4(), u = new THREE.Vector3(), v = new THREE.Vector3();
  let worst = 0, allow = 0;
  for (let i = 0; i < b.count; i++) {
    a.getMatrixAt(i, ma); b.getMatrixAt(i, mb);
    for (let k = 0; k < 8; k++) {
      u.set(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z);
      v.copy(u).applyMatrix4(mb); u.applyMatrix4(ma);
      worst = Math.max(worst, u.distanceTo(v));
      // the format keeps each number to 2^-15 of its value, so a copy far from the middle may move by twice that of its distance
      allow = Math.max(allow, 2 * v.length() * 2 ** -15 + 5e-4);
    }
  }
  return { worst, allow };
}

describe('the "Inside a neuron" bake', () => {
  it('is reproducible: two bakes give the same bytes and the same hash', () => {
    expect(second.hash).toBe(first.hash);
    expect(second.manifestText).toBe(first.manifestText);
    expect(Buffer.from(second.data).equals(Buffer.from(first.data))).toBe(true);
  });

  it('is fresh (levels.json holds what a bake gives now: npm run bake:levels) and under 2 MB', () => {
    expect(LEVELS.levels.neuronCell).toEqual(JSON.parse(JSON.stringify(indexEntry(first))));
    expect(first.data.length + first.manifestText.length).toBeLessThan(2 * 1000 * 1000);
  });

  it('the input hash covers the generators and the files it needs', () => {
    const files = inputFiles('neuronCell').map(f => f.replace(/^.*\/src\//, 'src/'));
    for (const f of ['kit/cells/ca1Inside.js', 'kit/cells/ca1Soma.js', 'kit/cells/ca1Colors.js', 'kit/cells/ca1Materials.js', 'kit/cell/build.js', 'kit/cell/build/crowd.js', 'kit/cell/layout.js', 'kit/pyramidal.js', 'kit/neuronMesh.js', 'kit/nucleus.js', 'kit/mitochondrionMesh.js', 'levels/transport/anchorMath.js']) expect(files, f).toContain(`src/lib/explorer/${f}`);
    for (const f of ['src/knowledge/parts/neuronCell.json', 'src/lib/explorer/pins/neuronCell.json']) expect(files, f).toContain(f);
  });

  it('every mesh is the generator\'s: the same triangles in the same order, each corner and colour within the format\'s rounding', () => {
    const list = [...S.objects];
    const geometryOf = name => (name.endsWith('.shape') ? S.objects.get(name.slice(0, -6)).geometry
      : name.startsWith('spine-') ? (name === 'spine-low' ? S.shapes.low : S.shapes[name.split('-')[1]][Number(name.split('-')[2])])
        : name === 'soma' ? S.somaGeo : S.objects.get(name).geometry);
    expect(list.length).toBeGreaterThan(40);
    for (const m of first.manifest.meshes) {
      if (m.name === 'spines') continue;
      const g = geometryOf(m.name), a = g.attributes;
      const src = { position: a.position.array, normal: m.attributes.normal ? a.normal.array : new Float32Array(a.position.array.length).fill(1), index: g.index?.array };
      const nor = m.attributes.normal ? decoded[m.attributes.normal] : new Float32Array(src.position.length).fill(1);
      const e = meshError(src, decoded[m.attributes.position], nor, m.index ? decoded[m.index] : Array.from({ length: a.position.count }, (_, i) => i), gridStep(first.manifest, m.attributes.position));
      expect(e.worst, m.name).toBeLessThanOrEqual(1);
      expect(e.far, m.name).toBeLessThan(0.05);   // µm: the axon reaches about 1 mm
      expect(decoded[m.attributes.position].length, m.name).toBe(a.position.array.length);
      if (a.color) {
        const c = decoded[m.attributes.color];
        let worst = 0;
        for (let i = 0; i < c.length; i++) worst = Math.max(worst, Math.abs(c[i] - a.color.array[i]));
        expect(worst, m.name).toBeLessThan(1 / 2000);
      }
    }
  }, 120000);

  it('the membrane\'s aR, aShade and aFade are kept, and stay on their side of the shader\'s aR > 99.5', () => {
    for (const [name, c] of Object.entries(first.manifest.extra.constants)) {
      const src = name === 'soma' ? S.somaGeo : name.startsWith('spine-') ? (name === 'spine-low' ? S.shapes.low : S.shapes[name.split('-')[1]][Number(name.split('-')[2])]) : S.objects.get(name).geometry;
      const n = src.attributes.position.count;
      for (const a of ['aR', 'aShade', 'aFade']) {
        const have = a in c ? new Float32Array(n).fill(c[a]) : arr(`${name}.${a}`), want = src.attributes[a].array;
        // (the meshes keep their vertex order here: nothing is welded)
        let worst = 0, crossed = 0;
        const shade = a === 'aShade' && !(a in c) && isSwept(first.manifest, first.manifest.arrays[`${name}.${a}`]);
        for (let i = 0; i < n; i++) {
          worst = Math.max(worst, Math.abs(have[i] - want[i]) / (shade ? SHADE_TOLERANCE : Math.abs(want[i]) * 2 ** -15 + 1e-6));
          if (a === 'aR' && (have[i] > 99.5) !== (want[i] > 99.5)) crossed++;
        }
        expect(worst, `${name}.${a}`).toBeLessThanOrEqual(1);
        expect(crossed, name).toBe(0);
      }
    }
  });

  it('the spines, the branches and the cargo are the cell\'s own; the points and lines are within the format\'s rounding', () => {
    const c = S.cell.spines, pos = decoded[rec('spines').attributes.position], dir = decoded[rec('spines').attributes.normal];
    const scale = arr('spines.scale'), kind = arr('spines.kind');
    expect(pos.length / 3).toBe(c.n);
    let p = 0, a = 0, s = 0, kinds = 0;
    for (let i = 0; i < c.n; i++) {
      for (let k = 0; k < 3; k++) p = Math.max(p, Math.abs(pos[i * 3 + k] - c.pos[i * 3 + k]) / (Math.abs(c.pos[i * 3 + k]) * 2 ** -15 + 1e-6));
      a = Math.max(a, Math.acos(Math.min(1, dir[i * 3] * c.dir[i * 3] + dir[i * 3 + 1] * c.dir[i * 3 + 1] + dir[i * 3 + 2] * c.dir[i * 3 + 2])) * 180 / Math.PI);
      s = Math.max(s, Math.abs(scale[i] - c.scale[i]) / c.scale[i]);
      if (kind[i] !== c.kind[i]) kinds++;
    }
    expect(p).toBeLessThanOrEqual(1);
    expect(a).toBeLessThan(0.05);
    expect(s).toBeLessThanOrEqual(2 ** -15);
    expect(kinds).toBe(0);
    expect(first.manifest.extra.branchN).toEqual(S.cell.branches.map(b => b.n));
    // the cargo's records are exact (whole numbers of cycles), the filaments' points within rounding
    expect(first.manifest.extra.cargo).toStrictEqual(JSON.parse(JSON.stringify(S.data.LAYOUT.cargo)));
    for (const [n, lines] of [['mt', S.data.LAYOUT.mts], ['nf', S.data.LAYOUT.nfs]]) {
      const got = arr(`${n}.P`), want = lines.flatMap(f => f.pts.flat());
      expect(first.manifest.extra[n]).toEqual(lines.map(f => f.pts.length));
      expect(got.length).toBe(want.length);
      expect(Math.max(...want.map((w, i) => Math.abs(got[i] - w) / (Math.abs(w) * 2 ** -15 + 1e-6))), n).toBeLessThanOrEqual(1);
    }
    for (const n of ['rim', 'envRim', 'mitoRim']) {
      const got = arr(`${n}.seg`), want = S.lines[n];
      expect(got.length).toBe(want.length);
      let worst = 0;
      for (let i = 0; i < want.length; i++) worst = Math.max(worst, Math.abs(got[i] - want[i]) / (Math.abs(want[i]) * 2 ** -15 + 1e-6));
      expect(worst, n).toBeLessThanOrEqual(1);
    }
  });

  it('the grain is the generator\'s points, rounded to 1/128 µm and sorted by place', () => {
    const src = S.objects.get('grain').geometry.attributes.position.array, got = arr('grain.p');
    expect(Array.from(got)).toEqual(Array.from(sortedGrain(src)));
    expect(got.length).toBe(src.length);
    const key = (x, y, z) => `${Math.round(x / GRAIN_STEP)},${Math.round(y / GRAIN_STEP)},${Math.round(z / GRAIN_STEP)}`;
    const want = new Map(), have = new Map();
    for (let i = 0; i < src.length; i += 3) { const k = key(src[i], src[i + 1], src[i + 2]); want.set(k, (want.get(k) || 0) + 1); }
    for (let i = 0; i < got.length; i += 3) { const k = key(got[i], got[i + 1], got[i + 2]); have.set(k, (have.get(k) || 0) + 1); }
    expect(have).toEqual(want);
  });

  it('the parts are in the click order with the text, sources and standard ids of parts/neuronCell.json, every source in the registry', () => {
    expect(first.manifest.parts.map(p => p.id)).toEqual(GRAPH.parts.map(n => n.id));
    for (const p of first.manifest.parts) {
      const n = GRAPH.parts.find(x => x.id === p.id);
      expect([p.name, p.text, p.xrefs], p.id).toEqual([n.name, n.text, n.xrefs]);
      expect(p.sources.map(s => s.id), p.id).toEqual(n.sources);
      for (const id of n.sources) expect(SOURCES[id], id).toBeTruthy();
    }
  });

  it('the points (the labels of the steps) are computed from the cell', () => {
    const place = registry.get('neuronCell');
    expect(place.points).toStrictEqual(JSON.parse(JSON.stringify(computePoints())));
    const step = id => place.timeline.steps.find(s => s.id === id);
    expect(step('wrap').labels.find(l => /membrane patch/.test(l.text)).at).toEqual(place.points.marked.at);
    expect(step('mito').focusOn[0].at).toEqual(place.points.mitoHot);
    expect(step('cytoskeleton').focusOn[0].at).toEqual(place.points.cargoHot);
  });
});

describe('inside a neuron: the built scene is the generator\'s', () => {
  it('has the same meshes in the same order: shapes, materials, draw order, every copy where it was, and the same parts', () => {
    const got = objectsOf(built), want = objectsOf(S);
    expect(got.length).toBe(want.length);
    let moved = 0;
    for (let i = 0; i < want.length; i++) {
      const a = got[i], b = want[i], tag = `mesh ${i}`;
      // white copy colours and white vertex colours, and a clipping plane that cuts nothing, change no pixel: the runtime adds them so that
      // fewer shaders are compiled (step perf-17). Where the generator has none, they count as none here.
      const look = (o, ref) => {
        const g = o.geometry, m = o.material;
        const white = a => !!a && Array.from(a.array).every(x => x === 255) && a.normalized;
        const copyColor = !!o.instanceColor && !(ref && !ref.instanceColor && white(o.instanceColor));
        const vertexColors = !!m.vertexColors && !(ref && !ref.material.vertexColors && white(g.attributes.color));
        const planes = (m.clippingPlanes || []).filter(q => !(ref && q.constant >= 1e8));
        return {
          kind: o.isInstancedMesh ? 'instanced' : o.isPoints ? 'points' : 'mesh', vertices: g.attributes.position.count, triangles: g.index ? g.index.count / 3 : g.attributes.position.count / 3,
          ...(o.isInstancedMesh ? { count: o.count, capacity: o.instanceMatrix.count, color: copyColor } : {}),
          material: [m.type, m.color.getHexString(), m.opacity, !!m.transparent, m.side, m.roughness, m.depthWrite, vertexColors, planes.length, m.customProgramCacheKey()],
          renderOrder: o.renderOrder, visible: o.visible, position: o.position.toArray().map(x => Math.round(x * 1e6) / 1e6), frustumCulled: o.frustumCulled,
        };
      };
      expect(look(a, b), tag).toEqual(look(b));
      if (b.isInstancedMesh && b.count) {
        const { worst, allow } = worstMove(a, b);
        expect(worst, tag).toBeLessThanOrEqual(allow);
        moved = Math.max(moved, worst);
      }
      if (b.instanceColor) {
        let w = 0;
        for (let k = 0; k < b.count * 3; k++) w = Math.max(w, Math.abs(a.instanceColor.array[k] - b.instanceColor.array[k]));
        expect(w, tag).toBeLessThan(1e-4);
      }
      // the bounding spheres the labels hang on
      if (b.geometry.boundingSphere) {
        if (!a.geometry.boundingSphere) a.geometry.computeBoundingSphere();
        expect(a.geometry.boundingSphere.center.distanceTo(b.geometry.boundingSphere.center), tag).toBeLessThan(0.02);
        expect(Math.abs(a.geometry.boundingSphere.radius - b.geometry.boundingSphere.radius), tag).toBeLessThan(0.02);
      }
    }
    expect(moved).toBeLessThan(0.01);   // µm
    expect(partIndexes(built)).toEqual(partIndexes(S));
    for (const p of S.parts) {
      const q = built.parts.find(x => x.id === p.id);
      expect(q.anchorMinScale, p.id).toBe(p.anchorMinScale);
      expect(typeof q.anchorPenalty, p.id).toBe(typeof p.anchorPenalty);
      if (p.anchorPenalty) for (const v of [[0, 0, 0], [-7, -3, 0], [3.5, 5, -1], [-12, 8, -2]]) { const at = new THREE.Vector3(...v); expect(q.anchorPenalty(at), p.id).toBeCloseTo(p.anchorPenalty(at), 9); }
    }
  }, 120000);

  it('standIns() has a mesh of every kind of shader the built scene draws as it opens, so none is left to compile at the first frame', () => {
    // what three.js compiles apart for these materials (WebGLPrograms getParameters): the material and how the mesh is drawn
    const kind = o => {
      const m = o.material, g = o.geometry;
      return JSON.stringify([m.type, m.side, !!m.transparent, m.forceSinglePass, !!m.vertexColors, (m.clippingPlanes || []).length, m.blending, !!m.map, m.sizeAttenuation, m.customProgramCacheKey(),
        !!o.isInstancedMesh, !!o.instanceColor, !!o.isPoints, !!g.attributes.normal, !!g.attributes.position]);
    };
    const made = new Set(objectsOf({ root: standIns(), parts: [] }).map(kind));
    // as it opens: what is visible in a freshly built scene (the faint nucleus and the spines' far view are not)
    const fresh = registry.get('neuronCell').build(), shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const drawn = objectsOf(fresh).filter(shown);
    expect(drawn.length).toBeGreaterThan(40);
    expect(drawn.filter(o => !made.has(kind(o))).map(o => `${o.name}: ${kind(o)}`)).toEqual([]);
  });

  it('the cargo rides the same way at five times of the loop, and comes back exactly after one loop', () => {
    const cargo = b => b.parts.find(p => p.id === 'cargo').objects;
    const g = registry.get('neuronCell').build();
    const snap = () => cargo(g).map(o => Float32Array.from(o.instanceMatrix.array));
    for (const t of [0, 4.3, 13.7, 22, 29.1]) {
      g.update(t, 0.016, null); S.placeCargo(t);
      cargo(g).forEach((a, i) => expect(worstMove(a, cargo(S)[i]).worst, `t ${t}`).toBeLessThan(0.004));
    }
    g.update(0, 0.016, null); const start = snap();
    g.update(DURATION, 0.016, null);
    snap().forEach((m, i) => { let w = 0; for (let k = 0; k < m.length; k++) w = Math.max(w, Math.abs(m[k] - start[i][k])); expect(w).toBeLessThan(1e-5); });
  });

  it('a pick and the pins answer as in the generator\'s scene', () => {
    S.placeCargo(0);   // (the cargo test above moved the generator's)
    const cam = new THREE.PerspectiveCamera(35, 1.6, 0.01, 1e5), place = registry.get('neuronCell');
    cam.position.set(...place.camera.pos); cam.lookAt(...place.camera.target); cam.updateMatrixWorld();
    const scenes = [built, S].map(b => { b.root.updateMatrixWorld(true); return b; });
    const ray = new THREE.Raycaster();
    const answer = (b, to) => {
      ray.set(cam.position, to.clone().sub(cam.position).normalize());
      const list = objectsOf(b).filter(o => o.isMesh);
      const hit = ray.intersectObjects(list, false).find(h => !(h.object.material.clippingPlanes || []).some(p => p.distanceToPoint(h.point) < 0));
      if (!hit) return null;
      const part = b.parts.find(p => p.objects.includes(hit.object));
      return { part: part?.id ?? null, distance: hit.distance, instance: hit.instanceId ?? -1 };
    };
    let hits = 0;
    const targets = [[0, 0.5, -0.4], [-1.2, 1.1, -0.4], [-2.55, 6.1, -0.5], [0.6, 7.3, -1.1], [-4.8, -5.6, 0], [6, 8, -1], [-3.6, 5.3, -0.9], [0, 14, -0.8], [0, -17, 0], [-17, -10, 0], [1, 30, 0], [-28.8, -17.6, -0.4], [3, -4, -0.5], [-6, 3, -0.3]];
    for (const t of targets) {
      const a = answer(scenes[0], new THREE.Vector3(...t)), b = answer(scenes[1], new THREE.Vector3(...t));
      expect(a?.part ?? null, t.join()).toBe(b?.part ?? null);
      if (a) { hits++; expect(Math.abs(a.distance - b.distance), t.join()).toBeLessThan(0.01); expect(a.instance, t.join()).toBe(b.instance); }
    }
    expect(hits).toBeGreaterThan(10);
    for (const [key, pin] of Object.entries(PINS.pins)) {
      const world = b => { const part = b.parts.find(p => p.id === pin.part), a = LB.pinAnchor(part, pin), v = new THREE.Vector3(); expect(a, key).toBeTruthy(); b.root.updateMatrixWorld(true); const ok = LB.anchorWorld(a, v); return ok ? v : null; };
      const g = world(built), s = world(S);
      expect(!!g, key).toBe(!!s);
      if (g) expect(g.distanceTo(s), key).toBeLessThan(0.01);
    }
  });

  it('the runtime reaches no generator', () => {
    const reached = reachedBy('levels/neuronCell/runtime.js');
    expect(reached).toContain('kit/neuronView.js');
    for (const g of [...GENERATORS, 'kit/nucleus.js', 'kit/mitochondrion.js', 'kit/mitochondrionMesh.js', 'kit/nissl.js', 'kit/organelles.js', 'kit/cells/ca1Inside.js', 'kit/cells/ca1Soma.js']) expect(reached, g).not.toContain(g);
    expect(reached.filter(f => f.startsWith('kit/cell/'))).toEqual([]);
  });
});
