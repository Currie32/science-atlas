// The colours of "Inside a neuron" and of the children that hang in it. No generator here: the level's runtime, its bake and the children's
// bakes all import them from this file, so they cannot drift apart.
import * as THREE from 'three';
import { PAL } from '../neuronView.js';

export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
export const hex = c => '#' + new THREE.Color(c).getHexString();
// the inner face of the membrane: a paler tone of the same pink (of the same palette entry, thin and thick)
export const lighter = pal => ({ real: pal.real.map(c => mix(c, 0xffffff, 0.18)), stain: pal.stain });

export const COL = {
  rim: mix(PAL.soma.real[1], 0x000000, 0.5),
  nucOuter: 0x8d94bd, nucLining: 0xd9d3ea, chromatin: 0x56628f, euchromatin: 0x9aa3cc, nucleolus: 0x7b4f7a, envRim: 0x4d4a78,
  rer: 0x73a7b8, ribo: 0x33485a, ser: 0xc6d392, golgi: 0xd6b052, ves: 0xcdb1d9, coated: 0xb8a0d0,
  mitoOut: 0xd48a5a, mitoMatrix: 0xe9bb95, crista: 0xb4633f, cristaLumen: 0xe3a88a, mitoOuterOp: 0.68, mitoRim: 0x8f5238, lyso: 0x8b8444,
  mt: 0x6faf8c, nf: 0xbba9d1, cargo: 0xd98fb5, motor: 0x8f7bb0,
};
export const LINING = lighter(PAL.soma);
export const GRAIN = 0x7f6a76;   // the cytosol grain (a faint mix of small proteins)
