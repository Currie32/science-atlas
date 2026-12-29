// @vitest-environment node
// Step mob-1: the pure parts of scripts/perf-levels.mjs (arguments, the walk, the frame times, the GPU byte counter, the tables).
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as registry from '../src/lib/explorer/registry.js';
import '../src/lib/explorer/places/index.js';
import { LEVELS, ROUTE, BEING_CHANGED, parseArgs, median, frameTimes, frameSpread, touchTable, installGlMeter, holdPixelRatio, processMemory, worstOver, openTable, memoryTable, readRows, mb, sumGpu } from './perf-levels.mjs';

describe('levels and the walk', () => {
  it('lists every registered place', () => {
    expect([...LEVELS].sort()).toEqual(registry.all().map(p => p.id).sort());
    for (const id of BEING_CHANGED) expect(LEVELS).toContain(id);
  });
  it('walks down and up, one parent or child at a time, through every level', () => {
    expect(new Set(ROUTE)).toEqual(new Set(LEVELS.filter(id => !registry.get(id).detached)));   // a detached place (the mitral valve) has no parent to walk to
    for (let k = 1; k < ROUTE.length; k++) {
      const a = registry.get(ROUTE[k - 1]), b = registry.get(ROUTE[k]);
      expect(b.parent === a.id || a.parent === b.id, `${a.id} > ${b.id}`).toBe(true);
    }
    expect(ROUTE[0]).toBe('body');
    expect(ROUTE[ROUTE.length - 1]).toBe('body');
  });
});

describe('arguments', () => {
  it('reads the options and keeps the whole list by default', () => {
    expect(parseArgs(['http://x/']).only).toEqual(LEVELS);
    expect(parseArgs(['http://x', '--only=body,dna', '--tag=r2', '--walk', '--laps=2'])).toEqual({ base: 'http://x', only: ['body', 'dna'], tag: 'r2', walk: true, drag: false, laps: 2, table: false });
    expect(parseArgs(['http://x', '--drag']).drag).toBe(true);
    expect(parseArgs(['--table']).table).toBe(true);
  });
  it('refuses what it does not know', () => {
    expect(() => parseArgs([])).toThrow(/usage/);
    expect(() => parseArgs(['http://x', '--only=liver'])).toThrow(/unknown level/);
    expect(() => parseArgs(['http://x', '--laps=0'])).toThrow(/--laps/);
    expect(() => parseArgs(['http://x', '--fast'])).toThrow(/unknown option/);
  });
});

describe('frame times', () => {
  it('takes the middle one', () => {
    expect(median([5, 1, 9])).toBe(5);
    expect(median([4, 2])).toBe(3);
    expect(median([])).toBe(null);
  });
  it('leaves the warm-up frames out, unless too few are left', () => {
    expect(frameTimes([0, 100, 200, 210, 220, 230, 240, 250])).toEqual([10, 10, 10, 10, 10]);
    expect(frameTimes([0, 500, 900])).toEqual([400]);
  });
  it('gives the middle, the 9-in-10 and the longest gap of a drag', () => {
    const times = [0];
    for (let k = 1; k <= 20; k++) times.push(times[k - 1] + (k <= 17 ? 16 : 100));
    expect(frameSpread(times)).toEqual({ n: 20, median: 16, p90: 100, max: 100 });
    expect(frameSpread([5])).toBe(null);
  });
});

// a WebGL2 context that only remembers it was called
function fakeGl() {
  const names = ['activeTexture', 'bindTexture', 'bindBuffer', 'bindBufferBase', 'bindRenderbuffer', 'bufferData', 'deleteBuffer', 'texStorage2D', 'texStorage3D', 'texImage2D', 'texImage3D', 'compressedTexImage2D', 'generateMipmap', 'deleteTexture', 'framebufferTexture2D', 'framebufferTextureLayer', 'renderbufferStorage', 'renderbufferStorageMultisample', 'deleteRenderbuffer'];
  const proto = Object.fromEntries(names.map(n => [n, function () { return n; }]));
  return proto;
}
const RGBA8 = 0x8058, RGBA16F = 0x881a, DEPTH24 = 0x81a6, TEX_2D = 0x0de1;

describe('the GPU byte counter', () => {
  it('counts buffers, textures and render targets, and forgets what is deleted', () => {
    const gl = fakeGl(), win = {};
    installGlMeter(gl, win);
    const vbo = {}, tex = {}, rt = {}, rbo = {};
    gl.bindBuffer(0x8892, vbo);
    expect(gl.bufferData(0x8892, new Float32Array(9), 0x88e4)).toBe('bufferData');   // the real call is still made
    gl.activeTexture(0x84c0);
    gl.bindTexture(TEX_2D, tex);
    gl.texImage2D(TEX_2D, 0, RGBA8, 4, 4, 0, 0x1908, 0x1401, null);
    gl.generateMipmap(TEX_2D);
    gl.bindTexture(TEX_2D, rt);
    gl.texStorage2D(TEX_2D, 1, RGBA16F, 10, 10);
    gl.framebufferTexture2D(0x8d40, 0x8ce0, TEX_2D, rt, 0);
    gl.bindRenderbuffer(0x8d41, rbo);
    gl.renderbufferStorageMultisample(0x8d41, 4, DEPTH24, 10, 10);
    const g = win.__gpu();
    expect(g.buffers).toBe(36);
    expect(g.textures).toBeCloseTo(64 * 4 / 3, 5);
    expect(g.targets).toBe(800 + 1600);
    expect(sumGpu(g)).toBeCloseTo(36 + 64 * 4 / 3 + 2400, 5);
    gl.deleteBuffer(vbo); gl.deleteTexture(tex); gl.deleteTexture(rt); gl.deleteRenderbuffer(rbo);
    expect(win.__gpu()).toMatchObject({ buffers: 0, textures: 0, targets: 0 });
  });
  it('counts an image upload by its size and the unsized format', () => {
    const gl = fakeGl(), win = {};
    installGlMeter(gl, win);
    gl.bindTexture(TEX_2D, {});
    gl.texImage2D(TEX_2D, 0, 0x1908, 0x1908, 0x1401, { width: 8, height: 2 });
    expect(win.__gpu().textures).toBe(64);
  });
  it('lists the big render targets', () => {
    const gl = fakeGl(), win = {};
    installGlMeter(gl, win);
    gl.bindRenderbuffer(0x8d41, {});
    gl.renderbufferStorageMultisample(0x8d41, 4, RGBA16F, 824, 1734);
    expect(win.__gpu().big).toEqual([['buffer 824x1734 x4 0x881a', 824 * 1734 * 8 * 4]]);
  });
  it('keeps the first pixel ratio the renderer is given', () => {
    const win = {}, seen = [];
    holdPixelRatio(win);
    const renderer = { setPixelRatio: v => seen.push(v) };
    win.__bxRenderer = renderer;
    renderer.setPixelRatio(2);
    renderer.setPixelRatio(0.75);
    expect(seen).toEqual([2]);
    renderer.__held(0.75);
    expect(seen).toEqual([2, 0.75]);
    expect(win.__bxRenderer).toBe(renderer);
  });
});

describe('the processes', () => {
  it('adds up the proportional memory of the renderer and GPU processes under Chrome', () => {
    const dir = mkdtempSync(join(tmpdir(), 'proc-'));
    const make = (pid, ppid, cmd, pss) => {
      mkdirSync(join(dir, String(pid)));
      writeFileSync(join(dir, String(pid), 'stat'), `${pid} (chrome) S ${ppid} 0 0`);
      writeFileSync(join(dir, String(pid), 'cmdline'), cmd);
      writeFileSync(join(dir, String(pid), 'smaps_rollup'), `Rss: 999 kB\nPss: ${pss} kB\n`);
    };
    try {
      make(100, 1, 'chrome', 1);
      make(101, 100, 'chrome\0--type=zygote', 5);
      make(102, 101, 'chrome\0--type=renderer', 10);
      make(103, 100, 'chrome\0--type=gpu-process', 20);
      make(200, 1, 'chrome\0--type=renderer', 40);   // another Chrome's
      expect(processMemory(100, dir)).toEqual({ renderer: 10 * 1024, gpu: 20 * 1024 });
      expect(processMemory(100, join(dir, 'none'))).toBe(null);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

const row = (id, over = {}) => ({
  id,
  drawn: { turnable: 6000, longest: 900, longestAfter: 200, bytes: 2e6, ownBytes: 1e6, view: { triangles: 156714, calls: 32 }, memory: { gpu: { buffers: 2e6, textures: 1e5, targets: 1e8 }, heap: 9e6, arrays: 1e7 }, peak: { renderer: 2e8 }, turn: { median: 280 }, lowPr: { median: 100 } },
  nodraw: { turnable: 4000, longest: 800, longestAfter: 100, turn: { median: 17 } },
  ...over,
});

describe('the tables and the ranking', () => {
  it('ranks by the worst figure over the targets; a hung or never quiet level first', () => {
    expect(worstOver(row('body'))).toBeCloseTo(1, 5);
    expect(worstOver(row('body', { nodraw: { turnable: 2000, longestAfter: 1500, turn: { median: 17 } } }))).toBeCloseTo(3, 5);
    expect(worstOver(row('body', { nodraw: { turnable: null, longestAfter: 0 } }))).toBe(Infinity);
    expect(worstOver(row('body', { nodraw: { failed: 'hung' } }))).toBe(Infinity);
    expect(worstOver(row('body', { drawn: { failed: 'hung' } }))).toBe(Infinity);
  });
  it('writes a row for each level, marking those being changed, and a hung one as such', () => {
    const t = openTable([row('membrane'), row('dna', { drawn: { failed: 'hung: no answer in 480 s' } })]);
    expect(t).toContain('| membrane * | 6.0 / 4.0 |');
    expect(t).toContain('157 / -');
    expect(t).toContain('| dna | hung: no answer in 480 s');
    const m = memoryTable([row('body')]);
    expect(m).toContain('| body | 2.0 + 0.1 + 100 |');
    expect(m).toContain('| 280 (100) | 17 | - |');
    expect(mb(null)).toBe('-');
  });
  it('writes the drag and the untouched spell of the levels that have them', () => {
    const t = touchTable([row('dna', { touch: { drag: { median: 16.4, p90: 80, max: 120 }, idle: { n: 4, longest: 181 } } }), row('body'), row('brain', { touch: { failed: 'hung' } })]);
    expect(t).toContain('| dna | 16 / 80 / 120 | 4 (181) |');
    expect(t).toContain('| brain | hung |');
    expect(t).not.toContain('body');
  });
  it('reads the saved levels of one tag in the order of the list', () => {
    const dir = mkdtempSync(join(tmpdir(), 'perf-'));
    try {
      for (const id of ['dna', 'body']) writeFileSync(join(dir, `${id}.json`), JSON.stringify({ id }));
      writeFileSync(join(dir, 'body-r2.json'), JSON.stringify({ id: 'body', r2: true }));
      expect(readRows('', dir).map(r => r.id)).toEqual(['body', 'dna']);
      expect(readRows('r2', dir)).toEqual([{ id: 'body', r2: true }]);
      writeFileSync(join(dir, 'dna-drag.json'), JSON.stringify({ id: 'dna', idle: { n: 0 } }));
      expect(readRows('', dir).map(r => r.touch?.id)).toEqual([undefined, 'dna']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
