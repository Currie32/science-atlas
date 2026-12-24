// One place that builds the explorer URLs the check scripts open, and the one place that reads --detail=low|full.
// ?detail=low gives the software budget of engine/detail.js (400 k triangles) so SwiftShader can draw; it is for checks only.
// Default is low; `--detail=full` turns it off. Importing this module removes the flag from process.argv (so positional
// arguments of the scripts are unchanged); the flag goes on in EXPLORER_DETAIL, so the re-run under the heavy-job lock and child
// scripts keep it. The first URL built prints one line saying which budget the run uses (EXPLORER_URL_QUIET=1: the script says it itself).
const flag = process.argv.find(a => a.startsWith('--detail='));
if (flag) { process.argv.splice(process.argv.indexOf(flag), 1); process.env.EXPLORER_DETAIL = flag.split('=')[1]; }
export const detailMode = process.env.EXPLORER_DETAIL || 'low';
if (detailMode !== 'low' && detailMode !== 'full') throw new Error(`--detail must be low or full, not ${detailMode}`);

// explorerUrl('http://127.0.0.1:5229', 'brain', { nav: 'x' }) -> http://127.0.0.1:5229/?detail=low&nav=x#brain
let said = false;
export function explorerUrl(base, hash = '', query = {}) {
  if (!said && !process.env.EXPLORER_URL_QUIET) console.log(detailMode === 'low' ? 'detail: low (software budget 400k triangles)' : 'detail: full');
  said = true;
  const q = new URLSearchParams();
  if (detailMode === 'low') q.set('detail', 'low');
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') q.set(k, v);
  const qs = q.toString();
  return `${base}/${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}
