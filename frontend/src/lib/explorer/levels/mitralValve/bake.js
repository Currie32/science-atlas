// Level "The mitral valve" (step mv-1; plans/heart/PLAN-mitral-valve.md) as a level package: this file runs the generator once, in Node, and
// returns the scene as buffers (levels/bake.js encodes them). The browser never runs this code; levels/mitralValve/runtime.js builds the
// three.js objects. 1 unit = 1 mm. The level is DETACHED: reached only by its link until the outer heart is drawn in the body (step mv-4);
// it has no parent, anchor or timeline. The valve is kit/heart/mitral.js's (our own geometry; the header of each file there says which
// number is sourced and what is our own).
import { mitralValve, OPEN_SHOWN, COLORS } from '../../kit/heart/mitral.js';
import { ventricle } from '../../kit/heart/ventricle.js';
import { VIEWS } from '../../places/layout.js';
import { KEEP } from './keepOff.js';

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
    text: 'The mitral valve, between the left atrium and the left ventricle of the heart, at true size: the ring, the two leaflets, the tendinous cords and the two papillary muscles. It is shown still, about a third open, and without the rest of the heart round it. The camera stops a short way off: a closer look, at the cords and at where they run into the leaflets, will come later.',
    what: 'two pale, thin flaps (the leaflets) hanging from a saddle-shaped ring: a tall rounded one in front and a shorter one behind, cut into three scallops. From their edges many cream-white cords run down to two blunt red-brown muscles (the papillary muscles). Round the ring is a narrow rim of cut tissue of the atrium, and behind it a little of the ventricle\'s wall. The rest of the heart is not drawn.',
    legend: {
      title: 'Colours',
      items: [
        [hex(COLORS.rough), 'leaflets'],
        [hex(COLORS.cord), 'tendinous cords (chordae tendineae)'],
        [hex(COLORS.muscle), 'papillary muscles'],
        [hex(COLORS.fibrous), 'ring of the valve'],
      ],
    },
    span: VIEWS.mitralValve.span,
    camera: { ...VIEWS.mitralValve.camera, minDist: KEEP, maxDist: 260 },
    // the built extent is x -21 to 23, y -66 to 6, z -29 to 29 mm
    nav: { bounds: { center: [0, -24, 0], radius: 260 } },
    fitWidth: 70,
  };
}

export function generate() {
  const v = mitralValve({ open: OPEN_SHOWN });
  const w = ventricle({ cords: v.built });
  const meshes = [
    meshOf('ring', v.ring, true),
    meshOf('anterior', v.anterior), meshOf('posterior', v.posterior),
    meshOf('cords', v.cords, true),
    meshOf('papillaryAL', v.papillaryAL), meshOf('papillaryPM', v.papillaryPM),
    meshOf('wall', w.wall, true), meshOf('meshwork', w.meshwork, true), meshOf('cutFaces', w.cut, true),
  ];
  const parts = [
    { id: 'ring', objects: ['ring'] },
    { id: 'anterior-leaflet', objects: ['anterior'] },
    { id: 'posterior-leaflet', objects: ['posterior'] },
    { id: 'cords', objects: ['cords'] },
    { id: 'papillary-anterolateral', objects: ['papillaryAL'] },
    { id: 'papillary-posteromedial', objects: ['papillaryPM'] },
    { id: 'ventricle-wall', objects: ['wall', 'cutFaces'] },
    { id: 'meshwork', objects: ['meshwork'] },
  ];
  return { place: placeDescriptor(), meshes, textures: [], arrays: [], parts, extra: { open: v.open } };
}
