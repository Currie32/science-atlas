// The materials of the inside of a cell (kit/cell/build/*.js makes the meshes; a level package's runtime makes the same ones from the decoded
// data) and the thin cut lines, whose width follows the zoom. No generator here, so the browser can import it. Each call makes a new material.
import * as THREE from 'three';
import { phys, grain, MATRIX_GRAIN, OUTER_GRAIN } from '../materials.js';
import { InstSet } from '../instances.js';

export const BIG = 120;
export const mat = (c, o = {}) => phys(c, { r: 0.6, clip: true, ...o });

export const MATS = {
  line: color => mat(color, { r: 0.6, clip: false }),
  envOuter: color => mat(color, { r: 0.5, side: THREE.FrontSide }),
  nucLining: color => mat(color, { r: 0.9, side: THREE.BackSide }),   // the mesh gets vertexColors (mottle)
  pore: () => mat(0x6f77a6, { r: 0.55, side: THREE.DoubleSide }),
  chromatin: () => mat(0xffffff, { r: 0.9 }),
  nucleolus: color => mat(color, { r: 0.85 }),
  rer: color => mat(color, { r: 0.55, side: THREE.DoubleSide }),
  ribo: color => mat(color, { r: 0.6 }),
  ser: color => mat(color, { r: 0.55 }),
  golgiPlate: color => mat(color, { r: 0.55, side: THREE.DoubleSide }),
  golgiTube: color => mat(color, { r: 0.55 }),
  vesicle: () => mat(0xffffff, { r: 0.5 }),
  // the outer membrane is a little translucent (the folds show faintly through it), the matrix is a finely granular fill (kit/materials.js grain)
  mitoOuter: opacity => { const m = grain(mat(0xffffff, { r: 0.9, op: opacity, depthWrite: false, side: THREE.DoubleSide }), OUTER_GRAIN); m.vertexColors = true; return m; },
  mitoInner: color => grain(mat(color, { r: 0.95, side: THREE.BackSide }), MATRIX_GRAIN),
  // the cristae are seen from outside in the membrane colour and from inside (where the cut opens them) in the paler lumen colour
  crista: color => mat(color, { r: 0.8, side: THREE.FrontSide }),
  cristaLumen: color => mat(color, { r: 0.85, side: THREE.BackSide }),
  lyso: color => mat(color, { r: 0.75 }),
  filament: color => mat(color, { r: 0.5 }),
  cargo: color => mat(color, { r: 0.45 }),
  motor: color => mat(color, { r: 0.5 }),
  // the faint points of the cytosol grain: they fade with distance
  grainPoints: (color, cutPlane) => {
    const m = new THREE.PointsMaterial({ color, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.34, depthWrite: false, clippingPlanes: [cutPlane] });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDepth;').replace('#include <project_vertex>', '#include <project_vertex>\nvDepth = -mvPosition.z;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDepth;').replace('#include <color_fragment>', '#include <color_fragment>\nif (length(gl_PointCoord - 0.5) > 0.5) discard;\ndiffuseColor.a *= 1.0 - 0.8 * clamp((vDepth - 8.0) / 60.0, 0.0, 1.0);');
    };
    m.customProgramCacheKey = () => 'neuron-cell-grain-1';
    return m;
  },
};

// The line where surfaces meet the cut plane: segments [x0, y0, x1, y1, ...] as middle, angle and length [mx, my, ang, len, ...].
export function lineMidAngles(segList) {
  const n = segList.length / 4, out = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) {
    const dx = segList[i * 4 + 2] - segList[i * 4], dy = segList[i * 4 + 3] - segList[i * 4 + 1];
    out[i * 4] = (segList[i * 4] + segList[i * 4 + 2]) / 2; out[i * 4 + 1] = (segList[i * 4 + 1] + segList[i * 4 + 3]) / 2;
    out[i * 4 + 2] = Math.fround(Math.atan2(dy, dx)); out[i * 4 + 3] = Math.fround(Math.hypot(dx, dy));   // single precision, as the matrices are
  }
  return out;
}
// The cut line of a set of lines (lineMidAngles) as instanced boxes. Its width follows the zoom (`fit`), never thinner than 5 nm.
export function makeLineSet(lines, color, px) {
  const n = lines.length / 4, set = new InstSet(new THREE.BoxGeometry(1, 1, 1), MATS.line(color), n, BIG);
  const write = w => {
    for (let i = 0; i < n; i++) set.set(i, lines[i * 4], lines[i * 4 + 1], 0, lines[i * 4 + 3] * 1.2 + w * 0.6, w, w, 0, 0, lines[i * 4 + 2]);
    set.flush(); set.width = w;
  };
  write(px * 0.0376);
  set.fit = (unitPerPx) => { const w = Math.max(0.005, px * unitPerPx); if (Math.abs(w / set.width - 1) > 0.05) write(w); };
  return set;
}

// where each step's labels should ring (the label ring prefers copies of a part near these points)
export const REF_SPOTS = { rer: [-2.55, 6.1], ribo: [-3.65, 5.3, -0.9], ves: [0.6, 8.0] };
