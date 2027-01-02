// A small mmCIF reader for the guide (step guide-1): atoms, helices, strands, the biological assembly's operators. Our own, no package.
// Lengths come out in nm (the file's are in angstrom). Only what the guide needs is kept.

// mmCIF tokens: 'quoted' and "quoted" (closed by a quote before a space or the line end), ;text blocks; # starts a comment
const TOKEN = /'((?:[^']|'(?!\s|$))*)'(?=\s|$)|"((?:[^"]|"(?!\s|$))*)"(?=\s|$)|(#.*)|(\S+)/g;

function* tokens(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line[0] === ';') {
      const block = [line.slice(1)];
      while (++i < lines.length && lines[i][0] !== ';') block.push(lines[i]);
      yield { v: block.join('\n'), q: true };
      continue;
    }
    for (const m of line.matchAll(TOKEN)) {
      if (m[3] !== undefined) break;
      if (m[4] !== undefined) yield { v: m[4], q: false };
      else yield { v: m[1] ?? m[2], q: true };
    }
  }
}

const isTag = t => !t.q && t.v[0] === '_';
const isWord = t => !t.q && (t.v === 'loop_' || t.v.startsWith('data_') || t.v[0] === '_');

// -> Map category -> [row objects keyed by the item name]
export function readCategories(text, wanted) {
  const cats = new Map(), keep = name => !wanted || wanted.includes(name);
  const it = tokens(text);
  let t = it.next();
  while (!t.done) {
    const tk = t.value;
    if (!tk.q && tk.v === 'loop_') {
      const tags = [];
      for (t = it.next(); !t.done && isTag(t.value); t = it.next()) tags.push(t.value.v);
      const cat = tags[0]?.split('.')[0], cols = tags.map(s => s.split('.')[1]), rows = keep(cat) ? [] : null;
      let row = null, k = 0;
      for (; !t.done && !isWord(t.value); t = it.next()) {
        if (rows) { if (k === 0) row = {}; row[cols[k]] = t.value.v; }
        if (++k === cols.length) { if (rows) rows.push(row); k = 0; }
      }
      if (k !== 0) throw new Error(`mmCIF: a loop of ${cat} ends in the middle of a row`);
      if (rows) cats.set(cat, rows);
      continue;
    }
    if (isTag(tk)) {
      const [cat, item] = tk.v.split('.'), val = it.next();
      if (keep(cat)) { if (!cats.has(cat)) cats.set(cat, [{}]); cats.get(cat)[0][item] = val.value?.v; }
    }
    t = it.next();
  }
  return cats;
}

const WANTED = ['_struct', '_atom_site', '_struct_conf', '_struct_sheet_range', '_pdbx_struct_assembly_gen', '_pdbx_struct_oper_list'];
const int = v => (v === undefined || v === '.' || v === '?' ? null : Number(v));

// "1,2" / "1-4" / "(1-3)" / "(X0)(1,2)" (products: the right one is applied first) -> a list of lists of operator ids
export function operatorList(expr) {
  const groups = expr.includes('(') ? [...expr.matchAll(/\(([^)]*)\)/g)].map(m => m[1]) : [expr];
  const ids = groups.map(g => g.split(',').flatMap(s => {
    const m = /^(\d+)-(\d+)$/.exec(s.trim());
    return m ? Array.from({ length: m[2] - m[1] + 1 }, (_, i) => String(Number(m[1]) + i)) : [s.trim()];
  }));
  return ids.reduce((acc, list) => acc.flatMap(a => list.map(b => [...a, b])), [[]]);
}

export function readStructure(text) {
  const cats = readCategories(text, WANTED);
  const atoms = [];
  for (const a of cats.get('_atom_site') || []) {
    if (a.pdbx_PDB_model_num && a.pdbx_PDB_model_num !== '1') continue;
    if (a.label_alt_id && !['.', '?', 'A'].includes(a.label_alt_id)) continue;
    if (a.type_symbol === 'H' || a.label_comp_id === 'HOH') continue;
    atoms.push({
      asym: a.label_asym_id, chain: a.auth_asym_id, seq: int(a.label_seq_id), aseq: int(a.auth_seq_id), comp: a.label_comp_id,
      name: a.label_atom_id, el: a.type_symbol, x: a.Cartn_x / 10, y: a.Cartn_y / 10, z: a.Cartn_z / 10,
    });
  }
  const helices = (cats.get('_struct_conf') || []).filter(h => h.conf_type_id?.startsWith('HELX')).map(h => ({
    asym: h.beg_label_asym_id, beg: int(h.beg_label_seq_id), end: int(h.end_label_seq_id), abeg: int(h.beg_auth_seq_id), aend: int(h.end_auth_seq_id),
  }));
  const strands = (cats.get('_struct_sheet_range') || []).map(s => ({
    asym: s.beg_label_asym_id, beg: int(s.beg_label_seq_id), end: int(s.end_label_seq_id), abeg: int(s.beg_auth_seq_id), aend: int(s.end_auth_seq_id),
  }));
  const operators = {};
  for (const o of cats.get('_pdbx_struct_oper_list') || []) {
    operators[o.id] = {
      m: [1, 2, 3].map(i => [1, 2, 3].map(j => Number(o[`matrix[${i}][${j}]`]))),
      v: [1, 2, 3].map(i => Number(o[`vector[${i}]`]) / 10),
    };
  }
  const assemblies = (cats.get('_pdbx_struct_assembly_gen') || []).map(g => ({ id: g.assembly_id, expr: g.oper_expression, asyms: g.asym_id_list.split(',') }));
  return { title: cats.get('_struct')?.[0]?.title ?? '', atoms, helices, strands, operators, assemblies };
}

const apply = (op, p) => {
  const q = [0, 1, 2].map(i => op.m[i][0] * p[0] + op.m[i][1] * p[1] + op.m[i][2] * p[2] + op.v[i]);
  return q;
};

// The biological assembly: the atoms of the wanted chains (label_asym_id), each operator of the assembly applied. `op` is the copy's number.
export function assemble(st, assemblyId, asyms) {
  const out = [], missing = new Set(asyms);
  for (const gen of st.assemblies) {
    if (gen.id !== String(assemblyId)) continue;
    const wanted = new Set(gen.asyms.filter(a => asyms.includes(a)));
    if (!wanted.size) continue;
    const mine = st.atoms.filter(a => wanted.has(a.asym));
    operatorList(gen.expr).forEach((chain, op) => {
      const ops = chain.map(id => st.operators[id]);
      if (ops.some(o => !o)) throw new Error(`mmCIF: assembly ${assemblyId} names an operator that is not in the file`);
      for (const a of mine) {
        const p = ops.reduceRight((q, o) => apply(o, q), [a.x, a.y, a.z]);
        out.push({ ...a, op, x: p[0], y: p[1], z: p[2] });
      }
    });
    for (const a of wanted) if (mine.some(m => m.asym === a)) missing.delete(a);
  }
  if (missing.size) throw new Error(`mmCIF: assembly ${assemblyId} has no atoms of chain ${[...missing].join(', ')}`);
  return out;
}
