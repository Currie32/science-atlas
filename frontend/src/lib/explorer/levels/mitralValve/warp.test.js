// The warp of space in GLSL (the shaders of the wall, muscles and sheets) against the same in JavaScript (step mv-3a part 2a). The GLSL
// keeps to numbers and the parts of vectors, so that a few substitutions make it JavaScript.
import { describe, it, expect } from 'vitest';
import { warp, warpValues, WARP_GLSL, MUSCLE_AXES } from '../../kit/heart/warp.js';
import { beat, STILL, BEAT } from '../../kit/heart/beat.js';

function translate(glsl) {
  const js = glsl
    .replace(/\/\/.*$/gm, '')
    .replace(/uniform [^;]*;/g, '')
    .replace(/^(?:float|vec2|vec3) (\w+)\(([^)]*)\)/gm, (_, name, args) => `function ${name}(${args.split(',').map(a => a.trim().split(/\s+/)[1]).join(', ')})`)
    .replace(/\b(?:float|vec2|vec3|bool) (?=\w+\s*[=;])/g, 'let ');
  const make = new Function('uRing', 'uEmpty', 'vec2', 'vec3', 'clamp', 'mix', 'min', 'max', 'abs', 'pow', 'sqrt', 'length', js + '\nreturn beatWarp;');
  const vec2 = (x, y) => ({ x, y }), vec3 = (x, y, z) => ({ x, y, z });
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, length = v => Math.hypot(v.x, v.y);
  return s => {
    const u = warpValues(s), f = make(vec3(...u.ring), vec2(...u.empty), vec2, vec3, clamp, mix, Math.min, Math.max, Math.abs, Math.pow, Math.sqrt, length);
    return p => { const q = f(vec3(...p)); return [q.x, q.y, q.z]; };
  };
}

// points all through the heart, close round the muscles' axes too
const POINTS = [];
for (let x = -45; x <= 45; x += 5) for (let y = -104; y <= 32; y += 4) for (let z = -42; z <= 42; z += 6) POINTS.push([x + 0.13, y + 0.07, z - 0.11]);
for (const m of MUSCLE_AXES) for (const q of [m.base, m.fork, m.top]) for (let k = 0; k < 40; k++) POINTS.push([q[0] + 9 * Math.sin(k), q[1] + 7 * Math.cos(k * 1.7), q[2] + 9 * Math.cos(k * 0.6)]);

describe('the warp of space in the shaders', () => {
  it('gives the same point as the JavaScript within 0.01 mm at 24 moments', () => {
    const run = translate(WARP_GLSL);
    let worst = 0;
    for (let i = 0; i < 24; i++) {
      const s = beat(i * BEAT.period / 24), f = run(s), q = [0, 0, 0];
      for (const p of POINTS) { const a = f(p); warp(p, s, q); worst = Math.max(worst, Math.hypot(a[0] - q[0], a[1] - q[1], a[2] - q[2])); }
    }
    expect(worst).toBeLessThan(0.01);
  });
  it('leaves every point exactly where it is in the still state', () => {
    const f = translate(WARP_GLSL)(STILL);
    for (const p of POINTS) expect(f(p)).toEqual(p);
  });
});
