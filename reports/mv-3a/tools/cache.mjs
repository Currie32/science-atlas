import { writeFileSync } from 'node:fs';
import { ventricle } from '../../cd-mv-3a/frontend/src/lib/explorer/kit/heart/ventricle.js';
import { mitralValve, OPEN_SHOWN } from '../../cd-mv-3a/frontend/src/lib/explorer/kit/heart/mitral.js';
const t = performance.now(), v = mitralValve({ open: OPEN_SHOWN });
console.log(((performance.now() - t) / 1000).toFixed(1), 's');
const w = ventricle({ cords: v.built });
const geo = g => ({ position: Array.from(g.attributes.position.array), index: Array.from(g.index.array) });
writeFileSync('REPO_ROOT/.claude/worktrees/checks/mv-3a/parts.json', JSON.stringify({ wall: geo(w.wall), papillaryAL: geo(v.papillaryAL), papillaryPM: geo(v.papillaryPM) }));
writeFileSync('REPO_ROOT/.claude/worktrees/checks/mv-3a/trees.json', JSON.stringify({ open: v.open, trees: v.trees.map(T => ({ kind: T.kind, tubes: T.tubes, position: { length: T.position.length }, where: Array.from(T.where) })), leaflets: Object.fromEntries(['anterior', 'posterior'].map(n => [n, { position: Array.from(v[n].attributes.position.array), uv: Array.from(v[n].attributes.uv.array), index: Array.from(v[n].index.array) }])) }));
