// Live load check: opens every place of the Body Explorer in headless Chrome (software rendering) and checks that it loads.
// For each place in the registry (ids read from the code by scripts/places-ids.mjs, never typed by hand) it opens
// <baseUrl>/?detail=low#<place> on a fresh page and waits until window.__explorer reports that place and is not transitioning
// (60 s per place). It records page errors (Runtime.exceptionThrown), console errors and failed requests (HTTP status 400 or more,
// or a request that failed). One line per place: PASS/FAIL, load time, errors. Exits 1 if any place fails.
//   npx -y node@22 scripts/check-places-load.mjs <baseUrl> [--only=a,b] [--detail=full]
// <baseUrl> is a dev server (http://127.0.0.1:5233) or the live site (https://science-atlas-32.web.app). Needs Node 22+ (global
// WebSocket) and Google Chrome. Takes the heavy-job lock (scripts/heavy.mjs).
import { spawn, execFileSync } from 'node:child_process';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl } from './explorer-url.mjs';
await holdHeavyLock(); // one heavy job at a time (scripts/heavy.mjs)
import { mkdtempSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksDir } from './checks-dir.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const base = (args.find(a => !a.startsWith('--')) || 'http://127.0.0.1:5231').replace(/\/+$/, '');
const only = args.find(a => a.startsWith('--only='))?.slice(7).split(',');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TIMEOUT = Number(process.env.PL_TIMEOUT_MS) || 60000;
const W = 900, H = 620;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// the place ids, read from the registry by vite-node (the places import three.js), run with this same Node
function placeIds() {
  const viteNode = join(HERE, '..', 'node_modules', 'vite-node', 'vite-node.mjs');
  const out = execFileSync(process.execPath, [viteNode, join(HERE, 'places-ids.mjs')], { cwd: join(HERE, '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  return JSON.parse(out.trim().split('\n').pop());
}
const all = placeIds();
const PLACES = only || all;
for (const id of PLACES) if (!all.includes(id)) { console.error(`unknown place "${id}" (registry: ${all.join(', ')})`); process.exit(2); }

// Chrome's profile goes under TMPDIR, which is the checks folder's chrome-tmp when that exists
const tmpRoot = process.env.TMPDIR || (existsSync(join(checksDir(), 'chrome-tmp')) ? join(checksDir(), 'chrome-tmp') : '');
if (tmpRoot) mkdirSync(tmpRoot, { recursive: true });
const profile = mkdtempSync(join(tmpRoot || process.env.TMPDIR || '.', 'plload-'));
const port = 9400 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, ...(tmpRoot ? { TMPDIR: tmpRoot } : {}) } });
const cleanup = () => { try { chrome.kill('SIGKILL'); } catch { /* gone */ } try { rmSync(profile, { recursive: true, force: true }); } catch { /* busy */ } };
process.on('exit', cleanup);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { cleanup(); process.exit(130); });

let page;
for (let k = 0; k < 160 && !page; k++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } }
if (!page) { console.error('Chrome did not start'); process.exit(2); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
let errors = [];            // of the place being loaded
const requests = new Map(); // requestId -> url
const note = s => { if (!errors.includes(s)) errors.push(s); };
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); return; }
  const p = m.params || {};
  switch (m.method) {
    case 'Runtime.exceptionThrown': note(`exception: ${(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '?').split('\n')[0]}`); break;
    case 'Runtime.consoleAPICalled': if (p.type === 'error') note(`console.error: ${(p.args || []).map(a => a.value ?? a.description ?? '').join(' ').slice(0, 200)}`); break;
    case 'Network.requestWillBeSent': requests.set(p.requestId, p.request.url); break;
    case 'Network.responseReceived': if (p.response.status >= 400) note(`HTTP ${p.response.status} ${p.response.url}`); break;
    case 'Network.loadingFailed': if (!p.canceled) note(`request failed (${p.errorText}) ${requests.get(p.requestId) || ''}`); break;
  }
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r && r.result ? r.result.value : undefined; };
const reached = place => ev(`(() => { try { return !!window.__explorer && window.__explorer.getState().placeId === '${place}' && !window.__explorer.isTransitioning(); } catch (e) { return false; } })()`);

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
let fails = 0;
for (const place of PLACES) {
  await send('Page.navigate', { url: 'about:blank' });   // a fresh page for every place: no state leaks from the one before
  errors = []; requests.clear();
  const t0 = Date.now();
  let ok = false, why = '';
  await send('Page.navigate', { url: explorerUrl(base, place) });
  while (Date.now() - t0 < TIMEOUT) {
    if (await reached(place).catch(() => false)) { ok = true; break; }
    await sleep(500);
  }
  const ms = Date.now() - t0;
  if (!ok) why = `never reached ${place} in ${TIMEOUT / 1000} s`;
  else await sleep(1000);   // a moment for late errors (a texture, a second package)
  const loadError = await ev("(document.body && /could not load|not load this level/i.test(document.body.innerText)) ? document.body.innerText.slice(0, 160) : ''");
  if (loadError) { ok = false; why = `page shows: ${loadError.replace(/\s+/g, ' ')}`; }
  if (errors.length) ok = false;
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${place} ${(ms / 1000).toFixed(1)} s${why ? ' | ' + why : ''}${errors.length ? ` | ${errors.length} error(s): ${errors.join(' ; ')}` : ''}`);
}
console.log(fails ? `${fails} of ${PLACES.length} place(s) failed to load` : `all ${PLACES.length} places loaded`);
cleanup();
process.exit(fails ? 1 : 0);
