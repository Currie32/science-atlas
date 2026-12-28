// A limit per level on a phone (step mob-10, plans/performance/mob-10-level-limits.md): fails when a level got heavier or slower than
// scripts/level-limits.json says, and says which level, which number and by how much. See docs/CHECKS.md, section 11b.
//   npm run build && npx -y node@22 scripts/check-level-limits.mjs [--only=a,b]    exit 1 on a failure
//   npx -y node@22 scripts/check-level-limits.mjs --write [--only=a,b]            set the counted limits from what is measured now
// It serves the finished build itself (`vite preview` on a free port of its own) and measures each level in a fresh headless Chrome at
// the phone setting of scripts/perf-levels.mjs (412x915 at 2 pixels a point, processor 4 times slower, 9 Mbit/s, cache off), motion
// paused, the draw calls emptied (renderer.info counts them all the same: it counts what three.js asks for).
//   counted: triangles and draw calls of a frame of the default view. Exact: no retry, a small margin (in the file).
//   timed:   "open" (until the level can be turned) and "block" (the longest long task after the first frame), both divided by how slow
//            this machine is now: a fixed piece of processor work, timed in the same Chrome before and after each level, over the file's
//            `calibrationMs`. A level over a timed limit is measured twice more and the middle of the three counts.
// Takes the heavy-job lock. Data: <checks>/level-limits/last.json.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { loadavg } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdHeavyLock } from './heavy.mjs';
import { checksDir } from './checks-dir.mjs';
import { PROFILES, BLOCK_MS, INJECT, NO_DRAW, quietFrom, sleep, launch, setupPage, settle } from './perf-lib.mjs';
import { LEVELS, median, holdPixelRatio, drawnInPage } from './perf-levels.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONTEND = resolve(HERE, '..');
export const LIMITS_FILE = join(HERE, 'level-limits.json');
export const COUNTED = ['triangles', 'calls'];
export const TIMED = ['open', 'block'];
const LEVEL_LIMIT = 200000;   // ms: a level that does not answer in this time has hung
const profiles = new Set();   // the profile folders of the Chromes this run started

// ---------- pure parts ----------
export function parseArgs(argv) {
  const o = { only: LEVELS, write: false };
  for (const a of argv) {
    if (a.startsWith('--only=')) o.only = a.slice(7).split(',').filter(Boolean);
    else if (a === '--write') o.write = true;
    else throw new Error(`unknown option ${a}; usage: check-level-limits.mjs [--only=id,id] [--write]`);
  }
  const bad = o.only.filter(id => !LEVELS.includes(id));
  if (bad.length) throw new Error(`unknown level ${bad.join(', ')}`);
  if (!o.only.length) throw new Error('--only names no level');
  return o;
}

// what is wrong with the file itself: missing numbers, a level that does not exist, a limit over its target with no reason.
// A level that is not in the file is not a fault of the file: it fails when it is measured (judge).
export function fileProblems(file, levels = LEVELS) {
  const bad = [];
  const positive = v => typeof v === 'number' && v > 0;
  if (!positive(file.calibrationMs)) bad.push('calibrationMs is missing');
  for (const k of TIMED) if (!positive(file.targets?.[k])) bad.push(`targets.${k} is missing`);
  for (const k of COUNTED) if (!(typeof file.margin?.[k] === 'number' && file.margin[k] >= 0)) bad.push(`margin.${k} is missing`);
  for (const [id, l] of Object.entries(file.levels || {})) {
    if (!levels.includes(id)) bad.push(`${id}: there is no such level`);
    for (const k of [...COUNTED, ...TIMED]) if (!positive(l[k])) bad.push(`${id}: ${k} is missing`);
    for (const k of TIMED) if (l[k] > file.targets?.[k] && !l.why) bad.push(`${id}: ${k} is over the target and has no "why"`);
  }
  return bad;
}

export const factorOf = (calibration, reference) => calibration / reference;

// the measured numbers with the timed ones divided by how slow the machine was
export function scaled(m, reference) {
  const factor = factorOf(m.calibration, reference);
  return { ...m, factor, open: m.open === null ? null : m.open / factor, block: m.block / factor };
}

// the number by number middle of several runs of one level (scaled runs); a run that never became quiet counts as the slowest
export function middleRuns(runs) {
  const mid = k => median(runs.map(r => (r[k] === null ? Infinity : r[k])));
  const open = mid('open');
  return { ...runs[0], open: open === Infinity ? null : open, block: mid('block'), factor: mid('factor'), runs: runs.length };
}

const text = {
  triangles: v => `${(v / 1000).toFixed(v < 100000 ? 1 : 0)}k`,
  calls: v => String(Math.round(v)),
  open: v => `${(v / 1000).toFixed(2)} s`,
  block: v => `${(v / 1000).toFixed(2)} s`,
};
const NAMES = { triangles: 'triangles', calls: 'draw calls', open: 'open time (scaled)', block: 'longest block after opening (scaled)' };

// the failures of one measured level against its limits; `keys` says which numbers to judge
export function judge(id, m, limits, keys = [...COUNTED, ...TIMED]) {
  if (m.failed) return [{ id, key: 'measure', message: `${id}: could not be measured: ${m.failed}` }];
  if (!limits) return [{ id, key: 'missing', message: `${id}: no limits in level-limits.json (add it: --write --only=${id}, then check its timed limits)` }];
  const bad = [];
  for (const e of m.errors || []) bad.push({ id, key: 'error', message: `${id}: ${e}` });
  for (const key of keys) {
    const v = m[key], max = limits[key];
    if (key === 'open' && v === null) { bad.push({ id, key, message: `${id}: it never became quiet enough to turn (limit ${text.open(max)})` }); continue; }
    if (v <= max) continue;
    bad.push({ id, key, message: `${id}: ${NAMES[key]} ${text[key](v)}, limit ${text[key](max)}, over by ${text[key](v - max)} (${Math.round((v / max - 1) * 100)} %)` });
  }
  return bad;
}

export function lineFor(id, m, limits, bad) {
  const head = `${id.padEnd(16)} ${bad.length ? 'FAIL' : 'ok  '}`;
  if (m.failed) return `${head}  ${m.failed}`;
  const part = key => `${key === 'calls' ? 'calls' : key} ${m[key] === null ? '-' : text[key](m[key])}${limits ? ` (${text[key](limits[key])})` : ''}${bad.some(b => b.key === key) ? ' OVER' : ''}`;
  return `${head}  ${[...COUNTED, ...TIMED].map(part).join('  ')}  machine x${m.factor.toFixed(2)}${m.runs > 1 ? ` (middle of ${m.runs})` : ''}`;
}

// the counted limits of what was measured, with the margin: triangles up to the next 1000; draw calls at least one more
export function countedLimits(m, margin) {
  const up = (v, step) => Math.ceil(Math.round(v * 1000) / 1000 / step) * step;   // (rounded first: 100 * 1.1 is 110.00000000000001)
  return { triangles: up(m.triangles * (1 + margin.triangles), 1000), calls: Math.max(up(m.calls * (1 + margin.calls), 1), m.calls + 1) };
}

// the file with new counted limits for the measured levels; timed limits and reasons stay (a new level gets the targets)
export function withCounted(file, measured) {
  const levels = { ...file.levels };
  for (const [id, m] of Object.entries(measured)) levels[id] = { ...(levels[id] || file.targets), ...countedLimits(m, file.margin) };
  const order = Object.keys(levels).sort((a, b) => LEVELS.indexOf(a) - LEVELS.indexOf(b));
  return { ...file, levels: Object.fromEntries(order.map(id => [id, levels[id]])) };
}

// one line a level, so a changed limit is one changed line
export function formatFile(file) {
  const one = o => `{ ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;
  const { levels, ...rest } = file;
  const head = Object.entries(rest).map(([k, v]) => `  ${JSON.stringify(k)}: ${v && typeof v === 'object' ? one(v) : JSON.stringify(v)},`);
  const rows = Object.entries(levels).map(([id, { triangles, calls, open, block, ...more }]) => `    ${JSON.stringify(id)}: ${one({ triangles, calls, open, block, ...more })}`);
  return `{\n${head.join('\n')}\n  "levels": {\n${rows.join(',\n')}\n  }\n}\n`;
}

// ---------- the server ----------
const freePort = () => new Promise((res, rej) => {
  const s = createServer();
  s.on('error', rej);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); });
});

// `vite preview` as this process's own child (the listener itself, no npx in between), killed when this process ends
async function serve() {
  if (!existsSync(join(FRONTEND, 'dist', 'index.html'))) throw new Error('no build to serve: run npm run build first');
  const port = await freePort();
  const server = spawn(process.execPath, [join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: FRONTEND, stdio: ['ignore', 'ignore', 'pipe'] });
  let errors = '';
  server.stderr.on('data', d => { errors += d; });
  process.on('exit', () => server.kill('SIGKILL'));
  const base = `http://127.0.0.1:${port}`;
  for (let k = 0; k < 120 && server.exitCode === null; k++) {
    await sleep(250);
    try { if ((await fetch(base)).ok && server.exitCode === null) return { base, pid: server.pid }; } catch { /* not up yet */ }
  }
  throw new Error(`vite preview did not start on port ${port} ${errors.trim()}`);
}

// ---------- one level ----------
// the fixed piece of work: float maths, many small objects, a sort and string keys, as building a level does
function fixedWork(rounds) {
  let sum = 0;
  for (let r = 0; r < rounds; r++) {
    const a = new Float32Array(60000);
    for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * 0.001 + r) * Math.sqrt(i + 1);
    const list = [];
    for (let i = 0; i < 4000; i++) list.push({ x: a[i * 7], y: a[i * 11], key: 'k' + (i % 97) });
    list.sort((p, q) => p.x - q.x);
    const seen = new Map();
    for (const p of list) seen.set(p.key, (seen.get(p.key) || 0) + p.y);
    sum += seen.get('k1');
  }
  return sum;
}
const WORK_ROUNDS = 24, HELPERS = 2;

// run in the page: the time until the page's thread and two helper threads have each done the work. Opening a level uses more than one
// thread, so on a busy machine it slows more than one thread alone would say. The page's thread is slowed by the phone setting, the
// helpers are not (they get as many rounds more, so that all three are busy about as long).
function workInPage(source, rounds, helpers, slowing) {
  const run = new Function(`return (${source})`)();
  const url = URL.createObjectURL(new Blob([`const run = ${source}; onmessage = e => postMessage(e.data ? run(e.data) : 0);`], { type: 'text/javascript' }));
  const workers = Array.from({ length: helpers }, () => new Worker(url));
  const ask = (w, n) => new Promise(done => { w.onmessage = done; w.postMessage(n); });
  return Promise.all(workers.map(w => ask(w, 0))).then(async () => {
    const t0 = performance.now();
    const others = workers.map(w => ask(w, rounds * slowing));
    run(rounds);
    await Promise.all(others);
    const ms = performance.now() - t0;
    workers.forEach(w => w.terminate());
    URL.revokeObjectURL(url);
    return ms;
  });
}

async function work(c, times) {
  const out = [];
  for (let k = 0; k < times; k++) {
    const ms = await c.ev(`(${workInPage.toString()})(${JSON.stringify(fixedWork.toString())}, ${WORK_ROUNDS}, ${HELPERS}, ${PROFILES.phone.cpu})`);
    if (ms) out.push(ms);
  }
  return out;
}

async function onePage(base, id, hold) {
  const profile = PROFILES.phone;
  const c = await launch(profile, base, 'perflim-');
  hold.c = c;
  profiles.add(c.dir);
  try {
    const { requests, errors } = await setupPage(c, profile, `${INJECT}(${holdPixelRatio.toString()})(window);${NO_DRAW}`);
    await work(c, 1);   // warm-up: the first run also compiles the work
    const before = await work(c, 5);
    await c.send('Page.navigate', { url: `${base}/?still#${id}` });
    const { perf, now, waited } = await settle(c, base, requests, { timeout: 150000 });
    if (!perf || perf.frame === null) throw new Error(`no frame in ${waited / 1000} s ${errors.join(' ; ')}`);
    const blocks = perf.blocks.filter(b => b[1] > BLOCK_MS);
    const open = quietFrom(perf.frame, blocks, now);
    const block = Math.max(0, ...perf.blocks.filter(b => b[0] >= perf.frame).map(b => b[1]));
    // what a level asks for after opening (tiles) may still be on its way: the same counts twice running
    let view = null, same = 0;
    for (let k = 0; k < 30 && same < 2; k++) {
      await sleep(700);
      const v = await c.ev(`(${drawnInPage.toString()})()`);
      if (!v) break;
      same = view && v.triangles === view.triangles && v.calls === view.calls ? same + 1 : 0;
      view = v;
    }
    if (!view?.triangles) throw new Error(`no frame's counts ${errors.join(' ; ')}`);
    await c.send('Page.navigate', { url: 'about:blank' });
    const after = await work(c, 5);
    const calibration = median([...before, ...after]);
    if (!calibration) throw new Error('the fixed piece of work could not be timed');
    return { triangles: view.triangles, calls: view.calls, open, block, calibration, work: [...before, ...after].map(Math.round), errors: [...new Set(errors)] };
  } finally { c.close(); hold.c = null; }
}

async function measure(base, id) {
  const hold = {};
  let timer;
  try {
    return await Promise.race([
      onePage(base, id, hold),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`hung: no answer in ${LEVEL_LIMIT / 1000} s`)), LEVEL_LIMIT); }),
    ]);
  } catch (e) {
    return { failed: String(e.message || e) };
  } finally {
    clearTimeout(timer);
    hold.c?.close();
  }
}

// ---------- the run ----------
async function main() {
  const o = parseArgs(process.argv.slice(2));
  const file = JSON.parse(readFileSync(LIMITS_FILE, 'utf8'));
  const broken = fileProblems(file);
  if (broken.length) throw new Error(`level-limits.json: ${broken.join('; ')}`);
  await holdHeavyLock();   // one heavy job at a time (scripts/heavy.mjs)
  const t0 = Date.now();
  const { base, pid } = await serve();
  console.log(`serving the build at ${base} (pid ${pid}); ${o.only.length} level(s), load ${loadavg()[0].toFixed(2)}`);
  const record = {}, failures = [];
  for (const id of o.only) {
    const limits = file.levels[id];
    const run = async () => { const m = await measure(base, id); return m.failed ? m : scaled(m, file.calibrationMs); };
    let m = await run();
    // Chrome that did not start, or a hang, can be chance too: one more try
    if (m.failed) { console.log(`${id}: ${m.failed}; trying once more`); m = await run(); }
    if (o.write) {
      failures.push(...judge(id, m, limits || {}, []));   // no numbers judged: only a level that failed or threw
      record[id] = { ...m };
      console.log(m.failed ? `${id.padEnd(16)} FAIL  ${m.failed}` : `${id.padEnd(16)} triangles ${m.triangles}  calls ${m.calls}  (open ${m.open === null ? '-' : text.open(m.open)}, block ${text.block(m.block)}, machine x${m.factor.toFixed(2)})`);
      continue;
    }
    let bad = judge(id, m, limits);
    // a time over its limit can be chance: measure twice more, the middle counts
    if (limits && !m.failed && bad.some(b => TIMED.includes(b.key))) {
      const runs = [m];
      for (let k = 0; k < 2; k++) { const again = await run(); if (!again.failed) runs.push(again); }
      console.log(`${id}: over a timed limit; measured ${runs.length} times: open ${runs.map(r => (r.open === null ? '-' : text.open(r.open))).join(', ')}; block ${runs.map(r => text.block(r.block)).join(', ')}`);
      if (runs.length === 3) m = middleRuns(runs);
      bad = judge(id, m, limits);
    }
    record[id] = { ...m, limits, over: bad.map(b => b.key) };
    failures.push(...bad);
    console.log(lineFor(id, m, limits, bad));
  }
  const dir = join(checksDir(), 'level-limits');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'last.json'), JSON.stringify({ at: new Date().toISOString(), calibrationMs: file.calibrationMs, levels: record }, null, 1));
  // a dying Chrome's helpers can write into its folder after it was removed: remove them all again once they are gone
  await sleep(1000);
  for (const dir of profiles) rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  const calibrations = Object.values(record).map(m => m.calibration).filter(Boolean);
  console.log(`${o.only.length} level(s) in ${Math.round((Date.now() - t0) / 1000)} s; the fixed work took ${calibrations.length ? median(calibrations).toFixed(0) : '-'} ms (the limits' machine: ${file.calibrationMs} ms). Data: ${join(dir, 'last.json')}`);
  if (o.write) {
    const measured = Object.fromEntries(Object.entries(record).filter(([, m]) => !m.failed && !m.errors.length));
    writeFileSync(LIMITS_FILE, formatFile(withCounted(file, measured)));
    console.log(`counted limits of ${Object.keys(measured).length} level(s) written to scripts/level-limits.json; timed limits are written by hand`);
  }
  if (failures.length) { console.log(`${failures.length} problem(s):\n${failures.map(f => ` - ${f.message}`).join('\n')}`); return 1; }
  if (!o.write) console.log('No level is over its limits.');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Ctrl-C: end through process.exit, so the server and Chrome are killed (their 'exit' handlers)
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));
  main().then(code => process.exit(code), e => { console.error(e.message || e); process.exit(2); });
}
