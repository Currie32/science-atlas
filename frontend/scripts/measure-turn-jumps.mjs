// Measures frame-to-frame jumps while the free camera turns under a drag (step turn-jumps), in a real headless browser (software rendering).
// For each view of a place (the default one, and at the body a chest and a legs close-up) and each press point (a trunk, b the trunk's
// edge, c1/c2/c3 5, 12 and 20 px off that edge on the background, d the gap between the arm and the trunk, e the gap between the legs,
// f the background far from the body) it drags 150 px (horizontal, vertical) in 15 pointer events with a frame between, with the mouse
// or (--touch) one finger on an iPhone 13 sized view. After every event it records the camera pose, and after the last event 12 frames
// more with the pointer still down and 12 after the release. Per case it prints:
//   pivot      how far the turn's pivot is from the looked-at point (the surface under the middle of the view, else the target), in the
//              camera's distance to it
//   turned     degrees the view direction turned over the drag
//   centre     where the looked-at point ends (-1..1) and the largest single-event move of it on screen (px), and the median one
//   dirMax     the largest single-event turn of the view direction (degrees) against the one the mouse step asks for (dirWant)
//   settle     the largest move of the view in the frames after the last event (pointer down, then after the release): must be ~0
// A "jump" is an event where the view moves much more than the mouse did: dirMax over dirWant, or centre max over the median.
//   node scripts/measure-turn-jumps.mjs <baseUrl> [outDir] [--only=body,brain,neuronCell] [--touch] [--views=default,chest,legs]
//        [--press=a,b,c1,c2,c3,d,e,f] [--sweep [--rows=0.4,0.6]: the pivot of a press at every 3rd pixel of some rows, instead of the drags] [--drag=150] [--axes=x,y] [--strip=<view>:<press>:<axis>] [--label=before]
// --strip writes a contact sheet (events 0, 5, 10, 15) of that one case at the body to <outDir>/strip-<label>-<view>-<press>-<axis>.png.
// Needs Node 22+ (global WebSocket) and Google Chrome. Output: markdown to stdout, <outDir>/turn-<label>-<device>-<places>.json.
import { spawn } from 'node:child_process';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl } from './explorer-url.mjs';
import { checksDir } from './checks-dir.mjs';
await holdHeavyLock();
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const pos = args.filter(a => !a.startsWith('--'));
const base = pos[0] || 'http://127.0.0.1:5231';
const OUT = resolve(pos[1] || 'turn-jumps');
const opt = k => args.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3).split(',');
const PLACES = opt('only') || ['body'];
const VIEWS = opt('views') || ['default', 'chest', 'legs'];
const PRESS = opt('press') || ['a', 'b', 'c1', 'c2', 'c3', 'd', 'e', 'f'];
const AXES = opt('axes') || ['x', 'y'];
const STRIP = (opt('strip') || [])[0] ? args.find(a => a.startsWith('--strip=')).slice(8).split(':') : null;
const LABEL = (opt('label') || ['run'])[0];
const TOUCH = args.includes('--touch');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const VIEW = TOUCH ? { w: 390, h: 844 } : { w: 1100, h: 820 };
const FOV = 35;
const DRAG_PX = Number((opt('drag') || ['150'])[0]), EVENTS = Math.round(DRAG_PX / 10), SETTLE = 12;
const SWEEP = args.includes('--sweep');
// the camera poses of the close-ups at the body (shoot-body.mjs: chest, thighfront)
const POSES = { chest: [[-95, 132, 20], [0, 130, 0]], legs: [[-105, 80, 20], [0, 80, 0]], head: [[-90, 163, 0], [0, 163, 0]], profile: [[0, 160.5, 52], [0, 160.5, 0]], face3q: [[-38, 161, 38], [0, 160.5, 0]] };
mkdirSync(OUT, { recursive: true });

const tmp = join(checksDir(), 'chrome-tmp');
mkdirSync(tmp, { recursive: true });
const profile = mkdtempSync(join(tmp, 'turnjump-'));
const port = 9500 + Math.floor(Math.random() * 90);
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
const shotB64 = async () => { const r = await ev(`(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, scale: 1 }); })()`); return (await send('Page.captureScreenshot', { format: 'png', clip: JSON.parse(r) })).data; };

// ---------- vector maths ----------
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const len = a => Math.hypot(...a);
const norm = a => { const l = len(a); return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const deg = r => r * 180 / Math.PI;
function project(p, point, aspect) {
  const f = norm(sub(p.target, p.pos)), right = norm(cross(f, [0, 1, 0])), up = cross(right, f);
  const d = sub(point, p.pos), z = dot(d, f);
  if (z <= 0) return null;
  const t = Math.tan(FOV * Math.PI / 360);
  return { nx: dot(d, right) / z / (t * aspect), ny: dot(d, up) / z / t };
}
const dirOf = p => norm(sub(p.target, p.pos));
const angle = (a, b) => deg(Math.acos(Math.max(-1, Math.min(1, dot(a, b)))));
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// ---------- input ----------
async function down(x, y) {
  if (TOUCH) await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  else { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }); }
}
async function move(x, y) {
  if (TOUCH) await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
  else await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 });
}
async function up(x, y) {
  if (TOUCH) await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}

// ---------- the press points ----------
// a row of picks every `step` px: [{x, hit}]
const ROW_JS = (y, x0, x1, step) => `(() => { const nav = window.__explorer.navInfo(), out = []; for (let x = ${x0}; x <= ${x1}; x += ${step}) { const p = nav.pick(x, ${y}); out.push([x, p && p.hit ? 1 : 0]); } return JSON.stringify(out); })()`;
const PICK_JS = (x, y) => `JSON.stringify(window.__explorer.navInfo().pick(${x}, ${y}))`;
const isHit = async (x, y) => { const p = JSON.parse(await ev(PICK_JS(x, y))); return !!(p && p.hit); };
// refine a transition between a hit at xh and a miss at xm (px apart) down to 1 px: returns { hit, miss } with |hit - miss| = 1
async function refine(xh, xm, y) {
  let a = xh, b = xm;
  while (Math.abs(a - b) > 1) { const m = Math.round((a + b) / 2); if (await isHit(m, y)) a = m; else b = m; }
  return { hit: a, miss: b };
}
async function findPresses(view) {
  const r = JSON.parse(await ev(`(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return JSON.stringify({ l: b.left, t: b.top, w: b.width, h: b.height }); })()`));
  const out = {}, cx = r.l + r.w / 2, cy = r.t + r.h / 2, step = 5;
  const rows = {};
  for (const f of [0.18, 0.3, 0.42, 0.5, 0.58, 0.7, 0.82, 0.92]) { const y = Math.round(r.t + r.h * f); rows[y] = JSON.parse(await ev(ROW_JS(y, Math.ceil(r.l + 4), Math.floor(r.l + r.w - 4), step))); }
  // runs of hit and miss in each row
  const runs = y => { const row = rows[y], rs = []; for (const [x, h] of row) { if (rs.length && rs[rs.length - 1].h === h) rs[rs.length - 1].x1 = x; else rs.push({ h, x0: x, x1: x }); } return rs; };
  // a: the hit nearest the middle of the view
  let best = null;
  for (const y of Object.keys(rows).map(Number)) for (const [x, h] of rows[y]) if (h) { const d = Math.hypot((x - cx) / (r.w / 2), (y - cy) / (r.h / 2)); if (!best || d < best.d) best = { x, y, d }; }
  if (best) out.a = { x: best.x, y: best.y, kind: 'trunk (the nearest surface to the middle)' };
  // b, c: the silhouette edge nearest the middle in the middle row: the end of the hit run that holds (or is nearest to) the middle
  const ymid = Object.keys(rows).map(Number).reduce((b, y) => Math.abs(y - cy) < Math.abs(b - cy) ? y : b);
  const rs = runs(ymid).filter(q => q.h), run = rs.reduce((b, q) => { const d = Math.min(Math.abs(q.x0 - cx), Math.abs(q.x1 - cx), q.x0 <= cx && cx <= q.x1 ? 0 : 1e9); return !b || d < b.d ? { q, d } : b; }, null);
  if (run) {
    // the end of the run on the side the middle is nearer to (the outer silhouette: the run's ends; take the right end, then the left)
    const ends = [{ side: 1, hit: run.q.x1 }, { side: -1, hit: run.q.x0 }].filter(e => { const m = e.hit + e.side * step; return m > r.l + 2 && m < r.l + r.w - 2; });
    const e = ends[0];
    if (e) {
      const ed = await refine(e.hit, e.hit + e.side * step, ymid);
      out.b = { x: ed.hit, y: ymid, kind: 'the edge of the body (the last pixel with a surface)' };
      for (const [k, off] of [['c1', 5], ['c2', 12], ['c3', 20]]) out[k] = { x: ed.hit + e.side * off, y: ymid, kind: `${off} px off the edge, on the background` };
    }
  }
  // d, e: gaps (a miss run with a hit run on both sides) in the upper and lower rows
  const gaps = [];
  for (const y of Object.keys(rows).map(Number)) { const q = runs(y); for (let i = 1; i < q.length - 1; i++) if (!q[i].h && q[i - 1].h && q[i + 1].h) gaps.push({ y, x: Math.round((q[i].x0 + q[i].x1) / 2), w: q[i].x1 - q[i].x0 + step }); }
  const widest = a => a.reduce((b, g) => !b || g.w > b.w ? g : b, null);
  const gd = widest(gaps.filter(g => g.y < cy + r.h * 0.12)), ge = widest(gaps.filter(g => g.y >= cy + r.h * 0.12));
  if (gd) out.d = { x: gd.x, y: gd.y, kind: `a gap enclosed by surfaces (about ${gd.w} px wide, upper part of the view)` };
  if (ge) out.e = { x: ge.x, y: ge.y, kind: `a gap enclosed by surfaces (about ${ge.w} px wide, lower part of the view)` };
  // f: the background far from the body: a miss at the far left of the middle row
  for (let x = Math.round(r.l + r.w * 0.06); x < cx; x += 8) if (!(await isHit(x, ymid))) { out.f = { x, y: ymid, kind: 'the background far from the body' }; break; }
  return { out, r };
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
for (const place of PLACES) {
  try {
    await send('Page.navigate', { url: 'about:blank' });
    await sleep(300);
    await send('Page.navigate', { url: explorerUrl(base, place) });
    const until = Date.now() + 20 * 60 * 1000;
    while (!(await ev(`!!window.__explorer && window.__explorer.getState().placeId === '${place}' && !window.__explorer.isTransitioning()`).catch(() => false))) {
      if (Date.now() > until) throw new Error('never reached the place');
      await sleep(1000);
    }
    for (let k = 0; k < 40; k++) { await frames(3); const w = await ev('window.__explorer.info().why'); if (!/flight|transition/.test(w || '')) break; }
    await frames(5);
    const home = await pose();
    for (const view of (place === 'body' ? VIEWS : ['default'])) {
      if (/^zoom/.test(view)) { const f = Number(view.slice(4)), p = home.pos.map((v, i) => home.target[i] + (v - home.target[i]) * f); await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(home.target)}); 1`); }
      else if (view !== 'default') { const [p, t] = POSES[view]; await ev(`window.__explorer.setCamera(${JSON.stringify(p)}, ${JSON.stringify(t)}); 1`); }
      else await ev(`window.__explorer.setCamera(${JSON.stringify(home.pos)}, ${JSON.stringify(home.target)}); 1`);
      await frames(6);
      const start = await pose();
      const t0 = Date.now();
      const { out: presses, r } = await findPresses(view);
      const aspect = r.w / r.h;
      // the looked-at point: the surface under the middle of the view, else the view target
      const mid = JSON.parse(await ev(PICK_JS(r.l + r.w / 2, r.t + r.h / 2)));
      const body = mid && mid.hit ? mid.point : start.target;
      console.log(`\n== ${place} / ${view} (${TOUCH ? 'touch' : 'mouse'}, view ${Math.round(r.w)}x${Math.round(r.h)}; looked-at point ${mid && mid.hit ? 'the surface under the middle' : 'the view target'}, ${len(sub(start.pos, body)).toPrecision(4)} away; press search ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      console.log('  press points: ' + Object.entries(presses).map(([k, p]) => `${k}=(${p.x},${p.y})`).join(' '));
      if (SWEEP) {
        // the pivot of a press at every 2nd pixel along five rows (a press and release, no move): how much it changes between neighbours
        const ys = (opt('rows') || ['0.35', '0.5', '0.65']).map(Number).map(f => Math.round(r.t + r.h * f));
        const foc = len(sub(start.pos, start.target));
        for (const y of ys) {
          let prev = null, worst = { d: 0 }, nHit = 0, nPiv = 0;
          for (let x = Math.ceil(r.l + 4); x <= r.l + r.w - 4; x += 3) {
            const hit = await isHit(x, y);
            await down(x, y); const pv = JSON.parse(await ev('JSON.stringify(window.__explorer.navInfo().pivot ?? null)')); await up(x, y);
            if (hit) nHit++;
            if (prev && pv) { const d = len(sub(pv, prev.pv)) / foc; nPiv++; if (d > worst.d) worst = { d, x, hit, prevHit: prev.hit, y }; }
            prev = { pv, hit };
          }
          console.log(`  row y=${y}: ${nHit} of ${nPiv + 1} presses on a surface; largest pivot change between presses 2 px apart: ${(worst.d * 100).toFixed(2)}% of the camera's distance${worst.d ? ` (at x=${worst.x}, press on ${worst.hit ? 'a surface' : 'the background'}, the one before on ${worst.prevHit ? 'a surface' : 'the background'})` : ''}`);
          rows.push({ place, view, sweepRow: y, maxPivotStep: +worst.d.toFixed(4), at: worst.x ?? null, hit: worst.hit ?? null, prevHit: worst.prevHit ?? null });
        }
        continue;
      }
      const want = deg(Math.PI / r.h * (DRAG_PX / EVENTS));   // degrees the mouse step of DRAG_PX/EVENTS px asks for (NAV.ORBIT_TURN = PI per canvas height)
      for (const key of PRESS) {
        const pr = presses[key];
        if (!pr) { console.log(`  press ${key}: no such point in this view`); continue; }
        for (const axis of AXES) {
          const dx = axis === 'x' ? DRAG_PX / EVENTS : 0, dy = axis === 'y' ? DRAG_PX / EVENTS : 0;
          const isStrip = STRIP && STRIP[0] === view && STRIP[1] === key && STRIP[2] === axis;
          await ev(`window.__explorer.setCamera(${JSON.stringify(start.pos)}, ${JSON.stringify(start.target)}); 1`); await frames(3);
          await down(pr.x, pr.y);
          const poses = [await pose()], shots = [];
          if (isStrip) shots.push(await shotB64());
          let pivot = null;
          for (let i = 1; i <= EVENTS; i++) {
            await move(pr.x + dx * i, pr.y + dy * i);
            await frames(1);
            poses.push(await pose());
            if (i === 1) pivot = JSON.parse(await ev('JSON.stringify(window.__explorer.navInfo().pivot ?? null)'));
            if (isStrip && (i === 5 || i === 10 || i === 15)) shots.push(await shotB64());
          }
          const nMove = poses.length;
          for (let i = 0; i < SETTLE; i++) { await frames(1); poses.push(await pose()); }   // still pressed
          await up(pr.x + dx * EVENTS, pr.y + dy * EVENTS);
          for (let i = 0; i < SETTLE; i++) { await frames(1); poses.push(await pose()); }   // released
          // measures
          const pxOf = (p) => { const q = project(p, body, aspect); return q ? [q.nx * r.w / 2, -q.ny * r.h / 2] : null; };
          const scr = poses.map(pxOf);
          let maxStep = 0, maxDir = 0; const steps = [];
          for (let i = 1; i < nMove; i++) {
            if (scr[i] && scr[i - 1]) { const s = Math.hypot(scr[i][0] - scr[i - 1][0], scr[i][1] - scr[i - 1][1]); steps.push(s); maxStep = Math.max(maxStep, s); }
            maxDir = Math.max(maxDir, angle(dirOf(poses[i]), dirOf(poses[i - 1])));
          }
          let settleDir = 0, settleStep = 0, settleAt = 0;
          for (let i = nMove; i < poses.length; i++) {
            const d = angle(dirOf(poses[i]), dirOf(poses[i - 1])), s = scr[i] && scr[i - 1] ? Math.hypot(scr[i][0] - scr[i - 1][0], scr[i][1] - scr[i - 1][1]) : 0;
            if (d > settleDir || s > settleStep) { settleDir = Math.max(settleDir, d); settleStep = Math.max(settleStep, s); settleAt = i - nMove + 1; }
          }
          const endScr = scr[nMove - 1], q = project(poses[nMove - 1], body, aspect);
          const turned = angle(dirOf(poses[0]), dirOf(poses[nMove - 1]));
          const row = {
            place, view, device: TOUCH ? 'touch' : 'mouse', press: key, pressAt: [pr.x, pr.y], pressKind: pr.kind, axis,
            pivot: pivot ? +(len(sub(pivot, body)) / len(sub(start.pos, body))).toFixed(3) : null, pivotAt: pivot ? pivot.map(v => +v.toFixed(2)) : null,
            turned: +turned.toFixed(1), centreEnd: q ? [+q.nx.toFixed(2), +q.ny.toFixed(2)] : null, left: !q || Math.abs(q.nx) > 1 || Math.abs(q.ny) > 1,
            centreMoved: endScr && scr[0] ? Math.round(Math.hypot(endScr[0] - scr[0][0], endScr[1] - scr[0][1])) : null,
            stepMax: +maxStep.toFixed(1), stepMedian: +median(steps).toFixed(1), dirMax: +maxDir.toFixed(2), dirWant: +want.toFixed(2),
            settleDir: +settleDir.toFixed(3), settleStep: +settleStep.toFixed(1), settleAt,
            stepsPx: steps.map(s => +s.toFixed(1)),
          };
          rows.push(row);
          console.log(`  ${key.padEnd(3)} ${axis} pivot ${String(row.pivot).padStart(6)} | turned ${String(row.turned).padStart(5)} deg | centre moved ${String(row.centreMoved).padStart(4)} px (largest event ${String(row.stepMax).padStart(5)}, median ${row.stepMedian}) end ${row.centreEnd ? row.centreEnd.join(',') : 'behind'}${row.left ? ' LEFT THE VIEW' : ''} | event turn max ${row.dirMax} (wanted ${row.dirWant}) | after the last event: turn ${row.settleDir}, move ${row.settleStep} px`);
          if (isStrip) {
            const sheet = await ev(`(async () => { const b = ${JSON.stringify(shots)}; const im = await Promise.all(b.map(async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()))); const w = im[0].width, h = im[0].height; const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); im.forEach((m, i) => g.drawImage(m, (i % 2) * w, Math.floor(i / 2) * h)); return c.toDataURL('image/png').split(',')[1]; })()`);
            const f = join(OUT, `strip-${LABEL}-${view}-${key}-${axis}-${TOUCH ? 'touch' : 'mouse'}.png`);
            writeFileSync(f, Buffer.from(sheet, 'base64'));
            console.log(`  strip written: ${f} (events 0, 5, 10, 15; press at ${pr.x},${pr.y})`);
          }
        }
      }
    }
  } catch (e) {
    console.log(`  ${place}: FAILED ${e && e.message}`);
  }
}
writeFileSync(join(OUT, `turn-${LABEL}-${TOUCH ? 'touch' : 'mouse'}-${PLACES.join('+')}.json`), JSON.stringify(rows, null, 1));
console.log('\n| place | view | press | drag | pivot (of the distance) | turned | centre moved (px) | largest event (px) | median event (px) | event turn max / wanted (deg) | after the last event (deg, px) |\n|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.place} | ${r.view} | ${r.press} | ${r.axis === 'x' ? 'H' : 'V'}${DRAG_PX} | ${r.pivot} | ${r.turned} | ${r.centreMoved}${r.left ? ' LEFT' : ''} | ${r.stepMax} | ${r.stepMedian} | ${r.dirMax} / ${r.dirWant} | ${r.settleDir}, ${r.settleStep} |`);
killChrome();
process.exit(0);
