// Loads packaged levels on demand (browser, and Node for the tests). loadLevel(id): fetch manifest.json (or take what index.html
// asked for ahead), check it against levels.json, decode data.bin in a Web Worker (in-process without Worker), import the level's runtime module (a chunk of
// its own), and give the registered place its build(). A code level (no `pkg`) is always ready. The picking trees of the package's
// meshes are then made in a second worker (treeWorker.js).
// Spec: SPEC.md "Level packages".
import * as THREE from 'three';
import * as registry from '../registry.js';
import LEVELS from './levels.json';
import { parseManifest, checkManifest, decodeData } from './format.js';
import { MIN_TRIS, shareTree } from '../kit/raycast.js';

const runtimes = import.meta.glob('./*/runtime.js');
const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';
const levelUrl = (dir, file) => `${BASE}explorer/levels/${dir}/${file}`;

const loading = new Map();   // id -> promise of the load in progress
const packages = new Map();  // id -> decoded package (kept while the level is built or about to be)
const timings = {};          // id -> { fetch, decode, build } in ms (dev checks)
let source = null;           // Node: { manifest(id) -> text, data(id) -> Uint8Array, inflate, decoder, webp } instead of fetch + worker

export const setLevelSource = s => { source = s; };
// (place, runtime) -> void, called once per load while the level's file is still on its way: engine/stage.js compiles the shaders then
let shaderWarmer = null;
export const setShaderWarmer = fn => { shaderWarmer = fn; };
export const isReady = id => { const p = registry.get(id); return !!p && typeof p.build === 'function'; };
export const isLoaded = id => packages.has(id);

async function fetchOk(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

// ---------- asked for ahead ----------
// The head script of index.html (scripts/level-ahead-plugin.mjs) asks for the files of the level the link names beside the page's
// script and leaves the promises on window.__levelAhead. They are taken once, by the first load: of that level, or of another one,
// which drops them (the bytes must not stay in memory).
function takeAhead(id, dir) {
  const a = globalThis.__levelAhead;
  if (!a) return null;
  globalThis.__levelAhead = null;
  return a.id === id && a.dir === dir ? a : null;
}
// -> the bytes asked for ahead, or null (none, or that fetch failed: the normal one then says what is wrong)
const aheadBytes = (ahead, manifest) => (ahead && manifest.data.file === 'data.bin' ? ahead.data.catch(() => null) : Promise.resolve(null));

// ---------- decoding: the worker (one shared) or, without Worker, here ----------
// -> { buffers, copies } (copies: of the buffers named in `copy`, made by the worker; none when it is decoded here)
let worker = null, nextReq = 0;
const waiting = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./decodeWorker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => {
    const w = waiting.get(e.data.reqId);
    if (!w) return;
    waiting.delete(e.data.reqId);
    if (e.data.error) w.reject(new Error(e.data.error)); else w.resolve(e.data);
  };
  worker.onerror = e => {
    const err = new Error(`level decoder failed: ${e.message || 'worker error'}`);
    for (const w of waiting.values()) w.reject(err);
    waiting.clear(); worker.terminate(); worker = null;
  };
  return worker;
}
function decode(id, entry, manifest, ahead, copy) {
  if (!source && typeof Worker !== 'undefined') {
    return aheadBytes(ahead, manifest).then(bytes => new Promise((resolve, reject) => {
      const reqId = ++nextReq;
      waiting.set(reqId, { resolve, reject });
      // bytes already here go to the worker without a copy; else it fetches them itself
      if (bytes) getWorker().postMessage({ reqId, bytes, manifest, copy }, [bytes]);
      else getWorker().postMessage({ reqId, url: new URL(levelUrl(entry.dir, manifest.data.file), self.location.href).href, manifest, copy });
    }));
  }
  return (async () => {
    const got = source ? null : await aheadBytes(ahead, manifest);
    const bytes = source ? await source.data(id) : new Uint8Array(got || await (await fetchOk(levelUrl(entry.dir, manifest.data.file))).arrayBuffer());
    const decoder = source && source.decoder ? source.decoder : (await import('three/examples/jsm/libs/meshopt_decoder.module.js')).MeshoptDecoder;   // only when there is no Worker
    const webp = source && source.webp ? source.webp : (...a) => import('./webpDecode.js').then(m => m.decodeWebp(...a));
    return { buffers: await decodeData(manifest, bytes, { decoder, webp, ...(source ? { inflate: source.inflate } : {}) }) };
  })();
}

// ---------- picking trees, off the page (treeWorker.js, step perf-14) ----------
// Asked for as soon as a level's buffers are decoded, for its package meshes of MIN_TRIS triangles or more. Each gets a slot
// (kit/raycast.js) that every build of the mesh shares. The level does not wait for them. Without Worker, or once the worker has
// failed, there are no slots and the page makes its trees itself.
const TREE_WAIT_MS = 15000;   // a worker silent this long is not waited for any more (a tree that still comes is taken)
let treeWorker = null, treeFailed = false, nextJob = 0;
const jobs = new Map();   // job -> { slots: Map(key -> slot), timer }
const stopWaiting = job => { clearTimeout(job.timer); for (const s of job.slots.values()) s.coming = false; };
function treesFailed(why) {
  console.warn(`picking trees are made in the page: ${why}`);
  treeFailed = true;
  for (const job of jobs.values()) stopWaiting(job);
  jobs.clear(); treeWorker?.terminate(); treeWorker = null;
}
function getTreeWorker() {
  if (treeWorker) return treeWorker;
  treeWorker = new Worker(new URL('./treeWorker.js', import.meta.url), { type: 'module' });
  treeWorker.onmessage = ({ data }) => {
    const job = jobs.get(data.job);
    if (!job) return;
    if (data.done) { stopWaiting(job); jobs.delete(data.job); return; }
    const s = job.slots.get(data.name);
    if (!s) return;
    if (data.roots && !s.tree) s.tree = { roots: data.roots, indirect: data.indirect };
    s.coming = false;
  };
  treeWorker.onerror = e => treesFailed(e.message || 'worker error');
  treeWorker.onmessageerror = () => treesFailed('an answer could not be read');
  return treeWorker;
}
// The package meshes whose trees are asked for, known from the manifest alone -> Map(key -> { position, index, names }) (buffer names;
// meshes on the same buffers are one)
function treeMeshes(manifest) {
  const buffer = new Map(manifest.buffers.map(b => [b.name, b])), out = new Map();
  for (const m of manifest.meshes) {
    const position = m.attributes.position, index = m.index || null;
    if (!position || buffer.get(position).itemSize !== 3) continue;
    if ((index ? buffer.get(index).count * buffer.get(index).itemSize : buffer.get(position).count) / 3 < MIN_TRIS) continue;
    const key = `${position} ${index || ''}`;
    if (!out.has(key)) out.set(key, { position, index, names: [] });
    out.get(key).names.push(m.name);
  }
  return out;
}
const treeBuffers = meshes => [...new Set([...meshes.values()].flatMap(m => (m.index ? [m.position, m.index] : [m.position])))];
// -> Map(mesh name -> slot). `copies`: the arrays the decode worker copied for this; they are handed on. Without them the message
// makes the copies itself.
function askTrees(meshes, buffers, copies) {
  const byName = new Map();
  if (typeof Worker === 'undefined' || treeFailed || !meshes.size) return byName;
  const slots = new Map();
  for (const [key, m] of meshes) {
    const slot = { position: buffers[m.position], index: m.index ? buffers[m.index] : null, coming: true, tree: null };
    slots.set(key, slot);
    for (const name of m.names) byName.set(name, slot);
  }
  const id = ++nextJob, job = { slots, timer: null };
  const from = copies || buffers;
  try {
    // the worker gets copies of the arrays, the page keeps its own
    getTreeWorker().postMessage({ job: id, meshes: [...meshes].map(([name, m]) => ({ name, position: from[m.position], index: m.index ? from[m.index] : null })) },
      copies ? Object.values(copies).map(a => a.buffer) : []);
  } catch (err) { stopWaiting(job); treesFailed(err.message); return byName; }
  jobs.set(id, job);
  job.timer = setTimeout(() => stopWaiting(job), TREE_WAIT_MS);
  return byName;
}

// ---------- the object the runtime builds from ----------
function makePackage(manifest, buffers, trees) {
  const meshes = new Map(manifest.meshes.map(m => [m.name, m])), textures = new Map(manifest.textures.map(t => [t.name, t]));
  const itemSize = new Map(manifest.buffers.map(b => [b.name, b.itemSize]));
  const get = (map, what, name) => { const r = map.get(name); if (!r) throw new Error(`level ${manifest.id}: no ${what} "${name}"`); return r; };
  return {
    manifest, buffers,
    // a new BufferGeometry on the shared typed arrays (no copies); its picking tree is on its way or there (askTrees)
    geometry(name) {
      const rec = get(meshes, 'mesh', name), g = new THREE.BufferGeometry();
      for (const [attr, buf] of Object.entries(rec.attributes)) g.setAttribute(attr, new THREE.BufferAttribute(buffers[buf], itemSize.get(buf)));
      if (rec.index) g.setIndex(new THREE.BufferAttribute(buffers[rec.index], 1));
      if (trees.has(name)) shareTree(g, trees.get(name));
      return g;
    },
    texture(name) { const t = get(textures, 'texture', name); return { data: buffers[t.buffer], width: t.width, height: t.height }; },
    array(name) { if (!(name in manifest.arrays)) throw new Error(`level ${manifest.id}: no array "${name}"`); return buffers[manifest.arrays[name]]; },
  };
}

// ---------- loading ----------
async function load(place) {
  const id = place.id, entry = LEVELS.levels[id];
  if (!entry) throw new Error(`level ${id} is not in levels.json (run npm run bake:levels)`);
  const t = timings[id] = { fetch: 0, decode: 0, build: 0 };
  const t0 = performance.now();
  const ahead = source ? null : takeAhead(id, entry.dir);
  if (ahead && typeof Worker !== 'undefined') getWorker();   // its script loads while the files arrive
  const early = ahead ? await ahead.manifest.catch(() => null) : null;
  const text = source ? await source.manifest(id) : early ?? await (await fetchOk(levelUrl(entry.dir, 'manifest.json'))).text();
  const manifest = checkManifest(parseManifest(text), { id, hash: entry.hash });
  t.fetch = performance.now() - t0;
  const loadRuntime = runtimes[`./${id}/runtime.js`];
  if (!loadRuntime) throw new Error(`level ${id} has no runtime module (levels/${id}/runtime.js)`);
  const t1 = performance.now();
  const meshes = typeof Worker === 'undefined' || treeFailed ? new Map() : treeMeshes(manifest);
  const runtimeAsked = loadRuntime();   // the runtime chunk downloads while the data decodes
  // (a timer: the file's bytes, if they are here already, are handed to the worker first)
  if (shaderWarmer) runtimeAsked.then(r => setTimeout(() => { if (!packages.has(id)) shaderWarmer(place, r, manifest); }, 0), () => {});
  const [{ buffers, copies }, runtime] = await Promise.all([decode(id, entry, manifest, ahead, treeBuffers(meshes)), runtimeAsked]);
  t.decode = performance.now() - t1;
  const pkg = makePackage(manifest, buffers, askTrees(meshes, buffers, copies));
  packages.set(id, pkg);
  place.build = ctx => {
    const b0 = performance.now();
    const built = runtime.build(ctx, pkg, place);
    t.build = performance.now() - b0;
    return built;
  };
}

// -> Promise; resolves when the place can build(). Concurrent calls share one load. Rejects with a clear Error.
export function loadLevel(id) {
  const place = registry.get(id);
  if (!place) return Promise.reject(new Error(`there is no level "${id}"`));
  if (isReady(id)) return Promise.resolve(place);
  if (!place.pkg) return Promise.reject(new Error(`level ${id} has neither a build function nor a package`));
  if (loading.has(id)) return loading.get(id);
  const p = load(place).then(() => place);
  const clear = () => { loading.delete(id); };
  p.then(clear, () => { clear(); packages.delete(id); });
  loading.set(id, p);
  return p;
}

// forget the decoded data of a packaged level and unset its build(); a later loadLevel fetches it again
export function releaseLevel(id) {
  const place = registry.get(id);
  if (!place || !place.pkg) return;
  delete place.build;
  packages.delete(id);
}

// dev checks: window.__levels.timings.hippocampus = { fetch, decode, build } in ms
if (typeof window !== 'undefined' && import.meta.env && import.meta.env.DEV) {
  window.__levels = { get loaded() { return [...packages.keys()]; }, timings };
}
