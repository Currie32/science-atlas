// The "Inside a neuron" level as a level package: this file runs in Node, once, and returns the scene as buffers (levels/bake.js encodes
// them). The browser never runs this code; levels/neuronCell/runtime.js builds the three.js objects from the decoded package.
//
// Inside a neuron: the cell body (soma) of one CA1 pyramidal neuron, cut open, at true size. About 30 µm tall in the
// default view; scene units are micrometres (1 unit = 1 µm) and the cell body is at the origin, exactly as in "A whole neuron".
//
// This is the SAME cell as the whole-neuron place, not a copy of it: the surface, the dendrites, the axon, the spines, the colours and
// the position all come from the same functions (kit/neuronMesh.js, grown by kit/pyramidal.js). What this place adds is the cut and
// what is inside. When you zoom in from "A whole neuron" the cell looks the same; about a quarter of a second after you arrive the
// front half (z > 0) is cut away with a plane that sweeps across the cell, and the inside shows.
//
// What is drawn, and how:
//  - The outside of the cell is the parent's: the soma surface (one smooth marching-cubes mesh), the dendrite and axon tubes, and the
//    spines. The bilayer is 5 nm thick, far less than a pixel, so the cut edge is drawn as a thin dark line (about 60 nm wide).
//    Where the cut opens the cell, the inside face of the membrane shows in a paler tone of the same pink.
//  - Inside, at true size: the nucleus (about 10 µm) with its double envelope, nuclear pores, chromatin and a nucleolus; rough ER as
//    stacked sheets with ribosomes, the nearest ones opening into the nuclear envelope through flared bridges (Nissl substance, kit/nissl.js); smooth ER tubules;
//    a Golgi stack of holed plates with short rim tubules (kit/golgi.js), with vesicles; mitochondria with cristae; lysosomes;
//    microtubules (25 nm) and neurofilaments (10 nm) running into the branches; and cargo vesicles that motors carry along them.
//  - The cytoplasm between them is crowded: free ribosomes, many strung along one mRNA (polysomes, appended after everything else from their
//    own random stream: kit/cytoplasm.js), and a faint grain that stands for the small proteins (too small to see; not molecules).
//  - Not drawn / simplified: the number and exact positions of organelles are a representative sample from a seeded generator, the free
//    ribosomes and those on the ER sheets are a sample of the real thousands (each drawn at true size, but far fewer), organelles are only placed within about 50 µm of the cell body, only a few dozen of the hundreds of
//    microtubules are drawn, and cargo moves back and forth (real cargo goes one way for seconds at a time).
//
// The package holds the meshes of the cell's outside (the parent's soma, the faint nucleus, the small spine shapes; the branch tubes only as
// their recipe, which the decoder sweeps from the branches' points and radii, levels/branchSweep.js), the
// meshes of everything inside (the small shapes that are drawn many times are stored once), where the copies are (matrices, or position and
// size), the points of the microtubules and neurofilaments (the runtime makes the rods, and the cargo rides the same points), the cut lines as
// segments, the grain as points (sorted by place and rounded to 1/128 µm) and the spines themselves, as "A whole neuron" keeps them.
//
// The scene is built here as the place built it in the page (buildSource below): the same generators, the same seeds in the same order; the
// meshes, matrices and colours are then taken out of the objects. Names, texts, sources and standard ids of the parts are in
// src/knowledge/parts/neuronCell.json; this file only says which objects each part is (the bake joins the two).
import * as THREE from 'three';
import { CUT_PLANES } from '../../kit/materials.js';
import { cutSegments } from '../../kit/sdf.js';
import { NUC } from '../../kit/nucleus.js';
import { ca1, DS } from '../../kit/pyramidal.js';
import {
  makeShared, cellMaterial, somaGeometry, stripStemCaps, dendriteGeometries, axonGeometries, nucleusGeometry,
  spineGeometries, spineSet, attachTubePick, spansOf, layerBands, cellView, PAL,
} from '../../kit/neuronMesh.js';
import PINS from '../../pins/neuronCell.json';
import { VIEWS, anchorFor } from '../../places/layout.js';
import { CA1_SOMA as SPEC } from '../../kit/cells/ca1Soma.js';
import { neuronCellData, cellPoints, refPoints } from '../../kit/cells/ca1Inside.js';
import { COL, LINING, GRAIN, hex, mix, lighter } from '../../kit/cells/ca1Colors.js';
import { makeLineSet, lineMidAngles } from '../../kit/cells/ca1Materials.js';
import { DURATION } from '../../kit/cells/ca1Cargo.js';
import { buildCell } from '../../kit/cell/build.js';
import { SOMA_ANCHOR } from '../neuron/bake.js';
import { LINE_GRID } from '../branchSweep.js';

const NEAR = SPEC.shape.near;   // organelles, the cut line and the inner lining are limited to this box around the cell body (µm)
export const GRAIN_STEP = 1 / 128;   // µm: the cytosol grain is rounded to this (under 8 nm; the grain stands for proteins far smaller than that)

// ---------- sources of the steps ----------
const ALBERTS = (chapter) => ({ cite: 'Alberts et al., Molecular Biology of the Cell, 6th ed., Garland Science, 2014', note: chapter });
const SPRUSTON = { cite: 'Spruston, Nature Reviews Neuroscience 2008;9:206-221', note: 'Pyramidal neurons: dendritic structure and synaptic integration' };
const PALAY = { cite: 'Palay & Palade, Journal of Biophysical and Biochemical Cytology 1955;1:69-88', note: 'The fine structure of neurons' };
const BECK = { cite: 'Beck & Hurt, Nature Reviews Molecular Cell Biology 2017;18:73-89', note: 'The nuclear pore complex: understanding its function through structural insight' };
const HANUS = { cite: 'Hanus & Ehlers, Traffic 2008;9:1437-1445', note: 'Secretory outposts for the local processing of membrane cargo in neuronal dendrites' };
const FARQ = { cite: 'Farquhar & Palade, Trends in Cell Biology 1998;8:2-10', note: 'The Golgi apparatus: 100 years of progress and controversy' };
const ATTWELL = { cite: 'Attwell & Laughlin, Journal of Cerebral Blood Flow and Metabolism 2001;21:1133-1145', note: 'An energy budget for signaling in the grey matter of the brain' };
const PALADE52 = { cite: 'Palade, Anatomical Record 1952;114:427-451', note: 'The fine structure of mitochondria' };
const PERKINS = { cite: 'Perkins et al., Journal of Structural Biology 1997;119:260-272', note: 'Electron tomography of neuronal mitochondria: three-dimensional structure and organization of cristae and membrane contacts' };
const COGLIATI = { cite: 'Cogliati et al., Cell 2013;155:160-171', note: 'Mitochondrial cristae shape determines respiratory chain supercomplexes assembly and respiratory efficiency' };
const KAPITEIN = { cite: 'Kapitein & Hoogenraad, Neuron 2015;87:492-506', note: 'Building the neuronal microtubule cytoskeleton' };
const HIROKAWA = { cite: 'Hirokawa, Niwa & Tanaka, Neuron 2010;68:610-638', note: 'Molecular motors in neurons: transport mechanisms and roles in brain function, development, and disease' };
const VALE = { cite: 'Vale, Reese & Sheetz, Cell 1985;42:39-50', note: 'Identification of a novel force-generating protein, kinesin, involved in microtubule-based motility' };

// ---------- the timeline ----------
const spot = (at, dist) => ({ at, r: dist / 9.2 });   // framing radius for a camera distance (the engine frames about 9.2 radii away)
function timelineOf({ mitoHot: MITO_HOT, mitoLabel: MITO_LABEL, cargoHot: CARGO_HOT, labelAt: LABEL_AT, marked: MARKED }) {
  const SPINE_AT = MARKED.at;   // the head of the marked spine, where the "membrane patch you saw" label points
  return {
  duration: DURATION,
  title: 'What is inside a neuron',
  steps: [
    { id: 'wrap', t0: 0, t1: 6, title: 'One membrane wraps the whole cell',
      text: 'The cell membrane is a single continuous surface: it wraps the cell body (soma), runs on into the apical and basal dendrites, and narrows into the axon. The cell opens as you arrive: its front half is cut away so you can see in. The bilayer is only 5 nm thick, so it shows here as a thin line. The membrane patch you saw in "Cell membrane" is a patch 25 nm across on a spine far out on a dendrite: invisible at this scale, but it is the same membrane.',
      goTo: 'membrane', goToLabel: 'See the membrane patch up close ›',
      highlight: ['membrane', 'apical', 'basal', 'axon', 'spines'], focusOn: [spot([6, 8, -1], 104)],
      labels: [
        { part: 'membrane', text: 'plasma membrane:\none surface round the whole cell', side: -1, up: 1 },
        { at: LABEL_AT.apical, text: 'apical dendrite', side: -1, up: -1 },
        { at: LABEL_AT.basal, text: 'basal dendrite', side: -1, up: 1 },
        { at: LABEL_AT.axon, text: 'axon', side: 1, up: -1 },
        { part: 'spines', at: SPINE_AT, text: 'the membrane patch you saw\nis out here, on a spine', side: 1, up: 1 },
      ],
      sources: [ALBERTS('chapter 10'), SPRUSTON] },
    { id: 'nucleus', t0: 6, t1: 12, title: 'The nucleus holds the DNA',
      text: 'The nucleus is about 10 µm across, the largest thing in the cell. It is wrapped in a double membrane, the nuclear envelope, with thousands of nuclear pores. Inside, the DNA is wound with proteins into chromatin: the darker regions are tightly packed (heterochromatin), and the dense body is the nucleolus, where the parts of ribosomes are made.',
      goTo: 'nucleus', goToLabel: 'See inside the nucleus ›',
      highlight: ['nucleus', 'envelope', 'pores', 'chromatin', 'nucleolus'], focusOn: [spot([NUC.c[0], NUC.c[1], NUC.c[2]], 20)],
      labels: [
        { part: 'chromatin', text: 'DNA, wound into chromatin\n(darker = packed tight)', side: -1, up: 1 },
        { part: 'nucleolus', text: 'nucleolus', side: 1, up: -1 },
        { part: 'pores', text: 'nuclear pores', side: 1, up: 1 },
        { part: 'envelope', text: 'nuclear envelope:\na double membrane', side: -1, up: -1 },
      ],
      sources: [ALBERTS('chapter 4 and chapter 12'), BECK] },
    { id: 'proteins', t0: 12, t1: 18, title: 'Rough ER and Golgi make and pack proteins',
      text: 'Ribosomes on the stacked cisternae of rough ER build proteins and thread them into the ER. Vesicles carry them on to the Golgi apparatus, where they are trimmed, tagged and sorted. Receptors and channels meant for the cell membrane leave the Golgi in vesicles bound for the surface, many for the dendrites. The stacked rough ER is the Nissl substance of the light microscope. Between the organelles the cytoplasm is crowded: free ribosomes, many strung together on one messenger RNA, and a faint grain that stands for the small proteins.',
      highlight: ['rer', 'ribosomes', 'polysomes', 'golgi', 'vesicles'], focusOn: [spot([-1.2, 6.4, -1], 12)],
      labels: [
        { part: 'rer', text: 'rough ER: stacked cisternae', side: 1, up: -1 },
        { part: 'ribosomes', text: 'ribosomes (the dots)', side: 1, up: 1 },
        { part: 'golgi', text: 'Golgi apparatus', side: -1, up: 1 },
        { part: 'vesicles', text: 'vesicles carrying proteins', side: -1, up: -1 },
      ],
      sources: [PALAY, FARQ, HANUS] },
    { id: 'mito', t0: 18, t1: 24, title: 'Mitochondria make ATP',
      text: 'Mitochondria are about 0.5 µm wide and 1 to 2 µm long. Their inner membrane is folded into cristae, which hold the machinery that turns food energy into ATP. A neuron spends most of its energy on the pumps that restore the charge across its membrane, so it needs many: about 50 are drawn in the cell body and branches. Where the cut opens one, its membranes and cristae show as dark lines.',
      goTo: 'mitochondrion', goToLabel: 'See inside a mitochondrion ›',
      highlight: ['mito', 'cristae'], focusOn: [spot(MITO_HOT, 10)],
      labels: [
        { part: 'mito', at: MITO_LABEL, text: 'mitochondrion (0.5 x 1.5 µm)', side: 1, up: -1 },
        { part: 'cristae', text: 'cristae: folds of the inner membrane,\nwhere ATP is made', side: -1, up: 1 },
      ],
      sources: [ATTWELL, PALADE52, PERKINS, COGLIATI] },
    { id: 'cytoskeleton', t0: 24, t1: 30, title: 'The cytoskeleton runs into the branches and carries cargo',
      text: 'Microtubules (green) and neurofilaments (lilac) run from the cell body into the dendrites and the axon. Motor proteins walk along the microtubules carrying vesicles at about 1 µm/s (each moves back and forth along its track here). This is how new receptors and channels reach the far branches, including a spine far out on a dendrite.',
      goTo: 'transport', goToLabel: 'See a motor carry cargo ›',
      highlight: ['mt', 'nf', 'cargo'], focusOn: [spot(CARGO_HOT, 7)],
      labels: [
        { part: 'mt', text: 'microtubule (25 nm wide)', side: 1, up: 1 },
        { part: 'nf', text: 'neurofilament (10 nm)', side: -1, up: -1 },
        { part: 'cargo', text: 'cargo vesicle on a motor', side: 1, up: -1 },
      ],
      sources: [KAPITEIN, HIROKAWA, VALE] },
  ],
  };
}

// ---------- the place descriptor: what the registry and the engine need before the package is loaded ----------
function placeDescriptor(P) {
  return {
    id: 'neuronCell', name: 'Inside a neuron', parent: 'neuron',
    text: 'The cell body of the neuron from "A whole neuron", about 30 µm across the view, cut open at the front so you can look in. It is the same cell, with its dendrites, axon and spines. Everything inside is at true size: the nucleus (about 10 µm), mitochondria (0.5 × 1.5 µm), ribosomes (28 nm) and microtubules (25 nm); the small proteins that crowd the cytoplasm are too small to see and show only as a faint grain. Step through the five stages, or click a part.',
    what: 'the cell body of one neuron, cut in half. The outside is the same pink as in "A whole neuron"; the paler pink lining is the cell membrane seen from inside, with the dendrites leaving at the top and bottom and the axon starting at the bottom. The nucleus (violet), enclosed by the nuclear envelope, is in the middle.',
    legend: { title: 'Colours', items: [[hex(mix(PAL.soma.real[1], PAL.soma.real[0], 0.2)), 'cell membrane (outside, as in "A whole neuron")'], [hex(mix(LINING.real[1], LINING.real[0], 0.2)), 'cell membrane (inner face)'], [hex(COL.rim), 'membrane cut edge'], ['#d9d3ea', 'nucleus'], ['#6e6395', 'chromatin'], ['#54447c', 'nucleolus'], ['#73a7b8', 'rough ER'], ['#33485a', 'ribosomes'], ['#c6d392', 'smooth ER'], ['#d6b052', 'Golgi'], ['#d48a5a', 'mitochondria'], ['#8b8444', 'lysosomes'], ['#6faf8c', 'microtubules'], ['#bba9d1', 'neurofilaments'], ['#d98fb5', 'cargo vesicles'], ['#7f6a76', 'faint grain: the crowd of small proteins (not molecules)']] },
    regions: [
      { at: [-12.5, 4, -0.5], text: 'outside the cell', steps: ['wrap'] },
      { at: [-3.5, -6.8, -0.5], text: 'cytoplasm', steps: ['wrap'] },
      { at: [0.5, 1.2, -0.5], text: 'nucleus', steps: ['wrap'] },
      { at: [-8.6, 5.5, -0.5], text: 'outside the cell', steps: ['nucleus', 'proteins'] },
      { at: [7.8, -5.2, -0.5], text: 'cytoplasm', steps: ['nucleus', 'proteins', 'mito'] },
      { at: [0.3, -3.2, -0.5], text: 'nucleus', steps: ['proteins'] },
    ],
    looks: [
      { id: 'realistic', label: 'Realistic' },
      { id: 'stained', label: 'Stained (Golgi)', note: 'The same look as in "A whole neuron". A real Golgi stain (silver chromate) fills a whole cell black; here it colours only the cell membrane, and the organelles are shown as in the realistic look.', sources: [{ cite: 'Pasternak & Woolsey, Journal of Comparative Neurology 1975;160:307-312', note: 'On the "selectivity" of the Golgi-Cox method' }] },
    ],
    span: VIEWS.neuronCell.span,
    camera: { ...VIEWS.neuronCell.camera, minDist: 1.6, maxDist: 135 },
    nav: {
      // built extent from NEAR ({x:50, y:75, z:30} µm, 100 x 150 x 60 µm) organelle box around the soma, +z extended past the default view at wide aspects (bounds check 2026-12-08)
      bounds: { min: [-58, -87, -35], max: [58, 87, 88] },
    },
    limits: { minAzimuth: -1.25, maxAzimuth: 1.25, minPolar: 0.55, maxPolar: 2.4 },
    anchor: anchorFor('neuron', 'neuronCell', SOMA_ANCHOR),
    points: P,   // the points the labels and the camera use, computed from the cell (the children's anchors are Node's: ca1Inside.js)
    fitWidth: 36,
    timeline: timelineOf(P),
    };
}

// ---------- the scene, as the page built it ----------
// -> { root, parts, within, inside, objects (name -> object), lines (name -> [middle, angle, length]), placeCargo, data }
export function buildSource() {
  const data = neuronCellData(), { CELL, LAYOUT, MITO_MODELS, cargoPose } = data, cell = ca1(), axon = cell.axon;
  const root = new THREE.Group();
  const within = new THREE.Group();   // everything that only shows once the cell is cut open: lining, cut lines, organelles
  within.visible = false;
  const parts = [], objects = new Map(), lines = {};
  const name = (n, o) => (objects.set(n, o), o);
  const mk = (id, objs, extra = {}) => { parts.push({ id, objects: objs, ...extra }); };
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

  // ---- the plasma membrane: the whole neuron's own meshes, in the whole neuron's own materials ----
  const shared = makeShared();
  const cellMat = (pal, o) => { const m = cellMaterial(shared, pal, o); m.clippingPlanes = [cutPlane]; return m; };
  const somaGeo = stripStemCaps(somaGeometry(cell), cell);   // the cell body's vertices, without the domes that would close the branches off
  const somaOuter = name('soma', new THREE.Mesh(somaGeo, cellMat(PAL.soma, { alpha: 0.82 })));
  somaOuter.renderOrder = 2;
  const somaLining = name('soma-lining', new THREE.Mesh(somaGeo, cellMat(LINING, { side: THREE.BackSide, rough: 0.85 })));
  root.add(somaOuter); within.add(somaLining);
  const dg = dendriteGeometries(cell, { trim: true }), ag = axonGeometries(cell, { trim: true });
  const outerObjs = { membrane: [somaOuter, somaLining], apical: [], basal: [], axon: [] };
  const tubes = [];   // the branch geometries, for the cut line
  const picks = {};
  const tube = (geo, id, part, o = {}, spans) => {
    const outer = name(id, new THREE.Mesh(geo, cellMat(PAL[id], o))), lin = name(`${id}-lining`, new THREE.Mesh(geo, cellMat(lighter(PAL[id]), { ...o, side: THREE.BackSide, rough: 0.85 })));
    picks[id] = spans.map(({ b, i0, i1 }) => [b.id, i0, i1]);
    attachTubePick(outer, spans, shared, cutPlane);
    lin.raycast = () => {};   // the inner face is not picked separately; the outer mesh answers for the branch
    root.add(outer); within.add(lin); outerObjs[part].push(outer, lin); tubes.push(geo);
  };
  for (const [k, part] of [['apical', 'apical'], ['oblique', 'apical'], ['tuft', 'apical'], ['basal', 'basal']]) tube(dg[k], k, part, {}, spansOf(cell, [k]));
  const ax = axon, a1 = Math.round(cell.AIS.s1 / DS), a0 = Math.max(0, Math.round(11 / DS) - 2);
  tube(ag.ais, 'ais', 'axon', { minK: 1.3 }, [{ b: ax, i0: a0, i1: a1 }]);
  tube(ag.axon, 'axon', 'axon', { minK: 1.3 }, [{ b: ax, i0: a1, i1: ax.n - 1 }, ...spansOf(cell, ['collateral'])]);

  // spines: the whole neuron's own, instanced, with the same levels of detail
  const spineMat = cellMat(PAL.spines, { rough: 0.6, side: THREE.DoubleSide });
  const shapes = spineGeometries();
  const sp = spineSet(cell.spines, shapes, spineMat);
  sp.meshes.forEach((m, i) => name(`spines-${i}`, m));
  root.add(sp.group);
  // the faint nucleus the whole neuron shows through its membrane, until the cut opens and the envelope takes its place
  const nucFaint = name('nucleusFaint', new THREE.Mesh(nucleusGeometry(), cellMaterial(shared, PAL.nucleus, { rough: 0.55 })));
  root.add(nucFaint);
  root.add(layerBands());

  // the cut line: a dark line wherever a surface meets the cut plane
  let lineName = 'rim';
  const lineSet = (segList, color, px) => { const l = lineMidAngles(segList), set = makeLineSet(l, color, px); lines[lineName] = l; set.name = lineName; return set; };
  const nearSeg = segs => { const out = []; for (let i = 0; i < segs.length; i += 4) { const mx = (segs[i] + segs[i + 2]) / 2, my = (segs[i + 1] + segs[i + 3]) / 2; if (Math.abs(mx) < NEAR.x && Math.abs(my) < NEAR.y) out.push(segs[i], segs[i + 1], segs[i + 2], segs[i + 3]); } return out; };
  const rim = lineSet(nearSeg([...cutSegments(somaGeo), ...tubes.flatMap(g => cutSegments(g))]), COL.rim, 1.7);
  within.add(rim.mesh); name('rim', rim.mesh);
  mk('membrane', [...outerObjs.membrane, rim.mesh], { anchorPenalty: p => 0.07 * Math.hypot(p.x + 7.3, p.y + 3, 0), anchorMinScale: 0 });
  mk('apical', outerObjs.apical);
  mk('basal', outerObjs.basal);
  mk('axon', outerObjs.axon);
  mk('spines', sp.meshes, { anchorMinScale: 0 });

  // per-view state of the cell materials and the spines: starting in this place's default view
  const defaultCam = (() => { const c = new THREE.PerspectiveCamera(35, 1.6, 1, 1e5); c.position.set(...VIEWS.neuronCell.camera.pos); c.lookAt(...VIEWS.neuronCell.camera.target); c.updateMatrixWorld(); return c; })();
  root.add(within);
  cellView(shared, sp, spineMat, defaultCam);

  // ---- the inside: kit/cell/build.js (nucleus, ER, Golgi, mitochondria, lysosomes, filaments, cargo, crowd and grain) ----
  // buildCell asks for the cut lines of the envelope and then of the mitochondria: the first is the envelope's
  const priorN = parts.length;
  lineName = 'envRim';
  const lineSetIn = (segList, color, px) => { const set = lineSet(segList, color, px); lineName = 'mitoRim'; return set; };
  const inside = buildCell(SPEC, LAYOUT, CELL, { COL, REF: refPoints(), PINS, cutPlane, GRAIN, cargoPose, mitoModels: MITO_MODELS, lineSet: lineSetIn, nearSeg, priorParts: parts });
  within.add(inside.within);
  for (const q of inside.parts) mk(q.id, q.objects, q.extra);
  if (parts.length === priorN) throw new Error('the cell has no inside');
  // every organelle that the cut-away hides uses this place's own plane
  root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.clippingPlanes === CUT_PLANES) m.clippingPlanes = [cutPlane]; });
  within.visible = true; nucFaint.visible = false;   // the cut open (the cell is built open)

  // the names of the inside's objects, by part, in the order of its objects
  const INSIDE = {
    nucleus: ['envInner'], envelope: ['envOuter', 'envRim'], pores: ['pores'], chromatin: ['chromatin'], nucleolus: ['nucleolus'],
    ribosomes: ['ribosomes'], ser: ['ser'], golgi: ['golgiPlates', 'golgiTubes'], vesicles: ['vesicles'], mito: ['mitoOuter', 'mitoInner'],
    cristae: ['cristae', 'cristaeInner'], lyso: ['lysosomes'], mt: ['mt'], nf: ['nf'], cargo: ['cargo', 'motor'], polysomes: ['polysomes'],
  };
  for (const q of inside.parts) {
    // the rough ER: the flat sheets, one mesh per bend class, then the bridges (kit/cell/build/roughER.js)
    const names = q.id === 'rer' ? ['sheets', ...q.objects.slice(1, -1).map((_, i) => `sheetBend-${i}`), 'bridges'] : INSIDE[q.id];
    if (!names || names.length !== q.objects.length) throw new Error(`neuronCell: part ${q.id} has ${q.objects.length} objects, the bake names ${names?.length}`);
    q.objects.forEach((o, i) => name(names[i], o));
  }
  name('mitoRim', inside.rims.mitoRim.mesh);
  name('grain', inside.within.children.find(o => o.isPoints));
  return { root, parts, within, inside, objects, lines, shapes, picks, somaGeo, cutPlane, placeCargo: inside.placeCargo, data, cell, sp };
}

// ---------- the scene as buffers ----------
export const ATTRS = ['aR', 'aShade', 'aFade'];   // the membrane material's own attributes
const r = a => Math.round(a / GRAIN_STEP) * GRAIN_STEP + 0;   // (+ 0: no minus zero)
// the grain's points, rounded and sorted by place (a Z-order of their cells, so that neighbours stay together); all have one colour, so the order cannot be seen
export function sortedGrain(p) {
  const n = p.length / 3, key = new Float64Array(n);
  const spread = v => { let x = 0; for (let b = 0; b < 12; b++) x += ((v >> b) & 1) * 8 ** b; return x; };
  for (let i = 0; i < n; i++) key[i] = [0, 1, 2].reduce((s, k) => s + spread(Math.round(p[i * 3 + k] / GRAIN_STEP) + 2048) * 2 ** k, 0);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => key[a] - key[b] || a - b);
  const out = new Float32Array(n * 3);
  order.forEach((i, k) => { for (let c = 0; c < 3; c++) out[k * 3 + c] = r(p[i * 3 + c]); });
  return out;
}
// the 3 x 4 of each instance matrix (the columns' first three numbers; the last row is 0 0 0 1)
function matrices(mesh) {
  const e = mesh.instanceMatrix.array, n = mesh.count, out = new Float32Array(n * 12);
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) for (let j = 0; j < 3; j++) out[i * 12 + c * 3 + j] = e[i * 16 + c * 4 + j];
  return out;
}
const positions = mesh => { const e = mesh.instanceMatrix.array; return Float32Array.from({ length: mesh.count * 3 }, (_, i) => e[Math.floor(i / 3) * 16 + 12 + (i % 3)]); };

export function generate() {
  const src = buildSource(), { objects, data, cell } = src, { LAYOUT } = data;
  const meshes = [], arrays = [], constants = {}, spheres = {};
  const array = (name, d, itemSize) => arrays.push({ name, data: d, itemSize });
  const mesh = (name, g, { normal = true } = {}) => {
    const pieces = g.userData.pieces;   // a branch tube: the decoder sweeps it from branch.P and branch.R (levels/branchSweep.js)
    const m = pieces ? { name, branches: { line: 'branch.P', radius: 'branch.R', counts: 'branchN', pieces }, attrs: [] } : { name, position: g.attributes.position.array };
    if (!pieces) {
      if (normal && g.attributes.normal) m.normal = g.attributes.normal.array;
      if (g.attributes.color) m.color = g.attributes.color.array;
      if (g.index) m.index = g.index.array;
    }
    meshes.push(m);
    // a bounding sphere the generator set by hand (the labels hang on it) is kept; one three would compute is computed again
    if (g.boundingSphere) {
      const s = new THREE.Sphere().copy(g.boundingSphere), c = g.clone(); c.computeBoundingSphere();
      if (s.center.distanceTo(c.boundingSphere.center) > 1e-4 || Math.abs(s.radius - c.boundingSphere.radius) > 1e-4) spheres[name] = [...s.center.toArray(), s.radius];
    }
    if (g.attributes.aR) {
      constants[name] = {};
      for (const a of ATTRS) {
        const d = g.attributes[a].array;
        if (d.every(v => v === d[0])) constants[name][a] = d[0];
        else if (pieces) m.attrs.push(a);   // the decoder makes it with the tube
        else array(`${name}.${a}`, d, 1);
      }
    }
  };
  const at = name => objects.get(name);

  // the outside (the parent's surfaces, trimmed at the cell body), the faint nucleus and the spine shapes
  mesh('soma', src.somaGeo);
  for (const id of ['apical', 'oblique', 'tuft', 'basal', 'ais', 'axon']) mesh(id, at(id).geometry);
  mesh('nucleusFaint', at('nucleusFaint').geometry);
  for (const k of [0, 1, 2]) mesh(`spine-high-${k}`, src.shapes.high[k]);
  for (const k of [0, 1, 2]) mesh(`spine-mid-${k}`, src.shapes.mid[k]);
  mesh('spine-low', src.shapes.low);
  const S = cell.spines;
  meshes.push({ name: 'spines', position: S.pos, normal: S.dir });
  array('spines.scale', S.scale, 1);
  array('spines.kind', Float32Array.from(S.kind), 1);
  const total = cell.branches.reduce((n, b) => n + b.n, 0), P = new Float32Array(total * 3), R = new Float32Array(total);
  let off = 0;
  for (const b of cell.branches) { P.set(b.P.subarray(0, b.n * 3), off * 3); R.set(b.R.subarray(0, b.n), off); off += b.n; }
  arrays.push({ name: 'branch.P', data: P, itemSize: 3, grid: LINE_GRID });
  array('branch.R', R, 1);

  // the inside: meshes of the shapes drawn once, and of the small shapes drawn many times
  const sheetBends = [...objects.keys()].filter(n => n.startsWith('sheetBend-'));
  for (const n of ['envOuter', 'envInner', 'nucleolus', 'bridges', 'mitoOuter', 'mitoInner', 'cristae']) mesh(n, at(n).geometry);
  const SHAPES = ['pores', 'chromatin', 'sheets', ...sheetBends, 'ribosomes', 'ser', 'golgiPlates', 'golgiTubes', 'vesicles', 'lysosomes', 'mt', 'nf', 'cargo', 'motor', 'polysomes'];
  for (const n of SHAPES) mesh(`${n}.shape`, at(n).geometry);
  // where the copies are: matrices, or position (and size) where that is all there is
  for (const n of ['pores', 'chromatin', 'sheets', ...sheetBends, 'ser', 'golgiPlates', 'golgiTubes', 'lysosomes']) array(`${n}.m`, matrices(at(n)), 12);
  for (const n of ['ribosomes', 'polysomes']) array(`${n}.p`, positions(at(n)), 3);
  const ves = at('vesicles'), vp = positions(ves), e = ves.instanceMatrix.array;
  array('vesicles.ps', Float32Array.from({ length: ves.count * 4 }, (_, i) => (i % 4 < 3 ? vp[Math.floor(i / 4) * 3 + (i % 4)] : e[Math.floor(i / 4) * 16])), 4);
  for (const n of ['chromatin', 'vesicles']) array(`${n}.color`, Float32Array.from(at(n).instanceColor.array.subarray(0, at(n).count * 3)), 3);
  // the filaments as the points of their lines, and the cut lines as segments
  const pointsOf = list => Float32Array.from(list.flatMap(f => f.pts.flat()));
  array('mt.P', pointsOf(LAYOUT.mts), 3); array('nf.P', pointsOf(LAYOUT.nfs), 3);
  for (const n of ['rim', 'envRim', 'mitoRim']) array(`${n}.seg`, Float32Array.from(src.lines[n]), 4);
  array('grain.p', sortedGrain(at('grain').geometry.attributes.position.array), 3);

  const points = cellPoints();
  const parts = src.parts.map(p => ({ id: p.id, objects: p.objects.map(o => { const n = [...objects].find(([, v]) => v === o)?.[0]; if (!n) throw new Error(`neuronCell: part ${p.id} has an object without a name`); return n; }) }));
  const extra = {
    constants, spheres, picks: src.picks, branchN: cell.branches.map(b => b.n),
    // the cargo's records are kept as they are (whole numbers of cycles: the loop has no seam only then), and each filament's number of points
    cargo: LAYOUT.cargo, mt: LAYOUT.mts.map(f => f.pts.length), nf: LAYOUT.nfs.map(f => f.pts.length),
    anchorMinScale: Object.fromEntries(src.parts.filter(p => p.anchorMinScale !== undefined).map(p => [p.id, p.anchorMinScale])),
    sheetBends: sheetBends.length, nucleolusAt: at('nucleolus').position.toArray(),
  };
  return { place: placeDescriptor(points), meshes, textures: [], arrays, parts, extra };
}
