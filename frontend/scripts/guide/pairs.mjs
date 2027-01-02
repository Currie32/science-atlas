// One row a pair (step guide-1): our molecule and the public structure it is measured against. Numbers here come with their source; no
// coordinate, outline or picture of a structure is ever written into the repo (docs/CHECKS.md, "Real structures as a guide").
//
// A row: entry (PDB id) and `title` (the entry's title must match, so a mistyped id fails), `paper` (the entry's own), `assembly` and `chains`
// (label_asym_id -> copy number), `domains` (name, colour, and which atoms: `chains` or `ranges` of the entry's own residue numbers, each with
// the paper or record that says so), `helices` (named ranges: the file's _struct_conf helix that shares most residues with each is measured),
// `stand` (how it is stood up), `pore` (heights to look for one), `turn` ('fit', or 'fixed' when the standing settles it) and `ours()`.
import { ampaPartNm, HINGE, LINKER_FROM, M3_TOP } from '../../src/lib/explorer/kit/ampaParts.js';
import { nucleosome, TAIL_R } from '../../src/lib/explorer/kit/nucleosome.js';
import { moleculeNm } from '../../src/lib/explorer/kit/proteins.js';
import { surfacePoints, tubePoints } from './sample.mjs';
import { helixFromTrace, helixFromSurface } from './measure.mjs';

// how far the level's resting clamshell is open (rad): levels/ampa/runtime.js THETA (guide.test.js holds the two together)
export const AMPA_REST_OPEN = 0.35;
const H = Math.SQRT1_2;

// ---------- AMPA receptor ----------
// our parts as the level draws them at rest (no glutamate): the lower lobes swung open, the gate shut, the S2-M3 strands slack; no TARP
// (3KG2 has no auxiliary protein). Subunits: 0 = A (+x), 1 = B, 2 and 3 the same two turned 180 degrees (the back dimer).
function ampaOurs() {
  const front = [];   // { x, y, z, r, d, c, part, s }: s = the coordinate across the subunit's own diagonal (tells M1 from M4)
  const push = (pts, d, part, sub) => {
    for (const p of pts) {
      const c = sub ?? (p.x >= 0 ? 0 : 1), lx = c ? -p.x : p.x;
      front.push({ ...p, d, part, c, s: (p.z - lx) * H });
    }
  };
  const part = name => surfacePoints(ampaPartNm(name, 'hi'));
  push(part('atd'), 'ATD', 'atd');
  for (const name of ['tmd', 'm2']) push(part(name), 'TMD', name);
  push(part('ctail'), 'C-term', 'ctail');
  for (const [sub, c, f] of [['A', 0, 1], ['B', 1, -1]]) {
    const angle = -f * AMPA_REST_OPEN, hx = f * HINGE[0], hy = HINGE[1], cos = Math.cos(angle), sin = Math.sin(angle);
    const open = (x, y) => [hx + cos * (x - hx) - sin * (y - hy), hy + sin * (x - hx) + cos * (y - hy)];
    push(part(`d1${sub}`), 'LBD', 'd1', c);
    push(part(`d2${sub}`).map(p => { const [x, y] = open(p.x, p.y); return { ...p, x, y }; }), 'LBD', 'd2', c);
    push(part(`m3${sub}`), 'TMD', 'm3', c);
    // the strand from the lower lobe to the top of M3, as the runtime draws it with the gate shut (a slack quadratic curve)
    const from = [...open(f * LINKER_FROM[0], LINKER_FROM[1]), LINKER_FROM[2]], to = [f * M3_TOP[0], M3_TOP[1], M3_TOP[2]], sag = 0.61;
    const ctrl = [0, 1, 2].map(k => (from[k] + to[k]) / 2 + [f * 0.9, -0.5, 0.9][k] * sag);
    push(tubePoints(u => [0, 1, 2].map(k => (1 - u) ** 2 * from[k] + 2 * (1 - u) * u * ctrl[k] + u * u * to[k]), 0.24), 'S2-M3', 'linker', c);
  }
  const points = [...front, ...front.map(p => ({ ...p, x: -p.x, z: -p.z, c: p.c + 2 }))];
  const helices = [];
  for (let c = 0; c < 4; c++) {
    const mine = points.filter(p => p.c === c);
    for (const [name, pick] of [['M1', p => p.part === 'tmd' && p.s < 0], ['M3', p => p.part === 'm3'], ['M4', p => p.part === 'tmd' && p.s > 0]]) {
      helices.push({ name, copy: c, ...helixFromSurface(mine.filter(pick)) });
    }
  }
  return { points, helices };
}

// ---------- nucleosome ----------
// our core particle: 147 base pairs and no linker (as the crystal's), every heavy atom of the DNA, the octamer's and the tails' beads and the
// arginines. No linker histone and no marks: the entry has neither.
function nucleosomeOurs() {
  const model = nucleosome({ nEntry: 0, nExit: 0 });
  const points = model.dna.atoms().atoms.map(a => ({
    x: a.p[0], y: a.p[1], z: a.p[2], r: a.r, d: 'DNA', c: 0, name: a.name,
    strand: a.strand, aseq: (a.strand ? -1 : 1) * (a.pair - model.index.dyad),   // numbered as the crystal's two strands (0 at the dyad)
    mark: a.pair === model.index.dyad ? 'dyad' : a.strand === 0 && a.pair < 14 ? 'entry' : null,
  }));
  const oct = model.octamer(), bead = (b, d, c, r) => points.push({ x: b.p[0], y: b.p[1], z: b.p[2], r, d, c });
  for (const b of oct.beads) bead(b, b.h, b.copy, b.r);
  for (const t of model.tails()) for (const b of t.beads) bead(b, 'tails', t.copy, TAIL_R);
  const arginines = model.arginines();
  // each arginine goes to the nearest histone's domain
  for (const a of arginines) for (const b of a.beads) {
    const near = oct.beads.reduce((m, o) => { const q = Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1], o.p[2] - b.p[2]); return q < m.q ? { q, o } : m; }, { q: Infinity }).o;
    bead(b, near.h, near.copy, b.r);
  }
  const helices = [];
  for (const [h, names] of Object.entries(NUC_HELICES)) for (const name of names) for (const copy of [0, 1]) {
    const beads = oct.beads.filter(b => b.h === h && b.copy === copy && b.helix === name.slice(name.indexOf(' ') + 1));
    helices.push({ name: `${h} ${name.slice(name.indexOf(' ') + 1)}`, copy, range: [beads[0].res, beads[beads.length - 1].res], points: beads.map(b => ({ x: b.p[0], y: b.p[1], z: b.p[2] })) });
  }
  return { points, helices };   // helices still in the natural frame: measured after standing (their `points` are stood with the rest)
}
const NUC_HELICES = { H3: ['H3 aN', 'H3 a1', 'H3 a2', 'H3 a3'], H4: ['H4 a1', 'H4 a2', 'H4 a3'], H2A: ['H2A a1', 'H2A a2', 'H2A a3'], H2B: ['H2B a1', 'H2B a2', 'H2B a3'] };
export const traceHelix = points => helixFromTrace(points);

// ---------- voltage-gated potassium channel ----------
// ours is one merged blob, so its domains are cut by place: the T1 ring below the membrane, the voltage sensors outside 3 nm from the axis,
// the rest (pore domains, cap) the pore module
function kvOurs() {
  const points = surfacePoints(moleculeNm('kv', 'hi')).map(p => ({
    ...p, d: p.y < -2.9 ? 'T1' : Math.hypot(p.x, p.z) > 3 && p.y <= 3 ? 'VSD' : 'pore',
    c: (p.x >= 0 ? 0 : 1) + (p.z >= 0 ? 0 : 2),
  }));
  return { points, helices: [] };
}

const JIN = 'Jin et al. 2009, EMBO J, doi 10.1038/emboj.2009.140 (the GluA2 ATD of PDB 3H5V: UniProt P19491 residues to 404)';
const ARMSTRONG = 'Armstrong and Gouaux 2000, Neuron, doi 10.1016/S0896-6273(00)00094-5 (the S1S2 core of PDB 1FTJ: UniProt P19491 413-527 and 653-796)';
const GLUA2 = 'UniProt P19491 (rat GluA2), topology: TM 544-564, pore 592-607, 617-637, 813-833';
const KV12 = 'UniProt P63142 (rat Kv1.2), topology and domains, citing Long et al. 2007, Nature, doi 10.1038/nature06265, and the T1 work it names';

export const PAIRS = {
  nucleosome: {
    molecule: 'nucleosome (kit/nucleosome.js)', entry: '1kx5', title: /Nucleosome Core Particle/i,
    paper: 'Davey et al. 2002, J Mol Biol, doi 10.1016/S0022-2836(02)00386-8',
    assembly: '1', chains: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, G: 1, H: 1, I: 1, J: 1 },
    domains: [
      { name: 'DNA', color: [216, 150, 70], chains: ['A', 'B'] }, { name: 'H3', color: [92, 140, 210], chains: ['C', 'G'] },
      { name: 'H4', color: [90, 175, 110], chains: ['D', 'H'] }, { name: 'H2A', color: [200, 100, 120], chains: ['E', 'I'] },
      { name: 'H2B', color: [150, 110, 195], chains: ['F', 'J'] }, { name: 'tails', color: [165, 160, 150], chains: [] },
    ],
    // the tails are measured apart: each histone's folded part runs from the first to the last of the entry's own helices of at least `fold`
    // residues (H3 44-131, H4 30-93, H2A 26-89, H2B 34-120); what lies outside is tail. Ours: the octamer's beads against the tails' beads.
    fold: 10, loose: 'tails', duplex: ['A', 'B'],
    // the dyad from the two DNA strands (residue numbers -73 to 73, 0 at the dyad); helices are matched to ours by residue number
    stand: { kind: 'superhelix', from: { asym: 'A' }, to: { asym: 'B' }, dyadResidue: 0, entry: { asym: 'A', below: -60 } },
    turn: 'fixed', pore: null, ours: nucleosomeOurs,
  },
  ampa: {
    molecule: 'AMPA receptor (kit/ampaParts.js, at rest)', entry: '3kg2', title: /AMPA subtype ionotropic glutamate receptor/i,
    paper: 'Sobolevsky, Rosconi and Gouaux 2009, Nature, doi 10.1038/nature08624',
    assembly: '1', chains: { A: 0, B: 1, C: 2, D: 3 },
    // the entry's residue numbers are UniProt's less 21 after its six left-out residues (397-405), less 15 before them
    domains: [
      { name: 'ATD', color: [96, 130, 215], ranges: [[-99, 384]], source: JIN },
      { name: 'LBD', color: [165, 100, 190], ranges: [[392, 506], [632, 775]], source: ARMSTRONG },
      { name: 'TMD', color: [225, 130, 50], ranges: [[523, 616], [792, 812]], source: GLUA2 },
      { name: 'C-term', color: [185, 165, 80], ranges: [[813, 999]], source: GLUA2 },
      // the strand that pulls the gate (ours draws this one) and the other joining strands, which ours does not draw
      { name: 'S2-M3', color: [90, 165, 150], ranges: [[617, 631]], source: GLUA2 },
      { name: 'linkers', color: [150, 140, 120], ranges: [[385, 391], [507, 522], [776, 791]], source: 'what lies between the domains above' },
    ],
    helices: [{ name: 'M1', range: [523, 543] }, { name: 'M3', range: [596, 616] }, { name: 'M4', range: [792, 812] }],
    stand: { kind: 'fold', fold: 2, from: { asym: 'A' }, to: { asym: 'C' }, up: 'ATD', middle: [[523, 543], [596, 616], [792, 812]] },
    turn: 'fit', pore: [-2.5, 3], ours: ampaOurs,
  },
  kv: {
    molecule: 'voltage-gated K+ channel (kit/proteins.js kv)', entry: '2r9r', title: /voltage dependent potassium channel/i,
    paper: 'Long et al. 2007, Nature, doi 10.1038/nature06265 (the Kv1.2 paddle chimera; its beta subunit is left out)',
    // chain B is the channel subunit; the assembly's four operators make the tetramer
    assembly: '1', chains: { B: 0 },
    domains: [
      { name: 'T1', color: [96, 130, 215], ranges: [[1, 125]], source: KV12 },
      { name: 'VSD', color: [200, 100, 130], ranges: [[161, 310]], source: KV12 },
      { name: 'pore', color: [225, 130, 50], ranges: [[311, 421]], source: KV12 },
      { name: 'linkers', color: [150, 140, 120], ranges: [[126, 160]], source: KV12 },
    ],
    helices: [{ name: 'S1', range: [161, 182] }, { name: 'S2', range: [222, 243] }, { name: 'S3', range: [255, 275] }, { name: 'S4', range: [290, 310] }, { name: 'S5', range: [326, 347] }, { name: 'S6', range: [389, 417] }],
    stand: { kind: 'fold', fold: 4, from: { asym: 'B', op: 0 }, to: { asym: 'B' }, down: 'T1', middle: [[161, 182], [222, 243], [255, 275], [290, 310], [326, 347], [389, 417]] },
    turn: 'fit', pore: [-2.5, 3], ours: kvOurs,
  },
};
