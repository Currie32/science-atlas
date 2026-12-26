// The soft material with a slight rim light that the close-up levels draw their molecules with. In a file of its own, with no
// generator, so that a packaged level's runtime can use it without reaching kit/blobs.js (which re-exports it for the code places).
import * as THREE from 'three';
import { CUT_PLANES } from './materials.js';

// ---------- material: soft shading with a slight rim light ----------
// A plain MeshStandardMaterial plus a fresnel term, so edges glow faintly (the pastel,
// illustration look). All of them share one shader program.
export function pastelMaterial(color = 0xffffff, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.r ?? 0.55, metalness: 0,
    vertexColors: o.vertexColors ?? false,
    transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, depthWrite: (o.op ?? 1) >= 1,
    side: o.side ?? THREE.FrontSide,
    clippingPlanes: o.clip ? CUT_PLANES : null,
    emissive: o.em ?? 0x000000, emissiveIntensity: o.ei ?? 0,
  });
  const rim = o.rim ?? 0.35;
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      `float rimK = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
       outgoingLight += vec3(1.0, 0.97, 0.94) * rimK * ${rim.toFixed(3)};
       #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `pastel-rim-${rim.toFixed(3)}`;
  return m;
}
