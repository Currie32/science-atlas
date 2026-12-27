// The page at a phone's size (step mob-7): opens every level in a headless browser (software rendering, touch) and fails when
//   - two of the page's boxes, or a label and a box, lie on each other (breadcrumb, buttons, "All places", Look or Layer bar, scale bar,
//     play and tour buttons, the closed details sheet, the tour's timeline), or a box leaves the screen
//   - a zoom button (a child place, "Up to ...") is missing, outside the 3D view, under a page box or under a label
//   - the camera does not rest at the place's default pose for this screen (a pose outside the flight bounds glides in: the picture is cropped)
// in explore mode at every size, and at the last (smallest) size also at the first tour stop (page boxes and labels only) and at the zoom-out
// edge. A level is loaded once, at the first size; the other sizes are the same page resized (which re-frames the default view).
// Usage (dev server running, Node 22):
//   node scripts/check-phone.mjs [baseUrl] [--sizes=412x915,360x740] [--only=place,place] [--shots=dir] [--boxes=file.json] [--no-tour] [--no-edge]
// --shots writes <place>_<W>x<H>.png (explore) and <place>_<W>x<H>_tour.png; --boxes writes every box and the camera pose (to compare two builds,
// e.g. at wide sizes, where the page must not move). Sizes wider than 700 px are opened without touch. Takes the heavy-job lock. Exit 1 on a failure.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { holdHeavyLock } from './heavy.mjs';
import { explorerUrl } from './explorer-url.mjs';
import { openChrome, requireServer } from './shoot-steps.mjs';

const args = process.argv.slice(2);
const opt = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const base = args.find(a => a.startsWith('http')) || 'http://127.0.0.1:5231';
const sizes = (opt('sizes') || '412x915,360x740').split(',').map(s => s.split('x').map(Number));
const only = opt('only')?.split(',');
const SHOTS = opt('shots') && resolve(opt('shots'));
const BOXES = opt('boxes') && resolve(opt('boxes'));
const tourToo = !args.includes('--no-tour'), edgeToo = !args.includes('--no-edge');
await requireServer(base);
await holdHeavyLock();   // one heavy job at a time (scripts/heavy.mjs)
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const t0 = Date.now();

// runs in the page: every box that sits over the 3D view, the zoom buttons, and how far the camera rests from the default pose
const COLLECT = `(async () => {
  const E = window.__explorer, root = document.querySelector('.bx-root'), cv = root.querySelector('.bx-canvas canvas').getBoundingClientRect();
  const shown = e => { for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.3) return false; } const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  const rect = (name, r) => ({ name, x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
  const boxes = [];
  for (const [name, sel] of [['breadcrumb', '.bx-crumbs'], ['buttons', '.bx-navbtns'], ['All places', '.bx-places > button'], ['Look/Layer bar', '.bx-layers'], ['scale bar', '.bx-scale'], ['tour buttons', '.bx-tourbar'], ['sheet', '.bx-panel'], ['timeline', '.bx-dock'], ['loading note', '.bx-loading']]) {
    const e = root.querySelector(sel); if (e && shown(e)) boxes.push(rect(name, e.getBoundingClientRect()));
  }
  // labelReport lays the overlay out afresh: the labels as the reader sees them
  const labels = E.labelReport().filter(r => r.kind !== 'ui' && r.box && r.shown !== false).map(r => ({ name: 'label "' + r.text + '"', x: r.box.x + cv.left, y: r.box.y + cv.top, w: r.box.w, h: r.box.h }));
  const zoom = [...root.querySelectorAll('.bx-canvas button')].filter(shown).map(e => {
    const r = e.getBoundingClientRect(), name = e.textContent.trim();
    // what a finger on it would press: the middle and near each end
    const under = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + r.height / 2], [r.right - 6, r.top + r.height / 2], [r.left + r.width / 2, r.top + 3], [r.left + r.width / 2, r.bottom - 3]]
      .map(([x, y]) => document.elementFromPoint(x, y)).filter(h => h !== e && !(h && e.contains(h))).map(h => h ? (h.closest('.bx-card,.bx-panel,button')?.className || h.tagName) : 'off the screen');
    return { ...rect(name, r), under: [...new Set(under)], edge: e.dataset.bx === 'edge-up' };
  });
  const reg = await import('/src/lib/explorer/registry.js'), LB = await import('/src/lib/explorer/labels.js');
  const st = E.getState(), view = E.info().view, d = LB.defaultPose(reg.get(st.placeId), view[0] / view[1], view[0] / view[1]), cam = E.cameraPose();
  // the child places whose spot is in the view: those must show a button (a spot that is out of view at every size has none anywhere)
  const unit = v => v.map(x => x / Math.hypot(...v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = unit(cam.target.map((v, i) => v - cam.pos[i])), right = unit(cross(f, [0, 1, 0])), upv = cross(right, f), th = Math.tan(35 * Math.PI / 360);
  const inView = c => { const p = c.anchor.at.map((v, i) => v - cam.pos[i]), z = dot(p, f); return z > 0 && Math.abs(dot(p, right) / z / (th * view[0] / view[1])) < 0.95 && Math.abs(dot(p, upv) / z / th) < 0.95; };
  const len = v => Math.hypot(...v), off = len(cam.pos.map((v, i) => v - d.pos.toArray()[i])) / len(d.pos.toArray().map((v, i) => v - d.target.toArray()[i]));
  return { boxes, labels, zoom, off, pos: cam.pos, view, canvas: rect('canvas', cv), children: reg.children(st.placeId).filter(inView).map(c => c.name), screen: [innerWidth, innerHeight] };
})()`;

const overlap = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;

function judge(r, where, { zoomToo = true, poseToo = true } = {}) {
  const bad = [];
  const all = [...r.boxes, ...r.labels];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (overlap(all[i], all[j])) bad.push(`${all[i].name} lies on ${all[j].name}`);
  for (const b of r.boxes) if (b.x < -1 || b.x + b.w > r.screen[0] + 1 || b.y < -1) bad.push(`${b.name} leaves the screen (x ${b.x} to ${(b.x + b.w).toFixed(0)})`);
  if (zoomToo) {
    for (const z of r.zoom) {
      const c = r.canvas;
      if (z.x < c.x - 1 || z.y < c.y - 1 || z.x + z.w > c.x + c.w + 1 || z.y + z.h > c.y + c.h + 1) bad.push(`"${z.name}" is partly outside the 3D view`);
      if (z.under.length) bad.push(`"${z.name}" cannot be pressed everywhere: ${z.under.join(', ')} is over it`);
      for (const l of all) if (overlap(z, l)) bad.push(`"${z.name}" is under ${l.name}`);
    }
    for (const n of r.children) if (!r.zoom.some(z => z.name.includes(n))) bad.push(`no zoom button shows for ${n}`);
  }
  if (poseToo && r.off > 0.005) bad.push(`the camera rests ${(r.off * 100).toFixed(1)} % of its distance from the default pose (the pose is outside the bounds, or it moved)`);
  return bad.map(m => `${where}: ${m}`);
}

const b = await openChrome(sizes[0][0], sizes[0][1]);
const ev = b.ev;
// every registered place (the dev server serves the page's own registry module)
await b.send('Page.navigate', { url: explorerUrl(base, 'brain') });
for (let k = 0; k < 240 && !(await ev('!!window.__explorer')); k++) await sleep(250);
const ids = only || await ev("import('/src/lib/explorer/registry.js').then(m => m.all().map(p => p.id))");
// wait until the engine is idle and the camera has stopped
async function settle(cap = 60000) {
  const start = Date.now(); let prev = '', same = 0;
  while (Date.now() - start < cap && same < 3) {
    await sleep(350);
    const s = await ev(`(() => { const E = window.__explorer; if (E.isTransitioning()) return 'moving'; if (/flight|transition|fades|want/.test(E.info().why || '') || (E.navInfo().still ?? 1e9) < 700) return 'moving'; return JSON.stringify([E.cameraPose().pos.map(v => v.toPrecision(5)), [...document.querySelectorAll('.bx-canvas button, .bx-canvas > div > div, .bx-crumbs, .bx-layers, .bx-scale')].map(e => e.style.transform + e.style.opacity + e.getBoundingClientRect().top)]); })()`);
    same = s !== 'moving' && s === prev ? same + 1 : 0; prev = s;
  }
  return same >= 3;
}
const shot = async name => { if (SHOTS) writeFileSync(join(SHOTS, name + '.png'), Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); };

// "Up to ..." needs an edge to be held at: the reach of "The nucleosome" follows the camera (the chain's tiles are built round it)
const NO_EDGE = ['nucleosome'];
const phoneSize = ([W, H]) => W <= 700 || H <= 500;
async function setSize([W, H]) {
  await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: phoneSize([W, H]) });
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: phoneSize([W, H]) });
}
const failures = [], record = {};
async function checkTour(id, where, key, size) {
  await ev('window.__explorer.startTour(0, { play: false })');
  await sleep(2000);
  await settle(45000);
  const t = await ev(COLLECT);
  record[key].tour = { boxes: t.boxes, canvas: t.canvas };
  await shot(`${id}_${size}_tour`);
  await ev('window.__explorer.endTour()');
  return judge(t, `${where} tour stop 1`, { zoomToo: false, poseToo: false });
}
// "Up to ..." shows when the camera is held at the zoom-out edge: put it far out along the view and let the bounds bring it back
async function checkEdge(id, where, size) {
  await sleep(500);
  // (from the default pose: four times as far as that is past every level's edge)
  await ev(`(async () => { const E = window.__explorer, reg = await import('/src/lib/explorer/registry.js'), LB = await import('/src/lib/explorer/labels.js'), v = E.info().view;
    const d = LB.defaultPose(reg.get(E.getState().placeId), v[0] / v[1], v[0] / v[1]), t = d.target.toArray(); E.setCamera(d.pos.toArray().map((x, i) => t[i] + 4 * (x - t[i])), t); })()`);
  let up = false;
  for (let k = 0; k < 60 && !up; k++) { await sleep(400); up = await ev(`document.querySelector('[data-bx="edge-up"]')?.style.opacity === '1'`); }
  if (!up) return [`${where}: "Up to ..." does not show at the zoom-out edge`];
  await settle(30000);
  const e = await ev(COLLECT);
  await shot(`${id}_${size}_edge`);
  return judge({ ...e, zoom: e.zoom.filter(z => z.edge), children: [] }, `${where} at the edge`, { poseToo: false });
}
for (const id of ids) {
  let loaded = false;
  for (const [n, [W, H]] of sizes.entries()) {
    const size = `${W}x${H}`, where = `${size} ${id}`, key = `${id} ${size}`, last = n === sizes.length - 1;
    try {
      await setSize([W, H]);
      if (!loaded) {
        await b.send('Page.navigate', { url: 'about:blank' });
        await b.send('Page.navigate', { url: explorerUrl(base, id, { still: '1' }) });
        for (let k = 0; k < 480 && !(await ev(`!!window.__explorer && window.__explorer.getState().placeId === '${id}' && !window.__explorer.isTransitioning()`)); k++) await sleep(250);
        loaded = true;
      } else await sleep(600);
      const bad = [];
      if (!(await settle())) bad.push(`${where}: did not come to rest in 60 s`);
      const r = await ev(COLLECT);
      bad.push(...judge(r, where));
      record[key] = { boxes: r.boxes, canvas: r.canvas, pos: r.pos };
      await shot(`${id}_${size}`);
      if (last && tourToo && (await ev('window.__explorer.getState().tourStops'))) bad.push(...await checkTour(id, where, key, size));
      if (last && edgeToo && !NO_EDGE.includes(id) && (await ev('window.__explorer.getState().nav.canUp'))) bad.push(...await checkEdge(id, where, size));
      failures.push(...bad);
      console.log(`${where}: ${bad.length ? bad.length + ' problem(s)' : 'ok'}`);
    } catch (e) {
      loaded = false;
      failures.push(`${where}: could not be checked: ${e.message}`);
      console.log(`${where}: ${e.message}`);
    }
  }
}
b.chrome.kill('SIGKILL');
if (BOXES) writeFileSync(BOXES, JSON.stringify(record, null, 1));
console.log(`Checked ${Object.keys(record).length} level views in ${Math.round((Date.now() - t0) / 1000)} s.`);
if (failures.length) { console.log(`${failures.length} problem(s):\n` + failures.map(f => ' - ' + f).join('\n')); process.exit(1); }
console.log('No phone layout problems.');
process.exit(0);
