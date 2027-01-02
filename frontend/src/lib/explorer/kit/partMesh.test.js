// Many parts in one mesh (plans/body-room/body-room-1.md, steps 2 and 3): a fixture system of two regions of 20 parts each, baked and
// loaded as a system package with no runtime.js of its own, so the default runtime of kit/partMesh.js builds it. Nothing of it is in
// the repo.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { partRegions, largestDistance } from './partMeshBake.js';
import { createPartMesh, pickForm } from './partMesh.js';
import { partAt, hitDrawn, hitShown, addPickables } from './partHit.js';
import { disposeObject } from './dispose.js';
import { installFastRaycast } from './raycast.js';
import { switchDistance } from './lod.js';
import * as LB from '../labels.js';
import { isPhone, errorPx } from '../engine/detail.js';
import { bakeSystem, systemEntry } from '../levels/bake.js';
import { setLevelSource, registerSystem, unregisterSystem, loadSystem } from '../levels/loader.js';

// a welded ball of radius 1 cm: part i of a region sits at (3 * (i % 5), 3 * floor(i / 5), z)
const PER = 20, AT = (i, z) => [3 * (i % 5), 3 * Math.floor(i / 5), z];
function ball(at, r = 1) {
  const g = new THREE.SphereGeometry(r, 24, 16);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const w = mergeVertices(g, 1e-5);
  w.computeVertexNormals();
  w.translate(...at);
  return { position: new Float32Array(w.attributes.position.array), normal: new Float32Array(w.attributes.normal.array), index: Uint32Array.from(w.index.array) };
}
const REGIONS = ['front', 'back'];
const idOf = (region, i) => `${region}-${i}`;
const regions = () => REGIONS.map((name, k) => ({
  name, material: { color: 0xe8dcc0, roughness: 0.6 },
  parts: Array.from({ length: PER }, (_, i) => ({ id: idOf(name, i), ...ball(AT(i, -6 * k)) })),
}));
const graph = {
  place: 'body', system: 'balls',
  parts: REGIONS.flatMap(r => Array.from({ length: PER }, (_, i) => ({ id: idOf(r, i), name: idOf(r, i), text: 'x', sources: [], xrefs: [], status: 'draft' }))),
};

let baked, system, made;
const build = () => { made = system.build({}, null); made.root.updateMatrixWorld(true); return made; };
const meshOf = (built, name) => built.root.children.find(m => m.name === name);
// the scene as the engine reads it
function sceneOf(built) {
  const parts = new Map(built.parts.map(p => [p.id, p])), partOf = new Map(), pickables = [];
  for (const p of built.parts) addPickables(p, p.id, partOf, pickables);
  return { parts, partOf, pickables };
}
// a camera that looks along -z at a part of the front region, and the ray through the view's centre
function lookAt(i, distance = 20) {
  const [x, y] = AT(i, 0), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
  camera.position.set(x, y, distance); camera.lookAt(x, y, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  return camera;
}
const castAt = (pickables, i) => {
  const camera = lookAt(i), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  return ray.intersectObjects(pickables, false);
};
const firstDrawn = (hits, partOf) => { const h = hits.find(hitDrawn); return h ? partAt(h, partOf) : null; };

beforeAll(async () => {
  installFastRaycast();
  baked = await bakeSystem({ place: 'body', name: 'balls' }, { generate: async () => ({ label: 'Balls', order: 9, ...await partRegions(regions()) }), graph });
  setLevelSource({ manifest: async () => baked.manifestText, data: async () => new Uint8Array(baked.data), inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
  registerSystem(baked.id, systemEntry(baked));   // no runtime: the default one
  system = await loadSystem(baked.id);
}, 60000);
afterAll(() => { setLevelSource(null); unregisterSystem('body-balls'); });

describe('the bake half', () => {
  const manifest = () => JSON.parse(baked.manifestText);
  const formsOf = region => manifest().meshes.filter(m => m.userData.region === region);
  it('sorts each region into one mesh, part after part, with no shared vertex, in up to three forms', () => {
    for (const region of REGIONS) {
      const forms = formsOf(region);
      expect(forms.map(m => m.name)).toEqual([region, `${region}@1`, `${region}@2`].slice(0, forms.length));
      expect(forms.length).toBeGreaterThan(1);
      let triangles = Infinity, error = 0;
      for (const f of forms) {
        const { parts } = f.userData;
        expect(parts.map(p => p.id)).toEqual(Array.from({ length: PER }, (_, i) => idOf(region, i)));
        parts.forEach((p, i) => {
          expect(p.tri[0]).toBe(i ? parts[i - 1].tri[0] + parts[i - 1].tri[1] : 0);
          expect(p.vert[0]).toBe(i ? parts[i - 1].vert[0] + parts[i - 1].vert[1] : 0);
        });
        const total = parts.at(-1).tri[0] + parts.at(-1).tri[1];
        expect(total).toBeLessThanOrEqual(0.8 * triangles); triangles = total;
        if (f.userData.form) { expect(f.userData.error).toBeGreaterThan(error); error = f.userData.error; } else expect(f.userData.error).toBe(0);
      }
      expect(forms[0].userData.material).toEqual({ color: 0xe8dcc0, roughness: 0.6 });
    }
    // a part's triangles use its own vertices only
    const pm = meshOf(build(), 'front').userData.partMesh;
    const index = pm.mesh.geometry.index.array, of = pm.mesh.geometry.attributes.aPart.array;
    for (let t = 0; t < index.length; t += 3) expect(of[index[t]] === of[index[t + 1]] && of[index[t]] === of[index[t + 2]]).toBe(true);
  });
  it('measures the largest distance of a form from the full one', () => {
    const attrs = b => ({ index: b.index, attrs: [b.position, b.normal] });
    const d = largestDistance(attrs(ball([0, 0, 0], 1)), attrs(ball([0, 0, 0], 1.1)), 0.05);
    expect(d).toBeGreaterThan(0.09); expect(d).toBeLessThan(0.12);
    expect(formsOf('front')[1].userData.error).toBeLessThan(0.12);   // about the 0.05 cm aimed at, on a 1 cm ball
    expect(formsOf('front').at(-1).userData.error).toBeLessThan(0.4);
  });
  it('lists each part with the regions that hold it, and refuses a region that will not do', async () => {
    expect(manifest().parts[0]).toMatchObject({ id: 'front-0', objects: ['front'] });
    const one = ball([0, 0, 0]);
    await expect(partRegions([{ name: 'a@1', parts: [{ id: 'x', ...one }] }])).rejects.toThrow(/without "@"/);
    await expect(partRegions([{ name: 'a', parts: [{ id: 'x', ...one }, { id: 'x', ...one }] }])).rejects.toThrow(/listed twice/);
    await expect(partRegions([{ name: 'a', parts: [{ id: 'x', position: one.position }] }])).rejects.toThrow(/needs position, normal and index/);
    const two = await partRegions([{ name: 'a', parts: [{ id: 'x', ...one }] }, { name: 'b', parts: [{ id: 'x', noFade: true, ...one }] }]);
    expect(two.parts).toEqual([{ id: 'x', objects: ['a', 'b'] }]);
  });
});

describe('the default runtime', () => {
  it('builds one solid and one ghost mesh a region; a part\'s objects are its region', () => {
    const b = build(), front = meshOf(b, 'front');
    expect(b.root.children.length).toBe(2 * REGIONS.length);
    expect(b.root.children.filter(m => m.visible).length).toBe(REGIONS.length);   // 1 call a region with nothing faded
    expect(b.parts.length).toBe(2 * PER);
    expect(b.parts[0]).toMatchObject({ id: 'front-0', name: 'front-0', objects: [front] });
    const { pickables, partOf } = sceneOf(b);
    expect(pickables.length).toBe(REGIONS.length);   // a part mesh once, and never its ghost
    expect(partOf.size).toBe(0);
  });
  it('names the part under a hit of the tree (its faceIndex is the triangle\'s own number)', () => {
    const { pickables, partOf } = sceneOf(build());
    for (const i of [0, 7, 13, 19]) {
      const hits = castAt(pickables, i);
      expect(hits.length).toBeGreaterThanOrEqual(2);
      expect(partAt(hits[0], partOf)).toBe(idOf('front', i));
      expect(partAt(hits.at(-1), partOf)).toBe(idOf('back', i));
      expect(hits[0].object.geometry.boundsTree).toBeDefined();
    }
  });
  it('the part under a hit is the same in each form', () => {
    const b = build(), { pickables, partOf } = sceneOf(b);
    for (let k = 0; k < meshOf(b, 'front').userData.partMesh.forms; k++) {
      for (const m of pickables) m.userData.partMesh.setForm(k);
      expect(partAt(castAt(pickables, 13)[0], partOf)).toBe('front-13');
    }
  });
});

describe('tint, fade and hide', () => {
  const texel = (pm, row, n) => [...pm.texture.image.data.slice((row * PER + n) * 4, (row * PER + n) * 4 + 4)];
  it('tints one part, as the engine tints a material', () => {
    const pm = meshOf(build(), 'front').userData.partMesh, col = new THREE.Color(0x66aaff);
    const version = pm.texture.version;
    pm.tint('front-3', 0.5, col);
    const s = 0.9 * 0.5;   // the material's own emissive is black, its intensity 0
    texel(pm, 0, 3).forEach((v, k) => expect(v).toBeCloseTo([col.r * 0.5 * s, col.g * 0.5 * s, col.b * 0.5 * s, 1][k], 5));
    expect(texel(pm, 0, 2)).toEqual([0, 0, 0, 0]);
    expect(pm.texture.version).toBeGreaterThan(version);
    const now = pm.texture.version;
    pm.tint('front-3', 0.5, col);
    expect(pm.texture.version).toBe(now);   // nothing changed, nothing sent
    pm.tint('front-3', 0, col);
    expect(texel(pm, 0, 3)).toEqual([0, 0, 0, 0]);
    expect(() => pm.tint('back-3', 1, col)).toThrow(/no part "back-3"/);
  });
  it('fades parts into the ghost mesh: a label ray and the camera pass them, a click does not', () => {
    const b = build(), { parts, partOf, pickables } = sceneOf(b), pm = meshOf(b, 'front').userData.partMesh;
    LB.snapFade(parts, null, true, 'front-7');   // 7 selected: every other part fades
    expect(pm.fadeOf('front-7')).toBe(1);
    expect(pm.fadeOf('front-0')).toBe(LB.FADE_OPACITY);
    expect(pm.ghost.visible).toBe(true);
    expect(pm.mesh.material.opacity).toBe(1);   // the region's material is not faded as a whole
    expect(pm.mesh.material.transparent).toBe(false);
    expect(texel(pm, 1, 0)[0]).toBeCloseTo(LB.FADE_OPACITY, 6);
    expect(firstDrawn(castAt(pickables, 0), partOf)).toBe(null);   // both balls on that line are faded
    expect(firstDrawn(castAt(pickables, 7), partOf)).toBe('front-7');
    // a click takes a faded part as it takes a faded ordinary mesh
    expect(partAt(castAt(pickables, 0).find(hitShown), partOf)).toBe('front-0');
    LB.snapFade(parts, null, true, null);
    expect(pm.ghost.visible).toBe(false);
    expect(firstDrawn(castAt(pickables, 0), partOf)).toBe('front-0');
  });
  it('eases a fade as the engine does, and ends on the goal', () => {
    const pm = meshOf(build(), 'front').userData.partMesh;
    let frames = 0;
    while (pm.ease('front-1', LB.FADE_OPACITY)) { frames++; expect(frames).toBeLessThan(100); }
    expect(frames).toBeGreaterThan(10);
    expect(pm.fadeOf('front-1')).toBeCloseTo(LB.FADE_OPACITY, 6);
    expect(pm.drawn(pm.mesh.geometry.index.count / 3 / PER)).toBe(false);   // front-1's first triangle
    expect(pm.drawn(0)).toBe(true);
  });
  it('hides a part: drawn by neither mesh, never hit, and what is behind it is', () => {
    const b = build(), { partOf, pickables } = sceneOf(b), pm = meshOf(b, 'front').userData.partMesh;
    pm.hide('front-7');
    expect(castAt(pickables, 7).find(hitShown) && partAt(castAt(pickables, 7).find(hitShown), partOf)).not.toBe('front-7');
    expect(texel(pm, 1, 7)[0]).toBe(-1);
    expect(pm.ghost.visible).toBe(false);
    expect(firstDrawn(castAt(pickables, 7), partOf)).toBe('back-7');
    pm.hide('front-7', false);
    expect(firstDrawn(castAt(pickables, 7), partOf)).toBe('front-7');
  });
  it('patches the shaders three compiles', () => {
    const pm = meshOf(build(), 'front').userData.partMesh;
    for (const [mesh, ghost] of [[pm.mesh, false], [pm.ghost, true]]) {
      const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      mesh.material.onBeforeCompile(shader);
      expect(shader.uniforms.uPartData.value).toBe(pm.texture);
      expect(shader.vertexShader).toContain('texelFetch(uPartData');
      expect(shader.fragmentShader).toContain('totalEmissiveRadiance = vPartTint.rgb');
      expect(shader.fragmentShader.includes('diffuseColor.a *= vPartAlpha')).toBe(ghost);
    }
    expect(pm.mesh.material.customProgramCacheKey()).not.toBe(pm.ghost.material.customProgramCacheKey());
    expect(pm.ghost.material.transparent).toBe(true);
    expect(pm.ghost.material.depthWrite).toBe(false);
    pm.setAlpha(0.5);
    expect([pm.mesh.material.transparent, pm.mesh.material.opacity, pm.mesh.material.depthWrite]).toEqual([true, 0.5, false]);
    pm.setAlpha(1);
    expect([pm.mesh.material.transparent, pm.mesh.material.opacity, pm.mesh.material.depthWrite]).toEqual([false, 1, true]);
  });
});

describe('labels on a part of a part mesh', () => {
  const ctxOf = (b, i) => {
    const { parts, partOf, pickables } = sceneOf(b), camera = lookAt(i, 30);
    return { camera, target: new THREE.Vector3(...AT(i, 0)), parts, partOf, pickables, isFaded: () => false };
  };
  it('frames its own box, and anchors on itself', () => {
    const b = build(), ctx = ctxOf(b, 13), part = ctx.parts.get('front-13');
    const box = LB.partBox(part, new THREE.Box3());
    expect(box.getSize(new THREE.Vector3()).x).toBeCloseTo(2, 2);
    expect(box.getCenter(new THREE.Vector3()).distanceTo(new THREE.Vector3(...AT(13, 0)))).toBeLessThan(0.01);
    const a = LB.pickAnchor(ctx, part, {});
    expect(a).not.toBeNull();
    expect(a.local.distanceTo(new THREE.Vector3(...AT(13, 0)))).toBeLessThan(1.01);
    expect(LB.anchorProblem(ctx, { a, part, L: {} })).toBe(null);
    const pin = LB.anchorToPin(part, a);
    expect(LB.anchorProblem(ctx, { a: LB.pinAnchor(part, pin), part, L: {} })).toBe(null);
  });
  it('a hidden part gets no anchor, and one behind another says which', () => {
    const b = build(), ctx = ctxOf(b, 13), back = ctx.parts.get('back-13'), front = ctx.parts.get('front-13');
    const pm = meshOf(b, 'front').userData.partMesh;
    const [x, y] = AT(13, 0);
    const behind = { o: meshOf(b, 'back'), i: -1, local: new THREE.Vector3(x, y, -5) };
    expect(LB.anchorProblem(ctx, { a: behind, part: back, L: {} })).toBe('hidden behind front-13');
    pm.hide('front-13');
    expect(LB.anchorProblem(ctx, { a: behind, part: back, L: {} })).toBe(null);
    expect(LB.pickAnchor(ctx, front, {})).toBeNull();
  });
});

describe('the form by distance', () => {
  const view = { fov: 35, viewPx: 900, errorPx: 1 };
  it('is the full one up close and coarser farther off, each no nearer than its error is a pixel', () => {
    const errors = [0, 0.05, 0.2], at = e => switchDistance(e, 1, 35, 900);
    expect(pickForm(0, errors, 0, view)).toBe(0);
    expect(pickForm(at(0.05) * 0.99, errors, 2, view)).toBe(0);
    expect(pickForm(at(0.05) * 1.4, errors, 0, view)).toBe(1);
    expect(pickForm(at(0.2) * 1.4, errors, 0, view)).toBe(2);
    expect(pickForm(at(0.05) * 1.01, errors, 0, view)).toBe(0);   // hysteresis: a full one stays full a little farther
    expect(pickForm(at(0.05) * 1.01, errors, 1, view)).toBe(1);
  });
  it('a phone takes a simpler form at the same distance', () => {
    // a phone at ratio 2 renders 1830 px and is allowed 2 of them; a laptop of the same height in CSS px is allowed 1 of 1830
    const phone = { fov: 35, viewPx: 1830, errorPx: 2 }, laptop = { fov: 35, viewPx: 1830, errorPx: 1 };
    const errors = [0, 0.05, 0.2];
    expect(pickForm(420, errors, 0, phone)).toBe(2);
    expect(pickForm(420, errors, 0, laptop)).toBe(1);
  });
  it('view() swaps the geometry of a region by the camera\'s distance to its box', () => {
    const b = build(), pm = meshOf(b, 'front').userData.partMesh, full = pm.mesh.geometry;
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(6, 4.5, 4); b.view(camera, view);
    expect(pm.form).toBe(0);
    camera.position.set(6, 4.5, 1000); b.view(camera, view);
    expect(pm.form).toBe(pm.forms - 1);
    expect(pm.mesh.geometry).not.toBe(full);
    expect(pm.ghost.geometry).toBe(pm.mesh.geometry);
    expect(pm.vertices('front-1')[0]).toBe(pm.vertices('front-0')[1]);
    camera.position.set(6, 4.5, 4); b.view(camera, view);
    expect(pm.mesh.geometry).toBe(full);
  });
  it('decides what a phone is', () => {
    const win = (coarse, width, height) => ({ screen: { width, height }, matchMedia: q => ({ matches: coarse && q === '(pointer: coarse)' }) });
    expect(isPhone(win(true, 412, 915))).toBe(true);
    expect(isPhone(win(true, 915, 412))).toBe(true);
    expect(isPhone(win(true, 820, 1180))).toBe(false);   // a tablet
    expect(isPhone(win(false, 412, 915))).toBe(false);   // a narrow window with a mouse
    expect(isPhone(null)).toBe(false);
    expect(errorPx(2, true)).toBe(2);
    expect(errorPx(2, false)).toBe(1);   // a laptop, whatever its ratio
    expect(errorPx(2)).toBe(1);
  });
});

describe('leaving', () => {
  const watch = built => {
    const left = new Set();
    for (const m of built.root.children) for (const x of [...m.userData.partMesh?.mesh.userData.altGeometries || [], m.material, m.material.partData]) {
      if (left.has(x)) continue;
      left.add(x); x.addEventListener('dispose', () => left.delete(x));
    }
    return left;
  };
  it('dispose frees every form, material and texture', () => {
    const b = build(), left = watch(b);
    expect(left.size).toBeGreaterThan(REGIONS.length * 4);
    b.dispose();
    expect(left.size).toBe(0);
  });
  it('so does disposing the scene it is in (kit/dispose.js)', () => {
    const b = build(), left = watch(b);
    for (const m of b.root.children) m.userData.partMesh?.setForm(1);
    disposeObject(b.root);
    expect(left.size).toBe(0);
  });
  it('refuses forms that do not list the same parts', () => {
    const g = () => new THREE.BoxGeometry(), part = id => ({ id, tri: [0, 12], vert: [0, 24] });
    const material = new THREE.MeshStandardMaterial();
    expect(() => createPartMesh([{ geometry: g(), error: 0, parts: [part('a')] }, { geometry: g(), error: 1, parts: [part('b')] }], material)).toThrow(/same parts/);
    expect(() => createPartMesh([{ geometry: g(), error: 0, parts: [part('a'), part('a')] }], material)).toThrow(/twice/);
  });
});
