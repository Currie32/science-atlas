// How every level does at a phone setting (plans/performance/mob-1-measure-levels.md, step mob-1). Uses the device and the "can be
// turned" rule of scripts/perf-load.mjs (412x915 at 2 pixels a point, processor slowed 4 times, 9 Mbit/s; software rendering, so frame
// times only rank the levels). One level a browser, on a production build (`npx vite build`, then `npx vite preview`).
//   npx -y node@22 scripts/perf-levels.mjs <baseUrl> [--only=body,brain] [--tag=r2]   measure levels (a few per command: under 10 min)
//   npx -y node@22 scripts/perf-levels.mjs <baseUrl> --drag [--only=body,brain]      a finger drag and an untouched spell per level
//   npx -y node@22 scripts/perf-levels.mjs <baseUrl> --walk [--laps=1]               all levels in one page, down the zoom chain and up
//   node scripts/perf-levels.mjs --table [--tag=r2]                                  print the tables from the saved data
// Per level, drawn: time to turnable and blocks (as perf-load), bytes; then at the default view and at the nearest view its tour uses:
// triangles and draw calls of a drawn frame (renderer.info), GPU bytes of buffers, textures and render targets (counted at the WebGL
// calls), JS heap and array buffers after a collection, the tab's process memory, and the middle frame time of 20 frames while the camera
// turns (and at 0.75 pixels a point, to see how much is pixel work). The pixel ratio is held still (the engine's tuner cannot change it).
// Then a second load with nothing drawn (perf-load --no-draw): turnable, blocks and the frame time the script itself costs.
// The turn moves the camera with __explorer.setCamera, which makes the free camera's probe (engine/freecam.js) run on every frame; a
// finger drag runs it at most every 100 ms. So --drag measures what a visitor does: the level opened without ?still (its motion on),
// nothing drawn, the long tasks of an untouched spell, then one finger dragged left and right across the screen.
// A level that does not answer within its time limit is written as hung and the rest go on. Data: <checks>/perf-levels/.
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdHeavyLock } from './heavy.mjs';
import { checksDir } from './checks-dir.mjs';
import { PROFILES, BLOCK_MS, INJECT, NO_DRAW, quietFrom, sleep, launch, setupPage, settle } from './perf-lib.mjs';

export const LEVELS = ['body', 'brain', 'hippocampus', 'neurons', 'neuron', 'dendrite', 'synapse', 'actionPotential', 'membrane', 'ampa', 'neuronCell', 'mitochondrion', 'nucleus', 'chromatin', 'nucleosome', 'dna', 'transport', 'mitralValve'];
// the levels other branches are making ready files of while this is measured (perf-7: membrane, ampa; perf-8: neuronCell)
export const BEING_CHANGED = ['membrane', 'ampa', 'neuronCell'];
// the walk: down the zoom chain and back up, each move to a parent or a child (the test checks this against the places)
export const ROUTE = ['body', 'brain', 'hippocampus', 'neurons', 'neuron', 'dendrite', 'synapse', 'actionPotential', 'synapse', 'membrane', 'synapse', 'ampa', 'synapse', 'dendrite', 'neuron', 'neuronCell', 'mitochondrion', 'neuronCell', 'nucleus', 'chromatin', 'nucleosome', 'dna', 'nucleosome', 'chromatin', 'nucleus', 'neuronCell', 'transport', 'neuronCell', 'neuron', 'neurons', 'hippocampus', 'brain', 'body'];
const FRAMES = 20, LOW_PR = 0.75, TURN_DEG = 3;
const DRAWN_LIMIT = 480000, NODRAW_LIMIT = 300000, MOVE_LIMIT = 150000;
const IDLE_MS = 6000, DRAG_MS = 5000;

// ---------- pure parts ----------
export function parseArgs(argv) {
  const o = { base: '', only: LEVELS, tag: '', walk: false, drag: false, laps: 1, table: false };
  for (const a of argv) {
    if (a.startsWith('--only=')) o.only = a.slice(7).split(',').filter(Boolean);
    else if (a.startsWith('--tag=')) o.tag = a.slice(6);
    else if (a === '--walk') o.walk = true;
    else if (a === '--drag') o.drag = true;
    else if (a.startsWith('--laps=')) o.laps = Number(a.slice(7));
    else if (a === '--table') o.table = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.base = a.replace(/\/+$/, '');
  }
  if (!o.table && !o.base) throw new Error('usage: perf-levels.mjs <baseUrl> [--only=id,id] [--tag=x] [--drag | --walk [--laps=1]] | --table [--tag=x]');
  const bad = o.only.filter(id => !LEVELS.includes(id));
  if (bad.length) throw new Error(`unknown level ${bad.join(', ')}`);
  if (!Number.isInteger(o.laps) || o.laps < 1) throw new Error('--laps must be a whole number of 1 or more');
  return o;
}

export function median(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// frame times from the moments the frames were done; the first `skip` are warm-up, unless there would be too few left
export function frameTimes(times, skip = 2) {
  const d = times.slice(1).map((t, i) => t - times[i]);
  return d.length > skip + 2 ? d.slice(skip) : d.slice(Math.max(0, d.length - 1));
}

// the middle, the 9-in-10 and the longest of the gaps between frames
export function frameSpread(times) {
  const d = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  return d.length ? { n: d.length, median: median(d), p90: d[Math.min(d.length - 1, Math.floor(d.length * 0.9))], max: d[d.length - 1] } : null;
}

// Counts the bytes the page holds on the GPU by wrapping the calls that make them. Self-contained: it is serialised into the page
// (and the test runs it on a fake context). `win.__gpu()` -> { buffers, textures, targets } in bytes (targets: renderbuffers and
// textures that a framebuffer draws into). Mip chains made by generateMipmap count a third more.
export function installGlMeter(proto, win) {
  // bytes a pixel of the sized and unsized formats three.js uses (WebGL2 names in the comments)
  const BPP = { 0x8058: 4, 0x8c43: 4, 0x8051: 4, 0x8c41: 4, 0x881a: 8, 0x881b: 6, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822d: 2, 0x822f: 4, 0x822e: 4, 0x8230: 8, 0x8059: 4, 0x8c3a: 4, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x8d48: 1, 0x8056: 2, 0x8d62: 2, 0x8057: 2, 0x8232: 1, 0x8236: 4, 0x8d7c: 4, 0x8234: 2 };
  const CHANNELS = { 0x1908: 4, 0x1907: 4, 0x1909: 1, 0x1906: 1, 0x190a: 2, 0x1902: 4, 0x1903: 1, 0x8227: 2 };   // RGBA, RGB, LUMINANCE, ALPHA, LA, DEPTH, RED, RG
  const TYPE = { 0x1401: 1, 0x140b: 2, 0x8d61: 2, 0x1406: 4 };   // UNSIGNED_BYTE, HALF_FLOAT, HALF_FLOAT_OES, FLOAT
  const bpp = (fmt, type) => BPP[fmt] || (CHANNELS[fmt] || 4) * (TYPE[type] || 1);
  const buffers = new Map(), textures = new Map(), renderbuffers = new Map(), attached = new Set();
  const bound = new Map();   // target (and unit for textures) -> object
  let unit = 0;
  const cubeFace = t => t >= 0x8515 && t <= 0x851a;
  const texOf = target => bound.get(`t${unit}:${cubeFace(target) ? 0x8513 : target}`);
  const shapes = new Map();   // object -> what it is, for the list of the big render targets
  const setTex = (target, level, w, h, fmt, bytes) => { const t = texOf(target); if (!t) return; if (!textures.has(t)) textures.set(t, new Map()); textures.get(t).set(`${cubeFace(target) ? target : 0}:${level}`, bytes); if (!level) shapes.set(t, `texture ${w}x${h} 0x${fmt.toString(16)}`); };
  const wrap = (name, before) => { const orig = proto[name]; if (!orig) return; proto[name] = function (...args) { try { before.apply(this, args); } catch { /* count only */ } return orig.apply(this, args); }; };

  wrap('activeTexture', u => { unit = u - 0x84c0; });
  wrap('bindTexture', (target, t) => bound.set(`t${unit}:${target}`, t));
  wrap('bindBuffer', (target, b) => bound.set(`b${target}`, b));
  wrap('bindBufferBase', (target, i, b) => bound.set(`b${target}`, b));
  wrap('bindRenderbuffer', (target, r) => bound.set(`r${target}`, r));
  wrap('bufferData', (target, data, usage, offset, length) => {
    const b = bound.get(`b${target}`);
    if (!b) return;
    const whole = typeof data === 'number' ? data : data ? data.byteLength : 0;
    const part = typeof data !== 'number' && length ? length * (data.BYTES_PER_ELEMENT || 1) : whole;
    buffers.set(b, part);
  });
  wrap('deleteBuffer', b => buffers.delete(b));
  const storage = (target, levels, fmt, w, h, d = 1) => {
    const t = texOf(target);
    if (!t) return;
    const faces = target === 0x8513 ? 6 : 1, m = new Map();
    for (let i = 0; i < levels; i++) m.set(`0:${i}`, Math.max(1, w >> i) * Math.max(1, h >> i) * (target === 0x806f ? Math.max(1, d >> i) : d) * bpp(fmt) * faces);
    textures.set(t, m);
    shapes.set(t, `texture ${w}x${h} 0x${fmt.toString(16)}`);
  };
  wrap('texStorage2D', (target, levels, fmt, w, h) => storage(target, levels, fmt, w, h));
  wrap('texStorage3D', (target, levels, fmt, w, h, d) => storage(target, levels, fmt, w, h, d));
  wrap('texImage2D', function (target, level, fmt, a3, a4, a5, a6, a7) {
    const src = arguments.length >= 8 ? { width: a3, height: a4 } : a5 || {};
    const w = src.videoWidth || src.width || 0, h = src.videoHeight || src.height || 0;
    setTex(target, level, w, h, fmt, w * h * bpp(fmt, arguments.length >= 8 ? a7 : a4));
  });
  wrap('texImage3D', (target, level, fmt, w, h, d, border, format, type) => setTex(target, level, w, h, fmt, w * h * d * bpp(fmt, type)));
  wrap('compressedTexImage2D', (target, level, fmt, w, h, border, data) => setTex(target, level, w, h, fmt, data && data.byteLength !== undefined ? data.byteLength : 0));
  wrap('generateMipmap', target => {
    const t = textures.get(texOf(target));
    if (!t) return;
    for (const [k, v] of [...t]) if (k.endsWith(':0')) t.set(`${k}m`, v / 3);
  });
  wrap('deleteTexture', t => { textures.delete(t); attached.delete(t); });
  wrap('framebufferTexture2D', (target, attachment, textarget, t) => { if (t) attached.add(t); });
  wrap('framebufferTextureLayer', (target, attachment, t) => { if (t) attached.add(t); });
  const rb = (target, samples, fmt, w, h) => { const r = bound.get(`r${target}`); if (r) { renderbuffers.set(r, w * h * bpp(fmt) * Math.max(1, samples)); shapes.set(r, `buffer ${w}x${h} x${Math.max(1, samples)} 0x${fmt.toString(16)}`); } };
  wrap('renderbufferStorage', (target, fmt, w, h) => rb(target, 1, fmt, w, h));
  wrap('renderbufferStorageMultisample', (target, samples, fmt, w, h) => rb(target, samples, fmt, w, h));
  wrap('deleteRenderbuffer', r => renderbuffers.delete(r));

  const sum = m => [...m.values()].reduce((n, v) => n + v, 0);
  win.__gpu = () => {
    let tex = 0, target = sum(renderbuffers);
    const big = [...renderbuffers].map(([r, n]) => [shapes.get(r), n]);
    for (const [t, levels] of textures) { if (attached.has(t)) { target += sum(levels); big.push([shapes.get(t), sum(levels)]); } else tex += sum(levels); }
    return { buffers: sum(buffers), textures: tex, targets: target, big: big.filter(([, n]) => n > 2e6).sort((a, b) => b[1] - a[1]) };
  };
}

// keeps the pixel ratio the engine started with (its tuner may ask for another); the original stays at renderer.__held
export function holdPixelRatio(win) {
  let renderer;
  Object.defineProperty(win, '__bxRenderer', { configurable: true, get: () => renderer, set: v => {
    renderer = v;
    if (!v || v.__held) return;
    const orig = v.setPixelRatio.bind(v);
    let first = true;
    v.__held = orig;
    v.setPixelRatio = x => { if (first) { first = false; orig(x); } };
  } });
}

const METER = `(${installGlMeter.toString()})(window.WebGL2RenderingContext.prototype, window); (${holdPixelRatio.toString()})(window);`;

// ---------- functions run in the page ----------
// turns the camera about its target a step each frame and notes when each frame was finished (readPixels waits for the GPU)
async function turnInPage(frames, maxMs, degrees) {
  const api = window.__explorer, gl = window.__bxRenderer.getContext(), px = new Uint8Array(4);
  const { pos, target } = api.cameraPose();
  const off = pos.map((v, i) => v - target[i]);
  const times = [], start = performance.now();
  let k = 0;
  await new Promise(done => {
    const step = () => {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      times.push(performance.now());
      if (times.length > frames + 3 || (times.length > 3 && performance.now() - start > maxMs)) return done();
      const a = (++k * degrees * Math.PI) / 180;
      const x = off[0] * Math.cos(a) + off[2] * Math.sin(a), z = -off[0] * Math.sin(a) + off[2] * Math.cos(a);
      api.setCamera([target[0] + x, pos[1], target[2] + z], target);
      return requestAnimationFrame(step);
    };
    api.setCamera(pos, target);
    requestAnimationFrame(step);
  });
  api.setCamera(pos, target);
  return times;
}

// the nearest of the views the tour's steps are framed from, and the tour left there (null: the place has no tour)
function nearestInPage() {
  const api = window.__explorer, st = api.getState();
  if (!st.timeline) return null;
  api.startTour(0, { play: false });
  const n = st.timeline.steps.length;
  let best = null;
  for (let i = 0; i < n; i++) {
    api.goToStep(i, { instant: true });
    const p = api.cameraPose(), d = Math.hypot(...p.pos.map((v, k) => v - p.target[k]));
    if (!best || d < best.distance) best = { step: i, distance: d, title: st.timeline.steps[i].title, pos: p.pos, target: p.target };
  }
  api.goToStep(best.step, { instant: true });
  api.setCamera(best.pos, best.target);   // a step with no framing of its own leaves the camera where the last one put it
  return { ...best, steps: n };
}

// draws the current view and returns the frame's counts (setClock at the clock's own time changes nothing and asks for a redraw:
// a camera set to where it already is may not)
export async function drawnInPage() {
  const api = window.__explorer;
  api.setClock(api.info().clock);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const i = api.info(), c = window.__bxRenderer.domElement;
  return { triangles: i.triangles, calls: i.calls, geometries: i.geometries, textureCount: i.textures, enginePr: i.pixelRatio, canvas: [c.width, c.height], css: i.view, scenes: i.scenes };
}

// ---------- processes ----------
// proportional memory (PSS, bytes) of the Chrome's renderer and GPU processes (Linux only)
export function processMemory(rootPid, procDir = '/proc') {
  const out = { renderer: 0, gpu: 0 };
  if (!existsSync(procDir)) return null;
  const parents = new Map();
  for (const name of readdirSync(procDir)) {
    if (!/^\d+$/.test(name)) continue;
    try { parents.set(Number(name), Number(readFileSync(join(procDir, name, 'stat'), 'utf8').replace(/^.*\) /, '').split(' ')[1])); } catch { /* gone */ }
  }
  const under = pid => { for (let p = pid, k = 0; p && k < 12; p = parents.get(p), k++) if (p === rootPid) return true; return false; };
  for (const pid of parents.keys()) {
    if (!under(pid)) continue;
    try {
      const cmd = readFileSync(join(procDir, String(pid), 'cmdline'), 'utf8');
      const kind = cmd.includes('--type=renderer') ? 'renderer' : cmd.includes('--type=gpu-process') ? 'gpu' : null;
      if (kind) out[kind] += Number(/^Pss:\s+(\d+) kB/m.exec(readFileSync(join(procDir, String(pid), 'smaps_rollup'), 'utf8'))?.[1] || 0) * 1024;
    } catch { /* gone */ }
  }
  return out;
}

// ---------- one level ----------
const call = (fn, ...args) => `(${fn.toString()})(${args.map(a => JSON.stringify(a)).join(',')})`;

async function memoryNow(c) {
  await c.send('HeapProfiler.collectGarbage');
  const h = (await c.send('Runtime.getHeapUsage')).result;
  return { heap: h.usedSize, arrays: h.backingStorageSize ?? null, gpu: await c.ev('window.__gpu()'), process: processMemory(c.pid) };
}

async function turn(c, frames, maxMs) {
  const times = await c.ev(call(turnInPage, frames, maxMs, TURN_DEG));
  if (!times) return null;
  const d = frameTimes(times);
  return { n: d.length, median: median(d), min: Math.min(...d), max: Math.max(...d) };
}

// open one level in a fresh Chrome and measure; `hold` gets the Chrome so a hung level can be closed
async function onePage(base, id, draw, hold) {
  const profile = PROFILES.phone;
  const c = await launch(profile, base, 'perflvl-');
  hold.c = c;
  try {
    const { requests, errors } = await setupPage(c, profile, INJECT + METER + (draw ? '' : NO_DRAW));
    await c.send('HeapProfiler.enable');
    const peak = { renderer: 0, gpu: 0 };
    const sample = () => { const m = processMemory(c.pid); if (m) { peak.renderer = Math.max(peak.renderer, m.renderer); peak.gpu = Math.max(peak.gpu, m.gpu); } };
    await c.send('Page.navigate', { url: `${base}/?still#${id}` });
    const { perf, now, waited } = await settle(c, base, requests, { onTick: sample });
    if (!perf || perf.frame === null) throw new Error(`no frame in ${waited / 1000} s ${errors.join(' ; ')}`);
    const blocks = perf.blocks.filter(b => b[1] > BLOCK_MS);
    const after = perf.blocks.filter(b => b[0] >= perf.frame);
    const list = [...requests.values()].filter(r => r.url.startsWith(base));
    const others = new RegExp(`/explorer/levels/(?!${id}\\.)`);
    const run = {
      frame: perf.frame, turnable: quietFrom(perf.frame, blocks, now),
      longest: Math.max(0, ...perf.blocks.map(b => b[1])), longestAfter: Math.max(0, ...after.map(b => b[1])), blocks,
      bytes: list.reduce((s, r) => s + r.bytes, 0), ownBytes: list.filter(r => !others.test(r.url)).reduce((s, r) => s + r.bytes, 0),
      files: list.map(r => [new URL(r.url).pathname, r.bytes]),
    };
    const shot = async name => { const png = (await c.send('Page.captureScreenshot', { format: 'png' })).result?.data; if (png) writeFileSync(name, Buffer.from(png, 'base64')); };
    if (draw) {
      run.view = await c.ev(call(drawnInPage));
      run.memory = await memoryNow(c);
      sample();
      run.turn = await turn(c, FRAMES, 90000);
      // the same view at the lowest pixel ratio the engine would use: the difference is pixel work
      const css = run.view.css;
      await c.ev(`(() => { const r = window.__bxRenderer; r.__held(${LOW_PR}); r.setSize(${css[0]}, ${css[1]}, false); })()`);
      run.lowPr = await turn(c, 8, 45000);
      await c.ev(`(() => { const r = window.__bxRenderer; r.__held(${profile.dpr}); r.setSize(${css[0]}, ${css[1]}, false); })()`);
      run.info = await c.ev('JSON.stringify({ ...window.__explorer.info(), lost: !!window.__bxLost })').then(JSON.parse);
      await shot(join(outDir(), `${id}-default.png`));
      const near = await c.ev(call(nearestInPage));
      if (near) {
        // wait until what the near view asks for (tiles) is there: the triangle count the same three times
        let view = null, same = 0;
        for (let k = 0; k < 40 && same < 3; k++) {
          await sleep(1500);
          const v = await c.ev(call(drawnInPage));
          if (!v) break;
          same = view && v.triangles === view.triangles && v.calls === view.calls ? same + 1 : 0;
          view = v;
          sample();
        }
        run.tour = { step: near.step, steps: near.steps, title: near.title, distance: near.distance, view, memory: await memoryNow(c), turn: await turn(c, 8, 45000) };
        await shot(join(outDir(), `${id}-tour.png`));
      }
    } else {
      run.turn = await turn(c, FRAMES, 60000);
    }
    sample();
    run.peak = peak;
    run.lost = await c.ev('!!(window.__bxLost || window.__bxRenderer.getContext().isContextLost())');
    run.errors = [...new Set(errors)];
    return run;
  } finally { c.close(); hold.c = null; }
}

// one level as a visitor has it (motion on), nothing drawn: the long tasks while nobody touches it, then the frames under a finger
async function dragPage(base, id, hold) {
  const profile = PROFILES.phone;
  const c = await launch(profile, base, 'perflvl-');
  hold.c = c;
  try {
    const { requests, errors } = await setupPage(c, profile, INJECT + METER + NO_DRAW);
    await c.send('Page.navigate', { url: `${base}/#${id}` });
    const { perf, waited } = await settle(c, base, requests);
    if (!perf || perf.frame === null) throw new Error(`no frame in ${waited / 1000} s ${errors.join(' ; ')}`);
    await sleep(3000);
    const from = await c.ev('performance.now()');
    await sleep(IDLE_MS);
    const idle = await c.ev(`JSON.stringify(window.__perf.blocks.filter(b => b[0] >= ${from}).map(b => b[1]))`).then(JSON.parse);
    const pose = () => c.ev('JSON.stringify(window.__explorer.cameraPose().pos)').then(JSON.parse);
    const before = await pose();
    await c.ev('(() => { window.__raf = []; const f = t => { window.__raf.push(t); if (window.__raf.length < 4000) requestAnimationFrame(f); }; requestAnimationFrame(f); })()');
    const touch = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: x === null ? [] : [{ x, y: Math.round(profile.height / 2) }] });
    const left = Math.round(profile.width / 4), span = Math.round(profile.width / 2), start = Date.now();
    let moved = 0;
    await touch('touchStart', left);
    while (Date.now() - start < DRAG_MS) {
      const u = (Date.now() - start) / 1000;
      await touch('touchMove', left + span * Math.abs((u % 2) - 1));
      if (!moved && u > 0.5) moved = Math.hypot(...(await pose()).map((v, k) => v - before[k]));
      await sleep(16);
    }
    await touch('touchEnd', null);
    const times = await c.ev('JSON.stringify(window.__raf)').then(JSON.parse);
    if (!moved) throw new Error('the drag did not move the camera');
    return { idle: { seconds: IDLE_MS / 1000, n: idle.length, longest: Math.max(0, ...idle) }, drag: frameSpread(times), errors: [...new Set(errors)] };
  } finally { c.close(); hold.c = null; }
}

async function guarded(run, limit) {
  const hold = {};
  let timer;
  try {
    return await Promise.race([
      run(hold),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`hung: no answer in ${limit / 1000} s`)), limit); }),
    ]);
  } catch (e) {
    return { failed: String(e.message || e) };
  } finally {
    clearTimeout(timer);
    hold.c?.close();
  }
}

// ---------- the walk ----------
async function walk(base, laps) {
  const profile = PROFILES.phone;
  const c = await launch(profile, base, 'perflvl-');
  const rows = [];
  try {
    // nothing drawn: what is kept (buffers, textures, arrays) is the same, and software drawing of every transition would take hours
    const { requests, errors } = await setupPage(c, profile, INJECT + METER + NO_DRAW);
    await c.send('HeapProfiler.enable');
    await c.send('Page.navigate', { url: `${base}/?still` });
    await settle(c, base, requests);
    const read = () => c.ev('JSON.stringify({ state: (({ placeId, transitioning, loading }) => ({ placeId, transitioning, loading }))(window.__explorer.getState()), blocks: window.__perf.blocks.length, now: performance.now(), lost: !!(window.__bxLost || window.__bxRenderer.getContext().isContextLost()) })').then(s => (s ? JSON.parse(s) : null));
    const measure = async (from, to, seconds, longest, hung) => {
      const m = await memoryNow(c), info = await c.ev('window.__explorer.info()'), st = await read();
      const row = { move: `${from} > ${to}`, place: st.state.placeId, seconds, longest, hung, lost: st.lost, scenes: info.scenes, geometries: info.geometries, textureCount: info.textures, gpu: m.gpu, heap: m.heap, arrays: m.arrays, process: m.process };
      rows.push(row);
      console.log(`  ${row.move.padEnd(32)} ${seconds.toFixed(0).padStart(3)} s  block ${(longest / 1000).toFixed(1).padStart(4)} s  GPU ${mb(sumGpu(m.gpu))} MB  heap ${mb(m.heap)} MB  arrays ${mb(m.arrays)} MB  tab ${mb(m.process?.renderer)} MB  scenes ${info.scenes}${hung ? '  HUNG' : ''}${st.lost ? '  CONTEXT LOST' : ''}`);
    };
    const idle = async (since) => {
      // nothing downloading and no new long block for 3 s (the neighbours are prepared in idle moments), at most 45 s
      let last = -1, quietAt = Date.now(), t0 = Date.now();
      while (Date.now() - t0 < 45000) {
        await sleep(1000);
        const s = await read();
        if (!s) continue;
        const busy = [...requests.values()].some(r => r.end === null && r.url.startsWith(base));
        if (s.blocks !== last || busy) { last = s.blocks; quietAt = Date.now(); }
        if (Date.now() - quietAt > 3000) break;
      }
      return (await c.ev(`Math.max(0, ...window.__perf.blocks.filter(b => b[0] >= ${since}).map(b => b[1]))`)) || 0;
    };
    await measure('(open)', 'body', 0, await idle(0), false);
    const route = [ROUTE[0]];
    for (let lap = 0; lap < laps; lap++) route.push(...ROUTE.slice(1));
    for (let k = 1; k < route.length; k++) {
      const from = route[k - 1], to = route[k];
      const since = await c.ev('performance.now()'), t0 = Date.now();
      await c.ev(`window.__explorer.goTo(${JSON.stringify(to)})`);
      let arrived = false;
      while (Date.now() - t0 < MOVE_LIMIT) {
        await sleep(500);
        const s = await read();
        if (s && s.state.placeId === to && !s.state.transitioning && !s.state.loading) { arrived = true; break; }
      }
      const seconds = (Date.now() - t0) / 1000;
      if (!arrived) await c.ev(`window.__explorer.goTo(${JSON.stringify(to)}, { instant: true })`);
      await measure(from, to, seconds, await idle(since), !arrived);
    }
    return { rows, errors: [...new Set(errors)] };
  } catch (e) {
    return { rows, failed: String(e.message || e) };
  } finally { c.close(); }
}

// ---------- the tables ----------
export const mb = n => (n === null || n === undefined ? '-' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0));
export const sumGpu = g => (g ? g.buffers + g.textures + g.targets : null);
const s2 = ms => (ms === null || ms === undefined ? '-' : (ms / 1000).toFixed(1));
const ms0 = ms => (ms === null || ms === undefined ? '-' : ms.toFixed(0));
const k0 = n => (n === null || n === undefined ? '-' : n >= 9950 ? (n / 1000).toFixed(0) : (n / 1000).toFixed(1));
const num = n => (n === null || n === undefined ? '-' : String(n));
const name = r => `${r.id}${BEING_CHANGED.includes(r.id) ? ' *' : ''}`;

// Worst first: how far the worst of its figures is over the plan's first targets (open under 4 s, no block over 0.5 s after opening,
// 30 frames a second or more for the script's part of a frame). The times that the software renderer pays are left out: they are not a
// phone's. A level that hung or never became quiet comes first.
export function worstOver(r) {
  const n = r.nodraw;
  if (!n || n.failed || r.drawn?.failed || n.turnable === null) return Infinity;
  return Math.max(n.turnable / 4000, n.longestAfter / 500, (n.turn?.median ?? 0) / (1000 / 30));
}

export function openTable(rows) {
  const out = ['| Level | Open, s (drawn / nothing drawn) | Longest block, s (drawn / nothing drawn) | Longest after first frame, s | Downloaded, MB (own) | Triangles, k (default / tour) | Draw calls (default / tour) |', '|---|---|---|---|---|---|---|'];
  for (const r of rows) {
    const d = r.drawn || {}, n = r.nodraw || {};
    if (d.failed || n.failed) out.push(`| ${name(r)} | ${d.failed || ''} ${n.failed || ''} | | | | | |`);
    else out.push(`| ${name(r)} | ${s2(d.turnable)} / ${s2(n.turnable)} | ${s2(d.longest)} / ${s2(n.longest)} | ${s2(d.longestAfter)} / ${s2(n.longestAfter)} | ${mb(d.bytes)} (${mb(d.ownBytes)}) | ${k0(d.view?.triangles)} / ${k0(d.tour?.view?.triangles)} | ${num(d.view?.calls)} / ${num(d.tour?.view?.calls)} |`);
  }
  return out.join('\n');
}

export function memoryTable(rows) {
  const out = ['| Level | GPU, MB: geometry + textures + targets | JS heap + arrays, MB | Tab process, peak MB | Frame, ms: turning, default view (at 0.75) | Frame, ms: nothing drawn | Frame, ms: nearest tour view |', '|---|---|---|---|---|---|---|'];
  for (const r of rows) {
    const d = r.drawn || {}, n = r.nodraw || {};
    if (d.failed) { out.push(`| ${name(r)} | ${d.failed} | | | | | |`); continue; }
    const g = d.memory?.gpu, peak = Math.max(d.peak?.renderer || 0, n.peak?.renderer || 0);
    out.push(`| ${name(r)} | ${mb(g?.buffers)} + ${mb(g?.textures)} + ${mb(g?.targets)} | ${mb(d.memory?.heap)} + ${mb(d.memory?.arrays)} | ${mb(peak || null)} | ${ms0(d.turn?.median)} (${ms0(d.lowPr?.median)}) | ${ms0(n.turn?.median)} | ${ms0(d.tour?.turn?.median)} |`);
  }
  return out.join('\n');
}

const outDir = () => join(checksDir(), 'perf-levels');
const fileOf = (id, tag) => join(outDir(), `${id}${tag ? `-${tag}` : ''}.json`);

export function touchTable(rows) {
  const out = ['| Level | Finger drag, nothing drawn, ms a frame: middle / 9 in 10 / longest | Untouched: long tasks in 6 s (longest, ms) |', '|---|---|---|'];
  for (const r of rows) {
    const t = r.touch;
    if (!t) continue;
    out.push(t.failed ? `| ${name(r)} | ${t.failed} | |` : `| ${name(r)} | ${ms0(t.drag?.median)} / ${ms0(t.drag?.p90)} / ${ms0(t.drag?.max)} | ${t.idle.n} (${ms0(t.idle.n ? t.idle.longest : null)}) |`);
  }
  return out.join('\n');
}

export function readRows(tag, dir = outDir()) {
  const read = stem => { const f = join(dir, `${stem}${tag ? `-${tag}` : ''}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
  return LEVELS.flatMap(id => { const row = read(id), touch = read(`${id}-drag`); return row ? [touch ? { ...row, touch } : row] : []; });
}

function printTables(tag) {
  const rows = readRows(tag).sort((a, b) => worstOver(b) - worstOver(a));
  console.log(openTable(rows));
  console.log('');
  console.log(memoryTable(rows));
  console.log('');
  console.log(touchTable(rows));
  console.log(`\n${rows.length} of ${LEVELS.length} levels; * measured before perf-7 / perf-8 change it. Data: ${outDir()}`);
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.table) { printTables(o.tag); return; }
  await holdHeavyLock(); // one heavy job at a time (scripts/heavy.mjs)
  mkdirSync(outDir(), { recursive: true });
  if (o.walk) {
    console.log(`walk, load ${loadavg()[0].toFixed(2)}`);
    const w = await walk(o.base, o.laps);
    const file = join(outDir(), `walk${o.tag ? `-${o.tag}` : ''}.json`);
    writeFileSync(file, JSON.stringify(w, null, 1));
    console.log(`${w.rows.length} moves, context lost ${w.rows.filter(r => r.lost).length}, hung ${w.rows.filter(r => r.hung).length}${w.failed ? `, FAILED ${w.failed}` : ''}${w.errors?.length ? `, errors: ${w.errors.slice(0, 5).join(' ; ')}` : ''}. Data: ${file}`);
    return;
  }
  if (o.drag) {
    for (const id of o.only) {
      const load = loadavg()[0];
      const r = await guarded(h => dragPage(o.base, id, h), NODRAW_LIMIT);
      writeFileSync(fileOf(`${id}-drag`, o.tag), JSON.stringify({ id, load, at: new Date().toISOString(), ...r }, null, 1));
      console.log(`${id}: load ${load.toFixed(2)}, ${r.failed ? `FAILED: ${r.failed}` : `drag ${ms0(r.drag?.median)} / ${ms0(r.drag?.p90)} / ${ms0(r.drag?.max)} ms, untouched ${r.idle.n} long tasks in ${r.idle.seconds} s, longest ${ms0(r.idle.longest)} ms`}${r.errors?.length ? `; errors: ${r.errors.slice(0, 3).join(' ; ')}` : ''}`);
    }
    console.log(`data: ${outDir()}`);
    return;
  }
  for (const id of o.only) {
    const load = loadavg()[0], t0 = Date.now();
    const drawn = await guarded(h => onePage(o.base, id, true, h), DRAWN_LIMIT);
    const nodraw = await guarded(h => onePage(o.base, id, false, h), NODRAW_LIMIT);
    const row = { id, tag: o.tag, load, at: new Date().toISOString(), drawn, nodraw };
    writeFileSync(fileOf(id, o.tag), JSON.stringify(row, null, 1));
    console.log(`${id}: load ${load.toFixed(2)}, took ${((Date.now() - t0) / 1000).toFixed(0)} s. open ${s2(drawn.turnable)} / ${s2(nodraw.turnable)} s, frame ${ms0(drawn.turn?.median)} / ${ms0(nodraw.turn?.median)} ms, triangles ${k0(drawn.view?.triangles)}k, calls ${num(drawn.view?.calls)}${drawn.failed ? `; drawn FAILED: ${drawn.failed}` : ''}${nodraw.failed ? `; nothing drawn FAILED: ${nodraw.failed}` : ''}${drawn.errors?.length ? `; errors: ${drawn.errors.slice(0, 3).join(' ; ')}` : ''}`);
  }
  console.log(`data: ${outDir()}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));
  main().then(() => process.exit(0), e => { console.error(e.message || e); process.exit(1); });
}
