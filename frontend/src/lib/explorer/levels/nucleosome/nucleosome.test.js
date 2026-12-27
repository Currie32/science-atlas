// The "nucleosome" level package: registration (the child of the chromatin level, the parent of DNA), the rule that the drawn atoms and beads are the kit's, that the DNA level's
// helix is the entry linker's own atoms (same place, same turn, same sequence), true sizes, motion (tails, breathing keeps bond lengths), a deterministic
// bake and the package size.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import { fileURLToPath } from 'node:url';
import * as registry from '../../registry.js';
import { buildPlacesTree } from '../../placesTree.js';
import { loadLevelsForNode, levelManifests, levelFiles } from '../node.js';
import { bakeLevel } from '../bake.js';
import { decodeData, parseManifest } from '../format.js';
import { inflateRawSync } from 'node:zlib';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createRng } from '../../rng.js';
import * as kit from '../../kit/index.js';
import { VIEWS } from '../../places/layout.js';
import { stateAt } from '../../timeline.js';
import { NUC, AT, toScene, rotate, DISC_AXIS, A0, N_ENTRY, N_EXIT, REPEAT_BP, LINKER_BP } from './anchor.js';
import { COLORS as NUC_COLORS, chainTable } from './bake.js';
import * as tileGenModule from './tileGen.js';
import { setChainSource } from './tileGen.js';
import { handleTileMessage, handleLinkMessage } from '../genWorker.js';
import { dnaAlong, pathFromPoints, randomSequence, PARAMS } from '../../kit/dna.js';
import { shade as atomShade } from '../../kit/atomStyle.js';
import { tilesNeeded, tileBox, tileOf, keyOf, parseKey, boundsFromReady } from '../../tiles.js';
import { getChain as getFieldChain } from '../chromatin/anchor.js';
import { COLORS as DNA_COLORS_, model as dnaModel, sequence as dnaSequence } from '../dna/bake.js';
import { N_PAIRS, CENTRE_PAIR } from '../dna/piece.js';
import { DNA_ANCHOR } from '../dna/anchor.js';
import { GEOM, HISTONES, BEAD_R, MARKS } from '../../kit/nucleosome.js';
import { getBaseChain } from '../chromatin/anchor.js';
import { wrapPoints } from '../../kit/chromatin.js';
import { fromChromatin, ROTATION } from './anchor.js';
import { makeTemplate, buildInstances, variation, tailPhases } from '../../kit/template.js';
import { detail } from '../../engine/detail.js';
import { switchDistance, ERROR_PX_ATOMS } from '../../kit/lod.js';
import { FOV } from '../../transition.js';

await loadLevelsForNode();
const place = registry.get('nucleosome'), dnaPlace = registry.get('dna');
const manifests = await levelManifests();
const X = manifests.nucleosome.extra;
const build = () => place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null });
const LINK_TOL_UNITS = X.chain.field.tol;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

async function arrays(id = 'nucleosome') {
  const { manifestText, data } = await levelFiles(id);
  const m = parseManifest(manifestText), buffers = await decodeData(m, data, { decoder: MeshoptDecoder, inflate: b => new Uint8Array(inflateRawSync(b)) });
  return n => buffers[m.arrays[n]];
}

describe('nucleosome place: registration and structure', () => {
  it('is a level package, the child of the chromatin level and the parent of DNA, with four sourced steps', () => {
    expect(place.pkg).toBeTruthy();
    expect(place.parent).toBe('chromatin');
    expect(place.detached).toBeUndefined();
    expect(place.anchor.radius).toBeGreaterThan(0); expect(place.anchor.at.length).toBe(3);
    expect(registry.validate()).toEqual([]);
    expect(registry.path('nucleosome').slice(-3)).toEqual(['nucleus', 'chromatin', 'nucleosome']);
    expect(registry.root().id).toBe('body');
    expect(registry.children('nucleosome').map(p => p.id)).toEqual(['dna']);
    const flat = ns => ns.flatMap(n => [n, ...flat(n.children || [])]);
    expect(flat(buildPlacesTree(registry.all())).find(n => n.id === 'chromatin').children.map(n => n.id)).toEqual(['nucleosome']);
    expect(place.timeline.steps.map(s => s.id)).toEqual(['octamer', 'wrap', 'tails', 'breathing']);
    const st = place.timeline.steps;
    expect(st[0].t0).toBe(0); expect(st.at(-1).t1).toBe(place.timeline.duration);
    st.forEach((s, i) => { if (i) expect(s.t0).toBe(st[i - 1].t1); expect(s.sources.length).toBeGreaterThan(0); expect(stateAt(place.timeline, s.t0).step.id).toBe(s.id); expect(s.viewDir.length).toBe(3); expect(s.labels.length).toBeGreaterThanOrEqual(2); });
    // the last step links down to DNA
    expect(st[3].goTo).toBe('dna'); expect(st[3].goToLabel).toBe('See the DNA double helix ›');
    expect(st.slice(0, 3).every(s => !s.goTo)).toBe(true);
  });
  it('builds with unique, named, short, sourced parts; every highlight and label names a part that is there', () => {
    const b = build(), seen = new Set();
    for (const p of b.parts) { seen.add(p.id); expect(p.name).toBeTruthy(); expect(p.text.split(/(?<=[.!?])\s+/).length, p.id).toBeLessThanOrEqual(5); expect(p.objects.length, p.id).toBeGreaterThan(0); expect(p.sources.length, p.id).toBeGreaterThan(0); }
    expect(b.parts.length).toBe(seen.size);
    expect([...seen].sort()).toEqual(['arg', 'chain', 'dna', 'h1', 'h2a', 'h2b', 'h3', 'h4', 'linker', 'marks', 'tails']);
    for (const s of place.timeline.steps) { s.highlight.forEach(i => expect(seen.has(i), i).toBe(true)); s.labels.forEach(l => expect(seen.has(l.part), l.part).toBe(true)); }
  });
  it('says what is a stand-in or approximate', () => {
    const b = build(), text = id => b.parts.find(p => p.id === id).text;
    for (const id of ['arg', 'marks', 'h1']) expect(text(id)).toMatch(/stand-in|blob|not its real shape/);
    expect(text('tails')).toMatch(/one possible shape/);
    expect(place.text).toMatch(/stand-ins/);
    expect(place.timeline.steps[0].text).toMatch(/approximate/); expect(place.timeline.steps[0].text).toMatch(/did not copy/);
    expect(place.timeline.steps[3].text).toMatch(/slowed/);
    expect(place.timeline.steps[1].text).toMatch(/160 base pairs/);
    expect(place.legend.items.length).toBeGreaterThanOrEqual(12);
  });
});

describe('nucleosome place: the drawn atoms and beads are the kit\'s', () => {
  it('the DNA atoms in the package are the kit\'s atoms turned into the scene (x10: one unit is 0.1 nm), nothing else makes the geometry', async () => {
    const get = await arrays(), D = NUC.dna.atoms();
    const regs = [[], [], []];
    D.atoms.forEach((a, i) => regs[a.pair < NUC.index.entry[1] ? 0 : a.pair < NUC.index.core[1] ? 1 : 2].push(i));
    let worst = 0, n = 0;
    ['entry', 'core', 'exit'].forEach((nm, r) => {
      const pos = get(`dna:${nm}:pos`), rad = get(`dna:${nm}:r`);
      expect(pos.length / 3).toBe(regs[r].length);
      regs[r].forEach((ai, k) => { const p = toScene(D.atoms[ai].p); for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(pos[k * 3 + c] - p[c])); expect(rad[k]).toBeCloseTo(D.atoms[ai].r * 10, 3); n++; });
    });
    expect(n).toBe(D.atoms.length);
    expect(worst).toBeLessThan(0.05);   // the package's 16-bit float quantisation, in units (0.005 nm at 40 nm from the origin)
    // (the lazy import('./linkGen.js') in runtime.js is deliberate: it is for Node, and the browser build drops it, so no page chunk holds kit/dna;
    // this regex does not see it)
    const src = readFileSync(fileURLToPath(new URL('./runtime.js', import.meta.url)), 'utf8');
    expect(src).not.toMatch(/from\s+['"][^'"]*(kit\/dna|dnaModel|kit\/nucleosome|blobs|tube|rng)/);
  });
  it('has 538 histone spheres, 268 tail spheres, 14 arginines (3 beads), 80 H1 beads and 8 marks', async () => {
    const C = X.counts;
    expect(C.beads).toBe(538); expect(C.byHistone).toEqual({ H3: 162, H4: 128, H2A: 124, H2B: 124 });
    expect(C.tailBeads).toBe(2 * (HISTONES.H3.tail + HISTONES.H4.tail + HISTONES.H2A.tail + HISTONES.H2B.tail)); expect(C.tails).toBe(8);
    expect(C.arginines).toBe(14); expect(C.h1).toBe(80); expect(C.marks).toBe(8);
    const get = await arrays();
    expect(get('arg:pos').length / 3).toBe(42);
    expect(X.sites.length).toBe(14);
  });
  it('wraps 147 pairs: 1.65 turns, radius 4.18 nm, pitch 2.39 nm; the entry linker is the 150 base pair NDR, the exit linker 13 pairs (the repeat 160)', () => {
    expect(X.geom.bp).toBe(147); expect(X.geom.turns).toBe(1.65); expect(X.geom.radius).toBe(4.18); expect(X.geom.pitch).toBe(2.39);
    expect(X.geom.entryPairs).toBe(150); expect(N_ENTRY).toBe(150); expect(X.geom.exitPairs).toBe(13); expect(N_EXIT).toBe(13);
    expect(REPEAT_BP).toBe(160); expect(LINKER_BP).toBe(13);
    expect(X.counts.entry).toBeGreaterThan(40 * 150); expect(X.counts.core).toBeGreaterThan(5000);
  });
});

describe('nucleosome place: the DNA level draws the entry linker\'s own atoms', () => {
  it('the DNA level\'s 44 base pairs are the entry linker\'s, atom for atom, within 0.01 nm in the shared frame, with the same sequence (the dodecamer in the middle)', () => {
    expect(A0).toBe(40); expect(A0 + N_PAIRS).toBeLessThanOrEqual(N_ENTRY);   // inside the NDR, clear of both ends
    expect(NUC.entrySeq.slice(A0, A0 + N_PAIRS)).toBe(dnaSequence());
    expect(NUC.entrySeq.slice(A0 + CENTRE_PAIR - 6, A0 + CENTRE_PAIR + 6)).toBe('CGCGAATTCGCG');
    const D = dnaModel().atoms(), N = NUC.dna.atoms();
    // the DNA level's origin sits at `at` of the nucleosome scene (units): its atom p (nm) is the nucleosome's atom at p + at / 10 (nm)
    const byKey = new Map(N.atoms.map(a => [`${a.strand}:${a.pair}:${a.name}`, a]));
    let worst = 0, matched = 0;
    for (const a of D.atoms) {
      const b = byKey.get(`${a.strand}:${a.pair + A0}:${a.name}`);
      if (!b) continue;   // the end pairs lack a phosphate on one strand in one of the two
      const bp = rotate(b.p), want = [bp[0] - AT[0] / 10, bp[1] - AT[1] / 10, bp[2] - AT[2] / 10];
      worst = Math.max(worst, dist(a.p, want)); matched++;
      expect(a.el).toBe(b.el); expect(a.part).toBe(b.part); expect(a.base).toBe(b.base); expect(a.r).toBe(b.r);
    }
    expect(matched).toBeGreaterThan(D.atoms.length - 12);
    expect(worst).toBeLessThan(0.01);
    // the same axis and turn
    const f = NUC.dna.frames[A0 + CENTRE_PAIR], g = dnaModel().frames[CENTRE_PAIR];
    expect(dist(rotate(f.z), g.z)).toBeLessThan(1e-6); expect(dist(rotate(f.x), g.x)).toBeLessThan(1e-6);
    expect(DNA_ANCHOR.origin).toEqual([0, 0, 0]);
    expect(dist(rotate(f.o), AT.map(v => v / 10))).toBeLessThan(1e-9);
  });
  it('the DNA colours are the same objects in both levels, and the baked atom colours have the same hue (shading differs: different neighbours)', async () => {
    for (const k of ['sugar1', 'phosphate1', 'sugar2', 'phosphate2', 'A', 'T', 'G', 'C']) expect(NUC_COLORS[k], k).toBe(DNA_COLORS_[k]);
    expect(manifests.dna.extra.colors.A).toBe(NUC_COLORS.A);
    // the same atom has the same colour up to the shading factor: compare the direction of its colour vector
    const gd = await arrays('dna'), gn = await arrays('nucleosome');
    const dcol = gd('atoms:col'), ncol = gn('dna:entry:col');
    const D = dnaModel().atoms(), N = NUC.dna.atoms();
    const regIndex = new Map(); let k = 0;
    N.atoms.forEach((a, i) => { if (a.pair < NUC.index.entry[1]) regIndex.set(`${a.strand}:${a.pair}:${a.name}`, k++); void i; });
    let worst = 0, cnt = 0;
    D.atoms.forEach((a, i) => {
      const j = regIndex.get(`${a.strand}:${a.pair + A0}:${a.name}`); if (j === undefined) return;
      const u = [0, 1, 2].map(c => dcol[i * 3 + c]), v = [0, 1, 2].map(c => ncol[j * 3 + c]), lu = Math.hypot(...u), lv = Math.hypot(...v);
      if (lu < 0.15 || lv < 0.15) return;
      worst = Math.max(worst, Math.hypot(...[0, 1, 2].map(c => u[c] / lu - v[c] / lv))); cnt++;
    });
    expect(cnt).toBeGreaterThan(1000);
    expect(worst).toBeLessThan(0.05);
  });
  it('is the parent of DNA in the registry, anchored at the middle pair of its stretch', () => {
    expect(dnaPlace.parent).toBe('nucleosome');
    expect(dnaPlace.anchor.at).toEqual(AT.map(v => Math.round(v * 1e6) / 1e6).map((v, i) => dnaPlace.anchor.at[i]));
    expect(dist(dnaPlace.anchor.at, AT)).toBeLessThan(1e-4);
    expect(dnaPlace.anchor.radius).toBeCloseTo(dnaPlace.span / 2 / 1e-10, 3);
  });
});

describe('nucleosome place: true sizes', () => {
  it('1 unit is 0.1 nm: the default view about 21 nm tall; the disc about 11 nm across (DNA included), the octamer about 6.5 to 7.7 nm', async () => {
    expect(VIEWS.nucleosome.unit).toBe(1e-10);
    expect(place.span).toBeGreaterThan(1.8e-8); expect(place.span).toBeLessThan(2.5e-8);
    const get = await arrays(), core = get('dna:core:pos'), cr = get('dna:core:r');
    // radial extent of the wrapped DNA from the superhelix axis, in the scene (axis through the origin along DISC_AXIS)
    const ax = DISC_AXIS; let far = 0;
    for (let i = 0; i < cr.length; i++) { const p = [core[i * 3], core[i * 3 + 1], core[i * 3 + 2]], t = p[0] * ax[0] + p[1] * ax[1] + p[2] * ax[2], q = [p[0] - t * ax[0], p[1] - t * ax[1], p[2] - t * ax[2]]; far = Math.max(far, Math.hypot(...q) + cr[i]); }
    expect(far / 10 * 2).toBeGreaterThan(10); expect(far / 10 * 2).toBeLessThan(12.5);
    const hist = ['H3', 'H4', 'H2A', 'H2B'].flatMap(h => { const p = get(`hist:${h}:pos`); return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]); });
    const rho = hist.map(p => { const t = p[0] * ax[0] + p[1] * ax[1] + p[2] * ax[2]; return Math.hypot(p[0] - t * ax[0], p[1] - t * ax[1], p[2] - t * ax[2]); });
    expect(Math.max(...rho) / 10 * 2).toBeGreaterThan(5.5); expect(Math.max(...rho) / 10 * 2 + 2 * BEAD_R).toBeLessThan(8);
    expect(X.beadRadius).toBeCloseTo(BEAD_R * 10, 6);
  });
  it('the disc is tilted so that the viewer sees its face and the edge of the gyres', () => {
    const cam = new THREE.Vector3(...VIEWS.nucleosome.camera.pos).sub(new THREE.Vector3(...VIEWS.nucleosome.camera.target)).normalize();
    const c = Math.abs(cam.dot(new THREE.Vector3(...DISC_AXIS)));
    expect(Math.acos(c) * 180 / Math.PI).toBeGreaterThan(35); expect(Math.acos(c) * 180 / Math.PI).toBeLessThan(65);
  });
});

describe('nucleosome place: motion', () => {
  const b = build();
  const part = id => b.parts.find(p => p.id === id), first = id => part(id).objects[0];
  const at = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
  const T4 = place.timeline.steps[3];
  it('the tails sway a little and smoothly, the marks ride on them; the same time gives the same picture', () => {
    const m = first('tails');
    b.update(2, 0.016, {}); const p0 = at(m, 100).clone();
    b.update(2.05, 0.016, {}); const p1 = at(m, 100).clone();
    b.update(6, 0.016, {}); const p2 = at(m, 100).clone();
    expect(p0.distanceTo(p1)).toBeLessThan(0.3); expect(p0.distanceTo(p2)).toBeLessThan(X.tailAmp * 2 * Math.sqrt(3) + 1e-6);
    b.update(2, 0.016, {}); expect(at(m, 100).distanceTo(p0)).toBe(0);
    // a mark keeps its offset from its tail bead
    const mk = first('marks');
    b.update(3, 0.016, {}); const d3 = at(mk, 0).clone(); b.update(5, 0.016, {}); const d5 = at(mk, 0).clone();
    expect(d3.distanceTo(d5)).toBeLessThan(X.tailAmp * 2 * Math.sqrt(3) + 1e-6);
  });
  it('breathing happens in the last step only: wrapped before, the exit end off the octamer and back as scheduled', () => {
    const exit = part('linker').objects[1];
    b.update(T4.t0 - 3, 0.016, {}); const w0 = at(exit, 40).clone();
    b.update(T4.t0 + 0.5, 0.016, {}); expect(at(exit, 40).distanceTo(w0)).toBeLessThan(1e-9);       // still wrapped at the start of the step
    b.update(T4.t0 + 3.5, 0.016, {}); const off = at(exit, 40).clone(); expect(off.distanceTo(w0)).toBeGreaterThan(25);   // the linker has swung out of the way (> 2.5 nm)
    b.update(T4.t0 + 5.8, 0.016, {}); expect(at(exit, 40).distanceTo(w0)).toBeLessThan(1e-6);       // rewrapped
    b.update(T4.t0 + 9.5, 0.016, {}); expect(at(exit, 40).distanceTo(off)).toBeLessThan(1.0);       // peeled again for the rest of the step (the paused picture)
    b.update(T4.t0 - 3, 0.016, {});
  });
  it('keeps every covalent bond within 5 percent while the DNA end peels (the baked poses and their interpolation)', () => {
    const N = NUC.dna.atoms(), regs = [[], [], []];
    N.atoms.forEach((a, i) => regs[a.pair < NUC.index.entry[1] ? 0 : a.pair < NUC.index.core[1] ? 1 : 2].push(i));
    const slot = new Map(); regs.forEach((l, r) => l.forEach((ai, k) => slot.set(ai, [r, k])));
    const meshes = [part('linker').objects[0], part('dna').objects[0], part('linker').objects[1]];
    const P = i => { const [r, k] = slot.get(i); return at(meshes[r], k); };
    b.update(T4.t0 - 3, 0.016, {});
    const l0 = N.bonds.map(([i, j]) => P(i).distanceTo(P(j)));
    let worst = 0;
    for (const u of [1.3, 1.8, 2.2, 3.5, 4.6, 4.9, 7.0, 9.9]) {
      b.update(T4.t0 + u, 0.016, {});
      N.bonds.forEach(([i, j], k) => { worst = Math.max(worst, Math.abs(P(i).distanceTo(P(j)) / l0[k] - 1)); });
    }
    expect(worst).toBeLessThan(0.05);
    b.update(T4.t0 - 3, 0.016, {});
  });
});

describe('nucleosome place: real neighbour nucleosomes (step 2a)', () => {
  const chain = getBaseChain(), plus1 = chain.nucleosomes[chain.ndr.plus1];
  const inside = chain.nucleosomes.filter(q => q.id !== plus1.id && Math.hypot(...fromChromatin(q.t)) <= place.nav.bounds.radius);
  it('draws every chain nucleosome inside nav.bounds once (and not the +1), as copies of one template', () => {
    expect(inside.length).toBeGreaterThan(40);
    expect(X.chain.neighbours).toBe(inside.length);
    expect(X.chain.ids).toEqual(inside.map(q => q.id));
    expect(new Set(X.chain.ids).size).toBe(X.chain.ids.length);
    expect(X.chain.ids).not.toContain(plus1.id);
    expect(X.chain.templateParts).toBe(X.counts.beads);
  });
  it('copy k\'s histone beads are the +1 nucleosome\'s beads turned by its pose: the kit template at the chain pose (with its variation), within 0.01 nm', async () => {
    const get = await arrays(), rot = get('nb:rot'), tr = get('nb:t'), shade = get('nb:shade'), col = get('nb:col');
    const parts = ['H3', 'H4', 'H2A', 'H2B'].map(h => get(`hist:${h}:pos`));
    const n = X.counts.beads; expect(parts.reduce((s, p) => s + p.length / 3, 0)).toBe(n);
    // the kit side: the template in the natural frame at each chain pose, with the same per-copy variation
    const oct = NUC.octamer(), order = ['H3', 'H4', 'H2A', 'H2B'].flatMap(h => oct.beads.filter(b => b.h === h));
    const tm = makeTemplate({ id: 'nucleosome', parts: order.map(b => ({ p: b.p, r: BEAD_R, color: [1, 1, 1] })), tails: 8, marks: 4 });
    const inst = buildInstances(tm, inside.map(q => ({ id: q.id, pose: [...q.R, ...q.t] })), { spacing: 25 });
    expect(rot.length / 9).toBe(inside.length); expect(shade.length).toBe(inside.length); expect(col.length / 3).toBe(n);
    const tpl = parts.flatMap(p => Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]));
    let worst = 0;
    for (let k = 0; k < inside.length; k++) for (const a of [0, 57, 200, 301, 444, n - 1]) {
      const p = tpl[a], R = k * 9;
      const got = [0, 1, 2].map(r => rot[R + r * 3] * p[0] + rot[R + r * 3 + 1] * p[1] + rot[R + r * 3 + 2] * p[2] + tr[k * 3 + r]);   // scene units
      const want = [0, 1, 2].map(c => (inst.positions[(k * n + a) * 3 + c] - 90 * (c === 0) + 5 * (c === 1) + 17 * (c === 2)) * 10);   // chromatin nm -> units relative to the +1
      worst = Math.max(worst, dist(got, want) / 10);
    }
    expect(worst).toBeLessThan(0.01 + 0.005);   // the package's 16-bit float quantisation of the +1 beads is 0.005 nm
    // the +1 nucleosome's own beads are the template at its pose: the template's frame is the +1's natural frame (the rotation is the chain's)
    expect(ROTATION.length).toBe(9); expect(chain.ndr.plus1).toBeDefined();
  });
  it('the shades are the kit\'s crowding shades, and the copies differ (wobble)', async () => {
    const get = await arrays(), shade = get('nb:shade');
    expect(Math.min(...shade)).toBeGreaterThanOrEqual(0.77); expect(Math.max(...shade)).toBeLessThanOrEqual(1.001);
    expect(new Set(Array.from(shade, v => v.toFixed(3))).size).toBeGreaterThan(3);
  });
  it('builds the copies in the runtime: one impostor sphere per bead of every copy, a wrap tube and a linker mesh', async () => {
    const b = build(), info = b.info.neighbours;
    expect(info.copies).toBe(inside.length); expect(info.spheres).toBe(inside.length * X.counts.beads);
    expect(info.impostorTriangles).toBe(info.spheres * 2);
    const names = b.parts.find(p => p.id === 'chain').objects;
    expect(names.length).toBe(6);   // + the atom form's three impostor sets (step 2b2)
    expect(names[1].count).toBe(inside.length);
  });
  it('the linkers join the copies: both ends of every copy\'s wrapped DNA meet a chain link end (within 0.5 nm, the wobble)', async () => {
    const get = await arrays(), rot = get('nb:rot'), tr = get('nb:t');
    const ends = [];
    for (const L of chain.links) { if (!L.pts.length) continue; ends.push(fromChromatin(L.pts[0]), fromChromatin(L.pts.at(-1))); }
    const W = wrapPoints(), t0 = W[0], t1 = W.at(-1);   // the wrapped DNA's two ends, natural frame (nm): where the chromatin level's links start and end
    let worst = 0;
    for (let k = 0; k < inside.length; k++) for (const q of [t0, t1]) {
      const p = toScene(q), R = k * 9;
      const w = [0, 1, 2].map(r => rot[R + r * 3] * p[0] + rot[R + r * 3 + 1] * p[1] + rot[R + r * 3 + 2] * p[2] + tr[k * 3 + r]);
      worst = Math.max(worst, Math.min(...ends.map(e => dist(e, w))));
    }
    expect(worst).toBeLessThan(5);   // units: the wobble moves a copy by up to 0.15 nm a axis and turns it 4 degrees
  });
});

describe('nucleosome place: the package', () => {
  it('bakes the same bytes twice and stays small (data.bin <= 1 MB)', { timeout: 120000 }, async () => {
    const a = await bakeLevel('nucleosome'), c = await bakeLevel('nucleosome');
    expect(a.hash).toBe(c.hash);
    expect(Buffer.from(a.data).equals(Buffer.from(c.data))).toBe(true);
    expect(a.manifestText).toBe(c.manifestText);
    expect(a.data.length).toBeLessThanOrEqual(1024 * 1024);
    console.log(`nucleosome package: data ${(a.data.length / 1024).toFixed(0)} KB, manifest ${(a.manifestText.length / 1024).toFixed(1)} KB, ${X.counts.atoms} atoms (${X.counts.moving} move), ${X.counts.beads} histone spheres, ${X.counts.tailBeads} tail spheres`);
  });
});

describe('nucleosome place: the featured nucleosome is drawn as sphere impostors (step 2b1)', () => {
  const b = build();
  it('every atom and bead of the baked arrays is one impostor with the same centre, radius and colour; two triangles each', async () => {
    const get = await arrays();
    const names = ['entry', 'core', 'exit'].map(n => ['dna:' + n, `dna:${n}:pos`, `dna:${n}:r`, `dna:${n}:col`])
      .concat(X.histones.map(h => ['hist:' + h, `hist:${h}:pos`, X.beadRadius, `hist:${h}:col`]))
      .concat([['arg', 'arg:pos', 'arg:r', 'arg:col'], ['h1', 'h1:pos', X.beadRadius, 'h1:col']]);
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color();
    let total = 0;
    for (const [id, pk, rk, ck] of names) {
      const pos = get(pk), n = pos.length / 3, o = b.root.getObjectByName(id);
      expect(o, id).toBeTruthy();
      expect(o.count).toBe(n); total += n;
      for (const i of [0, Math.floor(n / 2), n - 1]) {
        o.getMatrixAt(i, m); m.decompose(v, q, sc);
        expect(v.distanceTo(new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]))).toBeLessThan(1e-4);
        expect(sc.x).toBeCloseTo(typeof rk === 'number' ? rk : get(rk)[i], 4);
        o.getColorAt(i, col); const cc = get(ck);
        expect(col.r).toBeCloseTo(cc[i * 3], 5); expect(col.g).toBeCloseTo(cc[i * 3 + 1], 5); expect(col.b).toBeCloseTo(cc[i * 3 + 2], 5);
      }
      expect(o.geometry.index.count / 3).toBe(2);   // one quad
      expect(typeof o.raycast).toBe('function'); expect(o.raycast).not.toBe(THREE.InstancedMesh.prototype.raycast);
    }
    expect(total).toBeGreaterThan(X.counts.atoms);
  });
  it('the tails and marks keep moving through the impostor update path', () => {
    const t = b.root.getObjectByName('tails'), mk = b.root.getObjectByName('marks');
    const at = (mesh, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m); };
    b.update(2, 0.016, {}); const a0 = at(t, 100).clone(), k0 = at(mk, 0).clone();
    b.update(5, 0.016, {}); expect(at(t, 100).distanceTo(a0)).toBeGreaterThan(0); expect(at(mk, 0).distanceTo(k0)).toBeGreaterThan(0);
  });
});


describe('nucleosome place: atoms on the neighbours near the camera (step 2b2)', () => {
  const b = build(), nr = b.info.near, CTX = { fov: FOV, viewPx: 900 }, N = X.chain.neighbours;
  const IMPOSTOR = ['dna:entry', 'dna:core', 'dna:exit', 'hist:H3', 'hist:H4', 'hist:H2A', 'hist:H2B', 'tails', 'marks', 'arg', 'h1', 'nbbeads', 'nbatoms', 'nbtails', 'nblatoms'];
  // the impostor triangles actually drawn: spheres inside mesh.count whose matrix has a radius
  const drawn = () => {
    let tri = 0;
    for (const nm of IMPOSTOR) { const m = b.root.getObjectByName(nm), a = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) if (Math.hypot(a[i * 16], a[i * 16 + 1], a[i * 16 + 2]) > 0) tri += 2; }   // a radius: the length of a column (nbtails holds a rotation times it)
    return tri;
  };
  const cam = (x, y, z) => ({ position: { x, y, z }, fov: FOV });
  // a settled frame: copies arrive a few a frame (step mob-5), so look until none waits
  const frame = (x, y, z) => { const c = cam(x, y, z); b.view(c); detail.view(c, { ...CTX, owner: b }); for (let i = 0; i < 20 && nr.state().waiting; i++) b.view(c); return nr.state(); };
  const threshold = switchDistance(3.4, ERROR_PX_ATOMS, FOV, 900);
  const tcent = k => [...(function* () { yield* [0, 1, 2]; })()].map(i => nbT[k * 3 + i]);
  let nbT;
  it('in Node the links can be drawn once the generator has arrived (the static-import guard above stays as it is)', async () => {
    await nr.ready;
  });
  it('the switch is 4 px of a 0.34 nm atom: about 121 nm at 900 px and 243 nm at pixel ratio 2', async () => {
    nbT = (await arrays())('nb:t');
    expect(threshold / 10).toBeGreaterThan(115); expect(threshold / 10).toBeLessThan(127);
    expect(switchDistance(3.4, ERROR_PX_ATOMS, FOV, 1800) / 10).toBeGreaterThan(230);
    expect(nr.perCopy.static).toBe(X.counts.core + X.counts.beads + X.counts.arginines * 3 + X.counts.h1);
    expect(nr.perCopy.tails).toBe(X.counts.tailBeads);
  });
  it('every link between two copies has its path points and a tube range in the index buffer', async () => {
    const get = await arrays(), pts = get('nbl:pts');
    expect(X.chain.links.length).toBeGreaterThan(30);
    let last = 0;
    for (const L of X.chain.links) {
      expect(L.a).not.toBe(L.b); expect(L.n).toBeGreaterThan(4); expect(L.off + L.n).toBeLessThanOrEqual(pts.length / 3);
      expect(L.i0).toBeGreaterThanOrEqual(last); expect(L.i1).toBeGreaterThanOrEqual(L.i0); expect((L.i1 - L.i0) % 3).toBe(0); last = L.i1;
    }
    const idx = b.root.getObjectByName('nblinkers').geometry.index.array;
    expect(last).toBeLessThanOrEqual(idx.length);
  });
  it('200 seeded cameras inside nav.bounds: no copy nearer than the 4 px switch is coarse (budget 3 M), and every copy is drawn once', () => {
    detail.setBudget({ triangles: 3e6 });
    let seed = 11; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    const R = place.nav.bounds.radius, bead = b.root.getObjectByName('nbbeads').instanceMatrix.array, wrap = b.root.getObjectByName('nbwrap').instanceMatrix.array;
    let some = 0, mixed = 0, sawLinks = 0;
    for (let s = 0; s < 200; s++) {
      let p; do { p = [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]; } while (Math.hypot(...p) > 1);
      const st = frame(p[0] * R, p[1] * R, p[2] * R), atom = new Set(st.atomCopies), c = [p[0] * R, p[1] * R, p[2] * R];
      let nAtom = 0;
      for (let k = 0; k < N; k++) {
        const d = Math.max(0, Math.hypot(...tcent(k).map((v, i) => v - c[i])) - nr.reach);
        if (d < threshold) expect(atom.has(k), `camera ${s} copy ${k} at ${d.toFixed(0)}`).toBe(true);
        // drawn once: the coarse form (beads and wrap) is shown exactly when the copy is not an atom copy
        const coarseBeads = bead[k * 538 * 16] > 0, coarseWrap = wrap[k * 16] !== 0;
        expect(coarseBeads, `copy ${k} beads`).toBe(!atom.has(k)); expect(coarseWrap, `copy ${k} wrap`).toBe(!atom.has(k));
        if (atom.has(k)) nAtom++;
      }
      expect(st.capped).toBe(false); expect(detail.overBudget).toBe(false);
      if (nAtom > 0) some++; if (nAtom > 0 && nAtom < N) mixed++; sawLinks += st.activeLinks.length;
    }
    expect(some).toBeGreaterThan(150); expect(mixed).toBeGreaterThanOrEqual(0); expect(sawLinks).toBeGreaterThan(100);
  });
  it('a link is drawn as atoms exactly when both its copies are, and then its tube is cut out of the index buffer', () => {
    const st = frame(0, 0, 300), atom = new Set(st.atomCopies), both = X.chain.links.map((L, i) => [i, atom.has(L.a) && atom.has(L.b)]).filter(([, v]) => v).map(([i]) => i);
    expect(st.activeLinks).toEqual(both);
    const g = b.root.getObjectByName('nblinkers').geometry, full = g.index.count;
    expect(g.drawRange.count).toBe(full - both.reduce((q, i) => q + X.chain.links[i].i1 - X.chain.links[i].i0, 0));
    expect(st.linkAtoms).toBeGreaterThan(1000);
    // the link atoms lie along the link's path
    const m = b.root.getObjectByName('nblatoms'), a = m.instanceMatrix.array;
    // the set may hold holes (zero radius) where a link left it: the atoms drawn are those with a radius
    const atomsAt = []; for (let i = 0; i < m.count; i++) if (a[i * 16] > 0) atomsAt.push(i);
    expect(atomsAt.length).toBe(st.linkAtoms);
    let worst = 0;
    const pts = [];
    for (const i of both) { const L = X.chain.links[i]; for (let j = 0; j < L.n; j++) pts.push(j); }
    expect(pts.length).toBeGreaterThan(0);
    for (let k = 0; k < atomsAt.length; k += 97) { const i = atomsAt[k]; worst = Math.max(worst, Math.hypot(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14])); }
    expect(worst).toBeLessThan(700);   // inside the bounds, give or take a link
  });
  it('with a 400 k budget the nearest copies are atoms, the cap is reported through detail.overBudget, and the impostor triangles stay at or under 400 k', () => {
    detail.setBudget({ triangles: 4e5 });
    const dcam = place.camera.pos || VIEWS.nucleosome.camera.pos;
    const st = frame(dcam[0], dcam[1], dcam[2]);
    expect(st.capped).toBe(true); expect(detail.overBudget).toBe(true);
    expect(st.atomCopies.length).toBeGreaterThan(5); expect(st.atomCopies.length).toBeLessThan(N);
    expect(drawn()).toBeLessThanOrEqual(4e5); expect(st.triangles).toBeLessThanOrEqual(4e5);
    expect(drawn()).toBe(st.triangles);
    // nearest first: every atom copy is nearer than every coarse copy (surface distance), the cap is the only reason a near copy is coarse
    const d = k => Math.hypot(...tcent(k).map((v, i) => v - dcam[i]));
    const far = Math.max(...st.atomCopies.map(d)), coarse = Array.from({ length: N }, (_, k) => k).filter(k => !st.atomCopies.includes(k));
    for (const k of coarse) if (d(k) - nr.reach < threshold) expect(d(k)).toBeGreaterThanOrEqual(far);
    console.log(`2b2 default view, budget 400 k: ${st.atomCopies.length} of ${N} copies as atoms, ${st.linkAtoms} link atoms, ${drawn()} impostor triangles (+1 nucleosome ${nr.plus1Tri}), overBudget ${detail.overBudget}`);
  });
  it('budget numbers at the default view and the 6 spots of step 2a (3 M budget, then 400 k)', async () => {
    const chain = getBaseChain(), p1 = chain.nucleosomes[chain.ndr.plus1], cm = VIEWS.nucleosome.camera;
    const dir = [0, 1, 2].map(i => cm.pos[i] - cm.target[i]), dl = Math.hypot(...dir), u = dir.map(v => v / dl);
    const cps = chain.nucleosomes.filter(q => q.id !== p1.id).map(q => fromChromatin(q.t)).filter(t => Math.hypot(...t) < 640).sort((a, c) => Math.hypot(...a) - Math.hypot(...c));
    const spots = [cm.pos, ...[3, 12, 24, 36, 48, cps.length - 2].map(i => cps[Math.min(i, cps.length - 1)]).map(t => t.map((v, i) => v + u[i] * 220))];
    const rows = [];
    for (const bud of [3e6, 4e5]) {
      detail.setBudget({ triangles: bud });
      for (const sp of spots) { const st = frame(sp[0], sp[1], sp[2]); rows.push(`${bud / 1000}k ${st.atomCopies.length}/${st.desired} copies, ${st.linkAtoms} link atoms, ${(drawn() / 1000).toFixed(0)}k tri, over=${detail.overBudget}`); if (bud === 4e5) expect(drawn()).toBeLessThanOrEqual(4e5); }
    }
    console.log('2b2 budget\n' + rows.join('\n'));
    detail.setBudget({ triangles: 3e6 });
  });
  it('linker atoms (assumed occlusion) are as bright as the +1 nucleosome\'s own entry linker atoms, within 10 percent', () => {
    detail.setBudget({ triangles: 3e6 });
    const st = frame(0, 0, 300), lum = name => { const o = b.root.getObjectByName(name), a = o.instanceColor.array, m = o.instanceMatrix.array; let q = 0, n = 0; for (let i = 0; i < o.count; i++) if (m[i * 16] > 0) { q += 0.2126 * a[i * 3] + 0.7152 * a[i * 3 + 1] + 0.0722 * a[i * 3 + 2]; n++; } return q / n; };
    expect(st.linkAtoms).toBeGreaterThan(1000);
    const ratio = lum('nblatoms') / lum('dna:entry');
    expect(ratio).toBeGreaterThan(0.9); expect(ratio).toBeLessThan(1.1);
  });
  it('many copies arriving at once are filled a few a frame, nearest first; meanwhile the others are coarse, so each is drawn once', () => {
    detail.setBudget({ triangles: 3e6 });
    const c = place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null, tileStore: null }), r = c.info.near, at = cam(0, 0, 300);
    const beads = c.root.getObjectByName('nbbeads').instanceMatrix.array, seen = [];
    c.view(at); detail.view(at, { ...CTX, owner: c });
    for (let f = 0; f < 6; f++) {
      const st = r.state(); seen.push(st.atomCopies.length);
      for (let k = 0; k < N; k++) expect(beads[k * 538 * 16] > 0, `frame ${f} copy ${k}`).toBe(!st.atomCopies.includes(k));
      expect(st.atomCopies.length + st.waiting).toBe(st.desired);
      const d = k => Math.hypot(...tcent(k).map((v, i) => v - [0, 0, 300][i]));
      if (st.waiting) expect(Math.max(...st.atomCopies.map(d))).toBeLessThanOrEqual(Math.min(...Array.from({ length: N }, (_, k) => k).filter(k => !st.atomCopies.includes(k)).map(d)));
      if (!st.waiting) break;
      c.view(at);
    }
    expect(seen).toEqual([34, 67]);
    c.dispose();
  });
  it('each atom copy has its own tail phases, and its tails move', () => {
    detail.setBudget({ triangles: 3e6 });
    const st = frame(0, 0, 300); expect(st.atomCopies.length).toBeGreaterThan(3);
    const ids = X.chain.ids, a = tailPhases(variation('nucleosome', ids[st.atomCopies[0]], 4).tailSeed, 8), c = tailPhases(variation('nucleosome', ids[st.atomCopies[1]], 4).tailSeed, 8);
    expect(Array.from(a)).not.toEqual(Array.from(c));
    // the shader moves them; the instance matrices keep the resting place, so ask the set where a bead is drawn (the JavaScript of the shader's formula)
    const at = (i, time) => nr.tailSet.centre(i, time, new THREE.Vector3());
    b.update(2, 0.016, {}); const p0 = at(100, 2); b.update(5, 0.016, {});
    expect(at(100, 5).distanceTo(p0)).toBeGreaterThan(0);
    expect(at(100, 5).distanceTo(p0)).toBeLessThan(25);   // a few angstrom: the sway is only a hint
  });
  it('the sway in the shader puts every bead of every atom copy where the old loop on the processor put it (1e-3 units, several times)', async () => {
    detail.setBudget({ triangles: 3e6 });
    const st = frame(0, 0, 300), get = await arrays();
    const tpos = get('tails:pos'), tf = get('tails:f'), tph = get('tails:ph'), rot = get('nb:rot'), tr = get('nb:t'), nT = tpos.length / 3;
    const tIdx = new Uint8Array(nT); let nTails = 0;
    for (let i = 0; i < nT; i++) { if (i && tf[i] < tf[i - 1]) nTails++; tIdx[i] = nTails; } nTails++;
    expect(st.atomCopies.length).toBeGreaterThan(30);
    const m = b.root.getObjectByName('nbtails'), want = new THREE.Vector3(), got = new THREE.Vector3();
    let worst = 0, checked = 0;
    // the old updateTails, slot by slot: the copy in slot s is atomCopies[s] (state() lists the slots in order, none empty here)
    for (const t of [0, 0.4, 3.3, 17, 95]) {
      b.update(t, 0.016, {});
      for (let s = 0; s < st.atomCopies.length; s++) {
        const k = st.atomCopies[s], ph = tailPhases(variation('nucleosome', X.chain.ids[k], 1).tailSeed, nTails), R = k * 9, T = k * 3;
        for (let i = 0; i < nT; i++) {
          const f = tf[i], p = tph[i] + ph[tIdx[i]];
          const x = tpos[i * 3] + f * Math.sin(0.9 * t + p), y = tpos[i * 3 + 1] + f * Math.sin(0.7 * t + p * 1.7 + 1), z = tpos[i * 3 + 2] + f * Math.sin(0.8 * t + p * 0.6 + 2);
          want.set(rot[R] * x + rot[R + 1] * y + rot[R + 2] * z + tr[T], rot[R + 3] * x + rot[R + 4] * y + rot[R + 5] * z + tr[T + 1], rot[R + 6] * x + rot[R + 7] * y + rot[R + 8] * z + tr[T + 2]);
          worst = Math.max(worst, nr.tailSet.centre(s * nT + i, t, got).distanceTo(want)); checked++;
        }
        const q = (s * nT + 5) * 16, a = m.instanceMatrix.array;   // a column of the matrix is still the radius
        expect(Math.hypot(a[q], a[q + 1], a[q + 2])).toBeCloseTo(X.tailRadius, 3);
      }
    }
    expect(checked).toBeGreaterThan(40000);
    expect(worst).toBeLessThan(1e-3);
    b.update(5, 0.016, {});
  });
  it('reads the detail budget and never sets it (engine/detail.js owns ?detail=low)', () => {
    detail.setBudget({ triangles: 4e5, drawCalls: 100 });
    try { const c = build(); c.dispose(); expect(detail.getBudget().triangles).toBe(4e5); } finally { detail.setBudget({ triangles: 3e6, drawCalls: 300 }); }
  });
  it('unregisters its detail groups when disposed', () => {
    b.dispose();
    const names = detail.stats().groups.map(g => g.name);
    for (const g of nr.groups) expect(names).not.toContain(g.name);
  });
});

describe('nucleosome linker atoms from the worker (step mob-5)', () => {
  const CTX = { fov: FOV, viewPx: 900 };
  // the link generator's worker, held: the test lets the answers go when it wants
  const heldWorker = () => {
    const w = { onmessage: null, onerror: null, sent: [], postMessage(msg) { w.sent.push(msg); }, async answer() { for (const msg of w.sent.splice(0)) { const { reply } = await handleLinkMessage(msg); w.onmessage({ data: reply }); } } };
    return w;
  };
  const open = async (worker, budget = 3e6) => {
    detail.setBudget({ triangles: budget });
    const b = place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null, tileStore: null, linkWorker: worker });
    const frame = (x, y, z) => { const c = { position: { x, y, z }, fov: FOV }; b.view(c); detail.view(c, { ...CTX, owner: b }); for (let i = 0; i < 20 && b.info.near.state().waiting; i++) b.view(c); return b.info.near.state(); };
    return { b, nr: b.info.near, frame };
  };
  // the drawn spheres of a set, sorted (which run a link sits in depends on the order the links arrived in; what is drawn does not)
  const drawnSpheres = (b, name) => { const m = b.root.getObjectByName(name), a = m.instanceMatrix.array, c = m.instanceColor.array, out = []; for (let i = 0; i < m.count; i++) { const q = i * 16; if (a[q] > 0) out.push(`${a[q + 12]},${a[q + 13]},${a[q + 14]},${a[q]}:${c[i * 3]},${c[i * 3 + 1]},${c[i * 3 + 2]}`); } return out.sort(); };

  it('the worker\'s handler gives the atoms the page made before, bit for bit, for all the package\'s links, and never more than the estimate', async () => {
    const get = await arrays(), pts = get('nbl:pts'), ids = X.chain.ids, links = X.chain.links;
    const sent = links.map((L, li) => ({ li, pts: pts.slice(L.off * 3, (L.off + L.n) * 3), seed: `nucleosome-link-${ids[L.a]}-${ids[L.b]}` }));
    const { reply, transfer } = await handleLinkMessage({ kind: 'links', id: 7, level: 'nucleosome', links: sent, colors: X.colors, occ: 0.45 });
    expect(reply.ok, reply.error).toBe(true); expect(reply.id).toBe(7); expect(reply.links.length).toBe(links.length); expect(transfer.length).toBe(links.length * 3);
    let atomsTotal = 0;
    links.forEach((L, i) => {
      // the old in-place way (runtime.js getLink before step mob-5)
      const p = []; for (let j = 0; j < L.n; j++) p.push([pts[(L.off + j) * 3] / 10, pts[(L.off + j) * 3 + 1] / 10, pts[(L.off + j) * 3 + 2] / 10]);
      const path = pathFromPoints(p), rise = PARAMS.rise, n = Math.max(2, Math.floor((path.length - 2 * rise) / rise));
      const { atoms } = dnaAlong(path, { seq: randomSequence(n, `nucleosome-link-${ids[L.a]}-${ids[L.b]}`), s0: rise }).atoms();
      const pos = new Float32Array(atoms.length * 3), rad = new Float32Array(atoms.length), col = new Float32Array(atoms.length * 3);
      atoms.forEach((a, k) => {
        pos.set([a.p[0] * 10, a.p[1] * 10, a.p[2] * 10], k * 3); rad[k] = a.r * 10;
        const g = a.part === 'base' ? 'ATGC'[['A', 'T', 'G', 'C'].indexOf(a.base)] : (a.part === 'phosphate' ? 'phosphate' : 'sugar') + (a.strand + 1);
        col.set(atomShade(X.colors[g], a.el, 0.45), k * 3);
      });
      const r = reply.links[i];
      expect(r.li).toBe(i); expect(r.n).toBe(atoms.length);
      expect(Buffer.from(r.pos.buffer).equals(Buffer.from(pos.buffer))).toBe(true);
      expect(Buffer.from(r.rad.buffer).equals(Buffer.from(rad.buffer))).toBe(true);
      expect(Buffer.from(r.col.buffer).equals(Buffer.from(col.buffer))).toBe(true);
      expect(r.n).toBeLessThanOrEqual(Math.ceil((L.n - 1) * 43));
      atomsTotal += r.n;
    });
    expect(atomsTotal).toBeGreaterThan(20000);
    const bad = await handleLinkMessage({ kind: 'links', id: 8, level: 'nope', links: [] });
    expect(bad.reply.ok).toBe(false); expect(bad.reply.error).toMatch(/no link generator/);
  });

  it('asks for the package\'s links as soon as the scene is built, draws tubes until they arrive, then the same scene as when made in place; the choice of copies does not flicker', async () => {
    for (const budget of [3e6, 4e5]) {
      const ref = await open(undefined, budget);
      await ref.nr.ready;
      const want = ref.frame(0, 0, 300), wantAtoms = drawnSpheres(ref.b, 'nblatoms'), tubes = ref.b.root.getObjectByName('nblinkers').geometry.drawRange.count;
      ref.b.dispose();
      const w = heldWorker(), t = await open(w, budget);
      expect(w.sent.length).toBe(1); expect(w.sent[0].kind).toBe('links'); expect(w.sent[0].links.length).toBe(X.chain.links.length);
      const before = t.frame(0, 0, 300);
      expect(before.linkAtoms).toBe(0); expect(before.activeLinks).toEqual([]);
      expect(t.b.root.getObjectByName('nblinkers').geometry.drawRange.count).toBe(t.b.root.getObjectByName('nblinkers').geometry.index.count);
      for (let i = 0; i < 3; i++) t.frame(0, 0, 300);
      expect(w.sent.length).toBe(1);                                             // not asked twice
      await w.answer(); await t.nr.ready;
      const after = t.frame(0, 0, 300);
      expect(after.activeLinks).toEqual(want.activeLinks); expect(after.linkAtoms).toBe(want.linkAtoms); expect(after.atomCopies).toEqual(want.atomCopies);
      expect(t.b.root.getObjectByName('nblinkers').geometry.drawRange.count).toBe(tubes);
      const got = drawnSpheres(t.b, 'nblatoms');
      expect(got.length).toBe(wantAtoms.length);
      expect(got.join('|') === wantAtoms.join('|'), 'the same spheres, bit for bit').toBe(true);
      // the estimate reserved their room: the atoms that arrive do not take a copy away
      for (const k of before.atomCopies) expect(after.atomCopies).toContain(k);
      t.b.dispose();
    }
    detail.setBudget({ triangles: 3e6 });
  });

  it('as links come and go the set draws exactly the atoms of the links that are active (runs are reused, holes are not drawn)', async () => {
    const get = await arrays(), pts = get('nbl:pts'), ids = X.chain.ids, links = X.chain.links;
    const { reply } = await handleLinkMessage({ kind: 'links', id: 1, level: 'nucleosome', colors: X.colors, occ: 0.45, links: links.map((L, li) => ({ li, pts: pts.slice(L.off * 3, (L.off + L.n) * 3), seed: `nucleosome-link-${ids[L.a]}-${ids[L.b]}` })) });
    const t = await open(undefined, 4e5);
    await t.nr.ready;
    const m = t.b.root.getObjectByName('nblatoms'), shade = get('nb:shade'), key = (x, y, z, r) => `${x},${y},${z},${r}`;
    let seed = 3; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
    let changes = 0, holes = 0, last = '';
    for (let s = 0; s < 80; s++) {
      const st = t.frame(rnd() * 700 - 350, rnd() * 700 - 350, rnd() * 700 - 350);
      const want = [], got = [];
      for (const li of st.activeLinks) { const d = reply.links[li], sh = (shade[links[li].a] + shade[links[li].b]) / 2; for (let k = 0; k < d.n; k++) want.push(key(d.pos[k * 3], d.pos[k * 3 + 1], d.pos[k * 3 + 2], d.rad[k]) + ':' + Math.fround(d.col[k * 3] * sh)); }
      for (let i = 0; i < m.count; i++) { const q = i * 16, a = m.instanceMatrix.array; if (a[q] > 0) got.push(key(a[q + 12], a[q + 13], a[q + 14], a[q]) + ':' + m.instanceColor.array[i * 3]); else holes++; }
      expect(got.length).toBe(st.linkAtoms);
      expect(got.sort()).toEqual(want.sort());
      expect(m.count).toBeLessThanOrEqual(2 * Math.max(1, st.linkAtoms));
      const now = st.activeLinks.join(); if (now !== last) changes++; last = now;
    }
    expect(changes).toBeGreaterThan(20); expect(holes).toBeGreaterThan(0);
    t.b.dispose();
    detail.setBudget({ triangles: 3e6 });
  });

  it('an answer that comes after the scene is gone, or after a link failed, changes nothing', async () => {
    const w = heldWorker(), t = await open(w);
    t.frame(0, 0, 300);
    t.b.dispose();
    await w.answer();
    expect(t.nr.state().linkAtoms).toBe(0);
    const w2 = heldWorker(), t2 = await open(w2);
    t2.frame(0, 0, 300);
    w2.onmessage({ data: { kind: 'links', id: w2.sent[0].id, level: 'nucleosome', ok: false, error: 'no' } });
    await t2.nr.ready;
    const st = t2.frame(0, 0, 300);
    expect(st.linkAtoms).toBe(0); expect(st.activeLinks).toEqual([]);
    expect(w2.sent.length).toBe(1);                                              // not asked again
    t2.b.dispose();
  });
});

describe('nucleosome tiles: the chain by tile (step 2c1)', () => {
  const SIZE = 400, REACH = place.nav.bounds.radius;   // 40 nm tiles, units
  const dyn = async () => {
    const get = await arrays();
    setChainSource({ get, plus1: X.chain.field.plus1 });
    return get;
  };
  const ask = async (key, size = SIZE) => {
    const { reply } = await handleTileMessage({ id: 1, level: 'nucleosome', key, tile: parseKey(key), size, seed: 0 }, () => tileGenModule);
    expect(reply.ok, reply.error).toBe(true);
    return reply;
  };
  const dist3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const row = (a, k, n) => Array.from(a.subarray(k * n, k * n + n));

  it('the package holds the whole chain in three small tables, and stays at or under 1 MB', async () => {
    const get = await dyn();
    expect(X.chain.field.nucleosomes).toBeGreaterThan(8000);
    expect(get('chain:pose').length).toBe(X.chain.field.nucleosomes * 13);
    expect(get('chain:link').length).toBe(X.chain.field.links * 4);
    expect(get('chain:corner').length).toBe(X.chain.field.corners * 4);
    const { data } = await levelFiles('nucleosome');
    expect(data.length).toBeLessThanOrEqual(1024 * 1024);
  });

  it('tiles over the 64 nm sphere hold today\'s neighbours with the same ids, poses and shades, once each, and the field-growth nucleosomes inside it as well', { timeout: 60000 }, async () => {
    const get = await dyn();
    const keys = tilesNeeded({ pos: [0, 0, 0], radius: REACH, size: SIZE });
    const seen = new Map();
    for (const key of keys) {
      const r = (await ask(key)).arrays, box = tileBox(key, SIZE);
      for (let k = 0; k < r['nuc:id'].length; k++) {
        const id = r['nuc:id'][k], t = row(r['nuc:t'], k, 3);
        for (let c = 0; c < 3; c++) { expect(t[c]).toBeGreaterThanOrEqual(box.min[c]); expect(t[c]).toBeLessThan(box.max[c]); }
        expect(seen.has(id)).toBe(false);                       // in one tile only
        seen.set(id, { rot: row(r['nuc:rot'], k, 9), t, shade: r['nuc:shade'][k] });
      }
    }
    const within = [...seen].filter(([, v]) => Math.hypot(...v.t) <= REACH).map(([id]) => id).sort((a, b) => a - b);
    expect(within).not.toContain(X.chain.field.plus1);
    const today = [...X.chain.ids].sort((a, b) => a - b);
    expect(within.filter(id => today.includes(id))).toEqual(today);          // all of today's 67
    const nbRot = get('nb:rot'), nbT = get('nb:t'), nbShade = get('nb:shade');
    X.chain.ids.forEach((id, k) => {
      const v = seen.get(id);
      expect(v.rot).toEqual(row(nbRot, k, 9)); expect(v.t).toEqual(row(nbT, k, 3)); expect(v.shade).toBe(nbShade[k]);
    });
    const extra = within.filter(id => !today.includes(id));
    expect(extra.length).toBeGreaterThan(0);                                  // the chain grown outside the first box
    expect(Math.min(...extra)).toBeGreaterThanOrEqual(getBaseChain().nucleosomes.length);
    console.log(`tiles over the sphere: ${keys.length} tiles, ${within.length} nucleosomes inside it (${today.length} are today's neighbours, ${extra.length} grown later)`);
  });

  it('the whole field: every nucleosome and every link point is in exactly one tile and equals the chain (within the package\'s quantisation and the link cut)', { timeout: 300000 }, async () => {
    await dyn();
    const chain = getFieldChain(), want = chainTable(chain, MARKS.length), nTot = chain.nucleosomes.length;
    let pts = 0; for (const L of chain.links) pts += L.pts.length;
    const lo = tileOf([-4400, -3600, -2000], SIZE), hi = tileOf([4400, 3600, 1200], SIZE)   // FIELD's box plus the free ends that run out of it;
    const ids = new Set(), runsOf = new Map();
    let inside = 0, worstN = 0, worstL = 0;
    for (let ix = lo[0]; ix <= hi[0]; ix++) for (let iy = lo[1]; iy <= hi[1]; iy++) for (let iz = lo[2]; iz <= hi[2]; iz++) {
      const r = (await ask(keyOf(ix, iy, iz))).arrays;
      for (let k = 0; k < r['nuc:id'].length; k++) {
        const id = r['nuc:id'][k]; expect(ids.has(id)).toBe(false); ids.add(id);
        worstN = Math.max(worstN, dist3(row(r['nuc:t'], k, 3), row(want.pose, id, 13).slice(9, 12)), ...row(r['nuc:rot'], k, 9).map((v, c) => Math.abs(v - want.pose[id * 13 + c])));
        expect(Math.abs(r['nuc:shade'][k] - want.pose[id * 13 + 12])).toBeLessThan(1e-3);
      }
      const rec = r['link:rec'], P = r['link:pts'];
      for (let q = 0; q < rec.length; q += 7) {
        const [l, , , first, n, off, stored] = rec.subarray(q, q + 7), L = chain.links[l], pad = first > 0 ? 1 : 0;
        inside += n; expect(stored).toBeGreaterThanOrEqual(n);
        (runsOf.get(l) || runsOf.set(l, []).get(l)).push([first, n]);
        for (let j = 0; j < stored; j++) {
          const truth = fromChromatin(L.pts[first - pad + j]);
          worstL = Math.max(worstL, dist3([P[(off + j) * 3], P[(off + j) * 3 + 1], P[(off + j) * 3 + 2]], truth));
        }
      }
    }
    // the nucleosomes: all but the +1, each once
    expect(ids.size).toBe(nTot - 1); expect(ids.has(X.chain.field.plus1)).toBe(false);
    expect(inside).toBe(pts);                                                  // every link point is in some tile, and the runs of a link do not overlap
    for (const [l, runs] of runsOf) { runs.sort((a, b) => a[0] - b[0]); let next = 0; for (const [f, n] of runs) { expect(f).toBeGreaterThanOrEqual(next); next = f + n; } expect(next).toBeLessThanOrEqual(chain.links[l].pts.length); }
    expect(worstN).toBeLessThan(0.1);           // units (0.01 nm): the package keeps 16 bits of a float, so a coordinate near 3000 units is off by up to 0.05, a distance by up to 0.09
    expect(worstL).toBeLessThan(LINK_TOL_UNITS + 0.1);
    console.log(`tiles over the field: worst nucleosome error ${worstN.toFixed(4)} units, worst link point error ${worstL.toFixed(4)} units`);
  });

  it('a tile outside the field is empty', async () => {
    await dyn();
    for (const key of ['40,40,40', '-30,0,0', '0,0,25']) {
      const r = (await ask(key)).arrays;
      expect(r['nuc:id'].length).toBe(0); expect(r['link:rec'].length).toBe(0); expect(r['link:pts'].length).toBe(0);
    }
  });

  it('one 40 nm tile takes under 30 ms (tables loaded)', async () => {
    await dyn();
    await ask('0,0,0');
    const times = [];
    for (const key of ['0,0,0', '1,0,0', '-1,0,0', '0,1,0', '0,-1,0', '0,0,-1', '2,0,-1', '-2,1,-1']) { const t0 = performance.now(); await ask(key); times.push(performance.now() - t0); }
    times.sort((a, b) => a - b);
    console.log(`nucleosome tile (40 nm): median ${times[4].toFixed(1)} ms, worst ${times[7].toFixed(1)} ms`);
    expect(times[7]).toBeLessThan(30);
  });
});

describe('nucleosome tiles at run time: the chain continues wherever the camera flies (step 2c2)', () => {
  const SIZE = 400, CTX = { fov: FOV, viewPx: 900 }, tick = () => new Promise(r => setTimeout(r, 0));
  // a stand-in for the generator worker: the real tile generator, answering on a microtask
  const standIn = () => { const w = { onmessage: null, postMessage(msg) { handleTileMessage(msg, () => tileGenModule).then(({ reply }) => Promise.resolve().then(() => w.onmessage && w.onmessage({ data: reply }))); } }; return w; };
  let get, bt, nr, table;
  const open = async () => {
    get = await arrays();
    setChainSource({ get, plus1: X.chain.field.plus1 });
    table = get('chain:pose');
    bt = place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null, tileWorker: standIn() }); nr = bt.info.near;
    await nr.ready;
    return bt;
  };
  // one frame at a camera, then more until the tiles that were asked for are in and the scene has stopped changing
  const settle = async (x, y, z, ctx = CTX) => {
    const c = { position: { x, y, z }, fov: FOV };
    let last = -1, still = 0;
    for (let i = 0; i < 600 && still < 3; i++) {
      bt.view(c); detail.view(c, { ...ctx, owner: bt });
      const st = nr.state(), sig = `${st.copies}/${st.tiles.pending}/${st.tilesLoaded}/${st.atomCopies.length}`;
      if (st.tiles.pending === 0 && !st.waiting && !st.tilesWaiting && sig === last) still++; else still = 0;
      last = sig; await tick();
    }
    return c;
  };
  const posOf = id => [table[id * 13 + 9], table[id * 13 + 10], table[id * 13 + 11]];
  const POSES = (() => {   // 50 poses across the field (and above it, where the default camera is), seeded
    let seed = 7; const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff, out = [];
    for (let i = 0; i < 50; i++) out.push([-2700 + rnd() * 5700, -2150 + rnd() * 4400, -800 + rnd() * 1200]);
    return out;
  })();

  it('a scripted flight of 50 poses across the field: the nearest chain nucleosomes are atoms (or the cap is hit and overBudget says so), none is drawn twice, the bounds hold only finished tiles', { timeout: 300000 }, async () => {
    detail.setBudget({ triangles: 3e6 });
    const b2 = await open();
    const store = nr.tiles.store, size = nr.tiles.size, lim = nr.tiles.limit, nuc = table.length / 13, plus1 = X.chain.field.plus1;
    const beadM = b2.root.getObjectByName('nbbeads').instanceMatrix.array, wrapM = b2.root.getObjectByName('nbwrap').instanceMatrix.array;
    let uncapped = 0, capped = 0, tileAtoms = 0, maxCopies = 0, maxTiles = 0;
    const SMALL = { fov: FOV, viewPx: 120 };   // a small render height: the 4 px switch is 16 nm, so a pose near the chain's edge has few copies to draw and nothing is capped
    const runs = [...POSES.map(p => [p, CTX]), ...POSES.slice(0, 12).map(p => [p, SMALL])];
    for (const [[x, y, z], cx] of runs) {
      await settle(x, y, z, cx);
      const thr = switchDistance(3.4, ERROR_PX_ATOMS, FOV, cx.viewPx);
      const st = nr.state(), atoms = st.atomCopies, atomIds = new Set(atoms.map(k => nr.idOf(k)));
      // no copy twice: one row per chain nucleosome, and the coarse form is shown exactly when the copy is neither an atom copy nor left out
      const seen = new Set(); let coarse = 0;
      for (let k = 0; k < st.copies; k++) {
        const id = nr.idOf(k); expect(seen.has(id), `chain nucleosome ${id} twice`).toBe(false); seen.add(id); expect(id).not.toBe(plus1);
        const cb = beadM[k * 538 * 16] > 0, cw = wrapM[k * 16] !== 0;
        expect(cb, `copy ${k} beads and wrap together`).toBe(cw);
        expect(cb && atomIds.has(id), `copy ${id} as coarse and atoms`).toBe(false);
        if (cb) coarse++;
      }
      expect(coarse + atoms.length).toBe(st.shown);
            const d = id => Math.max(0, Math.hypot(...posOf(id).map((v, i) => v - [x, y, z][i])) - nr.reach);
      // tiles come nearest first (by the tile's cube): with no room for the rest, `u` is the nearest tile left out, and every chain nucleosome whose centre is nearer than that is held
      const cube = key => { const [a, b, c] = parseKey(key), q = [a, b, c]; return Math.hypot(...q.map((t, i) => Math.max(t * size - [x, y, z][i], 0, [x, y, z][i] - (t + 1) * size))); };
      const loaded = new Set(nr.tiles.loaded()), u = Math.min(Math.min(thr, 1800) + size, ...nr.tiles.wanted().filter(k => !loaded.has(k)).map(cube));
      for (let id = 0; id < nuc; id++) if (id !== plus1 && d(id) + nr.reach < u) expect(nr.tiles.copyOfId.has(id), `pose ${x | 0},${y | 0},${z | 0}: nucleosome ${id} at ${d(id).toFixed(0)} is nearer than the nearest tile left out, or than the tile radius (${u.toFixed(0)})`).toBe(true);
      // nearest first among the copies held: every held copy nearer than the farthest atom copy (and than the 4 px switch: past it the dither decides) is an atom copy, but for the
      // hold (step mob-6): after a move a copy keeps its atoms until another is clearly nearer
      if (atoms.length) { const far = Math.max(...atoms.map(k => d(nr.idOf(k)))); for (const id of nr.tiles.copyOfId.keys()) if (d(id) < Math.min(far - nr.hold - 1, thr)) expect(atomIds.has(id), `pose ${x | 0},${y | 0},${z | 0}: copy ${id} at ${d(id).toFixed(0)} is nearer than an atom copy (${far.toFixed(0)}) by more than the hold`).toBe(true); }
      let want = 0; for (let id = 0; id < nuc; id++) if (id !== plus1 && d(id) < thr) want++;
      if (!st.capped) { uncapped++; for (let id = 0; id < nuc; id++) if (id !== plus1 && d(id) < thr) expect(atomIds.has(id), `uncapped pose: nucleosome ${id}`).toBe(true); }
      else { capped++; expect(detail.overBudget, 'capped, so the demand must exceed the budget').toBe(true); }
      if (want > atoms.length) expect(st.capped).toBe(true);
      tileAtoms += atoms.filter(k => k >= nr.baked).length;
      // the bounds: only finished tiles inside the box (and the ring round it), never past the chain's extent
      const bd = bt.info.near.tiles.bounds(); expect(bd.min && bd.max).toBeTruthy();
      for (let c = 0; c < 3; c++) { expect(bd.min[c]).toBeGreaterThanOrEqual(lim.min[c] * size); expect(bd.max[c]).toBeLessThanOrEqual((lim.max[c] + 1) * size); }
      const lo = bd.min.map(v => Math.floor(v / size)), hi = bd.max.map(v => Math.ceil(v / size) - 1);
      const ring = lo[0] === hi[0] && lo[1] === hi[1] && lo[2] === hi[2] ? 0 : 1;   // a box of one tile is the camera's own tile held while no box with a built ring exists
      for (let ix = lo[0] - ring; ix <= hi[0] + ring; ix++) for (let iy = lo[1] - ring; iy <= hi[1] + ring; iy++) for (let iz = lo[2] - ring; iz <= hi[2] + ring; iz++) {
        const inLimit = ix >= lim.min[0] && ix <= lim.max[0] && iy >= lim.min[1] && iy <= lim.max[1] && iz >= lim.min[2] && iz <= lim.max[2];
        if (!inLimit) continue;
        expect(store.ready(keyOf(ix, iy, iz)), `tile ${ix},${iy},${iz} in or next to the bounds is not finished (pose ${x | 0},${y | 0},${z | 0} at ${cx.viewPx} px, box ${JSON.stringify(bd)}, ready ${store.stats().ready}, camera tile ${[x, y, z].map(v => Math.floor(v / size))})`).toBe(true);
      }
      maxCopies = Math.max(maxCopies, st.copies); maxTiles = Math.max(maxTiles, st.tilesLoaded);
    }
    expect(tileAtoms).toBeGreaterThan(100);
    expect(uncapped).toBeGreaterThan(5);
    console.log(`2c2 flight of ${runs.length} poses (50 at 900 px, 12 at 120 px; budget 3 M): ${uncapped} uncapped, ${capped} capped; most copies at once ${maxCopies} (${nr.baked} baked), most tiles held ${maxTiles}; ${tileAtoms} atom copies from tiles in all; store ${JSON.stringify(nr.state().tiles)}`);
    bt.dispose();
  });

  it('a copy from a tile near the camera is an atom copy, and the links tiles bring are drawn (tube pieces, and atoms between atom copies)', { timeout: 120000 }, async () => {
    detail.setBudget({ triangles: 3e6 });
    await open();
    const id0 = 4000, p = posOf(id0);
    await settle(p[0], p[1], p[2] + 150);
    const k = nr.tiles.copyOfId.get(id0); expect(k).toBeGreaterThanOrEqual(nr.baked);
    const nbT = bt.info.near.idOf; expect(nbT(k)).toBe(id0);
    const st = nr.state(); expect(st.atomCopies).toContain(k);
    expect(st.tileLinks).toBeGreaterThan(0); expect(st.segments).toBeGreaterThan(0);
    const m = bt.root.getObjectByName('nblatoms'); expect(m.count).toBeGreaterThan(500);
    // no tube piece stands alone: a link's tube is drawn only when the copies it joins are held (and all its points are here)
    let drawn = 0, left = 0;
    for (const L of nr.tiles.links().values()) {
      if (nr.tiles.drawable(L)) { drawn++; for (const id of [L.fromId, L.toId]) if (id >= 0) expect(nr.tiles.copyOfId.has(id), `link ${L.l} drawn without nucleosome ${id}`).toBe(true); } else left++;
    }
    expect(drawn).toBeGreaterThan(0); expect(left).toBeGreaterThanOrEqual(0);
    bt.dispose();
  });

  it('the default view is unchanged: before the first tile the package\'s own sphere is the bounds, and the baked copies keep their rows', async () => {
    const b3 = await open(), nav = place.nav;
    expect(nav.staticBounds.radius).toBe(place.nav.bounds.radius ?? nav.staticBounds.radius);
    for (let k = 0; k < nr.baked; k++) expect(nr.idOf(k)).toBe(X.chain.ids[k]);
    b3.dispose();
    expect(place.nav.bounds.radius).toBe(640);   // disposed: the plain sphere again
  });
});

describe('nucleosome: the choices hold (step mob-6)', () => {
  const SIZE = 400, CTX = { fov: FOV, viewPx: 900 }, tick = () => new Promise(r => setTimeout(r, 0));
  const answering = handle => { const w = { onmessage: null, postMessage(msg) { handle(msg).then(({ reply }) => setTimeout(() => w.onmessage && w.onmessage({ data: reply }), 0)); } }; return w; };
  const tiles = () => answering(msg => handleTileMessage(msg, () => tileGenModule)), links = () => answering(msg => handleLinkMessage(msg));
  const target = VIEWS.nucleosome.camera.target, home = VIEWS.nucleosome.camera.pos;
  // a finger turning the view: the default camera turned by `a` radians round its target
  const turned = a => { const x = home[0] - target[0], z = home[2] - target[2], R = Math.hypot(x, z), a0 = Math.atan2(x, z); return [target[0] + R * Math.sin(a0 + a), home[1], target[2] + R * Math.cos(a0 + a)]; };
  const sweep = i => (Math.PI / 3) * (1 - Math.abs(((i / 60) % 2) - 1));   // 60 degrees to and fro, once a second at 60 frames
  let get, table;
  const open = async (ctx = {}) => {
    detail.setBudget({ triangles: 3e6 });
    get = await arrays(); setChainSource({ get, plus1: X.chain.field.plus1 }); table = get('chain:pose');
    const b = place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null, tileWorker: tiles(), ...ctx });
    await b.info.near.ready;
    return b;
  };
  const frame = (b, [x, y, z]) => { const c = { position: { x, y, z }, fov: FOV }; b.view(c); detail.view(c, { ...CTX, owner: b }); return b.info.near.state(); };
  const settle = async (b, p) => {
    let last = '', still = 0;
    for (let i = 0; i < 1500 && still < 4; i++) {
      const st = frame(b, p), sig = `${st.copies}/${st.tilesLoaded}/${st.atomCopies.length}/${st.activeLinks.length}`;
      still = !st.tiles.pending && !st.waiting && !st.tilesWaiting && sig === last ? still + 1 : 0; last = sig;
      await tick();
    }
    expect(still, 'settled').toBe(4);
  };
  const surface = (b, id, p) => Math.max(0, Math.hypot(table[id * 13 + 9] - p[0], table[id * 13 + 10] - p[1], table[id * 13 + 11] - p[2]) - b.info.near.reach);
  const atomIds = b => new Set(b.info.near.state().atomCopies.map(b.info.near.idOf));
  // by how much the farthest atom copy is farther than the nearest copy without atoms (0 or less: the atom copies are the nearest)
  const excess = (b, p) => {
    const atoms = atomIds(b); let far = 0, near = Infinity;
    for (const id of b.info.near.tiles.copyOfId.keys()) { const d = surface(b, id, p); if (atoms.has(id)) far = Math.max(far, d); else near = Math.min(near, d); }
    return far - near;
  };
  const QUANT = 1;   // units: the baked copies' places are stored in 16 bits

  it('on arrival the atom copies are the nearest ones; after a drag they differ only within the hold, and at rest nothing changes', { timeout: 300000 }, async () => {
    const b = await open(), nr = b.info.near;
    await settle(b, home);
    expect(nr.state().slotCapped).toBe(true); expect(nr.holding()).toBe(false);
    expect(atomIds(b).size).toBe(nr.slots);
    expect(excess(b, home), 'nearest first on arrival').toBeLessThanOrEqual(QUANT);
    let held = 0, prev = atomIds(b), came = 0;
    for (let i = 1; i <= 90; i++) {
      const p = turned(sweep(i)), st = frame(b, p); await tick();
      expect(nr.holding()).toBe(true);
      if (st.waiting) continue;
      const e = excess(b, p);
      expect(e, `frame ${i}: a copy ${e.toFixed(0)} units nearer than an atom copy is coarse`).toBeLessThanOrEqual(nr.hold + QUANT);
      held = Math.max(held, e);
      const now = atomIds(b); for (const id of now) if (!prev.has(id)) came++; prev = now;
    }
    expect(held, 'the hold holds something').toBeGreaterThan(QUANT);
    expect(came).toBeLessThan(120);   // without the hold: over 300 in these 90 frames
    const end = turned(sweep(90));
    await settle(b, end);
    expect(excess(b, end)).toBeLessThanOrEqual(nr.hold + QUANT);
    const set = [...atomIds(b)].sort();
    for (let i = 0; i < 40; i++) frame(b, end);
    expect([...atomIds(b)].sort()).toEqual(set);
    b.dispose();
  });

  it('takes one tile a frame once the visitor has moved, and two tiles at the edge do not trade places', { timeout: 300000 }, async () => {
    const b = await open(), nr = b.info.near;
    let loaded = new Set(), onArrival = 0;
    const step = p => {
      frame(b, p);
      const now = new Set(nr.tiles.loaded()), added = [...now].filter(k => !loaded.has(k)), gone = [...loaded].filter(k => !now.has(k));
      loaded = now; return { added, gone };
    };
    for (let i = 0; i < 400; i++) { onArrival = Math.max(onArrival, step(home).added.length); await tick(); }
    expect(onArrival).toBeGreaterThan(1); expect(onArrival).toBeLessThanOrEqual(6);
    expect(nr.state().tiles.pending).toBe(0);
    // to and fro across the edge of what there is room for
    const out = new Set(), back = [];
    for (let i = 0; i < 160; i++) {
      const p = turned(0.3 * Math.sin(i / 8)), { added, gone } = step(p);
      expect(added.length).toBeLessThanOrEqual(1);
      for (const k of added) if (out.has(k)) back.push(k);
      for (const k of gone) out.add(k);
      await tick();
    }
    expect(nr.state().tilesCapped, 'the field has more than there is room for').toBe(true);
    expect(back, 'thrown out and taken in again').toEqual([]);
    b.dispose();
  });

  it('nav.bounds is kept until the tiles change, equals a fresh box at every step of a flight, and cannot be changed by a reader', { timeout: 300000 }, async () => {
    const b = await open(), nr = b.info.near, store = nr.tiles.store, limit = nr.tiles.limit;
    let seen = false, boxes = 0, kept = 0, last = null;
    const check = p => {
      const camTile = keyOf(...tileOf(p, SIZE)), fresh = boundsFromReady(store.readyKeys(), SIZE, camTile, { margin: 1, limit });
      if (fresh) seen = true;
      const got = place.nav.bounds;
      expect(got).toEqual(fresh || (seen ? tileBox(camTile, SIZE) : place.nav.staticBounds));
      expect(place.nav.bounds).toBe(got);
      if (fresh || seen) { boxes++; expect(Object.isFrozen(got) && Object.isFrozen(got.min) && Object.isFrozen(got.max)).toBe(true); }
      if (got === last) kept++; last = got;
    };
    for (let i = 0; i < 200; i++) {
      const p = [home[0] + i * 9, home[1] - i * 4, home[2] - i * 2];
      frame(b, p); check(p);
      await tick(); check(p);   // the answers change the ready set between two frames
    }
    expect(boxes).toBeGreaterThan(200); expect(kept).toBeGreaterThan(200);
    b.dispose();
    expect(place.nav.bounds.radius).toBe(640);
  });

  it('asks for a frame when an answer comes and while something waits, so that a paused scene finishes; at rest it asks for none', { timeout: 300000 }, async () => {
    let asked = 0;
    const b = await open({ redraw: () => { asked++; }, linkWorker: links() }), nr = b.info.near;
    // the motion paused: a frame is drawn only when one is asked for
    let drawn = 0, frames = 0, quiet = 0;
    frame(b, home);
    for (let i = 0; i < 3000 && quiet < 30; i++) {
      await tick();
      if (asked > drawn) { drawn = asked; frame(b, home); frames++; quiet = 0; } else if (!nr.state().tiles.pending) quiet++;
    }
    const st = nr.state();
    expect(frames).toBeGreaterThan(10);
    expect(st.tiles.pending).toBe(0); expect(st.waiting).toBe(0); expect(st.tilesWaiting).toBe(false);
    expect(st.activeLinks.length).toBeGreaterThan(20); expect(st.atomCopies.length).toBe(nr.slots);
    const n = asked;
    for (let i = 0; i < 60; i++) { frame(b, home); await tick(); }
    expect(asked, 'no frame asked for at rest').toBe(n);
    expect(nr.state()).toEqual(st);
    b.dispose();
    // a link's atoms that arrive with nothing moving ask for a frame; an answer after the scene is gone does not
    const held = { onmessage: null, sent: [], postMessage(m) { held.sent.push(m); } };
    let calls = 0;
    const b2 = place.build({ THREE, rng: createRng('nucleosome'), kit, layer: null, tileStore: null, linkWorker: held, redraw: () => { calls++; } });
    for (let i = 0; i < 6; i++) frame(b2, home);
    const before = calls;
    for (let i = 0; i < 6; i++) frame(b2, home);
    expect(calls).toBe(before);
    const { reply } = await handleLinkMessage(held.sent[0]);
    held.onmessage({ data: reply });
    expect(calls).toBeGreaterThan(before);
    b2.dispose();
    const after = calls;
    held.onmessage({ data: reply });
    expect(calls).toBe(after);
    detail.setBudget({ triangles: 3e6 });
  });
});
