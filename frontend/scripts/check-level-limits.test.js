// @vitest-environment node
// Step mob-10: the pure parts of scripts/check-level-limits.mjs (arguments, scaling, the middle of three, comparing, the limits
// file, a level missing from it, writing the counted limits) and the committed scripts/level-limits.json.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LEVELS } from './perf-levels.mjs';
import { LIMITS_FILE, parseArgs, fileProblems, scaled, middleRuns, judge, lineFor, countedLimits, withCounted, formatFile } from './check-level-limits.mjs';

const file = () => ({
  note: 'x', calibrationMs: 200, targets: { open: 4000, block: 500 }, margin: { triangles: 0.03, calls: 0.1 },
  levels: {
    body: { triangles: 162000, calls: 34, open: 4000, block: 500 },
    nucleosome: { triangles: 3257000, calls: 21, open: 5000, block: 500, why: 'over the target' },
  },
});
const measured = (more = {}) => ({ triangles: 157000, calls: 31, open: 2500, block: 100, factor: 1, errors: [], ...more });

describe('arguments', () => {
  it('measures every level by default, or those named', () => {
    expect(parseArgs([])).toEqual({ only: LEVELS, write: false });
    expect(parseArgs(['--only=body,dna', '--write'])).toEqual({ only: ['body', 'dna'], write: true });
  });
  it('refuses what it does not know', () => {
    expect(() => parseArgs(['--only=liver'])).toThrow(/unknown level liver/);
    expect(() => parseArgs(['--only='])).toThrow(/no level/);
    expect(() => parseArgs(['--fast'])).toThrow(/unknown option/);
  });
});

describe('scaling', () => {
  it('divides the times, not the counts, by how slow the machine was', () => {
    const m = scaled({ triangles: 10, calls: 2, open: 6000, block: 900, calibration: 300 }, 200);
    expect(m).toMatchObject({ factor: 1.5, open: 4000, block: 600, triangles: 10, calls: 2 });
  });
  it('keeps "never quiet" as it is', () => {
    expect(scaled({ open: null, block: 100, calibration: 200 }, 200).open).toBe(null);
  });
  it('takes the middle of three runs, number by number', () => {
    const m = middleRuns([measured({ open: 5000, block: 100, factor: 1 }), measured({ open: 3000, block: 900, factor: 2 }), measured({ open: 4000, block: 300, factor: 3 })]);
    expect(m).toMatchObject({ open: 4000, block: 300, factor: 2, runs: 3, triangles: 157000 });
  });
  it('counts a run that never became quiet as the slowest', () => {
    expect(middleRuns([measured({ open: null }), measured({ open: 3000 }), measured({ open: 3500 })]).open).toBe(3500);
    expect(middleRuns([measured({ open: null }), measured({ open: null }), measured({ open: 3500 })]).open).toBe(null);
  });
});

describe('comparing', () => {
  const limits = file().levels.body;
  it('passes a level at or under its limits', () => {
    expect(judge('body', measured(), limits)).toEqual([]);
    expect(judge('body', measured({ triangles: 162000, calls: 34, open: 4000, block: 500 }), limits)).toEqual([]);
  });
  it('names the level, the number and by how much', () => {
    const bad = judge('body', measured({ triangles: 170000, open: 5000 }), limits);
    expect(bad.map(b => b.key)).toEqual(['triangles', 'open']);
    expect(bad[0].message).toBe('body: triangles 170k, limit 162k, over by 8.0k (5 %)');
    expect(bad[1].message).toBe('body: open time (scaled) 5.00 s, limit 4.00 s, over by 1.00 s (25 %)');
    expect(judge('body', measured({ calls: 40 }), limits)[0].message).toBe('body: draw calls 40, limit 34, over by 6 (18 %)');
    expect(judge('body', measured({ block: 800 }), limits)[0].message).toMatch(/longest block after opening/);
  });
  it('fails a level that never became quiet, one that could not be measured and one that threw', () => {
    expect(judge('body', measured({ open: null }), limits)[0].message).toMatch(/never became quiet/);
    expect(judge('body', { failed: 'no frame' }, limits)).toEqual([{ id: 'body', key: 'measure', message: 'body: could not be measured: no frame' }]);
    expect(judge('body', measured({ errors: ['exception: boom'] }), limits)[0].message).toBe('body: exception: boom');
  });
  it('fails a level that is not in the file', () => {
    const bad = judge('dna', measured(), file().levels.dna);
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ key: 'missing' });
    expect(bad[0].message).toMatch(/^dna: no limits in level-limits\.json/);
  });
  it('prints one line a level', () => {
    const m = measured({ open: 5000 }), line = lineFor('body', m, limits, judge('body', m, limits));
    expect(line).toBe('body             FAIL  triangles 157k (162k)  calls 31 (34)  open 5.00 s (4.00 s) OVER  block 0.10 s (0.50 s)  machine x1.00');
    expect(lineFor('body', measured(), limits, [])).toMatch(/^body {13}ok {4}triangles/);
    expect(lineFor('body', { failed: 'no frame' }, limits, [{ key: 'measure' }])).toBe('body             FAIL  no frame');
  });
});

describe('the limits file', () => {
  it('asks for a reason when a limit is over its target', () => {
    const f = file();
    expect(fileProblems(f)).toEqual([]);
    delete f.levels.nucleosome.why;
    expect(fileProblems(f)).toEqual(['nucleosome: open is over the target and has no "why"']);
  });
  it('finds missing numbers and levels that do not exist', () => {
    const f = file();
    delete f.levels.body.calls;
    f.levels.liver = { triangles: 1, calls: 1, open: 1, block: 1 };
    delete f.calibrationMs;
    expect(fileProblems(f)).toEqual(['calibrationMs is missing', 'body: calls is missing', 'liver: there is no such level']);
  });
  it('sets the counted limits with the margin, at least one draw call more', () => {
    expect(countedLimits({ triangles: 100000, calls: 100 }, { triangles: 0.03, calls: 0.1 })).toEqual({ triangles: 103000, calls: 110 });
    expect(countedLimits({ triangles: 156712, calls: 8 }, { triangles: 0.03, calls: 0.05 })).toEqual({ triangles: 162000, calls: 9 });
  });
  it('writes only the counted numbers, and gives a new level the targets', () => {
    const out = withCounted(file(), { nucleosome: { triangles: 1000000, calls: 10 }, brain: { triangles: 1000, calls: 1 } });
    expect(out.levels.nucleosome).toEqual({ triangles: 1030000, calls: 11, open: 5000, block: 500, why: 'over the target' });
    expect(out.levels.brain).toEqual({ triangles: 2000, calls: 2, open: 4000, block: 500 });
    expect(out.levels.body).toEqual(file().levels.body);
    expect(Object.keys(out.levels)).toEqual(['body', 'brain', 'nucleosome']);
  });
  it('writes a file that reads back the same, one line a level', () => {
    const text = formatFile(file());
    expect(JSON.parse(text)).toEqual(file());
    expect(text).toContain('\n    "body": { "triangles": 162000, "calls": 34, "open": 4000, "block": 500 },\n');
  });
  it('the committed file is sound, lists every level and is written as --write writes it', () => {
    const text = readFileSync(LIMITS_FILE, 'utf8'), f = JSON.parse(text);
    expect(fileProblems(f)).toEqual([]);
    expect(Object.keys(f.levels)).toEqual(LEVELS);
    expect(formatFile(f)).toBe(text);
  });
});
