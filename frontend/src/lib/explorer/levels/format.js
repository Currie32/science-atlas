// Level packages: the decoder half of the binary format (the encoder is in bake.js, which only Node runs).
// Pure: no three.js, no DOM, no Node modules, so the browser worker and the tests share it. The meshopt decoder
// (three/examples/jsm/libs/meshopt_decoder.module.js, MIT) is handed in as `opts.decoder`, so the page itself never loads it:
// only the decode worker (and Node) import it. Spec: SPEC.md "Level packages".
//
// A package is manifest.json (what is in it) and data.bin (deflate of the encoded buffers, each starting on a 4-byte
// boundary; `offset` and `length` in the manifest count bytes of the inflated stream). Every buffer has a codec:
//   attr-exp    Float32 attribute, meshopt exponential filter: each value is a 24-bit whole number times a power of two, so the
//               filter's data says how fine it is. Mesh positions are on one grid for the whole mesh (`grid` is its exponent: the
//               step is 2^grid, chosen in bake.js); uvs and arrays have one exponent per value ('Separate') with `bits` bits
//   attr-oct    Float32 unit vectors (itemSize 3), octahedral filter, `bits` bits per axis, stored as int16 x 4 (12 bits leave 0.052 degrees, so 13)
//   attr-color  Float32 colours (itemSize 3 or 4), colour filter, `bits` bits, stored as uint16 x 4; `scale` undoes a divide
//   index       triangle list, meshopt index codec (lossless; `type` is the original index type)
//   image       RGBA8 pixels, PNG "Sub" filter per row (lossless)
//   webp        RGBA8 pixels as a lossy WebP: colour within about 2/255, alpha exact, the colour under alpha 0 kept (opts.webp decodes)
//   raw         the bytes as they are
//   tube        no bytes: round open tubes made here from centre lines that are in the package (sweep.js). `from` is the buffer
//               of the lines, `points` the points of each, `radius`, `sides`, and `part` says which of the three this buffer is
//               (position, normal or index)
//   branch      no bytes: the branch tubes of a grown neuron, made here from the centre lines and radii that are in the package
//               (branchSweep.js). `from` names an entry of manifest.branches, which holds the mesh's recipe: { line, radius: the
//               buffers of the branches' points and radii, one branch after the other; counts: the key of manifest.extra that says
//               how many points each branch has; pieces: see branchSweep.js }. `part` says which of the six this buffer is
//               (position, normal, index, aR, aShade or aFade)
// Decoding returns every buffer in its original layout and type, each one owning its own ArrayBuffer (so a worker can
// transfer them without copying).
import { sweepTubes } from './sweep.js';
import { sweepBranches, branchesFrom } from './branchSweep.js';

export const FORMAT = 2;
export const TYPES = { float32: Float32Array, uint16: Uint16Array, uint32: Uint32Array, uint8: Uint8Array };
export const typeName = arr => (arr instanceof Float32Array ? 'float32' : arr instanceof Uint16Array ? 'uint16' : arr instanceof Uint32Array ? 'uint32' : arr instanceof Uint8Array ? 'uint8' : null);

const ascii = (bytes, n) => { let s = ''; for (let i = 0; i < Math.min(n, bytes.length); i++) s += String.fromCharCode(bytes[i]); return s; };

// Hosting rewrites every unknown path to /index.html with status 200, so a missing file arrives as a web page.
// Never decode that as geometry.
export function checkMagic(bytes, what = 'data.bin') {
  const head = ascii(bytes, 64).trimStart().toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<?xml')) throw new Error(`${what} is a web page, not a level package (the file is missing from the server, or an old copy is cached)`);
  if (!bytes.length) throw new Error(`${what} is empty`);
}

export function parseManifest(text, what = 'manifest.json') {
  checkMagic(new TextEncoder().encode(text.slice(0, 64)), what);
  let m;
  try { m = JSON.parse(text); } catch { throw new Error(`${what} is not valid JSON`); }
  if (!m || typeof m !== 'object') throw new Error(`${what} is not a level manifest`);
  return m;
}

// `expected`: { id, hash } from levels.json (stale cache or a half-published deploy shows up here)
export function checkManifest(m, expected = {}) {
  if (m.format !== FORMAT) throw new Error(`level package format ${m.format} is not supported (this page reads format ${FORMAT}); reload the page`);
  if (expected.id && m.id !== expected.id) throw new Error(`level package is for "${m.id}", expected "${expected.id}"`);
  if (expected.hash && m.hash !== expected.hash) throw new Error(`level package "${m.id}" is out of date (hash ${m.hash}, expected ${expected.hash}); reload the page, or run npm run bake:levels`);
  return m;
}

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

// raw deflate -> bytes. Browsers have DecompressionStream('deflate-raw'); Node tests pass zlib's inflateRawSync as `opts.inflate`.
export async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function unfilterImage(src, width, height) {
  const out = new Uint8Array(width * height * 4), row = width * 4;
  for (let y = 0; y < height; y++) {
    const o = y * row;
    for (let i = 0; i < row; i++) out[o + i] = i < 4 ? src[o + i] : (src[o + i] + out[o + i - 4]) & 255;
  }
  return out;
}

// opts: { decoder (MeshoptDecoder, required), inflate (bytes -> bytes; default DecompressionStream),
//         webp (bytes -> Promise<RGBA Uint8Array>; needed only for a package with webp buffers), skipHash }
// -> { [bufferName]: TypedArray }
export async function decodeData(manifest, compressed, opts = {}) {
  const decoder = opts.decoder;
  if (!decoder) throw new Error('decodeData needs opts.decoder (the meshopt decoder)');
  checkMagic(compressed);
  if (compressed.length !== manifest.data.bytes) throw new Error(`data.bin is ${compressed.length} bytes, the manifest says ${manifest.data.bytes} (an old copy is cached, or the file is cut short)`);
  const subtle = typeof crypto !== 'undefined' && crypto.subtle;
  if (subtle && !opts.skipHash) {
    const h = hex(await subtle.digest('SHA-256', compressed));
    if (h !== manifest.data.sha256) throw new Error('data.bin does not match its manifest (an old copy is cached)');
  }
  const raw = await (opts.inflate || inflate)(compressed);
  const last = manifest.buffers.at(-1);
  if (last && raw.length < last.offset + last.length) throw new Error('data.bin is cut short');
  await decoder.ready;
  const out = {};
  const made = new Map(), given = new Set();   // the tubes of one set of lines: position, normal and index come from one sweep
  for (const b of manifest.buffers) {
    if (b.codec === 'tube' || b.codec === 'branch') continue;   // after the lines they are made from
    const src = raw.subarray(b.offset, b.offset + b.length);
    if (b.codec === 'webp') {
      if (!opts.webp) throw new Error(`buffer ${b.name} is a WebP picture and decodeData has no opts.webp`);
      const px = await opts.webp(src);
      if (px.length !== b.width * b.height * 4) throw new Error(`buffer ${b.name}: the WebP decodes to ${px.length} bytes, expected ${b.width}x${b.height} RGBA`);
      out[b.name] = new Uint8Array(px);   // owns its own ArrayBuffer
    } else out[b.name] = decodeBuffer(b, src, decoder);
  }
  for (const b of manifest.buffers) if (b.codec === 'tube') {
    const a = tubeBuffer(b, out, made);
    out[b.name] = given.has(a) ? a.slice() : a;   // two meshes on the same lines: each buffer still owns its own ArrayBuffer
    given.add(a);
  }
  const trees = new Map(), swept = new Map();   // the branches of each set of lines, and the sweep of each mesh
  for (const b of manifest.buffers) if (b.codec === 'branch') out[b.name] = branchBuffer(b, manifest, out, trees, swept);
  return out;
}

function branchBuffer(b, manifest, out, trees, swept) {
  const recipe = manifest.branches?.[b.from];
  if (!recipe) throw new Error(`buffer ${b.name}: there is no recipe "${b.from}"`);
  let made = swept.get(b.from);
  if (!made) {
    const { line, radius, counts } = recipe, key = `${line} ${radius} ${counts}`;
    if (!trees.has(key)) {
      if (!out[line] || !out[radius] || !manifest.extra?.[counts]) throw new Error(`buffer ${b.name}: the lines "${line}", radii "${radius}" or counts "${counts}" are missing`);
      trees.set(key, branchesFrom(out[line], out[radius], manifest.extra[counts]));
    }
    swept.set(b.from, made = sweepBranches(recipe.pieces, trees.get(key)));
  }
  const a = made[b.part];
  if (!a || typeName(a) !== b.type || a.length !== b.count * b.itemSize) throw new Error(`buffer ${b.name}: the branches of "${b.from}" do not have this ${b.part}`);
  return a;
}

function tubeBuffer(b, out, made) {
  const line = out[b.from];
  if (!line) throw new Error(`buffer ${b.name}: there are no centre lines "${b.from}"`);
  const key = `${b.from} ${b.points} ${b.radius} ${b.sides}`;
  if (!made.has(key)) made.set(key, sweepTubes(line, b.points, b.radius, b.sides));
  const a = made.get(key)[b.part];
  if (!a || typeName(a) !== b.type || a.length !== b.count * b.itemSize) throw new Error(`buffer ${b.name}: the tubes of "${b.from}" do not have this ${b.part}`);
  return a;
}

export function decodeBuffer(b, src, decoder) {
  const Type = TYPES[b.type];
  if (!Type) throw new Error(`buffer ${b.name}: unknown type ${b.type}`);
  switch (b.codec) {
    case 'raw': {
      const out = new Type(b.count * b.itemSize);
      new Uint8Array(out.buffer).set(src.subarray(0, out.byteLength));
      return out;
    }
    case 'image': return unfilterImage(src, b.width, b.height);
    case 'index': {
      const size = Type.BYTES_PER_ELEMENT, target = new Uint8Array(b.count * size);
      decoder.decodeGltfBuffer(target, b.count, size, src, 'TRIANGLES');
      return new Type(target.buffer);
    }
    case 'attr-exp': {
      const stride = b.itemSize * 4, target = new Uint8Array(b.count * stride);
      decoder.decodeGltfBuffer(target, b.count, stride, src, 'ATTRIBUTES', 'EXPONENTIAL');
      return new Float32Array(target.buffer);
    }
    case 'attr-oct': {
      const target = new Uint8Array(b.count * 8);
      decoder.decodeGltfBuffer(target, b.count, 8, src, 'ATTRIBUTES', 'OCTAHEDRAL');
      const i16 = new Int16Array(target.buffer), out = new Float32Array(b.count * 3);
      for (let i = 0; i < b.count; i++) {
        const x = i16[i * 4], y = i16[i * 4 + 1], z = i16[i * 4 + 2], l = Math.hypot(x, y, z) || 1;
        out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
      }
      return out;
    }
    case 'attr-color': {
      const target = new Uint8Array(b.count * 8);
      decoder.decodeGltfBuffer(target, b.count, 8, src, 'ATTRIBUTES', 'COLOR');
      const u16 = new Uint16Array(target.buffer), out = new Float32Array(b.count * b.itemSize), k = (b.scale || 1) / 65535;   // the filter returns 0..65535 for 0..1
      for (let i = 0; i < b.count; i++) for (let c = 0; c < b.itemSize; c++) out[i * b.itemSize + c] = u16[i * 4 + c] * k;
      return out;
    }
    default: throw new Error(`buffer ${b.name}: unknown codec ${b.codec}`);
  }
}
