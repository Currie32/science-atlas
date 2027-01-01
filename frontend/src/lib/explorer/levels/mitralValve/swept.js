// Where the beat takes the parts of the mitral valve (step mv-3a), for the camera's distance (keepOff.js). Run by the bake, from the numbers
// as the page decodes them, and by the tests; the browser gets only the result: which voxels of keepOff's grid hold such a place, one bit
// each. The places are the parts' at many moments of the beat (MOMENTS: twenty-four evenly through it and the turns of its course),
// thinned to one point in each small cell, which is all the voxels need: the wall's (all that only the warp moves) by the warp, the
// leaflets' and cords' by motion.js.
import { warp } from '../../kit/heart/warp.js';
import { beat, BEAT, EVENTS } from '../../kit/heart/beat.js';
import { keepOff, boundsOf, gridOf, voxels, FINE } from './keepOff.js';

export const MOMENTS = [...new Set([...Array.from({ length: 24 }, (_, i) => (i * BEAT.period) / 24), 150, EVENTS.ejectionEnd, EVENTS.mitralOpen, EVENTS.firstPeak, EVENTS.pauseStart])].sort((a, b) => a - b);
const THIN = 1.25;   // mm
function thin(positions, cell = THIN) {
  const seen = new Set(), out = [];
  for (const P of positions) for (let i = 0; i < P.length; i += 3) {
    const k = ((Math.floor(P[i] / cell) + 512) * 1024 + Math.floor(P[i + 1] / cell) + 512) * 1024 + Math.floor(P[i + 2] / cell) + 512;
    if (!seen.has(k)) { seen.add(k); out.push(P[i], P[i + 1], P[i + 2]); }
  }
  return Float32Array.from(out);
}
const split = positions => {
  const names = Object.keys(positions), of = fine => names.filter(n => FINE.includes(n) === fine).map(n => positions[n]);
  return { valve: of(true), walls: of(false) };
};

// positions: { name: positions } of every mesh; motion, rest: as motion.js takes them (the leaflets' and cords' moves)
// -> { lo, hi, bits } as keepOff takes them
export function sweptPlaces(positions, motion, rest, moments = MOMENTS) {
  const { valve, walls } = split(positions), wall = thin(walls), places = [], p = [0, 0, 0], q = [0, 0, 0];
  const out = Object.fromEntries(Object.entries(rest).map(([n, a]) => [n, { position: a.position.slice(), normal: a.normal.slice() }]));
  for (const ms of moments) {
    const s = beat(ms), W = new Float32Array(wall.length);
    for (let i = 0; i < wall.length; i += 3) { p[0] = wall[i]; p[1] = wall[i + 1]; p[2] = wall[i + 2]; warp(p, s, q); W.set(q, i); }
    motion.apply(s, out);
    places.push(W, thin(FINE.map(n => out[n].position)));
  }
  const { lo, hi } = boundsOf(places);
  const grid = gridOf(boundsOf([...valve, ...walls, lo, hi])), at = voxels(places, grid), bits = new Uint8Array(Math.ceil(grid.total / 8));
  for (let i = 0; i < grid.total; i++) if (at[i]) bits[i >> 3] |= 1 << (i & 7);
  return { lo, hi, bits };
}

// keepOff with the beat's places worked out here (the tests)
export function keepOffBeating(positions, motion, rest) {
  const { valve, walls } = split(positions);
  return keepOff(valve, walls, sweptPlaces(positions, motion, rest));
}
