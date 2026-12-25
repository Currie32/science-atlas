// How long the explorer takes to open (plans/performance/first-load.md, step perf-1). A fresh headless Chrome with no cache for each run;
// the figures printed are those of the middle run (by the time until the level can be turned).
//   npx -y node@22 scripts/perf-load.mjs <baseUrl> [--profile=phone|laptop] [--runs=3] [--place=body|none] [--cpu] [--no-draw]
// <baseUrl> is the live site (https://science-atlas-32.web.app) or a local production build (`npx vite build` then `npx vite preview`).
// --place=none opens the site with no #level, as a visitor does (it starts at the body; before perf-2 at the brain). --cpu takes a processor profile of the longest
// block (needs source maps: `npx vite build --sourcemap`; without them the names are the minified ones). --no-draw replaces the WebGL draw
// calls with nothing (shaders still compile and textures still upload): the difference from a normal run is the software renderer's drawing,
// which a real phone's graphics chip does not pay.
// The times are from the start of the navigation: first picture (first contentful paint); body picture (the still picture of the body that
// index.html shows, painted; "-" where the page has none); script (the explorer's script loaded); asked (the
// package's manifest asked for); package (data.bin loaded); frame (the second animation frame after the engine exists: the first drawn one);
// turnable (the first moment after that frame with no block over 200 ms for 1 s, the engine answering; "-" when no such second comes
// within 60 s of the frame). The page is opened with ?still (no ambient motion).
// Takes the heavy-job lock (scripts/heavy.mjs). The full data goes to <checks>/perf-load/<tag>.json; a picture of run 1 beside it.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdHeavyLock } from './heavy.mjs';
import { checksDir } from './checks-dir.mjs';

export const PROFILES = {
  phone: { width: 412, height: 915, dpr: 2, mobile: true, touch: true, cpu: 4, mbit: 9, latency: 150 },
  laptop: { width: 1440, height: 900, dpr: 1, mobile: false, touch: false, cpu: 1, mbit: 50, latency: 20 },
};
export const BLOCK_MS = 200, QUIET_MS = 1000, SETTLE_MS = 60000;

// ---------- pure parts ----------
export function parseArgs(argv) {
  const o = { base: '', profile: 'phone', runs: 3, place: 'body', cpu: false, noDraw: false };
  for (const a of argv) {
    if (a.startsWith('--profile=')) o.profile = a.slice(10);
    else if (a.startsWith('--runs=')) o.runs = Number(a.slice(7));
    else if (a.startsWith('--place=')) o.place = a.slice(8) === 'none' ? '' : a.slice(8);
    else if (a === '--cpu') o.cpu = true;
    else if (a === '--no-draw') o.noDraw = true;
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else o.base = a.replace(/\/+$/, '');
  }
  if (!o.base) throw new Error('usage: perf-load.mjs <baseUrl> [--profile=phone|laptop] [--runs=3] [--place=body|none] [--cpu] [--no-draw]');
  if (!PROFILES[o.profile]) throw new Error(`--profile must be phone or laptop, not ${o.profile}`);
  if (!Number.isInteger(o.runs) || o.runs < 1) throw new Error('--runs must be a whole number of 1 or more');
  return o;
}

// the earliest moment at or after `from` with no block overlapping the next `quiet` ms; blocks are [start, length] in ms
export function turnableAt(from, blocks, quiet = QUIET_MS) {
  let t = from;
  for (const [start, length] of [...blocks].sort((a, b) => a[0] - b[0])) {
    if (start + length <= t) continue;
    if (start >= t + quiet) break;
    t = start + length;
  }
  return t;
}

// turnableAt, or null when the second after it had not yet passed when the watching ended
export function quietFrom(frame, blocks, end, quiet = QUIET_MS) {
  const t = turnableAt(frame, blocks, quiet);
  return t + quiet <= end ? t : null;
}

// the middle item by `key` (of an even number, the lower of the two middle ones)
export function middleBy(list, key) {
  const s = [...list].sort((a, b) => key(a) - key(b));
  return s[Math.floor((s.length - 1) / 2)];
}

export const longestBlock = blocks => blocks.reduce((best, b) => (!best || b[1] > best[1] ? b : best), null);

// ---------- source maps (version 3, one map per file) ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// "AAAA,CAACA;..." -> per generated line, a list of [genColumn, source, line, column, name] (absolute; name -1 when none)
export function decodeMappings(mappings) {
  const lines = [];
  let src = 0, line = 0, col = 0, name = 0;
  for (const text of mappings.split(';')) {
    const segs = [];
    let gen = 0, i = 0;
    while (i < text.length) {
      const v = [];
      while (i < text.length && text[i] !== ',') {
        let shift = 0, value = 0, digit;
        do { digit = B64.indexOf(text[i++]); value += (digit & 31) * 2 ** shift; shift += 5; } while (digit & 32);
        v.push(value & 1 ? -Math.floor(value / 2) : Math.floor(value / 2));
      }
      i++;
      gen += v[0];
      if (v.length > 1) {
        src += v[1]; line += v[2]; col += v[3];
        if (v.length > 4) name += v[4];
        segs.push([gen, src, line, col, v.length > 4 ? name : -1]);
      }
    }
    lines.push(segs);
  }
  return lines;
}

// the segment that covers (line, column) of the generated file, both 0-based, or null
export function segmentAt(lines, line, column) {
  const segs = lines[line];
  if (!segs || !segs.length || column < segs[0][0]) return null;
  let lo = 0, hi = segs.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m][0] <= column) lo = m; else hi = m - 1; }
  return { seg: segs[lo], index: lo };
}

export const shortSource = s => s.replace(/^(\.\.\/)+/, '').replace(/^.*node_modules\//, 'node_modules/').replace(/^src\//, '');

// a call frame of the minified file -> { name, file, line } in the source. map = { sources, sourcesContent, names, lines }
export function originalFrame(map, frame) {
  const hit = segmentAt(map.lines, frame.lineNumber, frame.columnNumber);
  if (!hit) return null;
  const [, src, line, column] = hit.seg;
  const file = shortSource(map.sources[src]);
  const text = (map.sourcesContent?.[src] || '').split('\n')[line] || '';
  let name = '';
  // the minified name stands just before the frame's position: the mapping there carries the source name
  if (frame.functionName) {
    const before = segmentAt(map.lines, frame.lineNumber, frame.columnNumber - frame.functionName.length);
    if (before && before.seg[4] >= 0) name = map.names[before.seg[4]];
  }
  if (!name) {
    const head = text.slice(0, column + 1);
    name = /(?:function\*?|class)\s+([\w$]+)\s*(?:extends\s+[\w$.]+\s*)?\(?$/.exec(head)?.[1]
      || /([\w$]+)\s*[:=]\s*(?:async\s*)?(?:function\*?\s*)?\(?[^()=]*$/.exec(head)?.[1]
      || /(?:^|[\s,{.])([\w$]+)\s*\($/.exec(head)?.[1]
      || '';
  }
  return { name: name || frame.functionName || '(anonymous)', file, line: line + 1 };
}

// ---------- the profile of one window ----------
// profile: a CDP Profiler.stop result; from/to in the profile's own microseconds. label(callFrame) -> text.
// Returns { total, self: [[label, ms]], inclusive: [[label, ms]], fromTop: [[label, ms]], groups: {group: ms}, stacks } for the samples in
// [from, to). fromTop: the function a script's top-level code (the work done when its modules load) is running, by name.
export function summarize(profile, from, to, label, group = () => null) {
  const byId = new Map(profile.nodes.map(n => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const labels = new Map(), lab = id => { if (!labels.has(id)) labels.set(id, label(byId.get(id).callFrame)); return labels.get(id); };
  const self = new Map(), incl = new Map(), fromTop = new Map(), groups = {}, chains = new Map();
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  let time = profile.startTime, total = 0;
  profile.samples.forEach((id, i) => {
    time += profile.timeDeltas[i];
    if (time < from || time >= to) return;
    const next = i + 1 < profile.timeDeltas.length ? profile.timeDeltas[i + 1] : 0;
    const ms = Math.max(0, next) / 1000;
    total += ms;
    add(self, lab(id), ms);
    const seen = new Set(), stack = [];
    for (let n = id; n; n = parent.get(n)) {
      stack.push(byId.get(n).callFrame);
      const k = lab(n);
      if (seen.has(k)) continue;
      seen.add(k); add(incl, k, ms);
    }
    const top = stack.findIndex(isTopLevel);
    if (top >= 0) add(fromTop, top ? label(stack[top - 1]) : '(the top-level code itself)', ms);
    const g = group(stack);
    if (g && ms) groups[g] = (groups[g] || 0) + ms;
    add(chains, stack.map((f, j) => (j < 12 ? label(f) : null)).filter(Boolean).join(' < '), ms);
  });
  const sorted = m => [...m].sort((a, b) => b[1] - a[1]);
  return { total, self: sorted(self), inclusive: sorted(incl), fromTop: sorted(fromTop), groups, stacks: sorted(chains).slice(0, 40) };
}

// a script's own top-level function, as the profiler names it
const isTopLevel = f => !!f.url && !f.functionName && f.lineNumber === 0 && f.columnNumber === 0;
const GL = /^(draw|texImage|texSubImage|texStorage|compressedTex|generateMipmap|bufferData|bufferSubData|linkProgram|compileShader|getProgram|getShader|useProgram|getUniform|getAttrib|readPixels|clear|blit|flush|finish|checkFramebuffer)/;
// what a sample of the block is doing. stack: call frames from the running one outwards; orig(frame) -> originalFrame or null
export function groupOf(stack, orig) {
  const leaf = stack[0];
  if (leaf.functionName === '(garbage collector)') return 'garbage collection';
  if (leaf.functionName === '(idle)') return 'idle';
  if (leaf.functionName === '(program)') return 'program (parse, compile, style, layout)';
  const sources = stack.map(orig);
  if ((!leaf.url && GL.test(leaf.functionName)) || sources.some(f => f && /three\.(module|core)\.js$/.test(f.file) && /^(render|compile|compileAsync|fromScene|fromEquirectangular)$/.test(f.name))) return 'compiling shaders and drawing';
  if (stack.some((f, i) => sources[i] && /^(getInstance|build)$/.test(sources[i].name))) return 'building a place';
  if (stack.some(isTopLevel)) return 'module load (top-level code of a script)';
  return 'other script';
}

export const kB = n => `${(n / 1000).toFixed(n < 10000 ? 1 : 0)} kB`;
// a short name for a file of the site: a level's files keep their level ("body/data.bin")
export const fileName = path => (/\/levels\/([a-z]+)\.[0-9a-f]+\/([^/]+)$/.exec(path)?.slice(1).join('/')) || path.split('/').pop() || 'page';
const secs = ms => (ms === null || ms === undefined ? '-' : `${(ms / 1000).toFixed(2)} s`);

// ---------- the run ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));

// runs before any script of the page: long blocks, and the frame after the engine appears
const INJECT = `(() => {
  window.__perf = { blocks: [], frame: null, picture: null };
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.identifier === 'bx-first' && window.__perf.picture === null) window.__perf.picture = e.renderTime || e.loadTime; }).observe({ type: 'element', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.blocks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  let engine;
  Object.defineProperty(window, '__explorer', { configurable: true, get: () => engine, set: v => { engine = v; requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__perf.frame === null) window.__perf.frame = performance.now(); })); } });
})();`;
const NO_DRAW = `for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) if (C.prototype[n]) C.prototype[n] = function () {};`;

async function launch(profile, base) {
  const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const tmpRoot = process.env.CHECKS_TMP || (existsSync(join(checksDir(), 'chrome-tmp')) ? join(checksDir(), 'chrome-tmp') : checksDir());
  mkdirSync(tmpRoot, { recursive: true });
  const dir = mkdtempSync(join(tmpRoot, 'perfload-'));
  const port = 9500 + Math.floor(Math.random() * 90);
  const args = ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', '--disable-background-networking', '--disable-component-update', `--window-size=${profile.width},${profile.height}`, `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`];
  // the live site is behind the session's proxy; a local server is not
  const local = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])/.test(base);
  if (!local && process.env.HTTPS_PROXY) args.push(`--proxy-server=${process.env.HTTPS_PROXY}`);
  const chrome = spawn(CHROME, [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, TMPDIR: tmpRoot } });
  const kill = () => { try { chrome.kill('SIGKILL'); } catch { /* gone */ } try { rmSync(dir, { recursive: true, force: true }); } catch { /* busy */ } };
  process.on('exit', kill);
  let page;
  for (let k = 0; k < 160 && !page; k++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } }
  if (!page) { kill(); throw new Error('Chrome did not start'); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(), listeners = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    for (const l of listeners) l(m);
  });
  const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
  const ev = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
  return { send, ev, on: l => listeners.push(l), close: () => { try { ws.close(); } catch { /* gone */ } process.off('exit', kill); kill(); } };
}

async function oneRun(o, shot) {
  const profile = PROFILES[o.profile];
  const c = await launch(profile, o.base);
  try {
    const requests = new Map(); // key -> { url, start, end, bytes }
    const errors = [];
    const net = { offline: false, latency: profile.latency, downloadThroughput: profile.mbit * 1e6 / 8, uploadThroughput: profile.mbit * 1e6 / 16 };
    c.on(async m => {
      const p = m.params || {};
      const key = p.requestId;   // the same id whichever session (page or worker) reports it
      if (m.method === 'Network.requestWillBeSent') requests.set(key, { url: p.request.url, start: p.timestamp, end: null, bytes: 0 });
      else if (m.method === 'Network.loadingFinished' && requests.has(key)) Object.assign(requests.get(key), { end: p.timestamp, bytes: p.encodedDataLength });
      else if (m.method === 'Network.loadingFailed' && requests.has(key)) { requests.get(key).end = p.timestamp; if (!p.canceled) errors.push(`request failed (${p.errorText}) ${requests.get(key).url}`); }
      else if (m.method === 'Runtime.exceptionThrown') errors.push(`exception: ${(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '?').split('\n')[0]}`);
      else if (m.method === 'Target.attachedToTarget') {
        // a worker (the level decoder): count its bytes. Its fetches are slowed with the page's (data.bin, 382 kB, took 0.49 s on the
        // phone setting); Chrome has no network emulation on a worker's own session.
        await c.send('Network.enable', {}, p.sessionId);
        await c.send('Runtime.runIfWaitingForDebugger', {}, p.sessionId);
      }
    });
    await c.send('Page.enable'); await c.send('Runtime.enable'); await c.send('Network.enable'); await c.send('Performance.enable');
    await c.send('Network.setCacheDisabled', { cacheDisabled: true });
    await c.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await c.send('Emulation.setDeviceMetricsOverride', { width: profile.width, height: profile.height, deviceScaleFactor: profile.dpr, mobile: profile.mobile });
    if (profile.touch) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await c.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
    await c.send('Network.emulateNetworkConditions', net);
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: INJECT + (o.noDraw ? NO_DRAW : '') });
    if (o.cpu) { await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start'); }
    // ?still: the ambient motion stands still. In software rendering every frame of a moving level (the brain) is a long block, so
    // it would never have a quiet second; nothing that happens before the first frame changes.
    const url = `${o.base}/?still${o.place ? `#${o.place}` : ''}`;
    await c.send('Page.navigate', { url });
    // wait: the engine exists, a frame was drawn, a quiet second followed, and (to see what comes after) 4 s with nothing left
    const t0 = Date.now();
    let perf = null, now = 0;
    while (Date.now() - t0 < 240000) {
      await sleep(500);
      const s = await c.ev('window.__perf && JSON.stringify({ ...window.__perf, now: performance.now(), place: window.__explorer ? window.__explorer.getState().placeId : null })');
      if (!s) continue;
      perf = JSON.parse(s); now = perf.now;
      if (perf.frame === null || !perf.place) continue;
      const blocks = perf.blocks.filter(b => b[1] > BLOCK_MS);
      const lastEnd = blocks.reduce((m, b) => Math.max(m, b[0] + b[1]), perf.frame);
      const busy = [...requests.values()].some(r => r.end === null && r.url.startsWith(o.base));
      if (!busy && now - lastEnd > 4000 && now >= turnableAt(perf.frame, blocks) + QUIET_MS) break;
      if (now - perf.frame > SETTLE_MS) break;   // long blocks that never stop: report no "turnable"
    }
    if (!perf || perf.frame === null) throw new Error(`no frame in ${(Date.now() - t0) / 1000} s ${errors.join(' ; ')}`);
    let cpu = null;
    if (o.cpu) cpu = (await c.send('Profiler.stop')).result.profile;
    const metrics = (await c.send('Performance.getMetrics')).result.metrics;
    const nav = metrics.find(m => m.name === 'NavigationStart').value;
    const ms = t => (t === null ? null : (t - nav) * 1000);
    const list = [...requests.values()].filter(r => r.url.startsWith(o.base));
    const find = re => list.find(r => re.test(new URL(r.url).pathname));
    // (with no level in the address the first one is the body; a build before perf-2 starts at the brain and asks for no package: '-')
    const level = o.place || 'body';
    const manifest = find(new RegExp(`/explorer/levels/${level}\\.[0-9a-f]+/manifest\\.json$`));
    const data = find(new RegExp(`/explorer/levels/${level}\\.[0-9a-f]+/data\\.bin$`));
    const script = find(/\/assets\/BodyExplorer-[^/]*\.js$/);
    const fcp = await c.ev("performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null");
    const blocks = perf.blocks.filter(b => b[1] > BLOCK_MS);
    const run = {
      url,
      times: { firstPicture: fcp, bodyPicture: perf.picture, script: script ? ms(script.end) : null, asked: manifest ? ms(manifest.start) : null, package: data ? ms(data.end) : null, frame: perf.frame, turnable: quietFrom(perf.frame, blocks, now) },
      blocks,
      bytes: { total: list.reduce((s, r) => s + r.bytes, 0), files: list.map(r => ({ path: new URL(r.url).pathname, bytes: r.bytes, start: ms(r.start), end: ms(r.end) })).sort((a, b) => b.bytes - a.bytes) },
      drawing: await c.ev('window.__explorer.info().why'), // what keeps the engine drawing when the watching ends
      errors,
    };
    if (shot) {
      const png = (await c.send('Page.captureScreenshot', { format: 'png' })).result?.data;
      if (png) writeFileSync(shot, Buffer.from(png, 'base64'));
    }
    if (cpu) {
      run.scripts = {};
      for (const n of cpu.nodes) if (n.callFrame.url.startsWith(o.base)) run.scripts[n.callFrame.url] = null;
      run.profile = cpu; run.nav = nav;
    }
    return run;
  } finally { c.close(); }
}

// the source map beside each script of the profile (a build with --sourcemap); null when there is none
async function loadMaps(urls) {
  const maps = new Map();
  for (const url of urls) {
    try {
      const res = await fetch(`${url}.map`);
      if (!res.ok || !(res.headers.get('content-type') || '').includes('json')) continue;
      const m = await res.json();
      maps.set(url, { sources: m.sources, sourcesContent: m.sourcesContent, names: m.names, lines: decodeMappings(m.mappings) });
    } catch { /* no map: minified names */ }
  }
  return maps;
}

export function frameLabel(maps) {
  const orig = frame => { const m = maps.get(frame.url); return m ? originalFrame(m, frame) : null; };
  const label = frame => {
    if (!frame.url) return frame.functionName || '(anonymous)';
    if (isTopLevel(frame)) return `(top level of ${frame.url.split('/').pop()})`;
    const o = orig(frame);
    return o ? `${o.name} ${o.file}:${o.line}` : `${frame.functionName || '(anonymous)'} ${frame.url.split('/').pop()}:${frame.lineNumber + 1}:${frame.columnNumber}`;
  };
  return { orig, label };
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  await holdHeavyLock(); // one heavy job at a time (scripts/heavy.mjs)
  const out = join(checksDir(), 'perf-load');
  mkdirSync(out, { recursive: true });
  const live = !/127\.0\.0\.1|localhost/.test(o.base);
  const tag = `${new Date().toISOString().slice(5, 19).replace(/[:T]/g, '-')}-${live ? 'live' : 'local'}-${o.profile}-${o.place || 'none'}${o.noDraw ? '-nodraw' : ''}${o.cpu ? '-cpu' : ''}`;
  const runs = [];
  for (let k = 0; k < o.runs; k++) {
    runs.push(await oneRun(o, k === 0 ? join(out, `${tag}.png`) : null));
    console.log(`run ${k + 1}: turnable ${secs(runs[k].times.turnable)}`);
  }
  const mid = middleBy(runs, r => r.times.turnable ?? Infinity);
  const t = mid.times;
  console.log(`perf-load ${mid.url} ${o.profile}${o.noDraw ? ' (nothing drawn)' : ''}${o.cpu ? ' (profiled)' : ''}: middle of ${runs.length} run(s)`);
  console.log(`  first picture ${secs(t.firstPicture)} | body picture ${secs(t.bodyPicture)} | script ${secs(t.script)} | asked ${secs(t.asked)} | package ${secs(t.package)} | first frame ${secs(t.frame)} | turnable ${secs(t.turnable)}`);
  const shown = mid.blocks.slice(0, 8), rest = mid.blocks.slice(8);
  console.log(`  blocks over ${BLOCK_MS} ms (start +length): ${shown.map(b => `${secs(b[0])} +${secs(b[1])}`).join(', ') || 'none'}${rest.length ? `, and ${rest.length} more (${secs(rest.reduce((n, b) => n + b[1], 0))} in all)` : ''}`);
  console.log(`  bytes ${kB(mid.bytes.total)}: ${mid.bytes.files.slice(0, 10).map(f => `${fileName(f.path)} ${kB(f.bytes)}`).join(', ')}`);
  const turns = runs.map(r => r.times.turnable), known = turns.filter(x => x !== null);
  console.log(`  turnable of all runs: ${turns.map(secs).join(', ')}${known.length === turns.length ? ` (spread ${((Math.max(...known) - Math.min(...known)) / t.turnable * 100).toFixed(0)} %)` : ''}`);
  if (t.turnable === null) console.log(`  still drawing after ${SETTLE_MS / 1000} s: ${mid.drawing}`);
  const errors = [...new Set(runs.flatMap(r => r.errors))];
  if (errors.length) console.log(`  errors: ${errors.slice(0, 5).join(' ; ')}`);
  if (o.cpu) {
    const maps = await loadMaps(Object.keys(mid.scripts));
    const { orig, label } = frameLabel(maps);
    const [start, length] = longestBlock(mid.blocks) || [0, 0];
    const from = mid.nav * 1e6 + start * 1000;
    const s = summarize(mid.profile, from, from + length * 1000, label, stack => groupOf(stack, orig));
    mid.block = { start, length, ...s };
    console.log(`  longest block at ${secs(start)} +${secs(length)}: ${Math.round(s.total)} ms sampled, source maps for ${maps.size} script(s)`);
    console.log(`  by kind (ms): ${Object.entries(s.groups).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v)}`).join(' | ')}`);
    console.log('  --- called from the top-level code of a script, at load (ms, share of the block)');
    for (const [k, v] of s.fromTop.slice(0, 12)) console.log(`  ${String(Math.round(v)).padStart(6)} ${String((v / s.total * 100).toFixed(1)).padStart(5)} %  ${k}`);
    console.log('  --- own time (ms, share of the block)');
    for (const [k, v] of s.self.slice(0, 20)) console.log(`  ${String(Math.round(v)).padStart(6)} ${String((v / s.total * 100).toFixed(1)).padStart(5)} %  ${k}`);
    console.log('  --- inclusive time (ms, share of the block)');
    for (const [k, v] of s.inclusive.slice(0, 20)) console.log(`  ${String(Math.round(v)).padStart(6)} ${String((v / s.total * 100).toFixed(1)).padStart(5)} %  ${k}`);
    writeFileSync(join(out, `${tag}.cpuprofile`), JSON.stringify(mid.profile));
  }
  for (const r of runs) { delete r.profile; delete r.scripts; }
  writeFileSync(join(out, `${tag}.json`), JSON.stringify({ options: o, middle: runs.indexOf(mid), runs }, null, 1));
  console.log(`  data: ${join(out, `${tag}.json`)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));
  main().then(() => process.exit(0), e => { console.error(e.message || e); process.exit(1); });
}
