// The Body level (6c1): the package, the skin, the brain (the brain level's own generator, both hemispheres) and the spinal cord.
// The brain test that 6c2 relies on is "the brain coincides": the package's brain is brainGeometry low moved by brainAnchor and scaled 1.25.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import * as THREE from 'three';
import * as registry from '../../registry.js';
import { loadLevelsForNode, levelManifests } from '../node.js';
import { bakeLevel } from '../bake.js';
import LEVELS from '../levels.json';
import { createRng } from '../../rng.js';
import { bodyFrame, bodySd, headFrame, brainAnchor, coveringAt, BRAIN_UNITS, FIG, EYE, EYE_OPEN, FACE_COLOUR, skinColours } from '../../kit/body.js';
import { eyeGeometry, openingSd, EYE_COLOURS } from '../../kit/eye.js';
import { brainGeometry, temporalAlphas, HEMI_CM_PER_UNIT, C0, baseRadiusOf, insideSmooth, CORTEX_COLOUR, CEREBELLUM_COLOUR, BRAINSTEM_COLOUR, GROOVE_COLOUR } from '../../kit/brain.js';
import { VIEWS } from '../../places/layout.js';
import { CORD_LENGTH, backX } from './anchor.js';
import { stemEnd } from './bake.js';
import { SKIN, CORD_COLOUR, GLOBE_HIDDEN } from './runtime.js';
import PARTS from '../../../../knowledge/parts/body.json';
import SOURCES from '../../../../knowledge/sources.json';

await loadLevelsForNode();
const manifest = (await levelManifests()).body;
const place = registry.get('body');
const frame = bodyFrame(), AT = brainAnchor(frame), box = headFrame(frame);
const built = place.build({ THREE, rng: createRng('body'), kit: {} });
built.root.updateMatrixWorld(true);
const meshes = []; built.root.traverse(o => { if (o.isMesh) meshes.push(o); });
const named = n => meshes.filter(m => m.name === n);
const isBrain = m => m.name.startsWith('brain:');
const world = m => { const P = m.geometry.attributes.position, out = []; const v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); out.push([v.x, v.y, v.z]); } return out; };
const brainVerts = meshes.filter(isBrain).flatMap(world);

describe('Body: registration and package', () => {
  it('is the root level package: no parent, nothing detached, the brain level hangs under it, a view of the whole body at 1 cm a unit', () => {
    expect(place.pkg).toBeTruthy();
    expect(place.id).toBe('body'); expect(place.name).toBe('Body');
    expect(place.detached).toBeUndefined(); expect(place.parent).toBeFalsy();
    expect(registry.validate()).toEqual([]);
    expect(registry.root().id).toBe('body');   // the root since 6c2
    expect(registry.path('body')).toEqual(['body']);
    expect(VIEWS.body.unit).toBe(0.01);
    expect(place.text.length).toBeGreaterThan(80); expect(place.what.length).toBeGreaterThan(80); expect(place.legend).toBeUndefined(); expect(place.labels).toBeUndefined();   // no notes about the drawing: no legend, no labels
    expect(place.span).toBe(VIEWS.body.span);
    // the whole body is in the default view: 176 cm of the view's height
    expect(VIEWS.body.vh).toBeGreaterThan(FIG.stature * 1.1); expect(VIEWS.body.vh).toBeLessThan(FIG.stature * 1.3);
  });
  it('the parts are skin, eyes, brain and spinal cord, each named, short, sourced and with an id from the ontology; every source exists', () => {
    expect(built.parts.map(p => p.id)).toEqual(['brain', 'spinal-cord', 'eyes', 'skin']);   // a click tries them in this order: the skin covers the others, so it is last
    for (const p of PARTS.parts) {
      expect(p.name.length).toBeGreaterThan(2); expect(p.text.length).toBeGreaterThan(60); expect(p.text.length).toBeLessThan(600);
      expect(p.sources.length).toBeGreaterThan(0); for (const s of p.sources) expect(SOURCES[s], s).toBeTruthy();
      expect(p.xrefs.length).toBe(1); expect(p.xrefs[0][0]).toMatch(/^UBERON:\d+$/);
    }
    for (const p of built.parts) { expect(p.name).toBeTruthy(); expect(p.objects.length).toBeGreaterThan(0); }
    expect(built.parts[0].objects.length).toBe(2 * 10 - 1);   // 10 brain meshes, both hemispheres, but one brainstem (on the midline)
  });
  it('the package is at most 400 KB (manifest and data), and a fresh bake gives the same bytes twice and the committed hash', async () => {
    const e = LEVELS.levels.body;
    expect(e.bytes.manifest + e.bytes.data).toBeLessThanOrEqual(400 * 1024);
    const a = await bakeLevel('body'), b = await bakeLevel('body');
    expect(a.manifestText).toBe(b.manifestText);
    expect(Buffer.from(a.data).equals(Buffer.from(b.data))).toBe(true);
    expect(a.hash).toBe(e.hash);
  }, 120000);
});

describe('Body: the skin', () => {
  const skin = named('skin')[0], sv = world(skin);
  it('is as tall as the surveyed stature (175.62 cm, 1 cm), stands on y = 0, and is the outline of kit/body.js (99 % of the vertices within 0.5 mm, none beyond 4 mm)', () => {
    let top = -1e9, bottom = 1e9; for (const v of sv) { top = Math.max(top, v[1]); bottom = Math.min(bottom, v[1]); }
    expect(Math.abs(top - 175.62)).toBeLessThan(1); expect(Math.abs(bottom)).toBeLessThan(0.5);
    const d = sv.map(v => Math.abs(bodySd(v[0], v[1], v[2], frame))).sort((a, b) => a - b);
    expect(d[Math.floor(d.length * 0.99)]).toBeLessThan(0.05); expect(d[d.length - 1]).toBeLessThan(0.4);
    expect(skin.geometry.index.count / 3).toBeLessThan(43000);   // 6s9 (the legs' muscles and knees): 30,000 before; 6s24: 34,000 before, raised to 40,000 for the finer simplifying over the back of the hand and the toes (39,038 before 6s27, 39,104 after its finer tier over the lips and chin and the rounder jaw); 6s32: 32,684 after the field's normals in the simplifying of the whole skin (docs/CHECKS.md 8d, the skin's budget; the cap stays so the room, 7,300, is for the next steps); the real budget is the package under 400 KB (a bake's own check; 317 KB); 6s57: 43,000 for the finer tier over the shoulder's and arm's outline (38,932 before it, about 41,100 after; the phone limit of triangles, scripts/level-limits.json, is what binds)
  });
  it('is translucent (opacity 0.25 to 0.5), writes no depth, and is drawn after the brain and the cord', () => {
    const m = skin.material;
    expect(m.transparent).toBe(true); expect(m.depthWrite).toBe(false);
    expect(SKIN.opacity).toBeGreaterThanOrEqual(0.25); expect(SKIN.opacity).toBeLessThanOrEqual(0.5); expect(m.opacity).toBe(SKIN.opacity);
    for (const o of meshes) if (o !== skin) expect(skin.renderOrder, o.name).toBeGreaterThan(o.renderOrder);
    expect(typeof m.onBeforeCompile).toBe('function');   // the soft rim light
  });
  it('shows only its nearest surface: a depth-only pre-pass on the same geometry, drawn just before it, that is never a part, never picked', () => {
    const depth = named('skin:depth')[0], m = depth.material;
    expect(depth.geometry).toBe(skin.geometry);
    expect(m.colorWrite).toBe(false); expect(m.depthWrite).toBe(true); expect(m.transparent).toBe(true);   // transparent: only so it is drawn after the opaque brain and cord
    expect(depth.renderOrder).toBe(skin.renderOrder - 1);
    for (const o of meshes) if (o !== skin && o !== depth) expect(depth.renderOrder, o.name).toBeGreaterThan(o.renderOrder);
    expect(skin.material.depthFunc).toBe(THREE.LessEqualDepth);
    for (const p of built.parts) expect(p.objects, p.id).not.toContain(depth);
    const hits = []; depth.raycast(new THREE.Raycaster(new THREE.Vector3(-300, 100, 0), new THREE.Vector3(1, 0, 0)), hits);
    expect(hits.length).toBe(0);   // a ray never hits it
  });
});

describe('Body: the brain', () => {
  const left = meshes.filter(m => isBrain(m) && m.matrixWorld.determinant() > 0), right = meshes.filter(m => isBrain(m) && m.matrixWorld.determinant() < 0);
  it('has both hemispheres: the right one is the left one mirrored in z (the same geometry, a negative scale), and one brainstem on the midline', () => {
    expect(left.length).toBe(10); expect(right.length).toBe(9);   // the brainstem is one, on the midline: not mirrored
    expect(right.some(m => m.name === 'brain:brainstem')).toBe(false);
    for (const l of left.filter(m => m.name !== 'brain:brainstem')) {
      const r = right.find(m => m.name === l.name);
      expect(r.geometry).toBe(l.geometry);
      const a = world(l), b = world(r);
      for (let i = 0; i < a.length; i += 37) { expect(b[i][0]).toBeCloseTo(a[i][0], 9); expect(b[i][1]).toBeCloseTo(a[i][1], 9); expect(b[i][2]).toBeCloseTo(-a[i][2], 9); }
    }
  });
  it('is placed by brainAnchor with 1.2196 cm a unit, and fills the box of the head frame (17.2 x 12.0 x 12.8 cm)', () => {
    expect(manifest.extra.brain.at).toEqual(AT); expect(manifest.extra.brain.cmPerUnit).toBe(HEMI_CM_PER_UNIT);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const m of meshes.filter(x => isBrain(x) && !x.name.match(/cerebellum|brainstem/))) for (const v of world(m)) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); }
    // the cortex (the grooves and the hippocampus lie inside it): its extent is the head frame's box (the lobes are 0.001 unit off at most: 16 bit positions)
    for (let k = 0; k < 3; k++) { expect(Math.abs(lo[k] - box.min[k]), 'min ' + k).toBeLessThan(0.01); expect(Math.abs(hi[k] - box.max[k]), 'max ' + k).toBeLessThan(0.01); }
    expect(hi[0] - lo[0]).toBeGreaterThan(17.1); expect(hi[1] - lo[1]).toBeGreaterThan(11.9); expect(Math.abs(hi[2] - lo[2] - FIG.brainWidthBuilt)).toBeLessThan(0.1);   // 12.8 cm since 6s34
    expect(175.62 - hi[1]).toBeCloseTo(box.cover.top, 1);   // the top of the brain is the covering of the top (scalp, parietal bone, CSF layer: figures/body.json) under the top of the head
  });
  it('every vertex of the cortex and the cerebellum, both hemispheres, is inside the skin by at least the sourced covering at its place; the rest of the brain (the stem, the hippocampus) is inside by at least 1 cm (the least gaps are printed)', () => {
    let worst = 1e9, at = null, rest = 1e9, restAt = null;
    for (const m of meshes.filter(isBrain)) {
      const cortex = /brain:(frontal|parietal|temporal|occipital|cerebellum)$/.test(m.name);
      for (const v of world(m)) {
        const g = -bodySd(v[0], v[1], v[2], frame);
        if (cortex) { const margin = g - coveringAt(box.cover, v[0] - box.center[0], v[1] - box.center[1], v[2], frame.brain.half); if (margin < worst) { worst = margin; at = v; } }
        else if (g < rest) { rest = g; restAt = v; }
      }
    }
    console.log(`cortex and cerebellum, gap to the skin over the sourced covering: least ${worst.toFixed(3)} cm at (${at.map(x => x.toFixed(1))}); the rest of the brain: least gap ${rest.toFixed(2)} cm at (${restAt.map(x => x.toFixed(1))})`);
    expect(worst).toBeGreaterThanOrEqual(-0.1);   // the distance field is a first-order distance (kit/body/head.test.js tests the true distance, to 0.04 cm)
    expect(rest).toBeGreaterThanOrEqual(1.0);
    // straight up from the middle of the brain
    const up = frame.stature - Math.max(...brainVerts.map(v => v[1])), x0 = box.center[0];
    let y = box.max[1]; while (bodySd(x0, y, 0, frame) < 0) y += 0.01;
    console.log(`top of the cortex to the top of the head: ${up.toFixed(2)} cm; up from the middle of the box to the skin: ${(y - box.max[1]).toFixed(2)} cm`);
    expect(up).toBeGreaterThan(box.cover.top - 0.05);
  });
  it('is the brain level\'s own colours: one cortex colour for all four lobes (kit/brain.js, as vertex colours), the other materials as kit/brain.js and levels/brain/runtime.js', () => {
    const rt = readFileSync(new URL('./runtime.js', import.meta.url), 'utf8');
    const lit = c => '0x' + c.toString(16).padStart(6, '0');
    for (const c of [GROOVE_COLOUR, CEREBELLUM_COLOUR, BRAINSTEM_COLOUR]) expect(rt, lit(c)).toContain(lit(c));   // runtime.js may not import kit/brain.js: its copies must agree
    const lo = new THREE.Color(CORTEX_COLOUR.sulcus), hi = new THREE.Color(CORTEX_COLOUR.crown), means = {};
    for (const lobe of ['frontal', 'parietal', 'temporal', 'occipital']) {
      const m = named(`brain:${lobe}`)[0], c = m.geometry.attributes.color;
      let r = 0, g = 0, b = 0; for (let i = 0; i < c.count; i++) { r += c.getX(i); g += c.getY(i); b += c.getZ(i); }
      means[lobe] = [r / c.count, g / c.count, b / c.count];
      // every vertex lies between the sulcus and the crown colour (the mottle and the folds only move it along that line)
      for (let i = 0; i < c.count; i += 7) { expect(c.getX(i)).toBeGreaterThanOrEqual(lo.r - 1e-3); expect(c.getX(i)).toBeLessThanOrEqual(hi.r + 1e-3); }
    }
    // one colour: the four lobes' mean colours are within 12 % of each other (the folds differ a little from lobe to lobe)
    for (const lobe of Object.keys(means)) for (let k = 0; k < 3; k++) expect(means[lobe][k] / means.frontal[k], lobe).toBeGreaterThan(0.88), expect(means[lobe][k] / means.frontal[k], lobe).toBeLessThan(1.12);
    // the temporal lobe is see-through only by its vertices' alpha (kit/brain.js temporalAlphas), as at the brain level: the hippocampus shows through it
    const t = named('brain:temporal')[0], col = t.geometry.attributes.color, pos = t.geometry.attributes.position, want = temporalAlphas(pos.array);
    expect(col.itemSize).toBe(4); expect(t.material.transparent).toBe(true);
    let low = 1; for (let i = 0; i < col.count; i++) { expect(Math.abs(col.getW(i) - want[i])).toBeLessThan(0.01); low = Math.min(low, col.getW(i)); }
    expect(low).toBeLessThan(0.35);
    for (const m of meshes.filter(isBrain)) expect(m.material.opacity, m.name).toBe(1);
    // the hippocampus and the entorhinal cortex: the generator's own vertex colours and positions (low detail)
    const lo2 = brainGeometry({ detail: 'low' });
    for (const n of ['hippocampus', 'entorhinal']) {
      const m = named(`brain:${n}`).find(x => x.matrixWorld.determinant() > 0), p = m.geometry.attributes.position, c = m.geometry.attributes.color, src = lo2[n];
      expect(p.count).toBe(src.position.length / 3); expect(m.material.vertexColors).toBe(true);
      for (let i = 0; i < p.count; i += 11) for (let k = 0; k < 3; k++) { expect(Math.abs(p.array[i * 3 + k] - src.position[i * 3 + k])).toBeLessThan(0.01); expect(Math.abs(c.array[i * 3 + k] - src.color[i * 3 + k])).toBeLessThan(0.01); }
    }
  });
});

describe('Body: the brain coincides with the brain level (the test 6c2 relies on)', () => {
  const lo = brainGeometry({ detail: 'low' }), hi = brainGeometry({ detail: 'high' });
  const toWorld = p => [AT[0] + p[0] * HEMI_CM_PER_UNIT, AT[1] + p[1] * HEMI_CM_PER_UNIT, AT[2] + p[2] * HEMI_CM_PER_UNIT];
  it('the cortex of the package is brainGeometry low (the brain level\'s generator), moved by brainAnchor and scaled by 1.25: every vertex within 0.02 cm', () => {
    for (const lobe of ['frontal', 'parietal', 'temporal', 'occipital']) {
      // the package welds the lobe's vertices, so compare as sets: each vertex of the generator is in the package's mesh
      const m = named(`brain:${lobe}`).find(x => x.matrixWorld.determinant() > 0), W = world(m), src = lo.lobes[lobe].position;
      const key = v => v.map(x => Math.round(x / 0.02)).join(','), have = new Map(); for (const v of W) { const k = key(v); if (!have.has(k)) have.set(k, []); have.get(k).push(v); }   // every vertex of a cell (two can share one)
      let missed = 0;
      for (let i = 0; i < src.length; i += 9) {   // a third of the vertices
        const w = toWorld([src[i], src[i + 1], src[i + 2]]);
        let near = false;
        for (let dx = -1; dx <= 1 && !near; dx++) for (let dy = -1; dy <= 1 && !near; dy++) for (let dz = -1; dz <= 1 && !near; dz++) {
          const cell = have.get([Math.round(w[0] / 0.02) + dx, Math.round(w[1] / 0.02) + dy, Math.round(w[2] / 0.02) + dz].join(','));
          if (cell && cell.some(v => Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) < 0.02)) near = true;
        }
        if (!near) missed++;
      }
      expect(missed, lobe).toBe(0);
    }
  });
  it('the brain level\'s smooth surface (the unfolded hemisphere), moved and scaled, encloses every cortex vertex of the body and the low mesh sags under it by under 1 mm', () => {
    // body vertex -> brain units -> insideSmooth (the smooth surface the brain level's folds are cut into)
    let outside = 0;
    for (const m of meshes.filter(x => /brain:(frontal|parietal|temporal|occipital)$/.test(x.name))) for (const v of world(m)) {
      const p = [(v[0] - AT[0]) / HEMI_CM_PER_UNIT, (v[1] - AT[1]) / HEMI_CM_PER_UNIT, Math.abs(v[2] - AT[2]) / HEMI_CM_PER_UNIT];
      const dx = p[0] - C0[0], dy = p[1] - C0[1], dz = p[2] - C0[2], l = Math.hypot(dx, dy, dz);
      if (l > baseRadiusOf(dx / l, dy / l, dz / l) + 0.002) outside++;
    }
    expect(outside).toBe(0);
    expect(insideSmooth(C0[0], C0[1], 1)).toBe(true);
  });
  it('the outline matches the brain level\'s own high-detail mesh: over 400 directions the outermost cortex vertex differs by 0.5 mm in the middle, under 1.2 mm for 9 in 10 directions and under 3 mm at most (the folds are sampled coarser at low detail)', () => {
    const V = d => { const out = []; for (const l of Object.values(d.lobes)) for (let i = 0; i < l.position.length; i += 3) out.push([l.position[i], l.position[i + 1], l.position[i + 2]]); return out; };
    const L = V(lo), H = V(hi), diffs = [], N = 400, cosC = Math.cos(4 * Math.PI / 180);
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653, d = [r * Math.cos(a), y, Math.abs(r * Math.sin(a))];
      const cone = S => { let m = -1; for (const v of S) { const x = v[0] - C0[0], yy = v[1] - C0[1], z = v[2] - C0[2], l = Math.hypot(x, yy, z); if ((x * d[0] + yy * d[1] + z * d[2]) / l > cosC) m = Math.max(m, l); } return m; };
      const p = cone(L), q = cone(H); if (p > 0 && q > 0) diffs.push(Math.abs(p - q) * HEMI_CM_PER_UNIT);
    }
    diffs.sort((a, b) => a - b);
    console.log(`outline, low against high: median ${(diffs[diffs.length >> 1] * 10).toFixed(2)} mm, 90 % ${(diffs[Math.floor(diffs.length * 0.9)] * 10).toFixed(2)} mm, largest ${(diffs[diffs.length - 1] * 10).toFixed(2)} mm (n ${diffs.length})`);
    expect(diffs.length).toBeGreaterThan(350);
    expect(diffs[diffs.length >> 1]).toBeLessThan(0.05); expect(diffs[Math.floor(diffs.length * 0.9)]).toBeLessThan(0.12); expect(diffs[diffs.length - 1]).toBeLessThan(0.3);
  }, 120000);
});

describe('Body: the spinal cord', () => {
  const cord = named('cord')[0], P = world(cord), R = 16, n = (P.length - 2) / R;
  const ring = i => { const c = [0, 0, 0]; for (let j = 0; j < R; j++) for (let k = 0; k < 3; k++) c[k] += P[i * R + j][k] / R; return c; };
  const top = ring(0), tip = ring(n - 1);
  it('starts at the lower end of the brainstem (the middle of the cord\'s top within 0.3 cm of it in the side view; the stem is one, on the midline, so its end and the cord\'s top are on the same line) and is 42.3 cm long along its curve', () => {
    const D = brainGeometry({ detail: 'low' }), e = stemEnd(D), end = toW(e);
    function toW(p) { return [AT[0] + p[0] * HEMI_CM_PER_UNIT, AT[1] + p[1] * HEMI_CM_PER_UNIT, p[2] * HEMI_CM_PER_UNIT]; }
    expect(Math.hypot(top[0] - end[0], top[1] - end[1])).toBeLessThanOrEqual(0.3);
    expect(Math.abs(top[2])).toBeLessThan(1e-6);
    expect(Math.abs(end[2])).toBeLessThan(1e-6);   // one stem, centre line on the midline (z 0)
    let len = 0; for (let i = 1; i < n; i++) { const a = ring(i - 1), b = ring(i); len += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
    expect(len).toBeCloseTo(CORD_LENGTH, 1);
  });
  it('ends at the L1 / L2 level: the tip is 9 to 17 cm above the top of the pelvis (the iliac crest is about the 4th lumbar vertebra; a vertebra with its disc is about 3.7 cm), which is the lower third of L1 to the L1-L2 disc of the sources', () => {
    const above = tip[1] - FIG.iliocristaleHeight;
    console.log(`cord tip at ${tip[1].toFixed(1)} cm, ${above.toFixed(1)} cm above the iliac crest; length ${(top[1] - tip[1]).toFixed(1)} cm down`);
    expect(above).toBeGreaterThan(9); expect(above).toBeLessThan(17);
    expect(tip[1]).toBeLessThan(top[1] - 36); expect(tip[1]).toBeGreaterThan(top[1] - CORD_LENGTH - 0.5);
  });
  it('is inside the skin (at least 2 cm in), close to the back (the nearest part of the skin is behind it), and about 1 cm thick with the enlargements and the taper', () => {
    let worst = 1e9; for (const v of P) worst = Math.min(worst, -bodySd(v[0], v[1], v[2], frame));
    expect(worst).toBeGreaterThan(2);
    const width = i => { let lo = 1e9, hi = -1e9; for (let j = 0; j < R; j++) { lo = Math.min(lo, P[i * R + j][2]); hi = Math.max(hi, P[i * R + j][2]); } return (hi - lo) * 10; };   // mm
    const at = u => width(Math.round(u * (n - 1)));
    // C5, T8 and L3 are Frostell 2016's 13.3, 8.3 and 9.4 mm across (the rings are 16 points, so the width is 2 r cos(11 degrees) at the least: 2 %)
    expect(at(0.14)).toBeGreaterThan(13.3 * 0.97); expect(at(0.14)).toBeLessThan(13.3 * 1.02);
    expect(at(0.62)).toBeGreaterThan(8.3 * 0.97); expect(at(0.62)).toBeLessThan(8.3 * 1.02);
    expect(at(0.88)).toBeGreaterThan(9.4 * 0.97); expect(at(0.88)).toBeLessThan(9.4 * 1.02);
    expect(at(0.14)).toBeGreaterThan(at(0.62)); expect(at(0.88)).toBeGreaterThan(at(0.62));   // the cervical enlargement, the thoracic narrowing, the lumbar enlargement
    expect(at(0.99)).toBeLessThan(0.6 * at(0.88));   // the conus tapers
    for (let u = 0.2; u < 0.8; u += 0.1) { expect(at(u)).toBeGreaterThan(7); expect(at(u)).toBeLessThan(14); }   // about 1 cm
    // behind the middle of the cord there is skin within 6 cm (the cord lies close to the back): the distance from the middle of the cord to the skin straight back
    for (let i = 0; i < n; i += 10) { const c = ring(i); let x = c[0]; while (bodySd(x, c[1], 0, frame) < 0) x += 0.05; expect(x - c[0], 'ring ' + i).toBeLessThan(7); expect(x - c[0], 'ring ' + i).toBeGreaterThan(2.5); }
  });
  // 6s58: the cord's own smooth line. Its direction in the side view, in degrees from straight down (positive: going back).
  const degrees = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI;
  const centres = Array.from({ length: n }, (_, i) => ring(i));
  // the direction in which the brainstem ends: the middle of its front and back walls, at its end and about 0.4 cm above it
  function stemDirection() {
    const Q = brainGeometry({ detail: 'low' }).brainstem.position, rows = new Map();
    for (let i = 0; i < Q.length; i += 3) { const y = Math.round(Q[i + 1] * 1000) / 1000; if (!rows.has(y)) rows.set(y, []); rows.get(y).push(Q[i]); }
    const ys = [...rows.keys()].sort((a, b) => a - b), lo = ys[0], hi = ys.find(y => y >= lo + 0.3);
    const at = y => { const xs = rows.get(y); return [AT[0] + (Math.min(...xs) + Math.max(...xs)) / 2 * HEMI_CM_PER_UNIT, AT[1] + y * HEMI_CM_PER_UNIT]; };
    return { from: at(hi), to: at(lo) };
  }
  it('turns no more than 6 degrees a centimetre anywhere along its line, the join with the brainstem included (6s58)', () => {
    const stem = stemDirection(), line = [stem.from, ...centres];   // the stem's last piece, then the cord (its top stands for the stem's end)
    let worst = 0, at = 0;
    for (let i = 1; i < line.length - 1; i++) {
      const [a, b, c] = [line[i - 1], line[i], line[i + 1]];
      const between = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
      const turn = Math.abs(degrees(b, c) - degrees(i === 1 ? stem.from : a, i === 1 ? stem.to : b)) / between;
      if (turn > worst) { worst = turn; at = b[1]; }
    }
    console.log(`cord: largest turn ${worst.toFixed(1)} degrees per cm at y ${at.toFixed(1)}; brainstem ends ${degrees(stem.from, stem.to).toFixed(1)} degrees back, the cord starts ${degrees(centres[0], centres[1]).toFixed(1)}`);
    expect(worst).toBeLessThanOrEqual(6);
    expect(Math.abs(degrees(centres[0], centres[1]) - degrees(stem.from, stem.to))).toBeLessThan(2);   // no step where it leaves the brainstem
  });
  it('bows gently forward in the neck and back in the chest, and runs forward again to the tip (6s58)', () => {
    const near = y => { let i = 0; while (i < n - 2 && centres[i + 1][1] > y) i++; return degrees(centres[i], centres[i + 1]); };
    expect(near(147)).toBeGreaterThan(near(157) + 6);   // the neck: turning back going down, so the line's front bulges forward
    expect(near(147)).toBeGreaterThan(near(135) + 4); expect(near(135)).toBeGreaterThan(near(122) + 8);   // the chest: turning forward all the way
    expect(near(122)).toBeLessThan(-4);
    expect(Math.abs(tip[1] - 118.7)).toBeLessThan(0.5);   // the tip stays where it was
  });
  it('lies 2.5 to 6 cm from the skin of the back all the way (6s58: the nearest point of the back\'s outline on the midline)', () => {
    const back = []; for (let y = 110; y <= 168; y += 0.1) back.push([backX(frame, y), y]);
    let lo = 1e9, hi = 0;
    for (const c of centres) { let d = 1e9; for (const [x, y] of back) d = Math.min(d, Math.hypot(x - c[0], y - c[1])); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    console.log(`cord: ${lo.toFixed(2)} to ${hi.toFixed(2)} cm from the skin of the back`);
    expect(lo).toBeGreaterThan(2.5); expect(hi).toBeLessThan(6);
  });
  it('is opaque and creamy white; the triangles face outward', () => {
    expect(cord.material.opacity).toBe(1); expect(new THREE.Color(CORD_COLOUR).getHex()).toBe(CORD_COLOUR);
    const cr = CORD_COLOUR >> 16 & 255, cb = CORD_COLOUR & 255; expect(cr).toBeGreaterThan(210); expect(cb).toBeGreaterThan(170); expect(cr - cb).toBeLessThan(60);   // sRGB bytes: a cream
    const idx = cord.geometry.index.array, N = cord.geometry.attributes.normal; let ok = 0, all = 0;
    for (let t = 0; t < idx.length; t += 3 * 7) {
      const a = P[idx[t]], b = P[idx[t + 1]], d = P[idx[t + 2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const nrm = [N.getX(idx[t]), N.getY(idx[t]), N.getZ(idx[t])]; all++; if (f[0] * nrm[0] + f[1] * nrm[1] + f[2] * nrm[2] > 0) ok++;
    }
    expect(ok / all).toBeGreaterThan(0.99);
  });
});

describe('Body: the eyes (6s26)', () => {
  const globes = meshes.filter(m => m.name === 'eye:globe'), corneas = meshes.filter(m => m.name === 'eye:cornea');
  const left = globes.find(m => m.matrixWorld.determinant() > 0), right = globes.find(m => m.matrixWorld.determinant() < 0);
  const box3 = m => { const b = new THREE.Box3(); for (const v of world(m)) b.expandByPoint(new THREE.Vector3(...v)); return b; };
  it('there are two eyeballs (a globe, a cornea and a rim of the lids each), the left at the middle of the globe of kit/body.js EYE and the right its mirror in z, both in the part "eyes" (listed before the skin, which covers them)', () => {
    expect(globes.length).toBe(2); expect(corneas.length).toBe(2); expect(left && right).toBeTruthy();
    expect(manifest.extra.eye.at).toEqual(EYE.c);
    const eyes = built.parts.find(p => p.id === 'eyes'); expect(eyes.objects.length).toBe(6);
    for (const m of [...globes, ...corneas, ...meshes.filter(q => q.name === 'eye:lids')]) expect(eyes.objects, m.name).toContain(m);
    const a = world(left), b = world(right);
    for (let i = 0; i < a.length; i += 17) { expect(b[i][0]).toBeCloseTo(a[i][0], 9); expect(b[i][1]).toBeCloseTo(a[i][1], 9); expect(b[i][2]).toBeCloseTo(-a[i][2], 9); }
    expect(left.geometry).toBe(right.geometry);   // the same geometry, mirrored
    const c = new THREE.Vector3(); box3(left).getCenter(c);
    expect(Math.abs(c.x - (EYE.c[0] + 0.1))).toBeLessThan(0.3); expect(Math.abs(c.y - EYE.c[1])).toBeLessThan(0.05); expect(Math.abs(c.z - EYE.c[2])).toBeLessThan(0.05);
    expect(Math.abs(2 * c.z - FIG.interpupillaryBreadth), 'the pupils are the surveyed distance apart').toBeLessThan(0.05);
  });
  it('the eyeball is in its socket: its whole globe is inside the skin except in the opening (the vertices on the sclera behind the lids are inside the skin, the iris and the pupil are not), and the eyeball is not past the brain', () => {
    const wl = world(left); let behind = 0, covered = 0, front = 0, shown = 0;
    for (const v of wl) {
      const d = bodySd(v[0], v[1], v[2], frame);
      if (v[0] > EYE.c[0] + 0.3) { behind++; if (d < 0) covered++; }                  // the back half of the globe
      if (v[0] < EYE.c[0] - EYE.r[0] + 0.15 && Math.hypot(v[1] - EYE.c[1], v[2] - EYE.c[2]) < EYE.pupilRadius * 1.5) { front++; if (d > -0.01) shown++; }   // the pupil and the middle of the iris
    }
    expect(covered / behind, 'the back of the globe is inside the head').toBe(1);
    expect(shown / front, 'the pupil and the middle of the iris are in the open (not inside the skin)').toBeGreaterThan(0.95);
    // no brain vertex inside the eyeball (its ellipsoid and 0.1 cm: 6s39, was its bounding box, whose corners are 2.2 cm from the middle and reach past the globe: one vertex of the new cortex's underside, 6s38, is in a corner of the box but 1.89 cm from the middle)
    const e = EYE.r.map(r => r + 0.1); let inside = 0; for (const v of brainVerts) if (Math.hypot((v[0] - EYE.c[0]) / e[0], (v[1] - EYE.c[1]) / e[1], (Math.abs(v[2]) - EYE.c[2]) / e[2]) < 1) inside++;
    expect(inside, 'brain vertices inside the eyeball').toBe(0);
  });
  it('the eyeball is the sourced size and its geometry is the kit\'s: the globe is 24.2 mm across (bekerman-2014), the cornea 11.77 mm (rufer-2005); the parts file names the sources; the package, eyes included, is under 400 KB', () => {
    const b = box3(left); expect(Math.abs((b.max.z - b.min.z) - 2.42)).toBeLessThan(0.03); expect(Math.abs((b.max.y - b.min.y) - 2.37)).toBeLessThan(0.03);
    const k = eyeGeometry(EYE, { scale: frame.scale });
    expect(manifest.extra.eye.axialLength).toBeCloseTo(k.stats.axialLength, 9);
    const p = PARTS.parts.find(q => q.id === 'eyes'); expect(p.sources).toEqual(expect.arrayContaining(['bekerman-2014', 'rufer-2005', 'gordon-2014']));
    expect(p.xrefs[0][0]).toBe('UBERON:0010230');
    for (const id of ['bekerman-2014', 'rufer-2005']) { expect(SOURCES[id].doi).toMatch(/^10\./); expect(SOURCES[id].verified).toMatch(/^2026-/); }
    expect(LEVELS.levels.body.bytes.manifest + LEVELS.levels.body.bytes.data).toBeLessThanOrEqual(400 * 1024);
  });
  it('6s56: behind the lids the globe is a pale ball seen through skin, not a brown one: paler than half the sclera, dimmer and redder than it, and the shader takes the colour and a plain ball\'s softened shading there', () => {
    const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];   // (linear RGB)
    expect(lum(GLOBE_HIDDEN) / lum(EYE_COLOURS.sclera)).toBeGreaterThan(0.6); expect(lum(GLOBE_HIDDEN)).toBeLessThan(lum(EYE_COLOURS.sclera));
    GLOBE_HIDDEN.forEach((v, i) => expect(v).toBeLessThan(EYE_COLOURS.sclera[i]));
    expect(GLOBE_HIDDEN[0]).toBeGreaterThan(GLOBE_HIDDEN[1]); expect(GLOBE_HIDDEN[1]).toBeGreaterThan(GLOBE_HIDDEN[2]);
    const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    left.material.onBeforeCompile(sh);
    expect(sh.uniforms.uHidden.value.toArray()).toEqual(GLOBE_HIDDEN);
    expect(sh.vertexShader).toContain('vBall = normalMatrix * position;');   // every replaced chunk is in this three.js' shader
    expect(sh.fragmentShader).toContain('diffuseColor.rgb = mix(uHidden, diffuseColor.rgb, shows);');
    expect(sh.fragmentShader).toContain('normal = normalize(mix(normalize(mix(normalize(vBall), vec3(0.0, 0.0, 1.0), 0.55)), normal, shows));');
  });
  it('6s47: the opening reaches the inner corner (kesterke-2016): through every point of it a ray from the front meets the eye (the globe, the cornea, the margins or the tear lake) before the skin and before anything else, on both sides; before, the skin\'s floor showed there and the corner stopped 2.0 from the midline', () => {
    // the eyes, and the skin's triangles round them (the whole skin would make each ray slow)
    const targets = []; built.root.traverse(o => { if (o.isMesh && o.name.startsWith('eye:')) targets.push(o); });
    const skin = named('skin')[0], P = skin.geometry.attributes.position, I = skin.geometry.index.array, near = [];
    const inBox = i => P.getY(i) > 162 && P.getY(i) < 166 && Math.abs(P.getZ(i)) < 6 && P.getX(i) < -5;
    for (let t = 0; t < I.length; t += 3) if (inBox(I[t]) || inBox(I[t + 1]) || inBox(I[t + 2])) near.push(I[t], I[t + 1], I[t + 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setIndex(near);
    const patch = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); patch.name = 'skin'; patch.matrixWorld.copy(skin.matrixWorld); patch.matrixAutoUpdate = false; targets.push(patch);
    const sides = targets.map(o => o.material.side); targets.forEach(o => { o.material.side = THREE.DoubleSide; });
    const rc = new THREE.Raycaster(), { y: y0, z: z0, tilt } = EYE_OPEN, ct = Math.cos(tilt), st = Math.sin(tilt);
    const first = (y, z) => { rc.set(new THREE.Vector3(-20, y, z), new THREE.Vector3(1, 0, 0)); const h = rc.intersectObjects(targets, false)[0]; return h ? h.object.name : null; };
    let rays = 0; const bad = []; let zIn = 9, zOut = 0;
    for (let y = 163.2; y <= 164.6; y += 0.04) for (let z = 1.4; z <= 4.7; z += 0.04) {
      const u = (z - z0) * ct + (y - y0) * st, v = -(z - z0) * st + (y - y0) * ct;
      const hit = first(y, z); if (hit && hit !== 'skin') { zIn = Math.min(zIn, z); zOut = Math.max(zOut, z); }
      if (openingSd(u, v, EYE_OPEN) > -0.03) continue;
      for (const s of [1, -1]) { rays++; const h = first(y, s * z); if (!h || h === 'skin') bad.push([y.toFixed(2), (s * z).toFixed(2), h]); }
    }
    targets.forEach((o, i) => { o.material.side = sides[i]; });
    console.log(`6s47: ${rays} rays through the two openings, ${bad.length} not meeting the eye first${bad.length ? ` (${JSON.stringify(bad.slice(0, 6))})` : ''}; the eye shows from z ${zIn.toFixed(2)} to ${zOut.toFixed(2)}`);
    expect(rays).toBeGreaterThan(500);
    expect(bad.length).toBe(0);
    expect(zIn, 'the eye shows from the inner corner').toBeGreaterThan(1.5); expect(zIn).toBeLessThan(1.75);
    expect(zOut, 'to the outer').toBeGreaterThan(4.3); expect(zOut).toBeLessThan(4.55);
  }, 60000);
  it('the face colours are in the package (the lips, the brows, the cheeks) and the skin paints them: the shader is the same twice (a deterministic colour by position)', () => {
    expect(manifest.extra.faceColour).toEqual(JSON.parse(JSON.stringify(FACE_COLOUR)));
    expect(FACE_COLOUR.mouth.half).toBeCloseTo(FIG.mouthWidth / 2, 6);
    expect(FACE_COLOUR.brow.P.length).toBe(4); for (let i = 1; i < 4; i++) expect(FACE_COLOUR.brow.P[i][1], 'the brow runs outward').toBeGreaterThan(FACE_COLOUR.brow.P[i - 1][1]);
    const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>', fragmentShader: 'void main() {\n#include <color_fragment>\n#include <opaque_fragment>' };
    const sh2 = JSON.parse(JSON.stringify(sh)); const skin = named('skin')[0];
    skin.material.onBeforeCompile(sh); skin.material.onBeforeCompile(sh2);
    expect(sh.fragmentShader).toBe(sh2.fragmentShader); expect(sh.fragmentShader).toContain('uLip'); expect(sh.fragmentShader).toContain('uBrowCol');
    expect(sh.uniforms.uMouth.value.x).toBeCloseTo(FACE_COLOUR.mouth.y, 6);
  });
  it('6s50: the areolae, the nails and the patches are in the package and the skin paints them by position: the shader is the same twice and takes their places, and the skin\'s opacity stays', () => {
    expect(manifest.extra.skinColours).toEqual(skinColours(frame));
    const src = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>', fragmentShader: 'void main() {\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <opaque_fragment>' };
    const a = JSON.parse(JSON.stringify(src)), b = JSON.parse(JSON.stringify(src)), skin = named('skin')[0];
    skin.material.onBeforeCompile(a); skin.material.onBeforeCompile(b);
    expect(a.fragmentShader).toBe(b.fragmentShader); expect(a.fragmentShader).toContain('skinPaint'); expect(a.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor');
    const sc = manifest.extra.skinColours, n = Object.values(sc.patches).reduce((t, l) => t + l.length, 0), nails = sc.nails.hand.length + sc.nails.foot.length;
    expect(a.uniforms.uPatch.value.length).toBe(3 * n); expect(a.uniforms.uNail.value.length).toBe(3 * nails);
    expect(a.uniforms.uAreolaC.value.x).toBeCloseTo(sc.areola[0], 6);
    expect(skin.material.opacity).toBe(SKIN.opacity); expect(SKIN.opacity).toBe(0.42);
  });
});

describe('Body: the figures', () => {
  it('the brain\'s box is the built brain\'s extent (BRAIN_UNITS, measured by kit/body/head.test.js), at the scale of the brain unit, which makes it the reconciled width (FIG.brainWidthBuilt: xiang-2019\'s mean less about 2 SD, 6s34)', () => {
    expect(Math.abs(box.size[2] - FIG.brainWidthBuilt)).toBeLessThan(0.1);
    expect(BRAIN_UNITS.max[2] * 2 * HEMI_CM_PER_UNIT).toBeCloseTo(box.size[2], 6);
  });
});
