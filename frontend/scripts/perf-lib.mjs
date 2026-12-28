// What the two load measurements share (scripts/perf-load.mjs, step perf-1; scripts/perf-levels.mjs, step mob-1): the two device
// profiles, the "can be turned" rule, the code injected into the page, a fresh headless Chrome and the wait until a level is quiet.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { checksDir } from './checks-dir.mjs';

export const PROFILES = {
  phone: { width: 412, height: 915, dpr: 2, mobile: true, touch: true, cpu: 4, mbit: 9, latency: 150 },
  laptop: { width: 1440, height: 900, dpr: 1, mobile: false, touch: false, cpu: 1, mbit: 50, latency: 20 },
};
export const BLOCK_MS = 200, QUIET_MS = 1000, SETTLE_MS = 60000;

// ---------- pure parts ----------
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

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the page side ----------
// runs before any script of the page: long blocks, and the frame after the engine appears
export const INJECT = `(() => {
  window.__perf = { blocks: [], frame: null, picture: null };
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.identifier === 'bx-first' && window.__perf.picture === null) window.__perf.picture = e.renderTime || e.loadTime; }).observe({ type: 'element', buffered: true });
  new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.blocks.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  let engine;
  Object.defineProperty(window, '__explorer', { configurable: true, get: () => engine, set: v => { engine = v; requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__perf.frame === null) window.__perf.frame = performance.now(); })); } });
})();`;
export const NO_DRAW = `for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear', 'blitFramebuffer']) if (C.prototype[n]) C.prototype[n] = function () {};`;

// ---------- Chrome ----------
export async function launch(profile, base, prefix = 'perfload-') {
  const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const tmpRoot = process.env.CHECKS_TMP || (existsSync(join(checksDir(), 'chrome-tmp')) ? join(checksDir(), 'chrome-tmp') : checksDir());
  mkdirSync(tmpRoot, { recursive: true });
  const dir = mkdtempSync(join(tmpRoot, prefix));
  const port = 9500 + Math.floor(Math.random() * 90);
  const args = ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--no-first-run', '--disable-background-networking', '--disable-component-update', `--window-size=${profile.width},${profile.height}`, `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`];
  // the live site is behind the session's proxy; a local server is not
  const local = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])/.test(base);
  if (!local && process.env.HTTPS_PROXY) args.push(`--proxy-server=${process.env.HTTPS_PROXY}`);
  const chrome = spawn(CHROME, [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, TMPDIR: tmpRoot } });
  const kill = () => { try { chrome.kill('SIGKILL'); } catch { /* gone */ } try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* busy */ } };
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
  return { send, ev, dir, pid: chrome.pid, on: l => listeners.push(l), close: () => { try { ws.close(); } catch { /* gone */ } process.off('exit', kill); kill(); } };
}

// The page's requests and errors, and the device: cache off, screen, touch, processor, network, the injected code (`inject`).
export async function setupPage(c, profile, inject) {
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
  await c.send('Page.addScriptToEvaluateOnNewDocument', { source: inject });
  return { requests, errors };
}

// After the navigation: the engine exists, a frame was drawn, a quiet second followed, and (to see what comes after) 4 s with nothing
// left; or SETTLE_MS after the frame with long blocks that never stop. Returns { perf, now } (perf null when the page never answered).
export async function settle(c, base, requests, { timeout = 240000, onTick = null } = {}) {
  const t0 = Date.now();
  let perf = null, now = 0;
  while (Date.now() - t0 < timeout) {
    await sleep(500);
    if (onTick) onTick();
    const s = await c.ev('window.__perf && JSON.stringify({ ...window.__perf, now: performance.now(), place: window.__explorer ? window.__explorer.getState().placeId : null })');
    if (!s) continue;
    perf = JSON.parse(s); now = perf.now;
    if (perf.frame === null || !perf.place) continue;
    const blocks = perf.blocks.filter(b => b[1] > BLOCK_MS);
    const lastEnd = blocks.reduce((m, b) => Math.max(m, b[0] + b[1]), perf.frame);
    const busy = [...requests.values()].some(r => r.end === null && r.url.startsWith(base));
    if (!busy && now - lastEnd > 4000 && now >= turnableAt(perf.frame, blocks) + QUIET_MS) break;
    if (now - perf.frame > SETTLE_MS) break;   // long blocks that never stop: report no "turnable"
  }
  return { perf, now, waited: Date.now() - t0 };
}
