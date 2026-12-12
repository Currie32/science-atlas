// A test cell for the packer (kit/cell/pack.js): a plain ellipsoid about 20 x 14 x 10 um with a nucleus. It is not a real cell type and no
// place uses it; it only proves the packer. Every kind carries a noSource note.
const SEMI = [10, 7, 5];                                // semi-axes of the cell (um)
// signed distance of the ellipsoid, first order (negative inside)
function ellipsoidSd(x, y, z) {
  const px = x / SEMI[0], py = y / SEMI[1], pz = z / SEMI[2];
  const k0 = Math.hypot(px, py, pz), k1 = Math.hypot(px / SEMI[0], py / SEMI[1], pz / SEMI[2]);
  return k1 < 1e-12 ? -Math.min(...SEMI) : k0 * (k0 - 1) / k1;
}
const noSource = 'test cell for the packer, not a real cell type';

export const TEST_CELL = {
  id: 'testCell',
  name: 'Test cell (packer test, not a real cell)',
  shape: {
    sd: ellipsoidSd,
    cutZ: 10,
    near: { x: 12, y: 9, z: 6 },
    body: { x: [-10, 10], y: [-7, 7], z: [-5, 5] },
  },
  nucleus: { centre: [-2, 0, 0], radii: [4, 3.5, 3], gap: 0.1 },
  pack: {
    mitochondria: { volumeFraction: 0.20, length: [1.0, 2.0], width: [0.4, 0.6], noSource },
    lysosomes: { count: 30, radius: [0.18, 0.27], noSource },
    peroxisomes: { count: 60, radius: [0.1, 0.25], noSource },
    vesicles: { count: 400, radius: [0.025, 0.045], noSource },
  },
  clearances: { mitoWall: 0.1, lysoWall: 0.1, peroxWall: 0.1, vesicleWall: 0.05, packApart: 0.02 },
  streams: [{ key: 'pack', name: 'testCell-pack' }],
};
