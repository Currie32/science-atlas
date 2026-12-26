// Registers "Inside a neuron" where it stands in the registry: after the dendrite and before the synapse (places/index.js imports this file
// there; levels/index.js registers the other packaged levels). The order of the places is the order of the knowledge index and the places' list.
import { registerLevel } from '../index.js';

registerLevel('neuronCell');
