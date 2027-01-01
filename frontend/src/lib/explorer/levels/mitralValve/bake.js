// Level "The mitral valve" (step mv-1; plans/heart/PLAN-mitral-valve.md) as a level package: this file runs the generator once, in Node, and
// returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/mitralValve/runtime.js builds the
// three.js objects. 1 unit = 1 mm. The level is DETACHED: reached only by its link until the outer heart is drawn in the body (step mv-4);
// it has no parent, anchor or timeline. The valve is kit/heart/mitral.js's (our own geometry; the header of each file there says which
// number is sourced and what is our own).
import { mitralValve, OPEN_SHOWN, COLORS } from '../../kit/heart/mitral.js';
import { ventricle } from '../../kit/heart/ventricle.js';
import { atriumBody } from '../../kit/heart/atrium.js';
import { BEAT } from '../../kit/heart/beat.js';
import { VIEWS } from '../../places/layout.js';
import { KEEP, FINE } from './keepOff.js';
import { sweptPlaces } from './swept.js';
import { createMotion } from './motion.js';
import { cordData, leafTable } from './motionData.js';
import { solveCords } from './cordSolve.js';

// normals are sent only where the page cannot make them as well from the triangles (that saves about a quarter of the package): the ring's
// tube, and the cords, whose normals are their field's and turn toward the leaflet's face where they go into it
const meshOf = (name, g, normals = false) => {
  const a = g.attributes, m = { name, position: a.position.array };
  if (normals) m.normal = a.normal.array;
  if (a.color) m.color = a.color.array;
  if (g.index) m.index = g.index.array.length && a.position.count <= 65535 ? Uint16Array.from(g.index.array) : Uint32Array.from(g.index.array);
  return m;
};

const hex = c => '#' + c.toString(16).padStart(6, '0');

function placeDescriptor() {
  return {
    id: 'mitralValve', name: 'The mitral valve',
    detached: true,
    text: 'The mitral valve, between the left atrium and the left ventricle of the heart, at true size, in the opened left side of a heart: the ring, the two leaflets, the tendinous cords, the two papillary muscles, the wall of the ventricle with its meshwork of muscle ridges, the floor of the atrium and the sheet that runs up to the aortic valve. It beats, about six times slower than life. As the ventricle squeezes, the leaflets shut, the ring comes down toward the tip, the papillary muscles shorten and draw together and the wall grows thicker; then the ventricle fills again in two waves with a pause between, and the leaflets open in each. The length of the squeeze, the ring\'s travel and the muscles\' shortening are from measurements in healthy people; the pause, how far the leaflets open and the shape of the movement between are our estimate. The camera stops a short way off: a closer look, at the cords and at where they run into the leaflets, will come later.',
    what: 'two pale, thin flaps (the leaflets) hanging from a saddle-shaped ring: a tall rounded one in front and a shorter one behind, cut into three scallops. From their edges many cream-white cords run down to two blunt red-brown muscles (the papillary muscles), which split at the bottom into slender ridges in a meshwork of muscle. Round them is the thick red-brown wall of the left ventricle, closing to its rounded tip below and cut open on the side toward you; above the ring the thin pale floor of the left atrium, and at the front a pale sheet running up to the aortic valve. The rest of the heart is not drawn.',
    legend: {
      title: 'Colours',
      items: [
        [hex(COLORS.rough), 'leaflets'],
        [hex(COLORS.cord), 'tendinous cords (chordae tendineae)'],
        [hex(COLORS.muscle), 'papillary muscles'],
        [hex(COLORS.fibrous), 'ring of the valve'],
        [hex(COLORS.endo), 'wall of the ventricle and its muscle ridges'],
        [hex(COLORS.atrium), 'lining of the left atrium'],
        [hex(COLORS.fat), 'fat on the outside, most in the groove under the atrium'],
      ],
    },
    span: VIEWS.mitralValve.span,
    camera: { ...VIEWS.mitralValve.camera, minDist: KEEP, maxDist: 370 },
    // the built extent is x -40 to 40, y -103 to 28, z -39 to 39 mm
    nav: { bounds: { center: [0, -38, 0], radius: 370 } },
    fitWidth: 84,   // the piece is about 72 mm wide as seen: a phone, where the width binds, shows it nearly edge to edge
  };
}

export function generate() {
  const v = mitralValve({ open: OPEN_SHOWN });
  const w = ventricle({ cords: v.built }), up = atriumBody();
  // what moves with the beat (motion.js): the leaflets and cords carry their places as `uv`
  const beat = cordData(v.trees, v.open);
  const meshes = [
    { ...meshOf('anterior', v.anterior), uv: v.anterior.attributes.uv.array }, { ...meshOf('posterior', v.posterior), uv: v.posterior.attributes.uv.array },
    { ...meshOf('cords', v.cords, true), uv: beat.uv },
    meshOf('papillaryAL', v.papillaryAL), meshOf('papillaryPM', v.papillaryPM),
    meshOf('wall', w.wall), meshOf('meshwork', w.meshwork), meshOf('footAL', w.footAL), meshOf('footPM', w.footPM), meshOf('cutFaces', w.cut),
    meshOf('ring', up.ring, true), meshOf('atrium', up.atrium, true), meshOf('curtain', up.curtain, true), meshOf('aorta', up.aorta, true),
  ];
  const parts = [
    { id: 'ring', objects: ['ring'] },
    { id: 'anterior-leaflet', objects: ['anterior'] },
    { id: 'posterior-leaflet', objects: ['posterior'] },
    { id: 'cords', objects: ['cords'] },
    { id: 'papillary-anterolateral', objects: ['papillaryAL', 'footAL'] },
    { id: 'papillary-posteromedial', objects: ['papillaryPM', 'footPM'] },
    { id: 'ventricle-wall', objects: ['wall', 'cutFaces'] },
    { id: 'meshwork', objects: ['meshwork'] },
    { id: 'atrium-floor', objects: ['atrium'] },
    { id: 'curtain', objects: ['curtain', 'aorta'] },
  ];
  const table = leafTable(), cords = solveCords(beat, table);
  const arrays = [{ name: 'leafTable', data: table, itemSize: 3 }, { name: 'cordRest', data: beat.rest, itemSize: 3, grid: -6 }, { name: 'cordTable', data: cords.table, itemSize: 3, grid: -6 }];
  return { place: placeDescriptor(), meshes, textures: [], arrays, parts, extra: { open: v.open, motion: { ...beat.motion, knots: cords.knots, period: BEAT.period } } };
}

// The places the beat takes the parts to, for the camera (keepOff.js; swept.js), worked out from the numbers as the page decodes them
// (levels/bake.js gives them), so that they fit the parts the page has to the last bit.
export function fromPackage(g, pkg) {
  const positions = Object.fromEntries(g.meshes.map(m => [m.name, pkg.array(`${m.name}.position`)]));
  const rest = Object.fromEntries(FINE.map(n => [n, { position: positions[n], normal: new Float32Array(positions[n].length), uv: pkg.array(`${n}.uv`) }]));
  const motion = createMotion({ motion: pkg.extra.motion, leafTable: pkg.array('arr:leafTable'), cordRest: pkg.array('arr:cordRest'), cordTable: pkg.array('arr:cordTable') }, rest);
  const { lo, hi, bits } = sweptPlaces(positions, motion, rest);
  return { arrays: [{ name: 'swept', data: bits, itemSize: 1 }], extra: { swept: { lo, hi } } };
}
