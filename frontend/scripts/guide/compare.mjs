// A pair, measured (step guide-1): the structure stood like our molecule, both measured the same way, the table as text.
import * as M from './measure.mjs';
import * as A from './align.mjs';
import { assemble } from './cif.mjs';
import { traceHelix } from './pairs.mjs';

const BACKBONE = new Set(['CA', "C1'"]);
const VDW = { C: 0.17, N: 0.155, O: 0.152, S: 0.18, P: 0.18 };
const inRanges = (v, ranges) => ranges.some(([a, b]) => v >= a && v <= b);

export function checkTitle(row, st) {
  if (!row.title.test(st.title)) throw new Error(`entry ${row.entry}: its title is "${st.title}", not what the pair's row expects (${row.title})`);
}

// the entry's assembly as points, before standing
function realAtoms(row, st) {
  const copies = new Set(Object.keys(row.chains));
  const atoms = assemble(st, row.assembly, [...copies]);
  const ops = Math.max(...atoms.map(a => a.op)) + 1;
  const folded = foldedParts(row, st);
  return atoms.map(a => {
    const d = row.domains.find(x => (x.chains ? x.chains.includes(a.asym) : inRanges(a.aseq, x.ranges)));
    const f = folded.get(a.asym), name = f && (a.aseq < f[0] || a.aseq > f[1]) ? row.loose : d ? d.name : 'other';
    return { ...a, r: VDW[a.el] ?? 0.17, d: name, c: ops > 1 ? a.op : row.chains[a.asym] };
  });
}

// chain -> [first, last] residue of its folded part: the file's helices of at least row.fold residues
export function foldedParts(row, st) {
  const out = new Map();
  if (!row.fold) return out;
  for (const h of st.helices) {
    if (!(h.asym in row.chains) || h.aend - h.abeg + 1 < row.fold) continue;
    const f = out.get(h.asym);
    out.set(h.asym, f ? [Math.min(f[0], h.abeg), Math.max(f[1], h.aend)] : [h.abeg, h.aend]);
  }
  return out;
}

// the backbone atoms of one chain of one copy, in residue order, paired with the same residues of another
function pairsOf(points, from, to) {
  const take = s => new Map(points.filter(p => p.asym === s.asym && p.op === (s.op ?? 0) && BACKBONE.has(p.name)).map(p => [`${p.aseq}:${p.name}`, p]));
  const a = take(from), b = take(to), keys = [...a.keys()].filter(k => b.has(k));
  return [keys.map(k => a.get(k)), keys.map(k => b.get(k))];
}

// stand a superhelix up: y = its cylinder's axis (square to the dyad), x = the dyad, the origin the middle of the DNA's circle; the dyad
// points at the middle pair, y to the side where the entry end lies. `points` carry d 'DNA' and marks 'dyad' and 'entry'.
export function standSuperhelix(points, dyadAxis) {
  const dna = points.filter(p => p.d === 'DNA'), c = M.mean(dna);
  let x = M.unit(dyadAxis);
  if (M.dot(M.sub(M.mean(dna.filter(p => p.mark === 'dyad')), c), x) < 0) x = M.scl(x, -1);
  let y = A.cylinderAxis(dna, x);
  if (M.dot(M.sub(M.mean(dna.filter(p => p.mark === 'entry')), c), y) < 0) y = M.scl(y, -1);
  const frame = A.frameFor(y, x);
  const [cx, cz] = A.circleCentre(A.place(dna, frame, c));
  const move = list => A.place(list, frame, c).map(p => ({ ...p, x: p.x - cx, z: p.z - cz }));
  return { points: move(points), move };
}

// the structure in the guide's frame: -> { points, move(list), note }
function standReal(row, atoms) {
  const s = row.stand, fold = s.kind === 'superhelix' ? 2 : s.fold;
  // `to` without an operator: the operator's copy that is nearest to one turn of the fold from `from` (their order in a file is not fixed)
  const copies = s.to.op === undefined ? [...new Set(atoms.filter(p => p.asym === s.to.asym).map(p => p.op))] : [s.to.op];
  const tries = copies.filter(op => s.to.asym !== s.from.asym || op !== (s.from.op ?? 0)).map(op => {
    const [from, to] = pairsOf(atoms, s.from, { ...s.to, op });
    return { from, sup: A.superpose(from, to) };
  });
  const { from, sup } = tries.sort((a, b) => Math.abs(a.sup.angle - 360 / fold) - Math.abs(b.sup.angle - 360 / fold))[0];
  if (Math.abs(sup.angle - 360 / fold) > 15) throw new Error(`entry ${row.entry}: copies ${s.from.asym} and ${s.to.asym} are ${sup.angle.toFixed(0)} degrees apart, not ${360 / fold}`);
  const note = `${fold}-fold axis from ${from.length} backbone atoms (${sup.angle.toFixed(1)} deg, rmsd ${sup.rmsd.toFixed(2)} nm)`;
  if (s.kind === 'superhelix') {
    const marked = atoms.map(p => ({ ...p, mark: p.d === 'DNA' && p.aseq === s.dyadResidue ? 'dyad' : p.asym === s.entry.asym && p.aseq < s.entry.below ? 'entry' : null }));
    return { ...standSuperhelix(marked, sup.axis), note };
  }
  const centre = M.mean(atoms);
  let y = sup.axis;
  const mark = M.sub(M.mean(atoms.filter(p => p.d === (s.up || s.down))), centre);
  if (M.dot(mark, y) * (s.up ? 1 : -1) < 0) y = M.scl(y, -1);
  const frame = A.frameFor(y);
  let points = A.place(atoms, frame, centre);
  const middle = M.mean(points.filter(p => p.name === 'CA' && inRanges(p.aseq, s.middle)))[1];
  points = points.map(p => ({ ...p, y: p.y - middle }));
  return { points, note, move: list => A.place(list, frame, centre).map(p => ({ ...p, y: p.y - middle })) };
}

// a named helix on one chain of one copy, measured on C-alpha atoms: the residues of its range and of the file's helix that shares most with
// it, those the file calls helix (a file may cut one bent helix into pieces, or run one on beyond the range)
export function realHelix(st, points, asym, op, [lo, hi]) {
  const mine = st.helices.filter(h => h.asym === asym);
  const shared = h => Math.min(h.aend, hi) - Math.max(h.abeg, lo) + 1;
  const best = mine.reduce((b, h) => (shared(h) > (b ? shared(b) : 0) ? h : b), null);
  if (!best) return null;
  const named = v => (v >= lo && v <= hi) || (v >= best.abeg && v <= best.aend);
  return traceHelix(points.filter(p => p.asym === asym && p.op === op && p.name === 'CA' && named(p.aseq) && mine.some(h => p.aseq >= h.abeg && p.aseq <= h.aend)));
}

function realHelices(row, st, points, ours) {
  const ops = [...new Set(points.map(p => p.op))], out = [];
  if (row.stand.kind === 'superhelix') {
    // ours name the residues; the histone's two chains are the two copies
    for (const o of ours) {
      const asym = row.domains.find(d => d.name === o.name.split(' ')[0]).chains[o.copy];
      const h = realHelix(st, points, asym, 0, o.range);
      if (h) out.push({ name: o.name, ...h });
    }
    return out;
  }
  for (const { name, range } of row.helices) for (const asym of Object.keys(row.chains)) for (const op of ops) {
    const h = realHelix(st, points, asym, op, range);
    if (h) out.push({ name, ...h });
  }
  return out;
}

export function buildPair(row, st) {
  checkTitle(row, st);
  const real = standReal(row, realAtoms(row, st));
  let ours = row.ours(), turn = 0;
  if (row.stand.kind === 'superhelix') {
    const stood = standSuperhelix(ours.points, [1, 0, 0]);
    ours = { points: stood.points, helices: ours.helices.map(h => ({ ...h, ...traceHelix(stood.move(h.points)) })) };
  }
  const helices = realHelices(row, st, real.points, ours.helices);
  if (row.turn === 'fit') {
    turn = A.fitTurn(real.points, ours.points).turn;
    ours = { ...ours, points: A.turnAboutY(ours.points, turn) };
  }
  return { real: { points: real.points, helices }, ours, turn, note: real.note };
}

// ---------- the table ----------
// off when more than 10 % or 0.5 nm apart (angles: more than 10 degrees)
export const off = (ours, real) => Math.abs(ours - real) > 0.5 || Math.abs(ours - real) > 0.1 * Math.abs(real);
const f1 = v => v.toFixed(1);
const cell = (ours, real) => `${f1(ours)}/${f1(real)}${off(ours, real) ? '*' : ''}`;
const avg = (list, k) => list.reduce((s, x) => s + x[k], 0) / list.length;

// the middles of a duplex's base pairs in order: the C1' of residue n on one strand and of residue -n on the other
export function pairMiddles(points, [one, two]) {
  const strand = s => new Map(points.filter(p => p.d === 'DNA' && p.name === "C1'" && (p.asym ?? ['A', 'B'][p.strand]) === s).map(p => [p.aseq, p]));
  const a = strand(one), b = strand(two);
  return [...a.keys()].sort((x, y) => x - y).filter(n => b.has(-n)).map(n => { const p = a.get(n), q = b.get(-n); return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 }; });
}

export function measures(row, pair) {
  const { real, ours } = pair;
  const names = row.domains.map(d => d.name);
  // loose parts (tails) change shape all the time: size, outline and profile are taken without them
  const body = list => (row.loose ? list.filter(p => p.d !== row.loose) : list);
  const R = body(real.points), O = body(ours.points);
  return {
    size: { ours: M.size(O), real: M.size(R) },
    all: row.loose ? { ours: M.size(ours.points), real: M.size(real.points) } : null,
    overlap: Object.fromEntries(A.VIEWS.map(v => [v, A.overlap(A.silhouette(R, v), A.silhouette(O, v))])),
    domains: names.map(n => ({ name: n, ours: M.domain(ours.points, n), real: M.domain(real.points, n) })).filter(d => d.ours || d.real),
    helices: [...new Set([...real.helices, ...ours.helices].map(h => h.name))].map(name => {
      const pick = list => { const l = list.filter(h => h.name === name && h.length !== undefined); return l.length ? { length: avg(l, 'length'), tilt: avg(l, 'tilt') } : null; };
      return { name, ours: pick(ours.helices), real: pick(real.helices) };
    }),
    winding: row.duplex ? { ours: M.winding(pairMiddles(ours.points, row.duplex)), real: M.winding(pairMiddles(real.points, row.duplex)) } : null,
    pore: row.pore ? { ours: M.pore(ours.points, row.pore), real: M.pore(real.points, row.pore) } : null,
    profile: { ours: M.profile(O), real: M.profile(R) },
  };
}

const wrap = (label, cells, per) => Array.from({ length: Math.ceil(cells.length / per) }, (_, i) => `${i ? ' '.repeat(label.length) : label}${cells.slice(i * per, (i + 1) * per).join('   ')}`);

export function table(row, pair, m = measures(row, pair)) {
  const out = [
    `${row.molecule} against PDB ${row.entry.toUpperCase()} (${row.paper.split(',')[0]}). ours/real in nm; * = over 10 % or 0.5 nm apart`,
    `stood: ${pair.note}; turn of ours about the axis ${row.turn === 'fit' ? `${pair.turn} deg (best fit)` : '0 (fixed by the dyad)'}; no scaling`,
    ...[[row.loose ? `size without ${row.loose}` : 'size', m.size], ...(m.all ? [[`size with ${row.loose}`, m.all]] : [])]
      .map(([label, s]) => `${label.padEnd(20)}width ${cell(s.ours.w, s.real.w)}   height ${cell(s.ours.h, s.real.h)}   depth ${cell(s.ours.d, s.real.d)}`),
    `outline overlap (shared/joined)   ${A.VIEWS.map(v => `${v} ${Math.round(m.overlap[v] * 100)} %`).join('   ')}`,
    'domain    width        height       depth        centre y     from axis',
  ];
  for (const d of m.domains) {
    if (!d.ours || !d.real) { const one = d.ours || d.real; out.push(`${d.name.padEnd(10)}only ${d.ours ? 'ours' : 'real'}: ${f1(one.w)} x ${f1(one.h)} x ${f1(one.d)} at y ${f1(one.y)}`); continue; }
    const y = `${f1(d.ours.y)}/${f1(d.real.y)}${Math.abs(d.ours.y - d.real.y) > 0.5 ? '*' : ''}`;
    out.push(d.name.padEnd(10) + [cell(d.ours.w, d.real.w), cell(d.ours.h, d.real.h), cell(d.ours.d, d.real.d), y, cell(d.ours.axis, d.real.axis)].map(s => s.padEnd(13)).join('').trimEnd());
  }
  if (m.winding) {
    const { ours, real } = m.winding;
    out.push(`DNA superhelix (pair middles)   radius ${ours.radius.toFixed(2)}/${real.radius.toFixed(2)}   pitch ${ours.pitch.toFixed(2)}/${real.pitch.toFixed(2)}${off(ours.pitch, real.pitch) ? '*' : ''}   turns ${ours.turns.toFixed(2)}/${real.turns.toFixed(2)}${Math.abs(ours.turns - real.turns) > 0.1 * real.turns ? '*' : ''}`);
  }
  if (m.helices.length) {
    const cells = m.helices.map(h => {
      if (!h.ours || !h.real) { const one = h.ours || h.real; return `${h.name} ${h.ours ? `${f1(one.length)}/-` : `-/${f1(one.length)}`} ${h.ours ? `${Math.round(one.tilt)}/-` : `-/${Math.round(one.tilt)}`}°`; }
      return `${h.name} ${cell(h.ours.length, h.real.length)} ${Math.round(h.ours.tilt)}/${Math.round(h.real.tilt)}°${Math.abs(h.ours.tilt - h.real.tilt) > 10 ? '*' : ''}`;
    });
    out.push(...wrap('helices (length, tilt)  ', cells, m.helices.some(h => h.name.includes(' ')) ? 4 : 3));
  }
  if (m.pore) {
    const say = p => (p ? `${p.narrowest.radius.toFixed(2)} at y ${f1(p.narrowest.y)}` : 'none');
    out.push(`pore, narrowest radius   ours ${say(m.pore.ours)}   real ${say(m.pore.real)}`);
    const at = (p, y) => { const s = p?.by.find(q => q.y === y); return s ? s.radius.toFixed(1) : '-'; };
    const ys = [];
    for (let y = row.pore[0]; y <= row.pore[1] + 1e-9; y += 1) ys.push(y);
    out.push(`pore radius by height    ${ys.map(y => `${y}: ${at(m.pore.ours, y)}/${at(m.pore.real, y)}`).join('   ')}`);
  }
  // width x depth by height: every 0.5 nm is measured; the rows printed are thinned to fit
  const byY = (list, y) => list.find(s => Math.abs(s.y - y) < 1e-9);
  const ys = [...new Set([...m.profile.ours, ...m.profile.real].map(s => s.y))].sort((a, b) => a - b);
  const step = Math.max(1, Math.ceil(ys.length / 20));
  const cells = ys.filter((_, i) => i % step === 0).map(y => {
    const o = byY(m.profile.ours, y), r = byY(m.profile.real, y), one = s => (s ? `${f1(s.w)}x${f1(s.d)}` : '-');
    return `${f1(y).padStart(5)}: ${one(o)}/${one(r)}${!o || !r || off(o.w, r.w) || off(o.d, r.d) ? '*' : ''}`.padEnd(30);
  });
  out.push(`width x depth by height, ours/real (every ${(step * 0.5).toFixed(1)} nm)`, ...wrap('  ', cells, 4).map(s => s.trimEnd()));
  return out;
}
