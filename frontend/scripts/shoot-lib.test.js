// @vitest-environment node
// Step h8: the port check's choice of URLs and the blank-shot retake shared by shoot-body.mjs and shoot-steps.mjs.
import { describe, it, expect } from 'vitest';
import { Buffer } from 'node:buffer';
import { canCheckUrl, blankBytes, shootUntilNotBlank } from './shoot-lib.mjs';

describe('which base URLs the port check tries', () => {
  it('tries local servers', () => {
    for (const u of ['http://localhost:5231', 'http://127.0.0.1:5237/', 'http://[::1]:5231', 'https://localhost']) expect(canCheckUrl(u), u).toBe(true);
  });
  it('skips another machine (Node fetch ignores HTTPS_PROXY)', () => {
    for (const u of ['https://science-atlas-32.web.app', 'http://192.168.1.4:5231', 'http://localhost.example.com']) expect(canCheckUrl(u), u).toBe(false);
  });
  it('still tries (and so refuses) a URL it cannot read', () => {
    for (const u of [undefined, '', 'localhost:5231', '127.0.0.1:5231']) expect(canCheckUrl(u), String(u)).toBe(true);
  });
});

describe('a blank shot is taken again', () => {
  const run = async sizes => {
    const lines = []; let takes = 0, again = 0;
    const shot = await shootUntilNotBlank('face', async () => ({ png: Buffer.alloc(sizes[takes++]), w: takes }), { limit: 100, pause: 0, again: () => { again++; }, log: (...a) => lines.push(a.join(' ')) });
    return { shot, takes, again, lines };
  };
  it('takes a good shot once', async () => {
    const r = await run([200]);
    expect([r.takes, r.again, r.shot.blank, r.lines]).toEqual([1, 0, false, []]);
  });
  it('retakes a blank one and keeps the good take', async () => {
    const r = await run([9, 200]);
    expect([r.takes, r.again, r.shot.blank, r.shot.w, r.shot.png.length]).toEqual([2, 1, false, 2, 200]);
    expect(r.lines).toEqual(['face blank (9 bytes): retake 1']);
  });
  it('gives up after two retakes and says it is still blank', async () => {
    const r = await run([9, 9, 9]);
    expect([r.takes, r.again, r.shot.blank]).toEqual([3, 2, true]);
    expect(r.lines).toEqual(['face blank (9 bytes): retake 1', 'face blank (9 bytes): retake 2']);
  });
  it('takes the limit from BLANK_KB', () => {
    expect(blankBytes({})).toBe(15360);
    expect(blankBytes({ BLANK_KB: '2' })).toBe(2048);
  });
});
