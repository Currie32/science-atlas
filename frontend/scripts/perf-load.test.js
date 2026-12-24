// @vitest-environment node
// Step perf-1: the pure parts of scripts/perf-load.mjs (arguments, the middle run, "can be turned", source maps, the profile summary).
import { describe, it, expect } from 'vitest';
import { parseArgs, turnableAt, quietFrom, middleBy, longestBlock, decodeMappings, segmentAt, originalFrame, shortSource, summarize, groupOf, frameLabel, fileName, kB } from './perf-load.mjs';

describe('arguments', () => {
  it('has the plan\'s defaults and reads every option', () => {
    expect(parseArgs(['http://x:1/'])).toEqual({ base: 'http://x:1', profile: 'phone', runs: 3, place: 'body', cpu: false, noDraw: false });
    expect(parseArgs(['http://x', '--profile=laptop', '--runs=1', '--place=none', '--cpu', '--no-draw']))
      .toEqual({ base: 'http://x', profile: 'laptop', runs: 1, place: '', cpu: true, noDraw: true });
  });
  it('refuses what it does not know', () => {
    expect(() => parseArgs([])).toThrow(/usage/);
    expect(() => parseArgs(['http://x', '--profile=tv'])).toThrow(/phone or laptop/);
    expect(() => parseArgs(['http://x', '--runs=0'])).toThrow(/--runs/);
    expect(() => parseArgs(['http://x', '--fast'])).toThrow(/unknown option/);
  });
});

describe('a level that can be turned', () => {
  it('is the first moment after the frame with a second free of long blocks', () => {
    expect(turnableAt(5000, [])).toBe(5000);
    expect(turnableAt(5000, [[1000, 3000]])).toBe(5000);                     // the block ended before the frame
    expect(turnableAt(5000, [[5200, 400]])).toBe(5600);                      // a block starts within the second
    expect(turnableAt(5000, [[6000, 500]])).toBe(5000);                      // exactly a second later: already quiet
    expect(turnableAt(5000, [[5500, 300], [6600, 300], [9000, 500]])).toBe(6900);
    expect(turnableAt(5000, [[4800, 400]])).toBe(5200);                      // the frame fell inside a block
  });
  it('is unknown when the watching ended before a quiet second passed', () => {
    expect(quietFrom(5000, [[5200, 400]], 7000)).toBe(5600);
    expect(quietFrom(5000, [[5200, 400]], 6000)).toBeNull();
  });
  it('picks the middle run and the longest block', () => {
    expect(middleBy([{ t: 9 }, { t: 3 }, { t: 5 }], r => r.t)).toEqual({ t: 5 });
    expect(middleBy([{ t: 9 }, { t: 3 }], r => r.t)).toEqual({ t: 3 });
    expect(longestBlock([[1, 300], [2, 900], [3, 400]])).toEqual([2, 900]);
    expect(longestBlock([])).toBeNull();
    expect(kB(596184)).toBe('596 kB');
    expect(kB(5386)).toBe('5.4 kB');
    expect(fileName('/explorer/levels/body.2d38f9cc58/data.bin')).toBe('body/data.bin');
    expect(fileName('/assets/index-a.js')).toBe('index-a.js');
    expect(fileName('/')).toBe('page');
  });
});

// two generated lines: column 0 -> source 0 line 0 col 0; column 4 -> line 2 col 2 with name 0; next line column 0 -> line 3
const MAPPINGS = 'AAAA,IAEEA;AACF';
describe('source maps', () => {
  const lines = decodeMappings(MAPPINGS);
  it('decodes relative fields, across lines', () => {
    expect(lines).toEqual([[[0, 0, 0, 0, -1], [4, 0, 2, 2, 0]], [[0, 0, 3, 0, -1]]]);
  });
  it('finds the segment that covers a position', () => {
    expect(segmentAt(lines, 0, 3).seg[2]).toBe(0);
    expect(segmentAt(lines, 0, 40).seg[2]).toBe(2);
    expect(segmentAt(lines, 5, 0)).toBeNull();
  });
  it('names a frame of the minified file by its source', () => {
    const map = { sources: ['../../src/lib/a.js'], sourcesContent: ['x\ny\n  function slow() {\n}'], names: ['slow'], lines };
    expect(originalFrame(map, { functionName: 'ab', lineNumber: 0, columnNumber: 6 })).toEqual({ name: 'slow', file: 'lib/a.js', line: 3 });
    expect(shortSource('../../node_modules/three/build/three.core.js')).toBe('node_modules/three/build/three.core.js');
  });
});

// a profile: root > top (a script's own code) > bake > blur; and a native draw under render
const frame = (functionName, url = 'http://s/a.js', lineNumber = 1, columnNumber = 1) => ({ functionName, url, lineNumber, columnNumber });
const PROFILE = {
  startTime: 0,
  nodes: [
    { id: 1, callFrame: frame('(root)', ''), children: [2, 5] },
    { id: 2, callFrame: frame('', 'http://s/a.js', 0, 0), children: [3] },
    { id: 3, callFrame: frame('bake'), children: [4] },
    { id: 4, callFrame: frame('blur') },
    { id: 5, callFrame: frame('drawElements', '') },
  ],
  samples: [4, 4, 3, 5],
  timeDeltas: [1000, 1000, 1000, 1000],
};

describe('the profile of a block', () => {
  const s = summarize(PROFILE, 0, 1e9, f => f.functionName || 'top', st => groupOf(st, () => null));
  it('adds own and inclusive time once per sample', () => {
    expect(s.total).toBe(3);   // the last sample has no following delta
    expect(s.self).toEqual([['blur', 2], ['bake', 1], ['drawElements', 0]]);
    expect(Object.fromEntries(s.inclusive)).toMatchObject({ '(root)': 3, top: 3, bake: 3, blur: 2 });
    expect(Object.fromEntries(s.fromTop)).toEqual({ bake: 3 });
  });
  it('keeps to the window asked for', () => {
    expect(summarize(PROFILE, 1500, 2500, f => f.functionName).total).toBe(1);
  });
  it('sorts samples into kinds', () => {
    expect(s.groups).toEqual({ 'module load (top-level code of a script)': 3 });
    expect(groupOf([frame('drawElements', '')], () => null)).toBe('compiling shaders and drawing');
    expect(groupOf([frame('x'), frame('y')], () => ({ name: 'getInstance', file: 'e.js', line: 1 }))).toBe('building a place');
    expect(groupOf([frame('(garbage collector)', '')], () => null)).toBe('garbage collection');
  });
  it('labels a script\'s own code and a frame with no map', () => {
    const { label } = frameLabel(new Map());
    expect(label(frame('', 'http://s/assets/a.js', 0, 0))).toBe('(top level of a.js)');
    expect(label(frame('f', 'http://s/assets/a.js', 2, 7))).toBe('f a.js:3:7');
  });
});
