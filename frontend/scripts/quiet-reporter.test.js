// What `npm run test:quiet` says about a failure (scripts/quiet-reporter.mjs).
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { describeError, ownFrame } from './quiet-reporter.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HERE = fileURLToPath(import.meta.url);

describe('quiet reporter', () => {
  it('finds the first frame in our own code, past node_modules and node', () => {
    const stack = `Error: x\n    at Foo (${ROOT}/node_modules/a/b.js:1:2)\n    at node:internal/x:3:4\n    at file://${HERE}:6:7\n`;
    expect(ownFrame(stack, ROOT)).toEqual({ file: HERE, line: 6, column: 7 });
    expect(ownFrame('Error: x\n    at y (/elsewhere/z.js:1:1)', ROOT)).toBeNull();
  });
  it('keeps the message, the place, the code there and the diff, and cuts a huge one', () => {
    const out = describeError({ name: 'AssertionError', message: 'expected 1 to be 2', stack: `at ${HERE}:1:1`, diff: Array(200).fill('- a').join('\n') }, ROOT).join('\n');
    expect(out).toContain('AssertionError: expected 1 to be 2');
    expect(out).toContain('at scripts/quiet-reporter.test.js:1:1');
    expect(out).toContain('>    1 | // What `npm run test:quiet`');
    expect(out).toMatch(/\.\.\. 120 more lines/);
  });
});
