// The dendrite's numbers that the synapse hangs on, in a file with no generator and no registration, so that the synapse's bake (levels/synapse) can import
// them without the dendrite's generator (levels/dendrite/bake.js, run in Node only; step perf-9).
// Scene units of the dendrite: 1 unit is 1 µm; the shaft runs along x.
export const R = 0.5;                                  // shaft radius
export const SYNAPSE_ANCHOR = [0, R + 1.2 + 0.04, 0];  // cleft of the designated spine (head top at 1.2 above the base)
