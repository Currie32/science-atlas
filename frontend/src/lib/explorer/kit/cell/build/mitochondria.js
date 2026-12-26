// Mitochondria (one merged mesh per part), their cut line. Moved unchanged from places/neuronCell.js (k4); every random draw is where it was.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATS } from '../../cells/ca1Materials.js';
import { cutSegments } from '../../sdf.js';
import { mitoFrame, surfacePoint } from '../../mitochondrion.js';
import { mitoMeshes } from '../../mitochondrionMesh.js';
export function buildMitochondria(out, layout, spec, cell, ctx) {
  const { within, mk } = out;
  const { COL, lineSet, nearSeg, mitoModels: MITO_MODELS } = ctx;
  let mitoRim = null;
  // ---- mitochondria: each its own shape, merged into one mesh per part (positions are in the cell's frame, as the instances were) ----
  // Only a mitochondrion that the cut plane (z = 0) opens, or is about to open while it sweeps in, shows its inside, so only those get an
  // inner membrane and cristae; the others are closed shells whose insides nothing can see.
  {
    const col = new THREE.Color(), outerG = [], innerG = [], cristaeG = [], cutG = [];
    layout.mitos.forEach((m, i) => {
      const model = MITO_MODELS[i], frame = mitoFrame(m);
      let zlo = Infinity, zhi = -Infinity;
      for (let a = 1; a < 10; a++) for (let j = 0; j < 12; j++) { const q = frame(surfacePoint(model, 'outer', -1 + a / 5, (j / 12) * Math.PI * 2)); zlo = Math.min(zlo, q[2]); zhi = Math.max(zhi, q[2]); }
      const open = true, g = mitoMeshes(model, 'low', { frame, cristae: open });
      const shade = 0.92 + 0.14 * ((i * 37) % 11) / 11, n = g.outer.attributes.position.count, C = new Float32Array(n * 3);
      col.set(COL.mitoOut).multiplyScalar(shade);
      for (let k = 0; k < n; k++) { C[k * 3] = col.r; C[k * 3 + 1] = col.g; C[k * 3 + 2] = col.b; }
      g.outer.setAttribute('color', new THREE.BufferAttribute(C, 3));
      outerG.push(g.outer);
      if (open) { innerG.push(g.inner); cristaeG.push(g.cristae); if (zlo < 0 && zhi > 0) cutG.push(g.outer, g.inner, g.cristae); } else g.inner.dispose();
    });
    const merged = list => { const out = mergeGeometries(list, false); out.computeBoundingSphere(); return out; };
    // the outer membrane is a little translucent, the matrix finely granular, the cristae two-faced (the materials: kit/cells/ca1Materials.js)
    const outer = new THREE.Mesh(merged(outerG), MATS.mitoOuter(COL.mitoOuterOp)), inner = new THREE.Mesh(merged(innerG), MATS.mitoInner(COL.mitoMatrix));
    const crG = merged(cristaeG), cr = new THREE.Mesh(crG, MATS.crista(COL.crista)), crIn = new THREE.Mesh(crG, MATS.cristaLumen(COL.cristaLumen));
    outer.renderOrder = 2;
    // where the cut plane crosses the membranes and the cristae: a thin dark line, as in a micrograph (like the cell's own cut edge)
    mitoRim = lineSet(nearSeg(cutG.flatMap(g => cutSegments(g))), COL.mitoRim, 1.4);
    for (const o of [outer, inner, cr, crIn]) within.add(o);
    within.add(mitoRim.mesh);
    mk('mito', 'Mitochondria', [outer, inner]);
    mk('cristae', 'Cristae', [cr, crIn]);
  }
  return { mitoRim };
}
