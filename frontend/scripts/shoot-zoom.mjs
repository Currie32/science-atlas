// Frames of the zoom from one explorer place into its child, captured continuously through the transition and for a few seconds after
// arrival (to check that the child shows the same object as its parent). Needs Node 22+ and Google Chrome; software rendering only.
//   node scripts/shoot-zoom.mjs <baseUrl> <fromPlace> <step> <toPlace> <outDir> [WxH] [afterMs] [everyMs] [look]
//   <toPlace> may be '..': go Up one level (window.__explorer.up()), for the way back out.
// The page runs on a stepped clock: performance.now() is frozen just before the move and advanced by `everyMs` (default 150) between frames, so a
// frame is a fixed moment of the transition however slow the software renderer is. (Chrome's virtual-time policy was tried first and stalled the
// screenshot after the first frame: the capture waits for a frame the paused page never draws.)
import { spawn } from 'node:child_process';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl, detailMode } from './explorer-url.mjs';
process.env.EXPLORER_URL_QUIET = '1';   // the last line says which budget
await holdHeavyLock(); // one heavy job at a time (scripts/heavy.mjs)
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [base, from, step, to, outDir, size = '1440x900', afterMs = '5000', everyMs = '150', look = ''] = process.argv.slice(2);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dbg = (...a) => { if (process.env.ZOOM_DEBUG) console.error('[zoom]', ...a); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [W, H] = size.split('x').map(Number);
const port = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bxzoom-'))}`, 'about:blank']);
let page;
for (let k = 0; k < 40 && !page; k++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
let onBudget = null;
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } else if (m.method === 'Emulation.virtualTimeBudgetExpired' && onBudget) { const f = onBudget; onBudget = null; f(); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { for (let k = 0; k < 40; k++) { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r && r.result) return r.result.value; await sleep(250); } throw new Error('page did not answer'); };
await send('Page.enable'); await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const real = performance.now.bind(performance); let frozen = null;
  performance.now = () => (frozen === null ? real() : frozen);
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(() => cb(performance.now()));
  window.__clk = { freeze() { frozen = real(); }, step(ms) { if (frozen !== null) frozen += ms; } }; })();` });
const out = resolve(outDir); mkdirSync(out, { recursive: true });
await send('Page.navigate', { url: explorerUrl(base, from) });
for (let k = 0; k < 200 && !(await ev(`!!window.__explorer && window.__explorer.getState().placeId === '${from}' && !window.__explorer.isTransitioning()`)); k++) await sleep(250);
dbg('place ready');
await sleep(2500);
await ev(`window.__explorer.goToStep(${step}); window.__explorer.pause(); 1`);
if (look) await ev(`window.__explorer.setLook('${look}'); 1`);
await sleep(1500);
for (let k = 0; k < 100; k++) { const why = (await ev('window.__explorer.info().why')) || ''; if (!/flight|transition/.test(why)) break; await sleep(200); }
await sleep(800); dbg('settled');
let vt = 0, n = 0, arrivedAt = 0;
await ev('window.__clk.freeze(); 1');
const goal = to === '..' ? null : to;
await ev(goal ? `window.__explorer.goTo('${to}'); 1` : 'window.__explorer.up(); 1');
const frames = n => ev(`new Promise(r => { let k = ${n}; const f = () => (--k <= 0 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
const shot = async () => { const name = String(++n).padStart(3, '0') + `-${vt}ms`; writeFileSync(join(out, name + '.png'), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); return name; };
for (let k = 0; k < 600; k++) {
  await ev(`window.__clk.step(${Number(everyMs)}); 1`); vt += Number(everyMs); await frames(3);
  const st = JSON.parse(await ev('JSON.stringify({ p: window.__explorer.getState().placeId, t: window.__explorer.isTransitioning() })'));
  dbg('state', JSON.stringify(st)); if (st.p !== from && (goal ? st.p === goal : true) && !st.t && !arrivedAt) arrivedAt = vt;
  await shot(); dbg('shot', n);
  if (arrivedAt && vt - arrivedAt > Number(afterMs)) break;
}
console.log(`${n} frames in ${out}; arrived after ${arrivedAt || 'never'} ms of page time, detail ${detailMode}`);
chrome.kill();
process.exit(0);
