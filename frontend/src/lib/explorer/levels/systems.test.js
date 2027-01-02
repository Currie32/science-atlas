// Systems of a place as packages (plans/body-room/body-room-1.md, step 1 and 4): bake and load in Node, with a fixture that is not in the repo.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import LEVELS from './levels.json';
import { bakeSystem, systemEntry, systemKeys } from './bake.js';
import { setLevelSource, registerSystem, unregisterSystem, systemsOf, loadSystem, releaseSystem, isSystemLoaded } from './loader.js';

const triangle = x => ({ position: new Float32Array([x, 0, 0, x + 1, 0, 0, x, 1, 0]), normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), index: new Uint16Array([0, 1, 2]) });
const generate = () => ({ label: 'Fixture', order: 2, meshes: [{ name: 'region', ...triangle(0) }], parts: [{ id: 'fixture-a', objects: ['region'] }], extra: {} });
const graph = { place: 'body', system: 'fixture', parts: [{ id: 'fixture-a', name: 'A', text: 'x', sources: [], xrefs: [], status: 'draft' }] };
const bake = (extra = {}) => bakeSystem({ place: 'body', name: 'fixture' }, { generate, graph, ...extra });
const runtime = async () => ({ build: (ctx, pkg, base) => ({ root: null, base, parts: pkg.manifest.parts.map(p => ({ ...p, objects: p.objects.map(n => pkg.geometry(n)) })) }) });

let baked, files;
beforeAll(async () => {
  baked = await bake();
  files = { manifest: baked.manifestText, data: new Uint8Array(baked.data) };
  setLevelSource({ manifest: async () => files.manifest, data: async () => files.data, inflate: b => new Uint8Array(inflateRawSync(b)), decoder: MeshoptDecoder });
});
afterAll(() => { setLevelSource(null); unregisterSystem(baked.id); });

describe('a system package', () => {
  it('bakes with the id <place>-<name>, and its index entry holds the switch', () => {
    expect(baked.id).toBe('body-fixture');
    expect(systemEntry(baked)).toMatchObject({ dir: `body-fixture.${baked.hash}`, place: 'body', name: 'fixture', label: 'Fixture', order: 2 });
    expect(JSON.parse(baked.manifestText).parts[0]).toMatchObject({ id: 'fixture-a', name: 'A', objects: ['region'] });
  });
  it('needs a label, an order and its own part file', async () => {
    await expect(bake({ generate: () => ({ ...generate(), label: '' }) })).rejects.toThrow(/label and an order/);
    await expect(bake({ graph: { ...graph, system: 'other' } })).rejects.toThrow(/says system "other"/);
    await expect(bake({ graph: null })).rejects.toThrow(/there is no part file src\/knowledge\/parts\/body-fixture.json/);
  });
  it('loads, builds and is released; concurrent loads share one', async () => {
    registerSystem(baked.id, systemEntry(baked), runtime);
    expect(systemsOf('body').at(-1)).toEqual({ id: 'body-fixture', name: 'fixture', label: 'Fixture', order: 2 });
    const [a, b] = await Promise.all([loadSystem(baked.id), loadSystem(baked.id)]);
    expect(a).toBe(b);
    const built = a.build({}, 'the base');
    expect(built.base).toBe('the base');
    expect(built.parts[0].objects[0].attributes.position.count).toBe(3);
    releaseSystem(baked.id);
    expect(isSystemLoaded(baked.id)).toBe(false);
  });
  it('released while loading, keeps nothing', async () => {
    registerSystem(baked.id, systemEntry(baked), runtime);
    const p = loadSystem(baked.id);
    releaseSystem(baked.id);
    await p;
    expect(isSystemLoaded(baked.id)).toBe(false);
  });
  it('fails with a clear message when stale or missing; without a runtime.js it takes the part-mesh one', async () => {
    await expect(loadSystem('body-nothing')).rejects.toThrow('there is no system "body-nothing"');
    registerSystem(baked.id, { ...systemEntry(baked), hash: 'ffffffffff' }, runtime);
    await expect(loadSystem(baked.id)).rejects.toThrow(/hash/i);
    expect(isSystemLoaded(baked.id)).toBe(false);
    registerSystem(baked.id, systemEntry(baked), undefined);
    const system = await loadSystem(baked.id);
    expect(() => system.build({}, null)).toThrow('system body-fixture: mesh "region" is not a region of parts (it needs a runtime.js of its own)');
    releaseSystem(baked.id);
  });
  it('none of it is in the repo', () => {
    expect(systemKeys()).toEqual([]);
    expect(LEVELS.systems).toEqual({});
  });
});
