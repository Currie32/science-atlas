// The four CA1 pyramidal cells of the "CA1 neurons" level, grown here (Node only: levels/neurons/bake.js draws them, and
// levels/neuron/bake.js hangs "A whole neuron" on the second one's cell body). Same seed and draws as when the level was built in the page.
import * as THREE from 'three';
import { createRng } from '../../rng.js';
import { growPyramidal } from '../../kit/neuron.js';

const SOMA_Y = -3.6;
const XS = [-4.3, -1.5, 1.4, 4.2];

export const CELLS = (() => {
  const rng = createRng('neurons-grown');
  return XS.map(x => growPyramidal(rng, new THREE.Vector3(x + rng.range(-0.3, 0.3), SOMA_Y + rng.range(-0.25, 0.25), rng.range(-0.8, 0.8)), { apicalLength: 8 + rng.range(-0.8, 1.2), obliques: 7 }));
})();
// the middle of the second neuron's cell body: the "A whole neuron" level hangs here (the point `neuronAnchor` of the package)
export const NEURON_ANCHOR = [CELLS[1].soma.x, CELLS[1].soma.y, CELLS[1].soma.z];
