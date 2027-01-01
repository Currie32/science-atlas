// What every scene of the engine is made of (the shared renderer, the textures, the lights, the markers), and what can be made of
// these before there is an engine: `prewarm`, which compiles a level's shaders while its file is still on its way (step perf-17).
// The programs a material needs depend on the renderer, the lights and the environment, so both use the same code here.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as registry from '../registry.js';

// Browsers cap live WebGL contexts (about 16), and some GPUs refuse 'high-performance' or antialiasing,
// so fall back to plainer settings before giving up.
// One renderer (one WebGL context) is kept for the whole page session and reused by every engine:
// React remounts and hot reloads would otherwise create a new context each time and hit that cap.
export function sharedRenderer() {
  let renderer = window.__bxRenderer;
  if (renderer && !renderer.getContext().isContextLost()) return renderer;
  renderer = null;
  for (const o of [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false, powerPreference: 'low-power' }]) {
    try { renderer = new THREE.WebGLRenderer(o); break; } catch (e) { if (o.powerPreference === 'low-power') throw e; }
  }
  window.__bxRenderer = renderer;
  // If the GPU resets (driver hiccup, another heavy tab, sleep), ask the browser to give the context
  // back instead of dropping it, and redraw when it returns. Without preventDefault the context is gone.
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); window.__bxLost = true; }, false);
  // Release the context the moment the page goes away (reload, navigation, dev-server refresh). Old pages'
  // contexts otherwise linger until garbage collection, and rapid reloads pile up past the browser's cap.
  window.addEventListener('pagehide', () => { try { renderer.forceContextLoss(); } catch { /* already gone */ } window.__bxRenderer = null; }, { once: true });
  renderer.domElement.addEventListener('webglcontextrestored', () => { window.__bxLost = false; window.__explorer?.resize?.(); }, false);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

function makeTextures(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();   // its shaders and buffers are not needed again; the texture stays
  const bgTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
    const g = cv.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#f4f1ec'); grd.addColorStop(1, '#d8d2c8');
    g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const glowTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'), grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,214,150,1)'); grd.addColorStop(0.18, 'rgba(255,170,90,0.85)'); grd.addColorStop(0.5, 'rgba(240,130,60,0.28)'); grd.addColorStop(1, 'rgba(240,130,60,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  return { envTex, bgTex, glowTex };
}

let early = null;   // { renderer, textures } made by prewarm, for the engine that comes after it
// the textures of the engine about to be made
export function takeTextures(renderer) {
  const e = early;
  early = null;
  return e && e.renderer === renderer ? e.textures : makeTextures(renderer);
}

// an empty scene as the engine shows a place in: background, environment light and three lamps
export function stageScene({ bgTex, envTex }) {
  const scene = new THREE.Scene();
  scene.background = bgTex;
  scene.environment = envTex;
  scene.environmentIntensity = 0.32;
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(-3, 5, 6);
  const back = new THREE.DirectionalLight(0xc8d4ff, 0.6); back.position.set(4, 1, -4);
  scene.add(key, back, new THREE.HemisphereLight(0xfff2f4, 0x6a5a58, 0.4));
  return scene;
}

// the glowing marker where a child place sits
export function markerSprite(glowTex) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95, toneMapped: false }));
  sprite.renderOrder = 20;
  return sprite;
}

// Compile the shaders of a place that is not built yet, before there is an engine (a direct link): its runtime gives one tiny mesh for
// each kind of material it will draw (runtime.standIns(manifest) -> Object3D). Drawn once into the not yet shown canvas, which also compiles
// the background's shader. The programs stay in the renderer because the stand-in materials are never disposed. A failure here costs
// nothing but time: the engine compiles what is missing when it draws.
export function prewarm(place, runtime, manifest) {
  if (typeof window === 'undefined' || !runtime.standIns || window.__explorer) return;
  try {
    const renderer = sharedRenderer(), textures = takeTextures(renderer);
    early = { renderer, textures };
    const scene = stageScene(textures), root = runtime.standIns(manifest);
    const camera = new THREE.PerspectiveCamera(); camera.position.z = 5;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);   // the empty scene: the background's shader
    scene.add(root);
    for (const child of registry.children(place.id)) if (child.anchor) scene.add(markerSprite(textures.glowTex));
    renderer.compile(scene, camera);   // only asked for: the GPU links them while the page goes on
    root.traverse(o => o.geometry?.dispose());
  } catch (err) { console.warn(`could not compile ${place.id} ahead:`, err); }
}
