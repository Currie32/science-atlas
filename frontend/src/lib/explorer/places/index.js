// Importing this file registers every place.
import { registerLevel } from '../levels/index.js';   // the level packages (the brain first, then the body and the others)
import '../levels/dendrite/register.js';
import '../levels/neuronCell/register.js';
import '../levels/synapse/register.js';
import '../levels/actionPotential/register.js';

// the cell membrane and the AMPA receptor are level packages, registered here (after the imports above have run) to keep their
// place in the order
registerLevel('membrane');
registerLevel('ampa');
