// Registers every packaged level (levels.json, written by npm run bake:levels) in the place registry. A packaged place
// has everything the registry and the engine need at once (name, text, camera, anchor, timeline with its labels, ...) and
// a `pkg` instead of a build(); loader.js adds build() once the package is loaded. Importing this file registers them.
import { register } from '../registry.js';
import LEVELS from './levels.json';

// The registry keeps the order of registration (the knowledge index and the places' list follow it). The brain was the first place
// of the registry when it was built in the page, so it is still registered first; "CA1 neurons" and "A whole neuron" were registered
// after all the packaged ones, so they are still last.
const LATE = ['neurons', 'neuron'];   // in this order
const rank = id => (id === 'brain' ? -1 : LATE.indexOf(id) + 1);
// the cell membrane and the AMPA receptor were registered after the action potential, a place built in the page: places/index.js
// registers them there
const AFTER_PLACES = ['membrane', 'ampa'];
const order = Object.keys(LEVELS.levels).filter(id => !AFTER_PLACES.includes(id)).sort((a, b) => rank(a) - rank(b));
export function registerLevel(id) {
  const e = LEVELS.levels[id];
  register({ ...e.place, id, pkg: { dir: e.dir, hash: e.hash } });
}
order.forEach(registerLevel);

// a named point of a packaged level (e.g. 'ca1Anchor' of the hippocampus), for the places that hang something on it
export const levelPoint = (id, name) => {
  const p = LEVELS.levels[id]?.place.points?.[name];
  if (!p) throw new Error(`level ${id} has no point "${name}"`);
  return p;
};
