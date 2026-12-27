// The files of the level a link names, asked for at once (step perf-12): a Vite plugin that puts a small script into index.html's head.
// Without it the chain is page, script, the explorer's script, then manifest.json, then data.bin, each waiting for the one before. The head
// script reads the hash by the rule of BodyExplorer.jsx, fetches the level's manifest.json and data.bin, and leaves the promises on
// window.__levelAhead, which levels/loader.js takes once. A fetch, not a preload link: a preload is not shared with the decode worker's own
// fetch. In a build it also asks for the explorer's script and the level's runtime chunk (modulepreload), with the names from the bundle.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = resolve(fileURLToPath(import.meta.url), '../..');
const LEVELS = 'src/lib/explorer/levels/levels.json';
export const START = 'body';   // engine.js START_PLACE (a test holds them equal)
const PAGE = '/src/pages/BodyExplorer.jsx';

// the chunk that holds a module of ours, and every chunk it imports statically, as bundle file names
function closure(chunks, fileName, out = new Set()) {
  if (out.has(fileName) || !chunks.has(fileName)) return out;
  out.add(fileName);
  for (const f of chunks.get(fileName).imports) closure(chunks, f, out);
  return out;
}

// -> { page: [file], runtimes: { id: [file] } }, without what index.html loads already (the entry and its imports) and, for a runtime,
// without what the explorer's chunk brings. A chunk that cannot be found stops the build.
export function chunkFiles(bundle, ids) {
  const chunks = new Map(Object.values(bundle).filter(c => c.type === 'chunk').map(c => [c.fileName, c]));
  const holding = suffix => {
    const hit = [...chunks.values()].find(c => c.moduleIds.some(m => m.replace(/\\/g, '/').endsWith(suffix)));
    if (!hit) throw new Error(`level-ahead: no chunk holds ${suffix}`);
    return hit.fileName;
  };
  const loaded = new Set();
  for (const c of chunks.values()) if (c.isEntry) closure(chunks, c.fileName, loaded);
  const page = [...closure(chunks, holding(PAGE))].filter(f => !loaded.has(f));
  const have = new Set([...loaded, ...page]);
  const runtimes = {};
  for (const id of ids) runtimes[id] = [...closure(chunks, holding(`/levels/${id}/runtime.js`))].filter(f => !have.has(f));
  return { page, runtimes };
}

// dirs: { id: dir in explorer/levels }. runtimes: { id: [url] }, empty in dev. Runs in the head, before the stylesheet.
export function headScript({ base, dirs, runtimes = {} }) {
  return `(function(D,R){var id=location.hash.replace('#','').split('&')[0];if(!Object.prototype.hasOwnProperty.call(D,id))id='${START}';`
    + `(R[id]||[]).forEach(function(u){var l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=u;document.head.appendChild(l)});`
    + `var at='${base}explorer/levels/'+D[id]+'/';function get(f,as){var p=fetch(at+f).then(function(r){if(!r.ok)throw new Error(r.status);return r[as]()});p.catch(function(){});return p}`
    + `window.__levelAhead={id:id,dir:D[id],manifest:get('manifest.json','text'),data:get('data.bin','arrayBuffer')}})(${JSON.stringify(dirs)},${JSON.stringify(runtimes)});`;
}

// The head script (and in a build the explorer's modulepreload links) into the page, before the stylesheet, which would hold a script back.
export function addAhead(html, { base, dirs, files }) {
  const links = files ? files.page.map(f => `<link rel="modulepreload" crossorigin href="${base}${f}">\n    `).join('') : '';
  const runtimes = files ? Object.fromEntries(Object.entries(files.runtimes).map(([id, list]) => [id, list.map(f => base + f)])) : {};
  const tags = `${links}<script>${headScript({ base, dirs, runtimes })}</script>\n    `;
  const at = /<link rel="stylesheet"|<\/head>/.exec(html);
  if (!at) throw new Error('level-ahead: index.html has no </head>');
  return html.slice(0, at.index) + tags + html.slice(at.index);
}

export default function levelAhead() {
  let base = '/';
  return {
    name: 'level-ahead',
    configResolved(config) { base = config.base; },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // read each time: a re-bake while the dev server runs changes the directories
        const { levels } = JSON.parse(readFileSync(resolve(FRONTEND, LEVELS), 'utf8'));
        const dirs = Object.fromEntries(Object.entries(levels).map(([id, e]) => [id, e.dir]));
        return addAhead(html, { base, dirs, files: ctx.bundle ? chunkFiles(ctx.bundle, Object.keys(dirs)) : null });
      },
    },
  };
}
