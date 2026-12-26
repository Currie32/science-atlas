// The glow that marks where a child place sits (step glow-1). The glow is a light added on top of the picture, so it must never hide
// the child: a child too small to see keeps it, one already plain to see is marked by its button only. r is the child's radius and dist
// the camera's distance from its target, both in the place's units; `guided` is true while a tour step is being shown.
export const GLOW_SHARE = 0.06;   // the glow's width over dist: a steady size on the screen
export const GLOW_FULL = 0.008;   // r / dist up to here: the whole glow
export const GLOW_GONE = 0.02;    // r / dist from here: no glow
export function markerGlow(r, dist, guided = false) {
  const t = Math.min(1, Math.max(0, (r / dist - GLOW_FULL) / (GLOW_GONE - GLOW_FULL)));
  return { size: dist * GLOW_SHARE, opacity: 0.95 * (1 - t * t * (3 - 2 * t)) * (guided ? 0.25 : 1) };
}
