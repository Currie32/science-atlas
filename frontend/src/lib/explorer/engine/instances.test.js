// Loading ahead (step perf-13): the order of the neighbours' downloads and builds, a move in the middle, a load that fails, a browser that
// asks to save data, and the picking trees made one an idle moment. No WebGL; the loader and the idle moments are stand-ins.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import * as registry from '../registry.js';
import { createInstances } from './instances.js';
import { createTransitions } from './transitions.js';

const L = vi.hoisted(() => ({ ready: new Set(), pending: new Map(), log: [] }));
vi.mock('../levels/loader.js', () => ({
  isReady: id => L.ready.has(id),
  loadLevel: id => {
    if (L.ready.has(id)) return Promise.resolve();
    if (!L.pending.has(id)) { L.log.push(`load ${id}`); const p = {}; p.promise = new Promise((a, b) => { p.res = a; p.rej = b; }); L.pending.set(id, p); }
    return L.pending.get(id).promise;
  },
  releaseLevel: id => { L.ready.delete(id); L.log.push(`release ${id}`); },
}));
const arrive = id => { const p = L.pending.get(id); L.pending.delete(id); L.ready.add(id); L.log.push(`arrive ${id}`); p.res(); };
const fail = id => { const p = L.pending.get(id); L.pending.delete(id); p.rej(new Error('no network')); };

let moments = [], auto = true;   // the idle moments asked for; run at once, or one at a time by step()
const engines = [];
beforeEach(() => {
  L.ready.clear(); L.pending.clear(); L.log.length = 0; moments = []; auto = true;
  registry.reset();
  vi.stubGlobal('requestIdleCallback', fn => (auto ? setTimeout(fn, 0) : moments.push(fn)));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { for (const c of engines.splice(0)) c.disposed = true; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async done => { for (let k = 0; k < 600 && !done(); k++) await sleep(5); expect(done(), L.log.join(', ')).toBe(true); };
const settle = () => sleep(60);
const step = async () => { await until(() => moments.length > 0); moments.shift()(); await sleep(10); };

// up -- top -- { small, big (looks ten times as large in the default view), other }; `meshes` picking meshes in each level
const meshesOf = new Map();
function world({ meshes = 1, sizes = { small: 0.1, big: 1, other: 0.1 } } = {}) {
  meshesOf.clear();
  const place = (id, parent, radius = 0.1) => registry.register({
    id, parent, pkg: {}, camera: { pos: [0, 0, 10], target: [0, 0, 0] }, anchor: { at: [0, 0, 0], radius },
    build: () => {
      L.log.push(`build ${id}`);
      const root = new THREE.Group(), list = Array.from({ length: meshes }, () => new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), new THREE.MeshBasicMaterial()));
      root.add(...list); meshesOf.set(id, list);
      return { root, parts: [{ id: 'part', objects: list }] };
    },
  });
  place('up', null); place('top', 'up');
  for (const [id, r] of Object.entries(sizes)) place(id, 'top', r);
}
function engine(at = 'top') {
  const renderer = { getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {}, initTexture() {} };
  const c = { renderer, camera: {}, current: { id: at }, cache: new Map(), lookById: new Map(), lookChosen: new Set(), ask: 1, loading: null, tr: null, emit() {}, invalidate() {}, warmTarget: () => null };
  createInstances(c);
  engines.push(c);
  return c;
}
const trees = id => (meshesOf.get(id) || []).filter(m => m.geometry.boundsTree).length;
const events = () => L.log.filter(x => !x.startsWith('release'));

describe('loading ahead', () => {
  it('downloads one at a time, the child that looks largest first and the parent last; the next download does not wait for the build', async () => {
    world(); L.ready.add('top');
    const c = engine();
    auto = false;
    c.prefetch();
    await step();   // the moment before the first download
    await until(() => L.pending.size === 1);
    expect(events()).toEqual(['load big']);
    arrive('big');
    await until(() => L.pending.has('small'));
    expect(events()).toEqual(['load big', 'arrive big', 'load small']);   // nothing is built yet
    auto = true; moments.forEach(fn => fn()); moments = [];
    for (const n of ['small', 'other', 'up']) { await until(() => L.pending.has(n)); expect(L.pending.size).toBe(1); arrive(n); }
    await until(() => events().includes('build up'));
    expect(events().filter(x => x.startsWith('load '))).toEqual(['load big', 'load small', 'load other', 'load up']);
    expect(events().filter(x => x.startsWith('build '))).toEqual(['build big', 'build small', 'build other', 'build up']);
  });
  it('keeps the registry order when no child is clearly the nearest', async () => {
    world({ sizes: { small: 0.1, big: 0.15, other: 0.1 } }); L.ready.add('top');
    engine().prefetch();
    for (const n of ['small', 'big', 'other', 'up']) { await until(() => L.pending.has(n)); arrive(n); }
    expect(events().filter(x => x.startsWith('load '))).toEqual(['load small', 'load big', 'load other', 'load up']);
  });
  it('finishes one level (with its trees) before it builds the next', async () => {
    world({ meshes: 3 }); for (const n of ['top', 'big', 'small', 'other', 'up']) L.ready.add(n);
    const c = engine();
    c.prefetch();
    await until(() => events().includes('build small'));
    expect(trees('big')).toBe(3);
  });
  it('drops what is no longer a neighbour after a move made meanwhile, and keeps what is', async () => {
    world(); L.ready.add('top');
    const c = engine();
    c.prefetch();
    await until(() => L.pending.has('big'));
    c.current = { id: 'up' };   // the reader went up: 'top' is the only neighbour of 'up'
    L.ready.add('up');
    c.prefetch();
    arrive('big');
    await until(() => L.log.includes('release big'));
    await settle();
    expect(events().filter(x => x.startsWith('load ') || x.startsWith('build '))).toEqual(['load big', 'build top']);   // 'top' is the only neighbour now
  });
  it('loads a neighbour the reader moves to at once, not after its turn', async () => {
    world(); L.ready.add('top');
    const c = engine();
    let resumed = 0;
    c.prefetch();
    await until(() => L.pending.has('big'));
    expect(c.whenReady('other', () => { resumed++; })).toBe(false);
    expect(L.log).toContain('load other');
    expect(c.loading).toBe('other');
    arrive('big');
    await settle();
    expect(L.log).not.toContain('load small');   // the level asked for has the line first
    arrive('other');
    await until(() => resumed === 1 && L.pending.has('small'));
    expect(c.loading).toBe(null);
  });
  it('goes on with the next after a load that fails', async () => {
    world(); L.ready.add('top');
    engine().prefetch();
    await until(() => L.pending.has('big'));
    fail('big');
    await until(() => L.pending.has('small'));
    arrive('small');
    await until(() => L.log.includes('build small'));
    expect(L.log).not.toContain('build big');
  });
  it('downloads nothing ahead when the browser asks to save data, read at each entry; a level already there still gets its trees', async () => {
    world(); L.ready.add('top'); L.ready.add('up');
    const net = { saveData: true };
    vi.stubGlobal('navigator', { connection: net });
    const c = engine();
    c.getInstance('top');
    c.prefetch();
    await until(() => trees('top') === 1 && trees('up') === 1);
    expect(L.log.filter(x => x.startsWith('load '))).toEqual([]);
    net.saveData = false;
    c.prefetch();
    await until(() => L.pending.has('big'));
  });
  it('waits while the reader is at it or a move is under way, and before the first frames are drawn', async () => {
    world(); for (const n of ['top', 'big']) L.ready.add(n);
    const c = engine();
    let drawn = false, moving = true;
    c.drawn = () => drawn; c.readerBusy = () => moving;
    c.getInstance('top');
    c.prefetch();
    await sleep(250);
    expect(trees('top')).toBe(0);
    drawn = true; await sleep(250);
    expect(trees('top')).toBe(0);
    moving = false; c.tr = {}; await sleep(250);
    expect(trees('top')).toBe(0);
    expect(L.log).not.toContain('build big');
    c.tr = null;
    await until(() => trees('top') === 1 && L.log.includes('build big'));
  });
});

describe('picking trees ahead', () => {
  it('are made one an idle moment, pause while the reader moves and go on after', async () => {
    world({ meshes: 4, sizes: {} }); registry.get('top').parent = null; L.ready.add('top');
    const c = engine();
    let moving = false;
    c.readerBusy = () => moving;
    c.getInstance('top');
    auto = false;
    c.prefetch();
    expect(trees('top')).toBe(0);
    await step(); expect(trees('top')).toBe(1);
    await step(); expect(trees('top')).toBe(2);
    moving = true;
    await step(); expect(trees('top')).toBe(2);   // the moment came while the reader is at it
    await sleep(250);
    expect(moments.length).toBe(0);
    moving = false;
    await step(); expect(trees('top')).toBe(3);
    await step(); expect(trees('top')).toBe(4);
  });
  it('stop with a move to another level, and when the level is disposed', async () => {
    world({ meshes: 4, sizes: {} }); registry.get('top').parent = null; L.ready.add('top'); L.ready.add('up');
    const c = engine();
    const inst = c.getInstance('top');
    auto = false;
    c.prefetch();
    await step(); expect(trees('top')).toBe(1);
    c.disposeInstance(inst);
    await step(); expect(trees('top')).toBe(1);
    await sleep(150);
    expect(moments.length).toBe(0);
    c.getInstance('top');   // built anew: its trees are made again
    c.prefetch();
    await step(); expect(trees('top')).toBe(1);
    c.current = { id: 'up' };
    c.getInstance('up');
    c.prefetch();   // the old row ends; the new one is for 'up'
    moments.splice(0).forEach(fn => fn());
    await sleep(20);
    expect(trees('top')).toBe(1);
  });
});

// warmUp compiles the variant the cross-fade needs against a tiny target of the same kind, not the full-size ones (step mob-3)
describe('warmUp', () => {
  it('compiles for a tiny target of the same type, samples and depth, and for the screen; no full-size target is made', () => {
    let target = 'screen';
    const compiled = [];
    const renderer = { getRenderTarget: () => null, setRenderTarget: t => { target = t; }, compileAsync: vi.fn(async () => { compiled.push(target); }), getPixelRatio: () => 2 };
    const c = { renderer, camera: {}, camera2: {}, controls: {}, tip: {}, size: { w: 412, h: 915 }, rtA: null, rtB: null, invalidate() {} };
    createTransitions(c);
    createInstances(c);
    const inst = { scene: {} };
    c.warmUp(inst);
    c.warmUp(inst);   // once
    expect(compiled.length).toBe(2);
    const warm = compiled[0];
    expect(warm).toBeInstanceOf(THREE.WebGLRenderTarget);
    expect(warm.width).toBeLessThanOrEqual(8); expect(warm.height).toBeLessThanOrEqual(8);
    expect(warm.samples).toBe(4);
    expect(warm.texture.type).toBe(THREE.HalfFloatType);
    expect(warm.depthBuffer).toBe(true);
    expect(compiled[1]).toBeNull();   // the screen
    expect(c.rtA).toBeNull(); expect(c.rtB).toBeNull();
    c.ensureRT();
    expect(c.rtA.samples).toBe(warm.samples);
    expect(c.rtA.texture.type).toBe(warm.texture.type);
    expect(c.rtA.depthBuffer).toBe(warm.depthBuffer);
    let freed = 0;
    warm.addEventListener('dispose', () => freed++);
    c.disposeTransitions();
    expect(freed).toBe(1);
  });
  it('gives up after 4 s when the driver never reports, so what waits on it goes on', async () => {
    vi.useFakeTimers();
    const renderer = { getRenderTarget: () => null, setRenderTarget() {}, compileAsync: () => new Promise(() => {}) };
    const c = { renderer, camera: {}, warmTarget: () => null, invalidate() {} };
    createInstances(c);
    const inst = { scene: {} };
    c.warmUp(inst);
    let went = false;
    inst.warm.then(() => { went = true; });
    await vi.advanceTimersByTimeAsync(3999);
    expect(went).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(went).toBe(true);
    expect(inst.ready).toBe(true);
    vi.useRealTimers();
  });
});

describe('a place that asks for a frame (step mob-6)', () => {
  it('hands build a redraw that asks the engine for a frame, and does nothing once the engine is gone', () => {
    let redraw = null;
    registry.register({ id: 'asker', parent: 'top', anchor: { at: [0, 0, 0] }, build: ctx => { redraw = ctx.redraw; return { root: new THREE.Group(), parts: [] }; } });
    let frames = 0;
    const c = { current: { id: 'asker' }, cache: new Map(), lookById: new Map(), invalidate: () => { frames++; } };
    createInstances(c);
    c.getInstance('asker');
    expect(typeof redraw).toBe('function');
    redraw(); expect(frames).toBe(1);
    c.disposed = true; redraw(); expect(frames).toBe(1);
  });
});
