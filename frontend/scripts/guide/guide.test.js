// The guide (step guide-1), with no network: the reader on a small made-up mmCIF, the measures on shapes whose answers are known, the lining
// up finding a known turn; and the rules of the tool: the site never imports it, no structure file is in git.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readStructure, assemble, operatorList } from './cif.mjs';
import * as M from './measure.mjs';
import * as A from './align.mjs';
import { png } from './draw.mjs';
import { AMPA_REST_OPEN } from './pairs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), FRONTEND = resolve(HERE, '../..');

// made-up atoms (angstrom): two residues of chain A, a water, a hydrogen, a second location; two operators; one helix
const CIF = `data_TEST
_struct.title 'A made-up "test" entry'
loop_
_atom_site.group_PDB
_atom_site.type_symbol
_atom_site.label_atom_id
_atom_site.label_alt_id
_atom_site.label_comp_id
_atom_site.label_asym_id
_atom_site.label_seq_id
_atom_site.Cartn_x
_atom_site.Cartn_y
_atom_site.Cartn_z
_atom_site.auth_seq_id
_atom_site.auth_asym_id
_atom_site.pdbx_PDB_model_num
ATOM N N . ALA A 1 10.0 0.0 0.0 11 X 1
ATOM C CA A ALA A 1 10.0 5.0 0.0 11 X 1
ATOM C CA B ALA A 1 99.0 5.0 0.0 11 X 1
ATOM H H . ALA A 1 10.0 6.0 0.0 11 X 1
ATOM C "C1'" . DA A 2 20.0 0.0 0.0 12 X 1
HETATM O O . HOH B . 0.0 0.0 0.0 1 X 1
#
_struct_conf.conf_type_id HELX_P
_struct_conf.id HELX_P1
_struct_conf.beg_label_asym_id A
_struct_conf.beg_label_seq_id 1
_struct_conf.end_label_seq_id 2
_struct_conf.beg_auth_seq_id 11
_struct_conf.end_auth_seq_id 12
#
;a text block
 that is skipped
;
_pdbx_struct_assembly_gen.assembly_id 1
_pdbx_struct_assembly_gen.oper_expression 1,2
_pdbx_struct_assembly_gen.asym_id_list A,B
#
loop_
_pdbx_struct_oper_list.id
_pdbx_struct_oper_list.matrix[1][1]
_pdbx_struct_oper_list.matrix[1][2]
_pdbx_struct_oper_list.matrix[1][3]
_pdbx_struct_oper_list.vector[1]
_pdbx_struct_oper_list.matrix[2][1]
_pdbx_struct_oper_list.matrix[2][2]
_pdbx_struct_oper_list.matrix[2][3]
_pdbx_struct_oper_list.vector[2]
_pdbx_struct_oper_list.matrix[3][1]
_pdbx_struct_oper_list.matrix[3][2]
_pdbx_struct_oper_list.matrix[3][3]
_pdbx_struct_oper_list.vector[3]
1 1 0 0 0  0 1 0 0  0 0 1 0
2 -1 0 0 0  0 -1 0 0  0 0 1 50
`;

describe('the mmCIF reader', () => {
  const st = readStructure(CIF);
  it('reads the title, the atoms in nm (no water, no hydrogen, one location) and the helix', () => {
    expect(st.title).toBe('A made-up "test" entry');
    expect(st.atoms.map(a => a.name)).toEqual(['N', 'CA', "C1'"]);
    expect(st.atoms[1]).toMatchObject({ asym: 'A', chain: 'X', seq: 1, aseq: 11, x: 1, y: 0.5 });
    expect(st.helices).toEqual([{ asym: 'A', beg: 1, end: 2, abeg: 11, aend: 12 }]);
  });
  it("applies the assembly's operators", () => {
    const atoms = assemble(st, '1', ['A']);
    expect(atoms).toHaveLength(6);
    expect(atoms[5]).toMatchObject({ op: 1, x: -2, z: 5 });
    expect(operatorList('(1-2)(5,6)')).toEqual([['1', '5'], ['1', '6'], ['2', '5'], ['2', '6']]);
    expect(() => assemble(st, '1', ['Z'])).toThrow(/chain Z/);
  });
});

// a cylinder of points: radius R about y, from -h/2 to h/2
const cylinder = (R, h, d = 'a', n = 72, step = 0.1) => {
  const out = [];
  for (let y = -h / 2; y <= h / 2 + 1e-9; y += step) for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; out.push({ x: R * Math.cos(a), y, z: R * Math.sin(a), r: 0, d, c: 0 }); }
  return out;
};

describe('the measures', () => {
  it('a cylinder: size, width by height, the pore', () => {
    const c = cylinder(2, 4);
    const s = M.size(c);
    expect(s.w).toBeCloseTo(4, 5); expect(s.h).toBeCloseTo(4, 5); expect(s.d).toBeCloseTo(4, 5);
    const p = M.profile(c, 0.5);
    expect(p[0].y).toBe(-2); expect(p.at(-1).y).toBe(2);
    expect(p[4].w).toBeCloseTo(4, 5);
    const pore = M.pore(c, [-1, 1]);
    expect(pore.narrowest.radius).toBeCloseTo(2, 5);
    expect(M.pore(c.filter(q => q.x > 0), [-1, 1])).toBeNull();   // not closed round the axis: no pore
  });
  it("a ring of four copies: each copy's distance from the axis and the domain's size", () => {
    const ring = [[3, 0], [0, 3], [-3, 0], [0, -3]].flatMap(([x, z], c) => cylinder(0.5, 2).map(p => ({ ...p, x: p.x + x, z: p.z + z, y: p.y + 1, c })));
    const d = M.domain(ring, 'a');
    expect(d.axis).toBeCloseTo(3, 5); expect(d.copies).toBe(4); expect(d.y).toBeCloseTo(1, 5);
    expect(d.w).toBeCloseTo(7, 5); expect(d.h).toBeCloseTo(2, 5);
  });
  it('a tilted rod: length and tilt, from its surface and from its trace', () => {
    const t = (30 * Math.PI) / 180, tilt = p => ({ ...p, x: Math.cos(t) * p.x + Math.sin(t) * p.y, y: -Math.sin(t) * p.x + Math.cos(t) * p.y });
    const rod = M.helixFromSurface(cylinder(0.4, 5, 'a', 24, 0.05).map(tilt));
    expect(rod.tilt).toBeCloseTo(30, 0);
    expect(rod.length).toBeCloseTo(5.05 - 0.8, 0);   // the ends' radius is taken off
    const trace = M.helixFromTrace(Array.from({ length: 20 }, (_, i) => tilt({ x: 0.23 * Math.cos(i * 1.745), y: i * 0.15, z: 0.23 * Math.sin(i * 1.745) })));
    expect(Math.abs(trace.length - 3)).toBeLessThan(0.15);
    expect(Math.abs(trace.tilt - 30)).toBeLessThan(4);
  });
  it('a wound cylinder: radius, pitch and turns', () => {
    const w = M.winding(Array.from({ length: 147 }, (_, i) => { const a = (i / 146) * 1.65 * 2 * Math.PI; return { x: 4.2 * Math.cos(a), y: -2.4 * (a / (2 * Math.PI)), z: 4.2 * Math.sin(a) }; }));
    expect(w.radius).toBeCloseTo(4.2, 5); expect(w.pitch).toBeCloseTo(2.4, 5); expect(w.turns).toBeCloseTo(1.65, 5);
  });
});

describe('lining up', () => {
  // an L of two blobs, each its own domain: no symmetry, so one turn fits
  const shape = [...cylinder(1, 2).map(p => ({ ...p, x: p.x + 3 })), ...cylinder(0.7, 2, 'b').map(p => ({ ...p, z: p.z + 2.5 }))];
  it('finds a known turn', () => {
    const { turn } = A.fitTurn(shape, A.turnAboutY(shape, -37));
    expect(Math.abs(turn - 37)).toBeLessThanOrEqual(1);
  });
  it('superposes two copies and finds the axis between them', () => {
    const pts = shape.filter((_, i) => i % 97 === 0), other = A.turnAboutY(pts, 90);
    const s = A.superpose(pts, other);
    expect(s.angle).toBeCloseTo(90, 4); expect(s.rmsd).toBeLessThan(1e-6);
    expect(Math.abs(s.axis[1])).toBeCloseTo(1, 5);
  });
  it('finds the axis of a wound cylinder square to its two-fold axis, where the flattest direction would lean', () => {
    const wound = [];
    for (let i = -100; i <= 100; i++) for (let k = 0; k < 8; k++) {
      const a = (i / 100) * 0.825 * 2 * Math.PI, rho = 4.2 + Math.cos((k * Math.PI) / 4), y = -2.4 * (a / (2 * Math.PI)) + Math.sin((k * Math.PI) / 4);
      wound.push({ x: rho * Math.cos(a), y, z: rho * Math.sin(a) });
    }
    expect(Math.abs(A.cylinderAxis(wound, [1, 0, 0])[1])).toBeGreaterThan(0.999);
  });
  it('the outlines of a shape and itself overlap wholly', () => {
    for (const v of A.VIEWS) expect(A.overlap(A.silhouette(shape, v), A.silhouette(shape, v))).toBe(1);
  });
});

describe('the rules of the tool', () => {
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
  it('nothing under src/ imports from scripts/guide', () => {
    const bad = walk(join(FRONTEND, 'src')).filter(f => /\.(m|c)?[jt]sx?$/.test(f)).filter(f => /(from|import\()\s*['"][^'"]*scripts\/guide/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('no structure file is tracked by git', () => {
    const tracked = execFileSync('git', ['ls-files', '*.cif', '*.cif.gz', '*.pdb', '*.bcif'], { cwd: resolve(FRONTEND, '..'), encoding: 'utf8' });
    expect(tracked.trim()).toBe('');
  });
  it("the resting clamshell is the level's", () => {
    const runtime = readFileSync(join(FRONTEND, 'src/lib/explorer/levels/ampa/runtime.js'), 'utf8');
    expect(Number(/const THETA = ([\d.]+);/.exec(runtime)[1])).toBe(AMPA_REST_OPEN);
  });
  it('writes a PNG', () => {
    expect([...png(2, 2, new Uint8Array(12)).subarray(0, 4)]).toEqual([137, 80, 78, 71]);
  });
});
