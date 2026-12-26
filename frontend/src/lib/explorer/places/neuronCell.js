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
import * as THREE from 'three';
import { register, get as getPlace } from '../registry.js';
import { CUT_PLANES } from '../kit/materials.js';
import { cutSegments } from '../kit/sdf.js';
import { NUC } from '../kit/nucleus.js';
import { ca1, DS } from '../kit/pyramidal.js';
import {
  makeShared, cellMaterial, somaGeometry, stripStemCaps, dendriteGeometries, axonGeometries, nucleusGeometry,
  buildSpines, attachTubePick, spansOf, layerBands, cellView, setLookOn, PAL, LOOKS,
} from '../kit/neuronMesh.js';
import PINS from '../pins/neuronCell.json';
import POINTS from './neuronCell.points.json';   // the numbers registration needs, made by computePoints() (places/points.test.js)
import { VIEWS, anchorFor } from './layout.js';
import { AMB_SPEED } from '../timeline.js';
import { levelPoint } from '../levels/index.js';
import { CA1_SOMA as SPEC } from '../kit/cells/ca1Soma.js';
import { neuronCellData } from '../kit/cells/ca1Inside.js';
import { COL, LINING, GRAIN, hex, mix, lighter } from '../kit/cells/ca1Colors.js';
import { makeLineSet, lineMidAngles, REF_SPOTS } from '../kit/cells/ca1Materials.js';
import { DURATION } from '../kit/cells/ca1Cargo.js';
import { buildCell } from '../kit/cell/build.js';

const MARKED = POINTS.marked;
const SPINE_AT = MARKED.at;   // the head of the marked spine, where the "membrane patch you saw" label points
const MITO_HOT = POINTS.mitoHot;
const { mitoLabel: MITO_LABEL, cargoHot: CARGO_HOT, labelAt: LABEL_AT } = POINTS;
const REF = { ...REF_SPOTS, mito: MITO_HOT, crista: MITO_HOT };

const NEAR = SPEC.shape.near;   // organelles, the cut line and the inner lining are limited to this box around the cell body (µm)

// ---------- text ----------
const ALBERTS = (chapter) => ({ cite: 'Alberts et al., Molecular Biology of the Cell, 6th ed., Garland Science, 2014', note: chapter });
const SPRUSTON = { cite: 'Spruston, Nature Reviews Neuroscience 2008;9:206-221', note: 'Pyramidal neurons: dendritic structure and synaptic integration' };
const ISHIZUKA = { cite: 'Ishizuka, Cowan & Amaral, Journal of Comparative Neurology 1995;362:17-45', note: 'A quantitative analysis of the dendritic organization of pyramidal cells in the rat hippocampus' };
const PALAY = { cite: 'Palay & Palade, Journal of Biophysical and Biochemical Cytology 1955;1:69-88', note: 'The fine structure of neurons' };
const KOLE = { cite: 'Kole & Stuart, Neuron 2012;73:235-247', note: 'Signal processing in the axon initial segment' };
const BECK = { cite: 'Beck & Hurt, Nature Reviews Molecular Cell Biology 2017;18:73-89', note: 'The nuclear pore complex: understanding its function through structural insight' };
const HANUS = { cite: 'Hanus & Ehlers, Traffic 2008;9:1437-1445', note: 'Secretory outposts for the local processing of membrane cargo in neuronal dendrites' };
const FARQ = { cite: 'Farquhar & Palade, Trends in Cell Biology 1998;8:2-10', note: 'The Golgi apparatus: 100 years of progress and controversy' };
const ATTWELL = { cite: 'Attwell & Laughlin, Journal of Cerebral Blood Flow and Metabolism 2001;21:1133-1145', note: 'An energy budget for signaling in the grey matter of the brain' };
const PALADE52 = { cite: 'Palade, Anatomical Record 1952;114:427-451', note: 'The fine structure of mitochondria' };
const PERKINS = { cite: 'Perkins et al., Journal of Structural Biology 1997;119:260-272', note: 'Electron tomography of neuronal mitochondria: three-dimensional structure and organization of cristae and membrane contacts' };
const FREY = { cite: 'Frey & Mannella, Trends in Biochemical Sciences 2000;25:319-324', note: 'The internal structure of mitochondria' };
const COGLIATI = { cite: 'Cogliati et al., Cell 2013;155:160-171', note: 'Mitochondrial cristae shape determines respiratory chain supercomplexes assembly and respiratory efficiency' };
const KAPITEIN = { cite: 'Kapitein & Hoogenraad, Neuron 2015;87:492-506', note: 'Building the neuronal microtubule cytoskeleton' };
const BAAS = { cite: 'Baas et al., PNAS 1988;85:8335-8339', note: 'Polarity orientation of microtubules in hippocampal neurons: uniformity in the axon and nonuniformity in the dendrite' };
const HIROKAWA = { cite: 'Hirokawa, Niwa & Tanaka, Neuron 2010;68:610-638', note: 'Molecular motors in neurons: transport mechanisms and roles in brain function, development, and disease' };
const VALE = { cite: 'Vale, Reese & Sheetz, Cell 1985;42:39-50', note: 'Identification of a novel force-generating protein, kinesin, involved in microtubule-based motility' };
const YUAN = { cite: 'Yuan et al., Cold Spring Harbor Perspectives in Biology 2017;9:a018309', note: 'Neurofilaments and neurofilament proteins in health and disease' };
const FERGUSON = { cite: 'Ferguson, Current Opinion in Neurobiology 2018;51:45-51', note: 'Axonal transport and maturation of lysosomes' };
const BERRIDGE = { cite: 'Berridge, Cell Calcium 2002;32:235-249', note: 'The endoplasmic reticulum: a multifunctional signaling organelle' };
const FULTON = { cite: 'Fulton, Cell 1982;30:345-347', note: 'How crowded is the cytoplasm?' };
const ELLIS = { cite: 'Ellis, Trends in Biochemical Sciences 2001;26:597-604', note: 'Macromolecular crowding: obvious but underappreciated' };
const MILO = { cite: 'Milo, BioEssays 2013;35:1050-1055', note: 'What is the total number of protein molecules per cell volume? A call to rethink some published values' };
const FRIEDMAN = { cite: 'Friedman & Voeltz, Trends in Cell Biology 2011;21:709-717', note: 'The ER in 3D: a multifunctional dynamic membrane network' };
const BOURNE = { cite: 'Bourne & Harris, Annual Review of Neuroscience 2008;31:47-67', note: 'Balancing structure and function at hippocampal dendritic spines' };

const TXT = {
  membrane: ['The plasma membrane (cell membrane) is one continuous surface that wraps the whole cell: the cell body, every dendrite and the axon. It is a lipid bilayer only 5 nm thick, far thinner than a pixel at this scale, so the cut edge is drawn as a dark line (1 to 2 pixels wide, never thinner than the real 5 nm). The paler pink surface is its inner face, seen because the front half of the cell has been cut away.'],
  apical: ['The apical dendrite leaves the top of the cell body and carries on, thinning, for about 300 µm to its tuft, with oblique branches off its sides (the whole cell is drawn, as in "A whole neuron"). It is the same membrane and the same cytoplasm as the cell body, and it carries most of the cell\'s spines.'],
  basal: ['Basal dendrites leave the base of the cell body (this cell has six, each branching several times and reaching well over 100 µm; all are drawn, as in "A whole neuron", and those leaving towards you are cut away with the front half). Like the apical dendrite they are lined with the same membrane and filled with the same cytoplasm.'],
  axon: ['The axon leaves the base of the cell body. The cone where the cell body narrows into it is the axon hillock, and its first stretch, about 1 µm wide, is the axon initial segment, where the cell\'s action potentials start. It is much thinner than the dendrites and runs on beyond the bottom of the view.'],
  spines: ['Dendritic spines are small protrusions of the dendrite membrane, each receiving an excitatory synapse. They are the same spines as in "A whole neuron", drawn at true size (about 1 µm long, heads about 0.5 µm wide), and they start well away from the cell body, as they do in life. The marked one stands for the spine whose membrane you saw in "Cell membrane".'],
  nucleus: ['The nucleus is about 10 µm across, the largest structure in the cell, and holds its DNA. Cut open here, you look into its far half; the DNA is read in the nucleus to make RNA copies, which leave through the pores.'],
  envelope: ['The nuclear envelope is a double membrane: two lipid bilayers about 30 nm apart, drawn as two lines at the cut edge (wider than the real 5 nm bilayers so they show). The outer one is continuous with the endoplasmic reticulum.'],
  pores: ['Nuclear pores are channels through both layers of the envelope, each about 120 nm wide, at about ten per µm² of envelope (a nucleus has thousands). They are the only route for large molecules: messenger RNA leaves through them, and proteins that work on DNA come in.'],
  chromatin: ['Chromatin is DNA wound round proteins. The darker regions (heterochromatin) are tightly packed and mostly switched off; the paler regions (euchromatin) are open and being read. The arrangement drawn is representative, not a map of a real nucleus.'],
  nucleolus: ['The nucleolus is a dense body inside the nucleus, here about 2 µm across, where the RNA and proteins of ribosomes are made and put together. Neurons typically have one large, easily seen nucleolus.'],
  rer: ['Rough endoplasmic reticulum (rough ER) is a stack of flat, membrane-bound cisternae, about 80 nm thick with their membranes, whose outer face is studded with ribosomes. It makes proteins that go into membranes or out of the cell; in neurons its stacks stain dark blue and are called Nissl substance. The outer nuclear membrane is itself part of the ER, so the stacks nearest the nucleus open into the space between the two nuclear membranes through flared necks.'],
  ribosomes: ['Ribosomes are the machines that build proteins, about 25 to 30 nm across, drawn here at true size. Those on the rough ER thread the new protein into the ER as they make it; ribosomes floating free make proteins that stay in the cytoplasm. The ones drawn are a representative sample.'],
  polysomes: ['Free ribosomes float in the cytoplasm, many strung along one messenger RNA like beads on a thread (a polysome: 4 to 12 ribosomes about 35 nm apart), and make the proteins that stay in the cell. Far more are packed in a real cell body: those drawn are a sample, fewer than in life, and the faint grain behind them stands for the crowd of small proteins (3 to 8 nm, far too small to see), not individual molecules at their true positions.'],
  ser: ['Smooth ER is a network of branching tubes, about 50 to 100 nm across, with no ribosomes. It is continuous with the rough ER, makes lipids and stores calcium, and in neurons it runs far out into the dendrites and axon.'],
  golgi: ['The Golgi apparatus is a stack of flat, curved, membrane-bound cisternae beside the ER, each perforated with holes and breaking into short tubules at its rim. Proteins arrive at the face towards the nucleus, are trimmed and tagged with sugars as they pass through, and leave the far face in vesicles sorted by destination. Neurons also have small Golgi "outposts" out in the dendrites.'],
  vesicles: ['Vesicles are small membrane-bound compartments, here 50 to 90 nm across, that carry proteins and lipids from one compartment to the next. Those budding from the ER and the Golgi carry the receptors and channels that will end up in the cell membrane.'],
  mito: ['Mitochondria are about 0.5 µm wide and 1 to 2 µm long, with a smooth outer membrane and a folded inner one. They make most of the cell\'s ATP, the molecule that powers almost everything it does; a neuron spends much of its energy on pumps that restore the electrical charge across its membrane after each signal.'],
  cristae: ['Cristae are the folds of the mitochondrion\'s inner membrane, drawn as thin, gently wavy double-membrane sheets less than 0.1 µm apart (about 85 nm here), each joined to the rest of the inner membrane by a few narrow necks (crista junctions). They hold the proteins that turn the energy of food into ATP, so more folds mean more room for them. Their number, spacing and outlines are a representative sample: the exact figures are drawn without a source.'],
  lyso: ['Lysosomes are membrane-bound compartments of acid and digestive enzymes, about 0.1 to 1 µm across, that break down worn-out proteins and organelles. Their enzymes work only in acid, so a leak into the neutral cytoplasm does little harm. Neurons also send them along dendrites and the axon.'],
  mt: ['Microtubules are hollow tubes of the protein tubulin, 25 nm wide. They run along the dendrites and the axon like roads and are the tracks for molecular motors; in the axon they all point one way, in dendrites both ways. A few dozen are drawn; a real branch holds many more.'],
  nf: ['Neurofilaments are protein filaments, about 10 nm wide, that give the branches strength and help set their width. They are especially numerous in large axons. A representative few are drawn.'],
  cargo: ['A vesicle on the move: a motor protein (kinesin, drawn as a thin stalk with two feet) walks along a microtubule carrying it at about 1 µm/s. Here each one moves back and forth along its track; real cargo goes one way for seconds at a time, and dynein motors carry other cargo the other way.'],
};
const SRC = {
  membrane: [ALBERTS('chapter 10, Membrane structure'), SPRUSTON],
  apical: [SPRUSTON, ISHIZUKA], basal: [SPRUSTON, ISHIZUKA], axon: [KOLE], spines: [BOURNE],
  nucleus: [ALBERTS('chapter 4, DNA, chromosomes and genomes; chapter 12'), PALAY], envelope: [ALBERTS('chapter 12, the nuclear envelope')], pores: [BECK, ALBERTS('chapter 12, Transport into and out of the nucleus')],
  chromatin: [ALBERTS('chapter 4, Chromosomal DNA and its packaging')], nucleolus: [ALBERTS('chapter 6, The nucleolus')],
  rer: [PALAY, ALBERTS('chapter 12, The endoplasmic reticulum'), FRIEDMAN], ribosomes: [ALBERTS('chapter 6, From RNA to protein')],
  ser: [BERRIDGE, ALBERTS('chapter 12, The endoplasmic reticulum')], golgi: [FARQ, HANUS], vesicles: [ALBERTS('chapter 13, Intracellular membrane traffic'), HANUS],
  mito: [ATTWELL, ALBERTS('chapter 14, Energy conversion: mitochondria'), PALADE52, PERKINS], cristae: [PERKINS, FREY, PALADE52, COGLIATI], lyso: [FERGUSON, ALBERTS('chapter 13')],
  polysomes: [ALBERTS('chapter 6, From RNA to protein'), FULTON, ELLIS, MILO],
  mt: [KAPITEIN, BAAS], nf: [YUAN], cargo: [HIROKAWA, VALE],
};

// ---------- the timeline ----------
const spot = (at, dist) => ({ at, r: dist / 9.2 });   // framing radius for a camera distance (the engine frames about 9.2 radii away)
export const neuronCellTimeline = {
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


// ---------- build ----------
// the cut: a plane that keeps z <= CUT0 (nothing is cut) and then sweeps to z = 0 as the reader arrives
const CUT0 = 30, CUT_DELAY = 0.25, CUT_TIME = 2.2, ORGANELLES_BELOW = 5.5;
const clamp01 = x => Math.min(1, Math.max(0, x));

function build() {
  const { CELL, LAYOUT, MITO_MODELS, cargoPose } = neuronCellData(), cell = ca1(), axon = cell.axon;
  const root = new THREE.Group();
  const within = new THREE.Group();   // everything that only shows once the cell is cut open: lining, cut lines, organelles
  within.visible = false;
  const parts = [];
  const mk = (id, name, objects, extra = {}) => { parts.push({ id, name, text: TXT[id][0], objects, sources: SRC[id] || [], ...extra }); };

  // ---- the cut plane (owned by this place) ----
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

  // ---- the plasma membrane: the whole neuron's own meshes, in the whole neuron's own materials ----
  const shared = makeShared();
  const cellMats = [];   // the membrane materials (they follow the look)
  const cellMat = (pal, o) => { const m = cellMaterial(shared, pal, o); m.clippingPlanes = [cutPlane]; cellMats.push(m); return m; };
  const somaGeo = stripStemCaps(somaGeometry(cell), cell);   // the cell body's vertices, without the domes that would close the branches off
  const somaOuter = new THREE.Mesh(somaGeo, cellMat(PAL.soma, { alpha: 0.82 }));
  somaOuter.renderOrder = 2;
  const somaLining = new THREE.Mesh(somaGeo, cellMat(LINING, { side: THREE.BackSide, rough: 0.85 }));
  root.add(somaOuter); within.add(somaLining);
  const dg = dendriteGeometries(cell, { trim: true }), ag = axonGeometries(cell, { trim: true });
  const outerObjs = { membrane: [somaOuter, somaLining], apical: [], basal: [], axon: [] };
  const tubes = [];   // [geometry]: the branch geometries, for the cut line
  const tube = (geo, id, part, o = {}, picks = null) => {
    const outer = new THREE.Mesh(geo, cellMat(PAL[id], o)), lin = new THREE.Mesh(geo, cellMat(lighter(PAL[id]), { ...o, side: THREE.BackSide, rough: 0.85 }));
    if (picks) attachTubePick(outer, picks, shared, cutPlane);
    lin.raycast = () => {};   // the inner face is not picked separately; the outer mesh answers for the branch
    root.add(outer); within.add(lin); outerObjs[part].push(outer, lin); tubes.push(geo);
    return outer;
  };
  for (const [k, part] of [['apical', 'apical'], ['oblique', 'apical'], ['tuft', 'apical'], ['basal', 'basal']]) tube(dg[k], k, part, {}, spansOf(cell, [k]));
  const ax = axon, a1 = Math.round(cell.AIS.s1 / DS), a0 = Math.max(0, Math.round(11 / DS) - 2);
  tube(ag.ais, 'ais', 'axon', { minK: 1.3 }, [{ b: ax, i0: a0, i1: a1 }]);
  tube(ag.axon, 'axon', 'axon', { minK: 1.3 }, [{ b: ax, i0: a1, i1: ax.n - 1 }, ...spansOf(cell, ['collateral'])]);

  // spines: the whole neuron's own, instanced, with the same levels of detail
  const spineMat = cellMat(PAL.spines, { rough: 0.6, side: THREE.DoubleSide });
  const sp = buildSpines(cell, spineMat);
  root.add(sp.group);
  // the faint nucleus the whole neuron shows through its membrane, until the cut opens and the envelope takes its place
  const nucMat = cellMaterial(shared, PAL.nucleus, { rough: 0.55 }); cellMats.push(nucMat);
  const nucFaint = new THREE.Mesh(nucleusGeometry(), nucMat);
  root.add(nucFaint);
  // the layers of the hippocampus behind the cell (the same backdrop as in the whole neuron)
  const bands = layerBands();
  root.add(bands);

  // the cut line: a dark line wherever a surface meets the cut plane. Its width follows the zoom (about 1.7 pixels, never thinner
  // than the real 5 nm bilayer), because the true bilayer is far less than a pixel at most zooms.
  const lineSet = (segList, color, px) => makeLineSet(lineMidAngles(segList), color, px);
  const nearSeg = segs => { const out = []; for (let i = 0; i < segs.length; i += 4) { const mx = (segs[i] + segs[i + 2]) / 2, my = (segs[i + 1] + segs[i + 3]) / 2; if (Math.abs(mx) < NEAR.x && Math.abs(my) < NEAR.y) out.push(segs[i], segs[i + 1], segs[i + 2], segs[i + 3]); } return out; };
  const rim = lineSet(nearSeg([...cutSegments(somaGeo), ...tubes.flatMap(g => cutSegments(g))]), COL.rim, 1.7);
  within.add(rim.mesh);
  // `part.anchorPenalty` steers a label's ring to a chosen region of the line
  mk('membrane', 'Plasma membrane', [...outerObjs.membrane, rim.mesh], {
    anchorPenalty: p => 0.07 * Math.hypot(p.x + 7.3, p.y + 3, 0), anchorMinScale: 0,
  });
  mk('apical', 'Apical dendrite', outerObjs.apical);
  mk('basal', 'Basal dendrites', outerObjs.basal);
  mk('axon', 'Axon hillock and initial segment', outerObjs.axon);
  mk('spines', 'Dendritic spines', sp.meshes, { anchorMinScale: 0 });

  // per-view state of the cell materials and the spines: as in the whole neuron, starting in this place's default view
  const defaultCam = (() => { const c = new THREE.PerspectiveCamera(35, 1.6, 1, 1e5); c.position.set(...VIEWS.neuronCell.camera.pos); c.lookAt(...VIEWS.neuronCell.camera.target); c.updateMatrixWorld(); return c; })();
  root.add(within);
  cellView(shared, sp, spineMat, defaultCam);

  // ---- the inside: kit/cell/build.js (nucleus, ER, Golgi, mitochondria, lysosomes, filaments, cargo, crowd and grain) ----
  // The place adds the words (text and sources) to each part; `placed` is the parts so far (the crowd keeps clear of label targets on them).
  const inside = buildCell(SPEC, LAYOUT, CELL, { COL, REF, PINS, cutPlane, GRAIN, cargoPose, mitoModels: MITO_MODELS, lineSet, nearSeg, priorParts: parts });
  within.add(inside.within);
  for (const q of inside.parts) mk(q.id, q.name, q.objects, q.extra);
  const { envRim, mitoRim } = inside.rims, { placeCargo } = inside;

  // every organelle that the cut-away hides uses this place's own plane (the shared one would cut at z = 0 from the start)
  root.traverse(o => { for (const m of o.material ? [].concat(o.material) : []) if (m.clippingPlanes === CUT_PLANES) m.clippingPlanes = [cutPlane]; });

  // ---- the opening of the cut, and the per-frame work ----
  // The cell is built open (so everything that asks for it sees the finished picture). Zooming in from the whole neuron calls
  // `arrive()` while the transition starts: the plane goes out in front of the cell, nothing is cut and nothing inside is drawn, so
  // the cross-fade shows the whole neuron's own cell; once the place is entered the plane sweeps across and the inside shows.
  const place = getPlace('neuronCell');
  let look = 'realistic';
  let cutC = 0, moving = false, born = -1, wall = 0, lastClock = -1;
  function setCut(c) {
    cutC = c; cutPlane.constant = c;
    const on = c < ORGANELLES_BELOW;
    within.visible = on; nucFaint.visible = !on && look === 'realistic';
  }
  // looks: as in the whole neuron, the membrane surfaces (outer meshes, inner face, spines) take the stain palette; the organelles keep their colours
  function setLook(id) {
    if (!LOOKS[id]) return;
    look = id;
    const L = LOOKS[id];
    for (const m of cellMats) setLookOn(m, id);
    shared.uMot.value = L.mot; shared.uRim.value = L.rim; shared.uRimColor.value.set(L.rimColor); shared.uFogC.value.set(L.fog);
    sp.pmat.color.set(L.points);
    bands.visible = id === 'realistic';
    rim.mesh.material.color.set(id === 'stained' ? L.rimColor : COL.rim);
    nucFaint.visible = !within.visible && id === 'realistic';
    const scene = root.parent;
    if (scene) {
      if (!scene.userData.bg0) scene.userData.bg0 = { bg: scene.background };
      scene.background = L.bg === null ? scene.userData.bg0.bg : new THREE.Color(L.bg);
    }
  }
  setCut(0);
  function arrive() {
    setCut(CUT0); moving = true; born = -1; lastClock = -1;
    cellView(shared, sp, spineMat, defaultCam);
    if (place) place.animated = true;
  }
  const fwd = new THREE.Vector3();
  const self = {
    root, parts, setLayer() {}, cutPlane, arrive, setLook, getLook: () => look,
    get cut() { return cutC; },
    // explore mode: the cargo vesicles keep moving on the free-running clock (a smooth loop of the timeline's length)
    ambient(clock, dt, camera) { self.update((clock * AMB_SPEED) % DURATION, dt, null, camera); },
    update(t, dt, state, camera) {
      { const scene = root.parent; if (scene && look !== 'realistic' && !(scene.background && scene.background.isColor)) setLook(look); }
      if (moving) {
        // follows the real clock (not the frame time), so it takes the same time on a slow screen
        const clock = typeof performance !== 'undefined' ? performance.now() / 1000 : wall;
        const d = lastClock < 0 ? 0 : Math.min(0.5, Math.max(0, clock - lastClock));
        lastClock = clock; wall += d;
        if (born < 0) born = wall;
        const p = clamp01((wall - born - CUT_DELAY) / CUT_TIME);
        if (p >= 1) { setCut(0); moving = false; } else setCut(CUT0 * Math.pow(1 - p, 3));
      }
      if (place) place.animated = moving;
      placeCargo(t || 0);
      if (camera && camera.getWorldDirection) {
        cellView(shared, sp, spineMat, camera);
        // the cut lines keep a constant width on screen, and grow in as the plane reaches z = 0
        camera.getWorldDirection(fwd);
        const d = fwd.z < -0.05 ? -camera.position.z / fwd.z : camera.position.length();
        const unitPerPx = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 800, k = clamp01(1 - cutC / 0.5);
        rim.fit(unitPerPx * Math.max(k, 0.01)); envRim.fit(unitPerPx * Math.max(k, 0.01)); mitoRim.fit(unitPerPx * Math.max(k, 0.01));
        rim.mesh.visible = envRim.mesh.visible = mitoRim.mesh.visible = k > 0.02;
      }
    },
  };
  return self;
}

register({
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
  anchor: anchorFor('neuron', 'neuronCell', levelPoint('neuron', 'somaAnchor')),
  fitWidth: 36,
  build,
  timeline: neuronCellTimeline,
});
