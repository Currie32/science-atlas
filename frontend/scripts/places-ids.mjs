// Prints the ids of every place in the registry as a JSON array (read from the code, never typed by hand).
// Run with vite-node (the places import three.js and JSON); check-places-load.mjs runs it for you.
//   npx vite-node scripts/places-ids.mjs
import '../src/lib/explorer/places/index.js';
import * as registry from '../src/lib/explorer/registry.js';

console.log(JSON.stringify(registry.all().map(p => p.id)));
