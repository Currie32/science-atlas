// The switches of a place's systems (engine/systems.js), in Node: a fixture system that is not in the repo, a scene without a renderer.
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createSystems, FADE_S } from './systems.js';
import * as loader from '../levels/loader.js';
import { bakeSystem, systemEntry } from '../levels/bake.js';
import { partRegions } from '../kit/partMeshBake.js';

const tri = x => ({ position: new Float32Array([x, 0, 0, x + 1, 0, 0, x, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), index: new Uint32Array([0, 1, 2]) });
const node = id => ({ id, name: id, text: 'x', sources: [], xrefs: [], status: 'draft' });
const ID = 'body-sw';
beforeAll(async () => {
  const baked = await bakeSystem({ place: 'body', name: 'sw' }, {
    generate: async () => ({ label: 'Switch', order: 1, ...await partRegions([{ name: 'r', parts: [{ id: 'sw-a', ...tri(0) }, { id: 'sw-b', ...tri(3) }] }]) }),
    graph: { place: 'body', system: 'sw', parts: [node('sw-a'), node('sw-b')] },
  });
  loader.setLevelSource({ manifest: async () => baked.manifestText, data: async () => new Uint8Array(baked.data), inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
  loader.registerSystem(ID, systemEntry(baked));
});
afterAll(() => { loader.setLevelSource(null); loader.unregisterSystem(ID); });

// an engine context with one instance of the body: its skin, and a renderer that compiles at once
function engine(io) {
  const c = {
    cache: new Map(), current: { id: 'body' }, selectedId: null, hoverId: null, disposed: false, camera: new THREE.PerspectiveCamera(),
    renderer: { getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {} },
    warmTarget: () => null, invalidate() {}, emit() {},
  };
  const systems = createSystems(c, io);
  const skin = { part: 'skin', on: true, show(on) { this.on = on; } };
  const inst = { id: 'body', key: 'body|h', built: { skin }, scene: new THREE.Scene(), parts: new Map([['skin', {}]]), partOf: new Map(), pickables: [] };
  const add = () => { c.cache.set(inst.key, inst); systems.attach(inst); };
  add();
  return { c, systems, inst, skin, add };
}
const arrived = inst => vi.waitFor(() => expect(inst.parts.has('sw-a')).toBe(true));
const settle = () => new Promise(r => setTimeout(r, 30));
const run = (systems, seconds) => { for (let t = 0; t <= seconds; t += 0.05) systems.step(0.05); };
const empty = inst => {
  expect([...inst.parts.keys()]).toEqual(['skin']);
  expect(inst.pickables).toEqual([]);
  expect(inst.scene.children).toEqual([]);
  expect(inst.scene.userData.systems || []).toEqual([]);
};

describe('the switches of a place', () => {
  it('fetches nothing until a switch is on, then the parts join and the system fades in; off, it is gone; and on again', async () => {
    const load = vi.fn(loader.loadSystem), { systems, inst } = engine({ ...loader, loadSystem: load });
    expect(load).not.toHaveBeenCalled();
    expect(systems.list('body').find(s => s.id === ID)).toMatchObject({ on: false, loading: false, label: 'Switch' });
    for (let turn = 0; turn < 2; turn++) {
      expect(systems.set(ID, true)).toBe(true);
      expect(systems.list('body').find(s => s.id === ID)).toMatchObject({ on: true, loading: true });
      await arrived(inst);
      expect(systems.list('body').find(s => s.id === ID).loading).toBe(false);
      expect(inst.pickables).toHaveLength(1);
      expect(systems.through(inst)).toBe('skin');
      const pm = inst.pickables[0].userData.partMesh;
      systems.step(FADE_S / 2);
      expect(pm.mesh.material.opacity).toBeCloseTo(0.5, 5);
      run(systems, FADE_S);
      expect(pm.mesh.material.opacity).toBe(1);
      expect(systems.step(0.05)).toBe(false);
      systems.set(ID, false);
      expect(inst.parts.has('sw-a')).toBe(false);   // not clicked while it fades out
      expect(inst.scene.children.length).toBeGreaterThan(0);
      run(systems, 2 * FADE_S);
      empty(inst);
      expect(loader.isSystemLoaded(ID)).toBe(false);
      expect(systems.through(inst)).toBe(null);
    }
  });
  it('ends off when it is flicked off while loading', async () => {
    const { systems, inst } = engine();
    systems.set(ID, true);
    systems.set(ID, false);
    await settle();
    empty(inst);
    expect(systems.list('body').find(s => s.id === ID)).toMatchObject({ on: false, loading: false });
  });
  it('clears the selection with the system, keeps what was on for a new instance, and frees it with the instance', async () => {
    const { c, systems, inst, add } = engine();
    systems.set(ID, true);
    await arrived(inst);
    c.selectedId = 'sw-a';
    systems.detach(inst);
    c.cache.delete(inst.key);
    expect(c.selectedId).toBe(null);
    empty(inst);
    add();   // the reader comes back to the place
    await arrived(inst);
    systems.detach(inst);
  });
  it('turns the switch off again and says so when a system cannot be loaded', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { systems, inst } = engine({ ...loader, loadSystem: () => Promise.reject(new Error('offline')) });
    systems.set(ID, true);
    await settle();
    empty(inst);
    expect(systems.list('body').find(s => s.id === ID).on).toBe(false);
    expect(systems.error('body')).toBe('Switch');
    systems.set(ID, true);   // touching a switch again drops the note
    expect(systems.error('body')).toBe(null);
    await settle();
    quiet.mockRestore();
  });
  it('switches the skin, which then is not clicked through', async () => {
    const { c, systems, inst, skin } = engine();
    c.selectedId = 'skin';
    expect(systems.setSkin(false)).toBe(true);
    expect([skin.on, systems.skinOn('body'), c.selectedId]).toEqual([false, false, null]);
    systems.set(ID, true);
    await arrived(inst);
    expect(systems.through(inst)).toBe(null);
    systems.setSkin(true);
    expect([skin.on, systems.through(inst)]).toEqual([true, 'skin']);
    systems.detach(inst);
  });
});
