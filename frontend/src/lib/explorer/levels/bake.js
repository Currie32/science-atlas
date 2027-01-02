// Level packages, the Node half: runs a level's generator (levels/<id>/bake.js), joins its parts with the knowledge graph,
// encodes the scene into manifest.json + data.bin, and keeps levels.json (the index) up to date. Never imported by the
// browser (it uses Node modules and the meshopt encoder). Spec: SPEC.md "Level packages". Run: npm run bake:levels.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { simd } from 'wasm-feature-detect';
import encodeWebpImage, { init as initWebpEncoder } from '@jsquash/webp/encode.js';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { FORMAT, typeName, decodeData } from './format.js';
import { sweptCounts, sweptIndexType } from './sweep.js';
import { branchCounts, branchIndexType } from './branchSweep.js';
import { positionGrids, encodeGrid } from './grid.js';
import { sourceRefs } from './refs.js';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../');
export const PUBLIC_LEVELS = join(FRONTEND, 'public/explorer/levels');
export const INDEX_PATH = join(FRONTEND, 'src/lib/explorer/levels/levels.json');
// input hashes live next to the packages (git-ignored with them), not in levels.json: a changed input that gives the same package
// must not change a committed file. Missing or unreadable means "unknown", and the level is baked again.
export const HASH_CACHE_PATH = join(PUBLIC_LEVELS, '.input-hashes.json');

const generators = import.meta.glob('./*/bake.js');
const partFiles = import.meta.glob('../../../knowledge/parts/*.json', { eager: true, import: 'default' });
export const levelIds = () => Object.keys(generators).map(k => k.split('/')[1]).sort();
// A system of a place (levels/<place>/systems/<name>/bake.js): a package of its own, loaded only when the reader turns it on. Its id is
// <place>-<name> (not a dot: writeLevel removes the folders that start with "<id>.").
const systemGenerators = import.meta.glob('./*/systems/*/bake.js');
export const systemKeys = () => Object.keys(systemGenerators)
  .map(k => { const [, place, , name] = k.split('/'); return { id: `${place}-${name}`, place, name }; })
  .sort((a, b) => (a.id < b.id ? -1 : 1));
const systemFile = (place, name) => join(FRONTEND, 'src/lib/explorer/levels', place, 'systems', name, 'bake.js');

// ---------- encoding ----------
const bytesOf = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const BITS = { exp: 16, oct: 13, color: 12 };

function filterImage(src, width, height) {   // the PNG "Sub" filter: each byte minus the same channel one pixel to the left
  const out = new Uint8Array(src.length), row = width * 4;
  for (let y = 0; y < height; y++) { const o = y * row; for (let i = 0; i < row; i++) out[o + i] = i < 4 ? src[o + i] : (src[o + i] - src[o + i - 4]) & 255; }
  return out;
}
const encExp = (a, itemSize) => { const n = a.length / itemSize, stride = itemSize * 4; return MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterExp(bytesOf(a), n, stride, BITS.exp, 'Separate'), n, stride); };
function encOct(a) {
  const n = a.length / 3, p = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 4] = a[i * 3]; p[i * 4 + 1] = a[i * 3 + 1]; p[i * 4 + 2] = a[i * 3 + 2]; }
  return MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterOct(bytesOf(p), n, 8, BITS.oct), n, 8);
}
function encColor(a, itemSize) {
  let scale = 1;
  for (let i = 0; i < a.length; i++) if (a[i] > scale) scale = a[i];   // the filter stores 0..1: bigger values (a colour of 1.05) are divided and multiplied back
  const n = a.length / itemSize, p = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { for (let c = 0; c < itemSize; c++) p[i * 4 + c] = Math.min(1, Math.max(0, a[i * itemSize + c] / scale)); if (itemSize === 3) p[i * 4 + 3] = 1; }
  return { bytes: MeshoptEncoder.encodeVertexBuffer(MeshoptEncoder.encodeFilterColor(bytesOf(p), n, 8, BITS.color), n, 8), scale };
}

// lossy WebP for a texture (@jsquash/webp, Apache-2.0; libwebp is BSD). Alpha is exact, and the colour under alpha 0 is kept
// (`exact`), because linear filtering at the section edge reads it. Same input, same bytes.
let webpReady = null;
async function encodeWebp(t) {
  if (!webpReady) {
    const dir = createRequire(import.meta.url).resolve('@jsquash/webp/package.json').replace(/package\.json$/, '');
    webpReady = (async () => initWebpEncoder(await WebAssembly.compile(readFileSync(`${dir}codec/enc/${(await simd()) ? 'webp_enc_simd' : 'webp_enc'}.wasm`))))();
  }
  await webpReady;
  const px = new Uint8ClampedArray(t.data.buffer, t.data.byteOffset, t.data.byteLength);
  return new Uint8Array(await encodeWebpImage({ data: px, width: t.width, height: t.height }, { quality: t.quality ?? 90, method: 6, alpha_quality: 100, use_sharp_yuv: 1, exact: 1 }));
}

// meshes: [{ name, position, normal?, color?, uv?, index?, userData? }]  (typed arrays)
// A mesh may instead be tubes made by the decoder: { name, tube: { line: <array name>, points, radius, sides }, userData? }.
// Or branch tubes made by the decoder: { name, branches: { line, radius: <array names>, counts: <key of extra>, pieces }, attrs:
// the values of 'aR', 'aShade', 'aFade' the decoder makes too (each as the array "<name>.<attr>"), userData? } (branchSweep.js).
// textures: [{ name, width, height, data, codec?: 'image' | 'webp', quality? }] (RGBA8; 'image' is lossless)   arrays: [{ name, data, itemSize,
// grid? }] (Float32; `grid`: the numbers on one grid of step 2^grid, for points, itemSize 3, as the mesh positions are; a Uint8Array is
// sent as it is, for bits)
// parts: the joined parts (see joinParts)   extra: small level-specific JSON for the runtime
export async function encodePackage({ id, meshes = [], textures = [], arrays = [], parts = [], extra = {} }) {
  await MeshoptEncoder.ready;
  const chunks = [], buffers = [];
  let pos = 0;
  const add = (name, codec, type, count, itemSize, bytes, more = {}) => {
    buffers.push({ name, codec, type, count, itemSize, offset: pos, length: bytes.length, ...more });
    const pad = (4 - (bytes.length % 4)) % 4;
    chunks.push(bytes, new Uint8Array(pad));
    pos += bytes.length + pad;
    return name;
  };
  const attr = (name, a, itemSize, kind) => {
    if (!(a instanceof Float32Array)) throw new Error(`${name}: attributes are Float32Array`);
    const count = a.length / itemSize;
    if (!Number.isInteger(count)) throw new Error(`${name}: length ${a.length} is not a multiple of ${itemSize}`);
    if (kind === 'oct') return add(name, 'attr-oct', 'float32', count, 3, encOct(a), { filter: 'OCTAHEDRAL', bits: BITS.oct });
    if (kind === 'color') { const { bytes, scale } = encColor(a, itemSize); return add(name, 'attr-color', 'float32', count, itemSize, bytes, { filter: 'COLOR', bits: BITS.color, ...(scale !== 1 ? { scale } : {}) }); }
    return add(name, 'attr-exp', 'float32', count, itemSize, encExp(a, itemSize), { filter: 'EXPONENTIAL', bits: BITS.exp });
  };
  const tubes = m => {
    const { line, points, radius, sides } = m.tube;
    const a = arrays.find(x => x.name === line);
    if (!a) throw new Error(`${m.name}: there is no array "${line}" for its centre lines`);
    const n = a.data.length / (points * 3);
    if (!Number.isInteger(n)) throw new Error(`${m.name}: "${line}" is not lines of ${points} points`);
    const { vertices, indices } = sweptCounts(n, points, sides);
    const put = (part, type, count, itemSize) => add(`${m.name}.${part}`, 'tube', type, count, itemSize, new Uint8Array(0), { from: `arr:${line}`, points, radius, sides, part });
    return { name: m.name, attributes: { position: put('position', 'float32', vertices, 3), normal: put('normal', 'float32', vertices, 3) }, index: put('index', sweptIndexType(vertices), indices, 1), ...(m.userData ? { userData: m.userData } : {}) };
  };
  const recipes = {}, swept = [];   // the recipes of the branch meshes, and the arrays the decoder makes with them
  const branchMesh = m => {
    const { line, radius, counts, pieces } = m.branches;
    for (const n of [line, radius]) if (!arrays.some(x => x.name === n)) throw new Error(`${m.name}: there is no array "${n}" for its branches`);
    if (!Array.isArray(extra[counts])) throw new Error(`${m.name}: extra.${counts} does not say how many points each branch has`);
    const { vertices, indices } = branchCounts(pieces);
    recipes[m.name] = { line: `arr:${line}`, radius: `arr:${radius}`, counts, pieces };
    const put = (name, part, type, count, itemSize) => add(name, 'branch', type, count, itemSize, new Uint8Array(0), { from: m.name, part });
    for (const a of m.attrs || []) swept.push([`${m.name}.${a}`, put(`arr:${m.name}.${a}`, a, 'float32', vertices, 1)]);
    return {
      name: m.name,
      attributes: { position: put(`${m.name}.position`, 'position', 'float32', vertices, 3), normal: put(`${m.name}.normal`, 'normal', 'float32', vertices, 3) },
      index: put(`${m.name}.index`, 'index', branchIndexType(vertices), indices, 1), ...(m.userData ? { userData: m.userData } : {}),
    };
  };
  const grids = positionGrids(meshes.filter(m => !m.tube && !m.branches));
  const position = m => {
    const name = `${m.name}.position`, a = m.position, grid = grids.get(m);
    if (!grid || !(a instanceof Float32Array) || a.length % 3) return attr(name, a, 3, 'exp');   // no index or no real triangles to judge it by
    return add(name, 'attr-exp', 'float32', a.length / 3, 3, encodeGrid(a, grid), { filter: 'EXPONENTIAL', grid: grid.exponent });
  };
  const meshList = meshes.map(m => {
    if (m.tube) return tubes(m);
    if (m.branches) return branchMesh(m);
    const attributes = { position: position(m) };
    if (m.normal) attributes.normal = attr(`${m.name}.normal`, m.normal, 3, 'oct');
    if (m.color) attributes.color = attr(`${m.name}.color`, m.color, 3, 'color');
    if (m.uv) attributes.uv = attr(`${m.name}.uv`, m.uv, 2, 'exp');
    const out = { name: m.name, attributes };
    if (m.index) {
      const t = typeName(m.index);
      if (t !== 'uint16' && t !== 'uint32') throw new Error(`${m.name}: indices are Uint16Array or Uint32Array`);
      out.index = add(`${m.name}.index`, 'index', t, m.index.length, 1, MeshoptEncoder.encodeIndexBuffer(bytesOf(m.index), m.index.length, m.index.BYTES_PER_ELEMENT));
    }
    if (m.userData) out.userData = m.userData;
    return out;
  });
  const textureList = [];
  for (const t of textures) {
    if (t.data.length !== t.width * t.height * 4) throw new Error(`texture ${t.name}: ${t.data.length} bytes is not ${t.width}x${t.height} RGBA`);
    const webp = t.codec === 'webp', n = t.width * t.height;
    const buffer = webp
      ? add(`tex:${t.name}`, 'webp', 'uint8', n, 4, await encodeWebp(t), { width: t.width, height: t.height, quality: t.quality ?? 90 })
      : add(`tex:${t.name}`, 'image', 'uint8', n, 4, filterImage(t.data, t.width, t.height), { width: t.width, height: t.height });
    textureList.push({ name: t.name, buffer, width: t.width, height: t.height });
  }
  const arrayMap = {};
  for (const a of arrays) {
    if (a.data instanceof Uint8Array) { arrayMap[a.name] = add(`arr:${a.name}`, 'raw', 'uint8', a.data.length / a.itemSize, a.itemSize, a.data); continue; }
    if (a.grid === undefined) { arrayMap[a.name] = attr(`arr:${a.name}`, a.data, a.itemSize, 'exp'); continue; }
    if (a.itemSize !== 3 || a.data.length % 3) throw new Error(`arr:${a.name}: only points (itemSize 3) go on a grid`);
    arrayMap[a.name] = add(`arr:${a.name}`, 'attr-exp', 'float32', a.data.length / 3, 3, encodeGrid(a.data, { exponent: a.grid, flat: [new Set(), new Set(), new Set()] }), { filter: 'EXPONENTIAL', grid: a.grid });
  }
  for (const [name, buffer] of swept) {
    if (name in arrayMap) throw new Error(`array "${name}" is both sent and made by the decoder`);
    arrayMap[name] = buffer;
  }

  const data = deflateRawSync(Buffer.concat(chunks), { level: 9 });
  const sha256 = createHash('sha256').update(data).digest('hex');
  const body = { data: { file: 'data.bin', bytes: data.length, sha256 }, buffers, meshes: meshList, textures: textureList, arrays: arrayMap, parts, extra, ...(Object.keys(recipes).length ? { branches: recipes } : {}) };
  const hash = createHash('sha256').update(JSON.stringify({ format: FORMAT, id, ...body })).update(data).digest('hex').slice(0, 10);
  const manifest = { format: FORMAT, id, hash, ...body };
  return { manifest, manifestText: JSON.stringify(manifest) + '\n', data, hash };
}

// ---------- the graph join ----------
// bindings: [{ id, objects, noFade? }] from the level's generator; graph: the part file { place, parts: [node] }.
// The name, text, body, sources and standard ids come from the node; it is an error for either side to lack the other.
// system: { place, name } for a system of a place; its part file says both ({ place, system, parts })
export function joinParts(id, bindings, graph, system = null) {
  const where = system ? `system ${id}` : `level ${id}`;
  if (!graph) throw new Error(`${where}: there is no part file src/knowledge/parts/${id}.json`);
  if (graph.place !== (system ? system.place : id)) throw new Error(`${where}: parts/${id}.json says place "${graph.place}"`);
  if (system && graph.system !== system.name) throw new Error(`${where}: parts/${id}.json says system "${graph.system}"`);
  const nodes = new Map();
  for (const n of graph.parts) { if (nodes.has(n.id)) throw new Error(`${where}: parts/${id}.json lists "${n.id}" twice`); nodes.set(n.id, n); }
  const seen = new Set();
  const out = bindings.map(b => {
    if (seen.has(b.id)) throw new Error(`${where}: the generator lists part "${b.id}" twice`);
    seen.add(b.id);
    const n = nodes.get(b.id);
    if (!n) throw new Error(`${where}: part "${b.id}" has no node in parts/${id}.json`);
    const part = { id: b.id, name: n.name };
    if (n.body) part.body = n.body;
    part.text = n.text; part.sources = sourceRefs(n.sources || []); part.xrefs = n.xrefs || []; part.status = n.status;
    part.objects = b.objects;
    if (b.noFade) part.noFade = true;
    return part;
  });
  for (const k of nodes.keys()) if (!seen.has(k)) throw new Error(`${where}: node "${k}" in parts/${id}.json is not a part of the level`);
  return out;
}

// ---------- input hash ----------
const readText = p => readFileSync(p, 'utf8');
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[^'"]+)\1/g;
function localImports(file, text) {
  const out = [];
  for (const m of text.matchAll(IMPORT)) {
    let p = resolve(dirname(file), m[2]);
    if (!/\.\w+$/.test(p)) p += '.js';
    out.push(p);
  }
  return out;
}
// every local file the generator reads, transitively, plus the fixed inputs; `read(absPath)` returns a file's text
// (a test passes its own to show that a changed file changes the hash)
// `entry`: the generator file, when it is not levels/<id>/bake.js (a system's)
export function inputFiles(id, read = readText, entry = null) {
  const exists = p => { try { read(p); return true; } catch { return false; } };
  const here = join(FRONTEND, 'src/lib/explorer/levels');
  const files = new Set();
  const walk = f => {
    if (files.has(f) || !exists(f) || f === INDEX_PATH) return;   // levels.json is this bake's own output: never an input (a generator that imports places which read it would never be up to date)
    files.add(f);
    if (f.endsWith('.js')) for (const i of localImports(f, read(f))) walk(i);
  };
  walk(entry || join(here, id, 'bake.js'));
  walk(join(here, 'format.js')); walk(join(here, 'bake.js'));
  const K = join(FRONTEND, 'src/knowledge');
  for (const f of [join(K, 'sources.json'), join(K, 'steps', `${id}.json`), join(K, 'parts', `${id}.json`)]) if (exists(f)) files.add(f);
  return [...files].sort();
}
const versionOf = pkg => JSON.parse(readText(join(FRONTEND, 'node_modules', pkg, 'package.json'))).version;
export function inputHash(id, read = readText, entry = null) {
  const h = createHash('sha256');
  for (const f of inputFiles(id, read, entry)) h.update(relative(FRONTEND, f)).update('\0').update(read(f)).update('\0');
  h.update(`three@${versionOf('three')}\0meshoptimizer@${versionOf('meshoptimizer')}\0@jsquash/webp@${versionOf('@jsquash/webp')}\0format@${FORMAT}`);
  return h.digest('hex').slice(0, 16);
}

// ---------- baking ----------
export async function bakeLevel(id) {
  const load = generators[`./${id}/bake.js`];
  if (!load) throw new Error(`there is no level "${id}" (levels/${id}/bake.js)`);
  const gen = await load();
  const g = gen.generate();
  const parts = joinParts(id, g.parts, partFiles[`../../../knowledge/parts/${id}.json`]);
  const all = { id, meshes: g.meshes, textures: g.textures, arrays: g.arrays, parts, extra: g.extra };
  let enc = await encodePackage(all);
  // a level may work out more arrays or `extra` from the numbers as the page will decode them (generate() sees them before they are
  // rounded): fromPackage(g, { array, extra }) -> { arrays, extra }, which go into the package. No webp textures then.
  if (gen.fromPackage) {
    const buffers = await decodeData(enc.manifest, enc.data, { decoder: MeshoptDecoder, inflate: b => new Uint8Array(inflateRawSync(b)), skipHash: true });
    const more = gen.fromPackage(g, { array: name => buffers[name], extra: enc.manifest.extra });
    enc = await encodePackage({ ...all, arrays: [...g.arrays, ...more.arrays], extra: { ...g.extra, ...more.extra } });
  }
  return { id, place: g.place, ...enc, inputHash: inputHash(id) };   // inputHash goes to the cache, not to levels.json
}

// A system's generate() returns { label, order, meshes, textures?, arrays?, parts, extra? } (no place descriptor). `generate` and `graph`
// are handed in by tests, which have no generator file.
export async function bakeSystem({ place, name }, { generate, graph } = {}) {
  const id = `${place}-${name}`;
  const load = systemGenerators[`./${place}/systems/${name}/bake.js`];
  if (!generate && !load) throw new Error(`there is no system "${id}" (levels/${place}/systems/${name}/bake.js)`);
  const g = await (generate || (await load()).generate)();   // (may be async: kit/partMeshBake.js partRegions is)
  if (typeof g.label !== 'string' || !g.label || !Number.isFinite(g.order)) throw new Error(`system ${id}: generate() must return a label and an order`);
  const parts = joinParts(id, g.parts, graph ?? partFiles[`../../../knowledge/parts/${id}.json`], { place, name });
  const enc = await encodePackage({ id, meshes: g.meshes, textures: g.textures, arrays: g.arrays, parts, extra: g.extra });
  return { id, place, name, label: g.label, order: g.order, ...enc };
}

export const readIndex = () => (existsSync(INDEX_PATH) ? JSON.parse(readText(INDEX_PATH)) : { format: FORMAT, levels: {} });
const sizes = r => ({ dir: `${r.id}.${r.hash}`, hash: r.hash, bytes: { manifest: Buffer.byteLength(r.manifestText), data: r.data.length } });
// a system's entry holds all the page needs to show its switch without fetching anything
export const systemEntry = r => ({ ...sizes(r), place: r.place, name: r.name, label: r.label, order: r.order });
export function indexEntry(r) {
  return { ...sizes(r), place: r.place };
}
export function readHashCache(path = HASH_CACHE_PATH) {
  try { const c = JSON.parse(readText(path)); return c && typeof c === 'object' && c.levels ? c : { levels: {} }; } catch { return { levels: {} }; }
}
export function writeHashCache(cache, path = HASH_CACHE_PATH) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, JSON.stringify(cache, null, 1) + '\n'); }
// true when the cache says this input hash gave this package directory, and the package files are there
export function isUpToDate(cache, old, id, ih, root = PUBLIC_LEVELS) {
  const c = cache.levels[id];
  return !!(old && c && c.inputHash === ih && c.dir === old.dir && existsSync(join(root, old.dir, 'manifest.json')) && existsSync(join(root, old.dir, 'data.bin')));
}
export function writeIndex(index) { writeFileSync(INDEX_PATH, JSON.stringify(index, null, 1) + '\n'); }

export function writeLevel(r, root = PUBLIC_LEVELS) {
  const dir = join(root, `${r.id}.${r.hash}`);
  // a package folder is content-hashed: if it is already there with the same bytes (a worktree links integ's), leave it alone
  const same = (() => { try { return readText(join(dir, 'manifest.json')) === r.manifestText && Buffer.from(readFileSync(join(dir, 'data.bin'))).equals(Buffer.from(r.data)); } catch { return false; } })();
  if (!same) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'manifest.json'), r.manifestText);
    writeFileSync(join(dir, 'data.bin'), r.data);
  }
  for (const d of readdirSync(root)) if (d.startsWith(`${r.id}.`) && d !== `${r.id}.${r.hash}`) rmSync(join(root, d), { recursive: true, force: true });   // older versions of this level
  return dir;
}

// bakes every level whose input hash changed (or whose directory is missing); `force` bakes all. Returns what it did.
export async function bakeAll({ force = false, log = console.log } = {}) {
  const index = readIndex(), cache = readHashCache(), done = [];
  index.levels = index.levels || {};
  for (const id of levelIds()) {
    const old = index.levels[id], ih = inputHash(id);
    if (!force && isUpToDate(cache, old, id, ih)) {
      log(`${id}: up to date (${old.dir}, ${(old.bytes.data / 1024).toFixed(0)} KB)`); done.push({ id, skipped: true }); continue;
    }
    const t0 = Date.now();
    const r = await bakeLevel(id);
    writeLevel(r);
    index.levels[id] = indexEntry(r);
    cache.levels[id] = { inputHash: ih, dir: index.levels[id].dir };
    log(`${id}: baked in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${index.levels[id].dir} (manifest ${(index.levels[id].bytes.manifest / 1024).toFixed(1)} KB, data ${(index.levels[id].bytes.data / 1024).toFixed(0)} KB)`);
    done.push({ id, skipped: false, entry: index.levels[id] });
  }
  const systems = {};
  for (const s of systemKeys()) {
    const old = index.systems?.[s.id], ih = inputHash(s.id, readText, systemFile(s.place, s.name));
    if (!force && isUpToDate(cache, old, s.id, ih)) {
      log(`${s.id}: up to date (${old.dir}, ${(old.bytes.data / 1024).toFixed(0)} KB)`); systems[s.id] = old; done.push({ id: s.id, skipped: true });
    } else {
      const r = await bakeSystem(s);
      writeLevel(r);
      systems[s.id] = systemEntry(r);
      log(`${s.id}: baked -> ${systems[s.id].dir} (manifest ${(systems[s.id].bytes.manifest / 1024).toFixed(1)} KB, data ${(systems[s.id].bytes.data / 1024).toFixed(0)} KB)`);
      done.push({ id: s.id, skipped: false, entry: systems[s.id] });
    }
    cache.levels[s.id] = { inputHash: ih, dir: systems[s.id].dir };
  }
  for (const id of Object.keys(cache.levels)) if (!index.levels[id] && !systems[id]) delete cache.levels[id];
  for (const d of done) if (d.skipped && index.levels[d.id]) cache.levels[d.id] = { inputHash: inputHash(d.id), dir: index.levels[d.id].dir };
  writeHashCache(cache);
  const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  const text = JSON.stringify({ format: FORMAT, levels: sorted(index.levels), systems: sorted(systems) }, null, 1) + '\n';
  if (!existsSync(INDEX_PATH) || readText(INDEX_PATH) !== text) writeFileSync(INDEX_PATH, text);
  return done;
}
