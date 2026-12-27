// The head script that asks for a level's files ahead (level-ahead-plugin.mjs, step perf-12).
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, it, expect } from 'vitest';
import LEVELS from '../src/lib/explorer/levels/levels.json';
import { START, headScript, addAhead, chunkFiles } from './level-ahead-plugin.mjs';

const dirs = Object.fromEntries(Object.entries(LEVELS.levels).map(([id, e]) => [id, e.dir]));

// the head script in a made-up page -> what it asked for
function run(hash, { runtimes = {}, fail = () => false } = {}) {
  const asked = [], links = [];
  const window = {};
  const sandbox = {
    window, location: { hash },
    document: { createElement: () => ({}), head: { appendChild: l => links.push(l) } },
    fetch: url => {
      asked.push(url);
      return fail(url) ? Promise.resolve({ ok: false, status: 404 }) : Promise.resolve({ ok: true, text: async () => `text of ${url}`, arrayBuffer: async () => `bytes of ${url}` });
    },
  };
  runInNewContext(headScript({ base: '/', dirs, runtimes }), sandbox);
  return { asked, links, ahead: window.__levelAhead };
}
const files = id => [`/explorer/levels/${dirs[id]}/manifest.json`, `/explorer/levels/${dirs[id]}/data.bin`];

describe('the head script that asks for the level ahead', () => {
  it('opens on the same level as the engine', () => {
    const engine = readFileSync(new URL('../src/lib/explorer/engine.js', import.meta.url), 'utf8');
    expect(/export const START_PLACE = '(\w+)'/.exec(engine)[1]).toBe(START);
  });

  it.each([
    ['', 'body'], ['#', 'body'], ['#body', 'body'], ['#neuron', 'neuron'], ['#neuron&tour=2', 'neuron'], ['#neuronCell', 'neuronCell'],
    ['#nowhere', 'body'], ['#constructor', 'body'], ['#&tour=1', 'body'],
  ])('"%s" asks for the two files of %s', async (hash, id) => {
    const { asked, ahead } = run(hash);
    expect(asked).toEqual(files(id));
    expect([ahead.id, ahead.dir]).toEqual([id, dirs[id]]);
    expect(await ahead.manifest).toBe(`text of ${files(id)[0]}`);
    expect(await ahead.data).toBe(`bytes of ${files(id)[1]}`);
  });

  it('a file that is not there rejects its promise (and leaves no rejection unhandled)', async () => {
    const { ahead } = run('#dna', { fail: url => url.endsWith('data.bin') });
    await expect(ahead.data).rejects.toThrow('404');
    await expect(ahead.manifest).resolves.toContain('manifest.json');
    run('#dna', { fail: () => true });   // nobody waits for these: vitest fails on an unhandled rejection
    await new Promise(r => setTimeout(r, 0));
  });

  it('asks for the runtime chunk of that level only', () => {
    const { links } = run('#neuron', { runtimes: { neuron: ['/assets/runtime-a.js', '/assets/view-b.js'], body: ['/assets/runtime-c.js'] } });
    expect(links.map(l => [l.rel, l.href, l.crossOrigin])).toEqual([['modulepreload', '/assets/runtime-a.js', ''], ['modulepreload', '/assets/view-b.js', '']]);
  });
});

describe('the chunks of the build', () => {
  const chunk = (fileName, moduleIds, imports = [], isEntry = false) => ({ type: 'chunk', fileName, moduleIds, imports, isEntry });
  const bundle = Object.fromEntries([
    chunk('assets/index.js', ['/a/src/main.jsx'], [], true),
    chunk('assets/BodyExplorer.js', ['/a/src/pages/BodyExplorer.jsx', '/a/src/lib/explorer/engine.js'], ['assets/index.js']),
    chunk('assets/runtime-1.js', ['/a/src/lib/explorer/levels/dna/runtime.js'], ['assets/BodyExplorer.js', 'assets/impostor.js']),
    chunk('assets/impostor.js', ['/a/src/lib/explorer/kit/impostor.js'], ['assets/index.js']),
    { type: 'asset', fileName: 'assets/index.css' },
  ].map(c => [c.fileName, c]));

  it('lists what index.html does not load already', () => {
    expect(chunkFiles(bundle, ['dna'])).toEqual({ page: ['assets/BodyExplorer.js'], runtimes: { dna: ['assets/runtime-1.js', 'assets/impostor.js'] } });
  });

  it('stops the build when a chunk is not found', () => {
    expect(() => chunkFiles(bundle, ['nowhere'])).toThrow(/levels\/nowhere\/runtime\.js/);
    expect(() => chunkFiles({}, [])).toThrow(/BodyExplorer\.jsx/);
  });

  it('puts the links and the script before the stylesheet, or at the end of the head (dev)', () => {
    const html = '<head>\n    <script type="module" src="/x.js"></script>\n    <link rel="stylesheet" href="/x.css">\n  </head>';
    const built = addAhead(html, { base: '/', dirs, files: chunkFiles(bundle, ['dna']) });
    expect(built.indexOf('href="/assets/BodyExplorer.js"')).toBeGreaterThan(-1);
    expect(built.indexOf('window.__levelAhead')).toBeLessThan(built.indexOf('rel="stylesheet"'));
    expect(built).toContain('"/assets/impostor.js"');
    const dev = addAhead('<head>\n  </head>', { base: '/', dirs, files: null });
    expect(dev.indexOf('window.__levelAhead')).toBeLessThan(dev.indexOf('</head>'));
    expect(dev).not.toContain('<link');
    expect(() => addAhead('<div>', { base: '/', dirs, files: null })).toThrow(/head/);
  });
});
