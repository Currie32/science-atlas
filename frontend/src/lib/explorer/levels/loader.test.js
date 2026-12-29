import { describe, it, expect, vi, afterEach, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import * as registry from '../registry.js';
import '../places/index.js';
import { createRng } from '../rng.js';
import * as kit from '../kit/index.js';
import { stateAt } from '../timeline.js';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { decodeData } from './format.js';
import LEVELS from './levels.json';
import { loadLevelsForNode, levelFiles, decodeWebp } from './node.js';
import { loadLevel, releaseLevel, isReady, isLoaded, setLevelSource, setShaderWarmer } from './loader.js';
import { installFastRaycast, prepareRaycast, MIN_TRIS } from '../kit/raycast.js';

const place = () => registry.get('hippocampus');
const ctx = () => ({ THREE, rng: createRng('hippocampus'), kit, layer: null });
const nodeSource = {
  manifest: async id => (await levelFiles(id)).manifestText,
  data: async id => (await levelFiles(id)).data,
  inflate: undefined,
};

describe('level loader', () => {
  it('registers the packaged level with everything the registry needs, and no build() until it is loaded', () => {
    expect(place().pkg).toEqual({ dir: LEVELS.levels.hippocampus.dir, hash: LEVELS.levels.hippocampus.hash });
    expect(registry.validate()).toEqual([]);
    expect(registry.path('neurons')).toEqual(['body', 'brain', 'hippocampus', 'neurons']);
  });

  it('keeps the places in the order they were registered when the cell membrane and the AMPA receptor were built in the page', () => {
    expect(registry.all().map(p => p.id).slice(-4)).toEqual(['synapse', 'actionPotential', 'membrane', 'ampa']);
    for (const id of ['membrane', 'ampa']) expect(registry.get(id).pkg, id).toEqual({ dir: LEVELS.levels[id].dir, hash: LEVELS.levels[id].hash });
  });

  it('loads the hippocampus in Node (no Worker) and builds it through the runtime', async () => {
    await loadLevelsForNode();
    expect(isReady('hippocampus')).toBe(true);
    expect(isLoaded('hippocampus')).toBe(true);
    const b = place().build(ctx());
    expect(b.parts.length).toBe(24);
    expect(b.parts.map(p => p.id).slice(0, 4)).toEqual(['head', 'body', 'tail', 'fimbria']);
    let meshes = 0, tris = 0;
    b.root.traverse(o => { if (o.isMesh) { meshes++; tris += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; } });
    expect(meshes).toBeGreaterThan(40);
    expect(tris).toBeGreaterThan(150000);
    for (const p of b.parts) for (const o of p.objects) expect(o.isObject3D, p.id).toBe(true);
    expect(b.look).toBe('nissl');
    b.setLook('natural'); expect(b.look).toBe('natural');
    for (const t of [0, 7, 15, 20, 27]) b.update(t, 0.016, stateAt(place().timeline, t));
    expect(typeof place().animated).toBe('boolean');
  }, 60000);

  it('a second build shares the decoded arrays (no copies) and does not change them', async () => {
    const a = place().build(ctx()), c = place().build(ctx());
    const pos = o => { let g; o.root.traverse(m => { if (!g && m.isMesh && m.geometry.attributes.position) g = m.geometry.attributes.position.array; }); return g; };
    expect(pos(a)).toBe(pos(c));
  }, 60000);

  it('releaseLevel forgets the data and unsets build(); loading again brings it back', async () => {
    releaseLevel('hippocampus');
    expect(isReady('hippocampus')).toBe(false);
    expect(isLoaded('hippocampus')).toBe(false);
    expect(place().build).toBeUndefined();
    const p1 = loadLevel('hippocampus'), p2 = loadLevel('hippocampus');
    expect(p2).toBe(p1);   // concurrent calls share one load
    await p1;
    expect(isReady('hippocampus')).toBe(true);
    registry.register({ id: 'madeUp', build: () => ({}) });   // a made-up level built in the page (no package)
    releaseLevel('madeUp');   // a code level is left alone
    expect(isReady('madeUp')).toBe(true);
    await loadLevel('madeUp');
  }, 60000);

  it('rejects a manifest whose hash is not the one in levels.json, and a page served instead of a file', async () => {
    releaseLevel('hippocampus');
    const real = await levelFiles('hippocampus');
    try {
      setLevelSource({ ...nodeSource, inflate: undefined, manifest: async () => real.manifestText.replace(/"hash":"[0-9a-f]{10}"/, '"hash":"0000000000"') });
      await expect(loadLevel('hippocampus')).rejects.toThrow(/out of date/);
      expect(isReady('hippocampus')).toBe(false);
      setLevelSource({ ...nodeSource, manifest: async () => '<!doctype html><html><body>Not found</body></html>' });
      await expect(loadLevel('hippocampus')).rejects.toThrow(/web page/);
      await expect(loadLevel('nowhere')).rejects.toThrow(/no level/);
    } finally { await loadLevelsForNode(); }
    expect(isReady('hippocampus')).toBe(true);
  }, 60000);
});

// what index.html asked for before the page's script ran (scripts/level-ahead-plugin.mjs); here without the Node source, as in a browser
describe('shaders compiled while the file is on its way', () => {
  it('hands the warmer the place and its runtime once a load, before the data has arrived, and none when the load has already finished', async () => {
    await loadLevelsForNode();
    releaseLevel('neuronCell');
    const calls = [];
    let release;
    const held = new Promise(done => { release = done; });
    setLevelSource({ ...nodeSource, data: async id => { await held; return nodeSource.data(id); }, decoder: MeshoptDecoder, webp: decodeWebp });
    setShaderWarmer((p, runtime) => calls.push({ id: p.id, standIns: typeof runtime.standIns, ready: isReady(p.id) }));
    try {
      const load = loadLevel('neuronCell');
      await vi.waitFor(() => expect(calls).toEqual([{ id: 'neuronCell', standIns: 'function', ready: false }]), { timeout: 30000 });
      release();
      await load;
      expect(calls.length).toBe(1);
    } finally { setShaderWarmer(null); setLevelSource(null); releaseLevel('neuronCell'); }
  }, 60000);
});

describe('level files asked for ahead', () => {
  const id = 'ampa', dir = () => LEVELS.levels[id].dir;
  const served = async () => {
    const f = await levelFiles(id);
    return { text: f.manifestText, bytes: () => new Uint8Array(f.data).buffer };
  };
  // a server that answers the loader's own fetches; the list says what was asked for
  function server(f) {
    const asked = [];
    vi.stubGlobal('fetch', async url => {
      asked.push(url.split('/').pop());
      return { ok: true, text: async () => f.text, arrayBuffer: async () => f.bytes() };
    });
    return asked;
  }
  const load = async () => { releaseLevel(id); await loadLevel(id); expect(isReady(id)).toBe(true); expect(globalThis.__levelAhead ?? null).toBe(null); };
  afterEach(async () => { vi.unstubAllGlobals(); delete globalThis.__levelAhead; await loadLevelsForNode(); });

  it('takes them once, and the next load fetches again', async () => {
    const f = await served(), asked = server(f);
    setLevelSource(null);
    globalThis.__levelAhead = { id, dir: dir(), manifest: Promise.resolve(f.text), data: Promise.resolve(f.bytes()) };
    await load();
    expect(asked).toEqual([]);
    await load();
    expect(asked).toEqual(['manifest.json', 'data.bin']);
  }, 60000);

  it('falls back to the normal fetch when they failed', async () => {
    const f = await served(), asked = server(f);
    setLevelSource(null);
    const failed = () => { const p = Promise.reject(new Error('404')); p.catch(() => {}); return p; };
    globalThis.__levelAhead = { id, dir: dir(), manifest: failed(), data: failed() };
    await load();
    expect(asked).toEqual(['manifest.json', 'data.bin']);
  }, 60000);

  it('leaves another level\'s (or an older bake\'s) alone, and drops them', async () => {
    const f = await served();
    for (const other of [{ id: 'neuron', dir: LEVELS.levels.neuron.dir }, { id, dir: `${id}.0000000000` }]) {
      const asked = server(f);
      setLevelSource(null);
      const never = new Promise(() => {});
      globalThis.__levelAhead = { ...other, manifest: never, data: never };
      await load();
      expect(asked).toEqual(['manifest.json', 'data.bin']);
    }
  }, 60000);

  // (last: the loader keeps the made-up worker)
  it('hands the bytes to the decode worker without a copy', async () => {
    const f = await served(), sent = [];
    server(f);
    setLevelSource(null);
    vi.stubGlobal('Worker', class {
      postMessage(message, transfer) {
        sent.push({ message, transfer });
        queueMicrotask(() => this.onmessage({ data: { reqId: message.reqId, error: 'made-up worker' } }));
      }
      terminate() {}
    });
    const bytes = f.bytes();
    globalThis.__levelAhead = { id, dir: dir(), manifest: Promise.resolve(f.text), data: Promise.resolve(bytes) };
    releaseLevel(id);
    await expect(loadLevel(id)).rejects.toThrow('made-up worker');
    expect(sent[0].message.bytes).toBe(bytes);
    expect(sent[0].message.url).toBeUndefined();
    expect(sent[0].transfer).toEqual([bytes]);
  }, 60000);
});

// the picking trees' worker (step perf-14): what it is asked for, and what the page does when it fails or says nothing
describe('picking trees off the page', () => {
  const id = 'hippocampus';
  let worker = null;
  const asked = [];
  class FakeWorker {
    constructor(url) { this.url = String(url); worker = this; }
    postMessage(message, transfer) { asked.push({ message, transfer }); }
    terminate() {}
  }
  const meshes = () => {
    const out = [];
    registry.get(id).build({ THREE, rng: createRng(id), kit, layer: null }).root.traverse(m => { if (m.isMesh && (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 >= MIN_TRIS) out.push(m); });
    return out;
  };
  const load = async () => { releaseLevel(id); await loadLevel(id); };
  beforeAll(async () => { installFastRaycast(); await loadLevelsForNode(); vi.stubGlobal('Worker', FakeWorker); }, 600000);
  afterAll(async () => { vi.unstubAllGlobals(); releaseLevel(id); await loadLevel(id); }, 600000);
  afterEach(() => vi.useRealTimers());

  it('is asked once a load, for the meshes of 256 triangles or more (here without a decode worker, so the message copies)', async () => {
    await load();
    expect(worker.url).toMatch(/treeWorker\.js/);
    expect(asked.length).toBe(1);
    const { message, transfer } = asked[0];
    expect(transfer).toEqual([]);
    expect(message.meshes.length).toBeGreaterThan(20);
    for (const m of message.meshes) expect((m.index ? m.index.length : m.position.length / 3) / 3).toBeGreaterThanOrEqual(MIN_TRIS);
    // while they are on their way nothing is made ahead of a ray
    const list = meshes();
    expect(list.length).toBeGreaterThan(20);
    for (const m of list) { expect(prepareRaycast(m)).toBe(false); expect(m.geometry.boundsTree).toBeUndefined(); }
  }, 60000);

  it('one that says nothing is not waited for after a time: the page makes the trees', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await load();
    const [m] = meshes();
    expect(prepareRaycast(m)).toBe(false);
    vi.advanceTimersByTime(20000);
    expect(prepareRaycast(m)).toBe(true);
    expect(m.geometry.boundsTree).toBeDefined();
  }, 60000);

  it('takes the arrays the decode worker copied and hands them on, keeping its own', async () => {
    const f = await levelFiles(id), manifest = JSON.parse(f.manifestText);
    const decoded = await decodeData(manifest, f.data, { decoder: MeshoptDecoder, inflate: b => new Uint8Array(inflateRawSync(b)), webp: decodeWebp });
    // the decode worker, as decodeWorker.js answers; the tree worker keeps what it is sent
    const sent = [];
    class BothWorkers {
      constructor(url) { this.url = String(url); }
      postMessage(message, transfer) {
        if (!/decodeWorker/.test(this.url)) { sent.push({ message: structuredClone(message, { transfer }), transfer }); return; }
        const copies = Object.fromEntries(message.copy.map(n => [n, decoded[n].slice()]));
        queueMicrotask(() => this.onmessage({ data: { reqId: message.reqId, buffers: decoded, copies } }));
      }
      terminate() {}
    }
    vi.resetModules();   // a loader that has made no worker yet
    const registry2 = await import('../registry.js');
    await import('../places/index.js');
    const loader = await import('./loader.js');
    vi.stubGlobal('Worker', BothWorkers);
    vi.stubGlobal('self', { location: { href: 'http://localhost/' } });
    vi.stubGlobal('fetch', async () => ({ ok: true, text: async () => f.manifestText, arrayBuffer: async () => new Uint8Array(f.data).buffer }));
    await loader.loadLevel(id);
    expect(registry2.get(id).build).toBeDefined();
    expect(sent.length).toBe(1);
    const { message, transfer } = sent[0];
    expect(transfer.length).toBeGreaterThan(20);
    expect(transfer.every(b => b.byteLength === 0)).toBe(true);   // handed on, not copied again
    for (const b of Object.values(decoded)) expect(transfer).not.toContain(b.buffer);
    for (const m of message.meshes) expect(m.position.length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
    vi.stubGlobal('Worker', FakeWorker);
  }, 60000);

  // (last: the loader does not ask a failed worker again)
  it('one that fails: the page makes the trees itself, and no more is asked', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await load();
    const [m] = meshes(), before = asked.length;
    expect(prepareRaycast(m)).toBe(false);
    worker.onerror({ message: 'no such script' });
    expect(warn).toHaveBeenCalled();
    expect(prepareRaycast(m)).toBe(true);
    await load();
    expect(asked.length).toBe(before);
    expect(prepareRaycast(meshes()[0])).toBe(true);
    warn.mockRestore();
  }, 60000);
});
