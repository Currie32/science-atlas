// The synapse's numbers that other levels hang on, in a file with no generator and no registration, so that the bakes of the cell
// membrane and the AMPA receptor (levels/membrane, levels/ampa) can import them without places/synapse.js, which re-exports them.
// Scene units of the synapse: 1 unit is 150 nm; y = 0 is the middle of the cleft.
export const TOP = -0.065;         // the postsynaptic membrane (the presynaptic one, BOT, is at +0.065): cleft 0.13 units = 20 nm
export const MID = 0.0225;         // half the drawn membrane thickness: proteins are centred on the middle of the bilayer
// where the cell membrane level hangs: on the spine membrane, beside the receptors
export const MEMBRANE_ANCHOR = [0.02, TOP - MID, -0.02];
// where the AMPA receptor level hangs: on one receptor in the spine membrane (the third healthy receptor, present in both variants)
export const AMPA_ANCHOR = [-0.14, TOP - MID, -0.1];
