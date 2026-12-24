// Puts our shots beside the reference photos, and makes the review grids (step 6s33). Composed in headless Chrome (a canvas), under the heavy-job lock.
//
// Compares: one picture per entry of src/knowledge/references/body-photos.json: our shot (see-through and solid) and the reference, all cut to the
// same region and scaled to the same height, the citation under the reference. Our shots come from shoot-body.mjs: <dir>/<prefix>-<shootView>.png.
//   usage, from frontend/:  npx -y node@22 scripts/compare-references.mjs compare <shotDir> [--prefix=r] [--solid=s] [--out=<dir>] [--ids=a,b] [--height=600]
//   output: <out>/<region>-<id>.png (default out: <shotDir>/ref). Needs the figures fetched (fetch-references.mjs); a missing figure or shot is skipped and said.
//   which views to shoot:  npx -y node@22 scripts/compare-references.mjs views     (prints the VIEWS= list for shoot-body.mjs, both looks)
// Region grids (a whole-body review): the views of each region (the list's viewRegions) in one picture, each cell 440 px wide, the view named under it.
//   usage:  ... grid regions <shotDir> [--prefix=r] [--out=<dir>] [--regions=belly,head-and-face]   output: <out>/<region>[-2].png (default out: <shotDir>/grid)
// A region is a name of the list ("head and face") or its slug ("head-and-face"), any case.
// Before/after grids (a body step's review): for each named region, each of its views as before | after, see-through row above the solid row.
//   usage:  ... grid ba <beforeDir> <afterDir> --regions=belly,chest [--small] [--changed] [--prefix=r] [--solid=s] [--views=a,b] [--out=<dir>]     output: <out>/ba-<region>[-2].png (default out: <afterDir>/grid)
//   --small (both grids) is for a first look: cells SMALL_CELL px wide instead of 380 or 440 (about 40 % of the image tokens); open the full grid where something looks off.
//   --changed (ba) keeps only the views where before and after differ: more than --limit (percent of pixels, default 0.02) whose largest channel difference is over 12 of 255, in either look; the views left out are named with their share. Shoot both sets with the same VIEWS list: the detail tier can depend on the views shot before.
// Never committed: the reference pictures stay in the checks folder (refs/), and nothing here copies one into the repo.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openChrome } from './shoot-steps.mjs';
import { holdHeavyLock } from './heavy.mjs';
import { readList, localFile, matchRegions } from './references-lib.mjs';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const pos = args.filter(a => !a.startsWith('--'));
const list = readList();
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const dataUrl = p => `data:${MIME[p.split('.').pop().toLowerCase()] || 'image/png'};base64,${readFileSync(p).toString('base64')}`;
const slug = s => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

const DIFF_LEVEL = 12, DIFF_LIMIT = 0.02;   // two shoots of the same code differ by up to 11 of 255 on the see-through face
// In the page: draw the items. item = { src (data url), crop [x,y,w,h] fractions, box [x,y,w,h] pixels, flip } | { text, x, y, font, color, align }
const COMPOSE = `window.__compose = async (spec) => {
  const c = document.createElement('canvas'); c.width = spec.width; c.height = spec.height;
  const g = c.getContext('2d'); g.fillStyle = spec.bg; g.fillRect(0, 0, c.width, c.height);
  const cache = {};
  for (const it of spec.items) {
    if (it.text !== undefined) { g.font = it.font; g.fillStyle = it.color; g.textAlign = it.align || 'left'; g.textBaseline = 'top'; g.fillText(it.text, it.x, it.y); continue; }
    if (!cache[it.src]) { const im = new Image(); im.src = it.src; await im.decode(); cache[it.src] = im; }
    const im = cache[it.src], [cx, cy, cw, ch] = it.crop || [0, 0, 1, 1];
    g.save(); if (it.flip) { g.translate(it.box[0] + it.box[2], it.box[1]); g.scale(-1, 1); g.drawImage(im, cx * im.width, cy * im.height, cw * im.width, ch * im.height, 0, 0, it.box[2], it.box[3]); }
    else g.drawImage(im, cx * im.width, cy * im.height, cw * im.width, ch * im.height, it.box[0], it.box[1], it.box[2], it.box[3]);
    g.restore();
  }
  return c.toDataURL('image/png');
};
window.__size = async (src) => { const im = new Image(); im.src = src; await im.decode(); return [im.width, im.height]; };
// the share (percent) of pixels whose largest channel difference is over ${DIFF_LEVEL}; 100 when the two pictures are not the same size
window.__diff = async (a, b) => {
  const [A, B] = await Promise.all([a, b].map(async s => { const im = new Image(); im.src = s; await im.decode(); return im; }));
  if (A.width !== B.width || A.height !== B.height) return 100;
  const c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const g = c.getContext('2d', { willReadFrequently: true });
  const data = im => { g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const da = data(A), db = data(B);
  let n = 0;
  for (let i = 0; i < da.length; i += 4) if (Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2])) > ${DIFF_LEVEL}) n++;
  return 100 * n / (da.length / 4);
}; 1`;

// a grid cell's width with --small: the narrowest at which the faults of 24 December's chest and hand grids still showed (docs/CHECKS.md, 8)
const SMALL_CELL = 240;
const FONT = '15px sans-serif', SMALL = '13px sans-serif', BG = '#202124', FG = '#e8eaed', DIM = '#9aa0a6';
const sizes = new Map();
async function size(ev, src) { if (!sizes.has(src)) sizes.set(src, await ev(`window.__size(${JSON.stringify(src)})`)); return sizes.get(src); }
const wrap = (s, n) => { const out = []; let line = ''; for (const w of s.split(' ')) { if ((line + ' ' + w).length > n && line) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out; };

async function writePng(ev, spec, file) {
  const url = await ev(`window.__compose(${JSON.stringify(spec)})`);
  mkdirSync(resolve(file, '..'), { recursive: true });
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
}

// the width of an image part (a crop) once it is scaled to height h
async function partWidth(ev, src, crop, h) { const [w0, h0] = await size(ev, src); const [, , cw, ch] = crop || [0, 0, 1, 1]; return Math.round((w0 * cw) * h / (h0 * ch)); }

// the part of our shot to show: ourCrop as given, or ourFrame [centre x, top y, height] (fractions of our shot) widened to the reference crop's shape
async function ourCrop(ev, e, src, refFile) {
  if (e.ourCrop) return e.ourCrop;
  if (!e.ourFrame) return [0, 0, 1, 1];
  const [cx, y0, h] = e.ourFrame, [sw, sh] = await size(ev, src), [rw, rh] = await size(ev, dataUrl(refFile)), [, , cw, ch] = e.crop || [0, 0, 1, 1];
  const w = Math.min(1, (rw * cw) / (rh * ch) * h * sh / sw);
  return [Math.max(0, Math.min(1 - w, cx - w / 2)), y0, w, h];
}

async function compare(ev) {
  const [dir] = pos.slice(1);
  if (!dir) throw new Error('compare needs the shot folder');
  const prefix = flags.prefix || 'r', solidPrefix = flags.solid || 's', H = Number(flags.height) || 600, out = resolve(flags.out || join(dir, 'ref'));
  const only = flags.ids ? new Set(flags.ids.split(',')) : null;
  const GAP = 14, TOP = 44, FOOT = 70;
  const made = [];
  let skipped = 0;
  for (const e of list.entries.filter(x => !only || only.has(x.id))) {
    const refFile = localFile(e.id);
    const seeFile = join(dir, `${prefix}-${e.shootView}.png`), solidFile = join(dir, `${solidPrefix}-${e.shootView}.png`);
    if (!refFile) { skipped++; console.log(`skipped  ${e.id}: figure not fetched (run fetch-references.mjs)`); continue; }
    if (!existsSync(seeFile)) { skipped++; console.log(`skipped  ${e.id}: no shot ${seeFile}`); continue; }
    const ours = [[seeFile, 'ours, see-through'], ...(existsSync(solidFile) ? [[solidFile, 'ours, solid']] : [])];
    const items = [], captions = [];
    let x = GAP;
    for (const [file, label] of ours) {
      const src = dataUrl(file), crop = await ourCrop(ev, e, src, refFile), w = await partWidth(ev, src, crop, H);
      items.push({ src, crop, box: [x, TOP, w, H] }); captions.push({ text: `${label}: view ${e.shootView}`, x, y: TOP + H + 8, font: SMALL, color: DIM });
      x += w + GAP;
    }
    const rsrc = dataUrl(refFile), rw = await partWidth(ev, rsrc, e.crop, H), rx = x;
    items.push({ src: rsrc, crop: e.crop, box: [rx, TOP, rw, H], flip: !!e.flip });
    x += rw + GAP;
    const textW = Math.max(rw, 420), width = Math.max(rx + textW + GAP, 760);
    const cite = `${e.source} fig ${e.figure}${e.panel ? ` (${e.panel})` : ''}, ${e.licence}${e.flip ? ', mirrored' : ''}`;
    items.push({ text: `${e.id}: ${e.region}, ${e.view}`, x: GAP, y: 12, font: 'bold 17px sans-serif', color: FG });
    items.push(...captions, { text: `reference: ${cite}`, x: rx, y: TOP + H + 8, font: FONT, color: FG });
    wrap(`${e.who}. ${e.lookFor}`, Math.floor(textW / 6.4)).slice(0, 6).forEach((l, i) => items.push({ text: l, x: rx, y: TOP + H + 30 + i * 16, font: SMALL, color: DIM }));
    const height = TOP + H + FOOT + 60;
    await writePng(ev, { width, height, bg: BG, items }, join(out, `${slug(e.region)}-${e.id}.png`));
    made.push(`${slug(e.region)}-${e.id}.png`);
  }
  console.log(`${made.length} compares in ${out}${skipped ? `, ${skipped} skipped` : ''}: ${made.join(' ')}`);
}

// the grid cell: a shot at a width, its name under it
function cellItems(file, name, x, y, cw, ch) {
  return [{ src: dataUrl(file), box: [x, y, cw, ch] }, { text: name, x: x + 4, y: y + ch + 4, font: SMALL, color: FG }];
}

async function regionGrids(ev) {
  const [dir] = pos.slice(2);
  if (!dir) throw new Error('grid regions needs the shot folder');
  const prefix = flags.prefix || 'r', out = resolve(flags.out || join(dir, 'grid')), want = regions || Object.keys(list.viewRegions);
  const CW = flags.small ? SMALL_CELL : 440, CH = Math.round(CW * 820 / 1100), GAP = 10, LAB = 24, COLS = 4, ROWS = 3, made = [];
  for (const region of want) {
    const views = (list.viewRegions[region] || []).filter(v => existsSync(join(dir, `${prefix}-${v}.png`)));
    if (!views.length) { console.log(`no shots  ${region}`); continue; }
    for (let p = 0; p * COLS * ROWS < views.length; p++) {
      const part = views.slice(p * COLS * ROWS, (p + 1) * COLS * ROWS), cols = Math.min(COLS, part.length), rows = Math.ceil(part.length / COLS);
      const items = [{ text: `${region}${views.length > COLS * ROWS ? ` (${p + 1})` : ''}: ${dir.split('/').slice(-2).join('/')}`, x: GAP, y: 8, font: 'bold 16px sans-serif', color: FG }];
      part.forEach((v, i) => items.push(...cellItems(join(dir, `${prefix}-${v}.png`), v, GAP + (i % COLS) * (CW + GAP), 34 + Math.floor(i / COLS) * (CH + LAB + GAP), CW, CH)));
      const file = `${slug(region)}${p ? `-${p + 1}` : ''}.png`;
      await writePng(ev, { width: GAP + cols * (CW + GAP), height: 34 + rows * (CH + LAB + GAP), bg: BG, items }, join(out, file));
      made.push(file);
    }
  }
  console.log(`region grids in ${out}: ${made.join(' ')}`);
}

async function beforeAfterGrids(ev) {
  const [beforeDir, afterDir] = pos.slice(2);
  if (!beforeDir || !afterDir || !regions) throw new Error('grid ba needs <beforeDir> <afterDir> --regions=a,b');
  const prefix = flags.prefix || 'r', solidPrefix = flags.solid || 's', out = resolve(flags.out || join(afterDir, 'grid'));
  const CW = flags.small ? SMALL_CELL : 380, CH = Math.round(CW * 820 / 1100), GAP = 10, LAB = 24, PER_ROW = 2, MAXROWS = 3;
  const limit = flags.limit !== undefined ? Number(flags.limit) : DIFF_LIMIT, made = [];
  const looks = v => [prefix, solidPrefix].filter(pre => existsSync(join(beforeDir, `${pre}-${v}.png`)) && existsSync(join(afterDir, `${pre}-${v}.png`)));
  for (const region of regions) {
    const names = flags.views ? flags.views.split(',') : (list.viewRegions[region] || []);
    let views = names.filter(v => [beforeDir, afterDir].every(d => existsSync(join(d, `${prefix}-${v}.png`))));
    if (!views.length) { console.log(`no views in both folders  ${region}`); continue; }
    const shares = new Map();
    if (flags.changed) {
      for (const v of views) {
        let most = 0;
        for (const pre of looks(v)) most = Math.max(most, await ev(`window.__diff(${JSON.stringify(dataUrl(join(beforeDir, `${pre}-${v}.png`)))}, ${JSON.stringify(dataUrl(join(afterDir, `${pre}-${v}.png`)))})`));
        shares.set(v, most);
      }
      const kept = views.filter(v => shares.get(v) > limit), left = views.filter(v => shares.get(v) <= limit);
      console.log(`changed  ${region}: ${kept.length} of ${views.length} views${kept.length ? ` (${kept.map(v => `${v} ${shares.get(v).toFixed(2)}%`).join(', ')})` : ''}; left out, ${limit}% or less: ${left.map(v => `${v} ${shares.get(v).toFixed(3)}%`).join(', ') || 'none'}`);
      views = kept;
    }
    for (let p = 0; p * PER_ROW * MAXROWS < views.length; p++) {
      const part = views.slice(p * PER_ROW * MAXROWS, (p + 1) * PER_ROW * MAXROWS), rows = Math.ceil(part.length / PER_ROW);
      const BLOCK_W = 2 * CW + GAP, items = [{ text: `${region}: before | after, see-through over solid${flags.changed ? ', changed only' : ''}`, x: GAP, y: 8, font: 'bold 16px sans-serif', color: FG }];
      let blockH = 0;
      const cells = part.map(v => { const ps = looks(v); blockH = Math.max(blockH, ps.length * (CH + 4) + LAB); return [v, ps]; });
      cells.forEach(([v, ps], i) => {
        const bx = GAP + (i % PER_ROW) * (BLOCK_W + 2 * GAP), by = 34 + Math.floor(i / PER_ROW) * (blockH + GAP);
        ps.forEach((pre, r) => {
          items.push({ src: dataUrl(join(beforeDir, `${pre}-${v}.png`)), box: [bx, by + r * (CH + 4), CW, CH] }, { src: dataUrl(join(afterDir, `${pre}-${v}.png`)), box: [bx + CW + GAP, by + r * (CH + 4), CW, CH] });
        });
        items.push({ text: `${v}  (before | after)`, x: bx + 4, y: by + ps.length * (CH + 4), font: SMALL, color: FG });
      });
      const width = Math.max(640, GAP + Math.min(PER_ROW, part.length) * (BLOCK_W + 2 * GAP)), height = 34 + rows * (blockH + GAP);
      const file = `ba-${slug(region)}${p ? `-${p + 1}` : ''}.png`;
      await writePng(ev, { width, height, bg: BG, items }, join(out, file));
      made.push(`${file} (${width}x${height})`);
    }
  }
  console.log(`before/after grids in ${out}: ${made.join(' ') || 'none (no view changed)'}`);
}

// --regions=a,b as the list's names; a wrong one stops the run here, before the lock is taken and Chrome is opened
let regions = null;
if (flags.regions) {
  try { regions = matchRegions(flags.regions.split(',').filter(Boolean), list.regions); }
  catch (e) { console.error(`--regions: ${e.message}`); process.exit(2); }
}

const mode = pos[0];
if (mode === 'views') {
  const v = [...new Set(list.entries.map(e => e.shootView))];
  console.log(`# shoot both looks, then compare:\nVIEWS=${v.join(',')} npx -y node@22 scripts/shoot-body.mjs <baseUrl> <shotDir> r\nSOLID=1 HIDEBRAIN=1 VIEWS=${v.join(',')} npx -y node@22 scripts/shoot-body.mjs <baseUrl> <shotDir> s`);
  process.exit(0);
}
if (!['compare', 'grid'].includes(mode) || (mode === 'grid' && !['regions', 'ba'].includes(pos[1]))) {
  console.error('usage: compare-references.mjs compare <shotDir> | views | grid regions <shotDir> | grid ba <beforeDir> <afterDir> --regions=a,b   (see the top of the file)');
  process.exit(2);
}
await holdHeavyLock();
const b = await openChrome(1200, 800);
try {
  await b.send('Page.navigate', { url: 'about:blank' });
  await b.ev(COMPOSE);
  if (mode === 'compare') await compare(b.ev);
  else if (pos[1] === 'regions') await regionGrids(b.ev);
  else await beforeAfterGrids(b.ev);
} finally { b.chrome.kill(); }
process.exit(0);
