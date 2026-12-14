// Measures how the free camera turns under a drag, at any level, in a real headless browser (software rendering): for each place,
// mouse drags (and, with --touch, one-finger touch drags on an iPhone 13 sized view) of 100 and 300 px, horizontal and vertical,
// pressed (a) in the middle of the object, (b) on its edge or a thin part (the hit farthest from the middle of the view: at the body the
// hand), (c) on the background (no surface under the press). Per case it prints the degrees the view turned, where the object's centre
// (the place's default target) ends up on screen, how far it moved, whether it is still inside the middle half of the view and whether it
// left the view. The press points are found with the engine's own ray (window.__explorer.navInfo().pick).
//   node scripts/measure-camera-drag.mjs <baseUrl> [outDir] [--only=body,brain,neuronCell] [--touch] [--strip=body,brain] [--press=a,b,c] [--detail=full]
// --strip writes a four-frame contact sheet (0, 100, 200, 300 px) of one horizontal drag pressed on the chosen (--at) or else the edge point of those places.
// Needs Node 22+ (global WebSocket) and Google Chrome. The table goes to stdout (markdown) and to <outDir>/drag-<mode>.json.
import { spawn } from 'node:child_process';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl } from './explorer-url.mjs';
import { checksDir } from './checks-dir.mjs';
await holdHeavyLock(); // one heavy job at a time (scripts/heavy.mjs)
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const pos = args.filter(a => !a.startsWith('--'));
const base = pos[0] || 'http://127.0.0.1:5231';
const OUT = resolve(pos[1] || 'camera-drag');
const opt = k => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3).split(',');
const PLACES = opt('only') || ['body', 'brain', 'neuronCell'];
const STRIP = opt('strip') || [];
const PRESS = opt('press') || ['a', 'b', 'c', 'd'];
const TOUCH = args.includes('--touch');
// --at=place:fx:fy[,place:fx:fy]: one more press point, d, at a fraction of the canvas (at the body, the hand); the strip uses it when given
const AT = Object.fromEntries((opt('at') || []).map(a => { const [pl, fx, fy] = a.split(':'); return [pl, { fx: Number(fx), fy: Number(fy) }]; }));
// --zoom=place:f[,place:f]: first move the camera to f times its distance from the view target (f < 1 goes in), and measure the surface point under the middle
// of the view instead of the place's centre (what you are looking at when zoomed in: it must stay where it is)
const ZOOM = Object.fromEntries((opt('zoom') || []).map(a => { const [pl, f] = a.split(':'); return [pl, Number(f)]; }));
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VIEW = TOUCH ? { w: 390, h: 844 } : { w: 1100, h: 820 };
const FOV = 35;   // degrees, vertical (transition.js)
mkdirSync(OUT, { recursive: true });

const tmp = join(checksDir(), 'chrome-tmp');
mkdirSync(tmp, { recursive: true });
const profile = mkdtempSync(join(tmp, 'camdrag-'));
const port = 9400 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${VIEW.w},${VIEW.h}`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, TMPDIR: tmp } });
const killChrome = () => { try { chrome.kill('SIGKILL'); } catch { /* gone */ } };
process.on('exit', killChrome);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { killChrome(); process.exit(130); });

let page;
for (let k = 0; k < 160 && !page; k++) { await sleep(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { for (let k = 0; k < 60; k++) { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r && r.result) return r.result.value; await sleep(250); } throw new Error('page did not answer'); };
const frames = n => ev(`new Promise(res => { if (window.__bxf === undefined) { window.__bxf = 0; const tick = () => { window.__bxf++; requestAnimationFrame(tick); }; requestAnimationFrame(tick); } const t = window.__bxf + ${n}; const lim = performance.now() + 240000; const f = () => (window.__bxf >= t || performance.now() > lim) ? res(window.__bxf) : requestAnimationFrame(f); requestAnimationFrame(f); })`);
const pose = () => ev('JSON.stringify(window.__explorer.cameraPose())').then(JSON.parse);
// the canvas only (not the page's panel)
const shotB64 = async () => { const r = await ev(`(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, scale: 1 }); })()`); return (await send('Page.captureScreenshot', { format: 'png', clip: JSON.parse(r) })).data; };

// ---------- vector maths for the measurements ----------
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const len = a => Math.hypot(...a);
const norm = a => { const l = len(a); return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const deg = r => r * 180 / Math.PI;
// where a world point lands on screen for a camera at pos looking at target (world up): { nx, ny } in -1..1 (y up), or null behind
function project(pos, target, point, aspect) {
  const f = norm(sub(target, pos)), right = norm(cross(f, [0, 1, 0])), up = cross(right, f);
  const d = sub(point, pos), z = dot(d, f);
  if (z <= 0) return null;
  const t = Math.tan(FOV * Math.PI / 360);
  return { nx: dot(d, right) / z / (t * aspect), ny: dot(d, up) / z / t };
}
function turned(p0, p1) {
  const f0 = norm(sub(p0.target, p0.pos)), f1 = norm(sub(p1.target, p1.pos));
  const yaw = deg(Math.atan2(f1[0], f1[2]) - Math.atan2(f0[0], f0[2])), pitch = deg(Math.asin(f1[1]) - Math.asin(f0[1]));
  return { yaw: ((yaw + 540) % 360) - 180, pitch, total: deg(Math.acos(Math.max(-1, Math.min(1, dot(f0, f1))))) };
}

// ---------- input ----------
const STEPS = 12;
async function drag(press, dx, dy, { between = 0, onStep = null } = {}) {
  const x0 = press.x, y0 = press.y;
  if (TOUCH) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
    for (let i = 1; i <= STEPS; i++) {
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / STEPS, y: y0 + dy * i / STEPS, id: 1 }] });
      if (between) await frames(between);
      if (onStep) await onStep(i);
    }
  } else {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= STEPS; i++) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + dx * i / STEPS, y: y0 + dy * i / STEPS, button: 'left', buttons: 1 });
      if (between) await frames(between);
      if (onStep) await onStep(i);
    }
  }
  const p = await pose();   // the pose while the pointer is still down (the release retargets)
  p.pivot = JSON.parse(await ev('JSON.stringify(window.__explorer.navInfo().pivot ?? null)'));
  if (TOUCH) await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x0 + dx, y: y0 + dy, button: 'left', buttons: 0, clickCount: 1 });
  return p;
}
// one jump: the whole drag in one pointer event (a dropped frame)
async function jump(press, dx, dy) {
  if (TOUCH) {
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: press.x, y: press.y, id: 1 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: press.x + dx, y: press.y + dy, id: 1 }] });
  } else {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: press.x, y: press.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: press.x, y: press.y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: press.x + dx, y: press.y + dy, button: 'left', buttons: 1 });
  }
  const p = await pose();
  p.pivot = JSON.parse(await ev('JSON.stringify(window.__explorer.navInfo().pivot ?? null)'));
  if (TOUCH) await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: press.x + dx, y: press.y + dy, button: 'left', buttons: 0, clickCount: 1 });
  return p;
}

// the press points: scan the canvas with the engine's own ray
const SCAN_JS = `(() => {
  const cv = document.querySelector('canvas'), r = cv.getBoundingClientRect(), out = [];
  const nav = window.__explorer.navInfo();
  const NX = 41, NY = 27;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = r.left + r.width * (0.02 + 0.96 * i / (NX - 1)), y = r.top + r.height * (0.02 + 0.96 * j / (NY - 1));
    if (document.elementFromPoint(x, y) !== cv) continue;
    const p = nav.pick(x, y);
    if (p) out.push({ x, y, hit: p.hit, dist: p.dist });
  }
  return JSON.stringify({ w: r.width, h: r.height, left: r.left, top: r.top, pts: out });
})()`;
function choose(scan) {
  const cx = scan.left + scan.w / 2, cy = scan.top + scan.h / 2;
  const nd = p => Math.hypot((p.x - cx) / (scan.w / 2), (p.y - cy) / (scan.h / 2));
  const hits = scan.pts.filter(p => p.hit), miss = scan.pts.filter(p => !p.hit);
  const out = {};
  if (hits.length) {
    out.a = hits.reduce((b, p) => nd(p) < nd(b) ? p : b);
    // the edge or thin part: the surface farthest to the side of the middle of the view (at the body, a hand; ties by the full distance)
    const side = p => Math.abs(p.x - cx) / (scan.w / 2) + 0.01 * nd(p);
    out.b = hits.reduce((b, p) => side(p) > side(b) ? p : b);
  }
  if (miss.length) {
    const want = { x: scan.left + scan.w * 0.12, y: cy };
    out.c = miss.reduce((b, p) => Math.hypot(p.x - want.x, p.y - want.y) < Math.hypot(b.x - want.x, b.y - want.y) ? p : b);
  }
  return { out, nd, hits: hits.length, total: scan.pts.length };
}

await send('Page.enable'); await send('Runtime.enable');
if (TOUCH) {
  await send('Emulation.setDeviceMetricsOverride', { width: VIEW.w, height: VIEW.h, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1' });
} else {
  await send('Emulation.setDeviceMetricsOverride', { width: VIEW.w, height: VIEW.h, deviceScaleFactor: 1, mobile: false });
}

const rows = [];
const NAMES = { a: 'middle', b: 'edge', c: 'background', d: 'chosen' };
const DRAGS = [['x', 100, 0], ['x', 300, 0], ['y', 0, 100], ['y', 0, 300]];
for (const place of PLACES) {
  try {
    await send('Page.navigate', { url: 'about:blank' });   // a new page for every place (a hash-only change would not load one)
    await sleep(300);
    await send('Page.navigate', { url: explorerUrl(base, place) });
    const until = Date.now() + 20 * 60 * 1000;
    while (!(await ev(`!!window.__explorer && window.__explorer.getState().placeId === '${place}' && !window.__explorer.isTransitioning()`).catch(() => false))) {
      if (Date.now() > until) throw new Error('never reached the place');
      await sleep(1000);
    }
    for (let k = 0; k < 40; k++) { await frames(3); const w = await ev('window.__explorer.info().why'); if (!/flight|transition/.test(w || '')) break; }
    await frames(5);
    const meta = JSON.parse(await ev(`(async () => { const r = await import('/src/lib/explorer/registry.js'); const p = r.get('${place}'); return JSON.stringify({ target: p.camera.target }); })()`));
    let start = await pose();
    if (ZOOM[place]) {
      const f = ZOOM[place], p = start.pos.map((v, i) => start.target[i] + (v - start.target[i]) * f);
      await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(start.target)}); 1`); await frames(6);
      start = await pose();
    }
    const scan = JSON.parse(await ev(SCAN_JS));
    if (ZOOM[place]) {
      // what is looked at: the surface under the middle of the view (else the view target)
      const mid = JSON.parse(await ev(`JSON.stringify(window.__explorer.navInfo().pick(${scan.left + scan.w / 2}, ${scan.top + scan.h / 2}))`));
      meta.target = mid && mid.hit ? mid.point : start.target;
      console.log(`  zoomed to x${ZOOM[place]} of the distance; the measured point is ${mid && mid.hit ? 'the surface under the middle of the view' : 'the view target'}, ${len(sub(start.pos, meta.target)).toPrecision(4)} away`);
    }
    const ch = choose(scan);
    if (AT[place]) {
      const x = scan.left + scan.w * AT[place].fx, y = scan.top + scan.h * AT[place].fy;
      const pk = JSON.parse(await ev(`JSON.stringify(window.__explorer.navInfo().pick(${x}, ${y}))`));
      if (pk) { ch.out.d = { x, y, hit: pk.hit, dist: pk.dist }; console.log(`  chosen point (${Math.round(x)},${Math.round(y)}): ${pk.hit ? 'a surface' : 'no surface'} at ${pk.dist.toPrecision(4)}`); }
    }
    console.log(`\n== ${place} (${TOUCH ? 'touch' : 'mouse'}, view ${Math.round(scan.w)}x${Math.round(scan.h)}): ${ch.hits}/${ch.total} scan points hit a surface; press points (a middle, b edge, c background): ${Object.entries(ch.out).map(([k, p]) => `${k}=(${Math.round(p.x)},${Math.round(p.y)}) at ${ch.nd(p).toFixed(2)} of the half-view`).join('; ')}`);
    const aspect = scan.w / scan.h;
    const p00 = project(start.pos, start.target, meta.target, aspect);
    { const ff = norm(sub(start.target, start.pos)); console.log(`  start: view target ${len(sub(start.target, start.pos)).toPrecision(4)} away, the measured centre ${dot(sub(meta.target, start.pos), ff).toPrecision(4)} deep (x${(dot(sub(meta.target, start.pos), ff) / len(sub(start.target, start.pos))).toFixed(2)} of the target's distance), at (${p00 ? p00.nx.toFixed(2) + ',' + p00.ny.toFixed(2) : 'behind'})`); }
    const reset = async () => { await ev(`window.__explorer.setCamera(${JSON.stringify(start.pos)}, ${JSON.stringify(start.target)}); 1`); await frames(2); };
    for (const key of PRESS) {
      const press = ch.out[key];
      if (!press) { console.log(`  press ${key} (${NAMES[key]}): no such point in this view`); continue; }
      for (const [axis, dx, dy] of DRAGS) {
        const sx = dx || 0, sy = dy || 0;
        for (const kind of ['drag', 'jump']) {
          if (kind === 'jump' && (dx !== 300 && dy !== 300)) continue;
          await reset();
          const after = kind === 'jump' ? await jump(press, sx, sy) : await drag(press, sx, sy);
          const t = turned(start, after), q = project(after.pos, after.target, meta.target, aspect);
          const row = { place, device: TOUCH ? 'touch' : 'mouse', press: NAMES[key], pressAt: [Math.round(press.x), Math.round(press.y)], drag: `${kind} ${axis === 'x' ? 'H' : 'V'}${Math.abs(sx || sy)}`, yaw: +t.yaw.toFixed(1), pitch: +t.pitch.toFixed(1), total: +t.total.toFixed(1), moved: q ? Math.round(Math.hypot((q.nx - p00.nx) * scan.w / 2, (q.ny - p00.ny) * scan.h / 2)) : null, at: q ? [+q.nx.toFixed(2), +q.ny.toFixed(2)] : null, middleHalf: !!q && Math.abs(q.nx) <= 0.5 && Math.abs(q.ny) <= 0.5, left: !q || Math.abs(q.nx) > 1 || Math.abs(q.ny) > 1, dist: +(len(sub(after.pos, meta.target)) / len(sub(start.pos, meta.target))).toFixed(3), pivotOff: after.pivot ? +(len(sub(after.pivot, meta.target)) / len(sub(start.pos, meta.target))).toFixed(2) : null };
          rows.push(row);
          console.log(`  ${row.press.padEnd(10)} ${row.drag.padEnd(10)} yaw ${String(row.yaw).padStart(6)} pitch ${String(row.pitch).padStart(6)} total ${String(row.total).padStart(6)} deg | centre at ${row.at ? row.at.join(',') : 'behind'} moved ${row.moved} px | ${row.left ? 'LEFT THE VIEW' : row.middleHalf ? 'middle half' : 'in view, outside the middle half'} | camera distance x${row.dist} | pivot ${row.pivotOff} of the distance from the centre`);
        }
      }
    }
    if (STRIP.includes(place) && (ch.out.d || ch.out.b)) {
      const sp = ch.out.d || ch.out.b;
      // a four-frame contact sheet of a horizontal 300 px drag pressed on the edge point; a frame between the pointer steps, as a real drag has
      await reset(); await frames(6);
      { const p0 = await pose(), t0 = turned(start, p0); console.log(`  strip start frame: the view is ${t0.total.toFixed(1)} degrees from the start pose`); }
      await shotB64(); await frames(3);
      const png = [await shotB64()];
      const mark = i => (i === STEPS / 3 || i === 2 * STEPS / 3 || i === STEPS);
      await drag(sp, 300, 0, { between: 1, onStep: async i => { if (mark(i)) { await frames(1); png.push(await shotB64()); } } });
      const sheet = await ev(`(async () => { const b = ${JSON.stringify(png)}; const im = await Promise.all(b.map(async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()))); const w = im[0].width, h = im[0].height; const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); im.forEach((m, i) => g.drawImage(m, (i % 2) * w, Math.floor(i / 2) * h)); return c.toDataURL('image/png').split(',')[1]; })()`);
      writeFileSync(join(OUT, `strip-${place}-${TOUCH ? 'touch' : 'mouse'}.png`), Buffer.from(sheet, 'base64'));
      console.log(`  strip written: ${join(OUT, `strip-${place}-${TOUCH ? 'touch' : 'mouse'}.png`)} (frames 0, 100, 200, 300 px; press at ${Math.round(sp.x)},${Math.round(sp.y)})`);
    }
  } catch (e) {
    console.log(`  ${place}: FAILED ${e && e.message}`);
  }
}
writeFileSync(join(OUT, `drag-${TOUCH ? 'touch' : 'mouse'}-${PLACES.join('+')}.json`), JSON.stringify(rows, null, 1));
// the markdown table
console.log('\n| place | press | drag | yaw | pitch | turn | centre moved (px) | centre at (x,y) | view |\n|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.place} | ${r.press} | ${r.drag} | ${r.yaw} | ${r.pitch} | ${r.total} | ${r.moved} | ${r.at ? r.at.join(', ') : 'behind'} | ${r.left ? 'LEFT' : r.middleHalf ? 'middle half' : 'in view'} |`);
killChrome();
process.exit(0);
