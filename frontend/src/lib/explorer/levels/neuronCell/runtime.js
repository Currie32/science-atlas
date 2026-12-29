// The "Inside a neuron" level in the browser: builds the three.js objects from the decoded package (levels/neuronCell/bake.js made the
// buffers). build(ctx, pkg, place) has the same shape as every place's build(): { root, parts, setLayer, cutPlane, arrive, setLook,
// getLook, cut, ambient, update }. Nothing here generates geometry: it must import no generator (kit/pyramidal.js, sdf.js, noise.js,
// membrane.js, neuronMesh.js, nucleus.js, kit/cell/, kit/cells/ca1Inside.js; levels/neuronCell/neuronCell.test.js walks the imports).
//
// pkg = { manifest, buffers, geometry(name), texture(name), array(name) }; its typed arrays are shared by every build of the level, so
// nothing here may change them.
//
// Zooming in from the whole neuron calls `arrive()` while the transition starts: the cut plane goes out in front of the cell, nothing is cut
// and nothing inside is drawn, so the cross-fade shows the whole neuron's own cell; once the place is entered the plane sweeps across and
// the inside shows. The cell is built open (so everything that asks for it sees the finished picture).
import * as THREE from 'three';
import { CUT_PLANES } from '../../kit/materials.js';
import { InstSet } from '../../kit/instances.js';
import {
  makeShared, cellMaterial, setLookOn, spineSet, attachTubePick, PAL, LOOKS, layerBands, cellView,
} from '../../kit/neuronView.js';
import { COL, LINING, GRAIN, lighter } from '../../kit/cells/ca1Colors.js';
import { MATS, BIG, makeLineSet, REF_SPOTS } from '../../kit/cells/ca1Materials.js';
import { cargoPoser, DURATION } from '../../kit/cells/ca1Cargo.js';
import { AMB_SPEED } from '../../timeline.js';

const ATTRS = ['aR', 'aShade', 'aFade'];
const CUT0 = 30, CUT_DELAY = 0.25, CUT_TIME = 2.2, ORGANELLES_BELOW = 5.5;
const clamp01 = x => Math.min(1, Math.max(0, x));

// the label ring's preference for a chosen region of a part (the same as the generator's parts, kit/cell/build/)
const near2 = (k, x, y) => p => k * Math.hypot(p.x - x, p.y - y);
const PENALTY = {
  membrane: p => 0.07 * Math.hypot(p.x + 7.3, p.y + 3, 0),
  envelope: p => 0.05 * Math.hypot(p.x + 4.9, p.y - 1.2, 0),
  rer: near2(0.4, REF_SPOTS.rer[0], REF_SPOTS.rer[1]),
  ribosomes: p => 0.4 * Math.hypot(p.x - REF_SPOTS.ribo[0], p.y - REF_SPOTS.ribo[1], p.z - REF_SPOTS.ribo[2]),
  vesicles: near2(0.4, REF_SPOTS.ves[0], REF_SPOTS.ves[1]),
};

// writes one instance's matrix: its place, the way its +y axis points, a turn about it and its size
const _m4 = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _vp = new THREE.Vector3(), _vs = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function put(set, i, p, dir, roll, sx, sy, sz) {
  _qa.setFromUnitVectors(_up, _vp.set(dir[0], dir[1], dir[2]).normalize());
  if (roll) { _qb.setFromAxisAngle(_vp, roll); _qa.premultiply(_qb); }
  _vs.set(sx, sy, sz); _m4.compose(_vp.set(p[0], p[1], p[2]), _qa, _vs); set.mesh.setMatrixAt(i, _m4);
}

// ---------- materials ----------
// A clipping plane that cuts nothing: the cut lines then use the same compiled shader as the other copies that are cut.
const NEVER_CUT = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e9);

// Vertex colours and instance colours that change nothing (white): a material with them uses the same compiled shader as its
// coloured neighbours, so there are fewer shaders to compile (step perf-17).
function whiteVertices(g) {
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 3).fill(255), 3, true));
  return g;
}
function whiteCopies(mesh) {
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Uint8Array(mesh.count * 3).fill(255), 3, true);
  return mesh;
}

// Every material of the level, one function each: build() makes one for each mesh (tints and fades are per material), and
// standIns() one of each on a tiny mesh of the same kind. `shared` holds the cell membrane's uniforms.
function materials(shared, cutPlane) {
  const cell = (pal, o) => { const m = cellMaterial(shared, pal, o); m.clippingPlanes = [cutPlane]; return m; };
  // every organelle that the cut-away hides uses this place's own plane (the shared one would cut at z = 0 from the start)
  const own = m => { if (m.clippingPlanes === CUT_PLANES) m.clippingPlanes = [cutPlane]; return m; };
  const withColors = m => { m.vertexColors = true; return m; };
  return {
    soma: () => cell(PAL.soma, { alpha: 0.82 }),
    somaLining: () => cell(LINING, { side: THREE.BackSide, rough: 0.85 }),
    branch: (id, o = {}) => cell(PAL[id], o),
    branchLining: (id, o = {}) => cell(lighter(PAL[id]), { ...o, side: THREE.BackSide, rough: 0.85 }),
    spines: () => cell(PAL.spines, { rough: 0.6, side: THREE.DoubleSide }),
    nucleusFaint: () => cellMaterial(shared, PAL.nucleus, { rough: 0.55 }),   // not cut: it shows until the cut opens
    line: color => { const m = MATS.line(color); m.clippingPlanes = [NEVER_CUT]; return m; },
    envOuter: () => withColors(own(MATS.envOuter(COL.nucOuter))),
    envInner: () => withColors(own(MATS.nucLining(COL.nucLining))),
    pores: () => own(MATS.pore()),
    chromatin: () => own(MATS.chromatin()),
    nucleolus: () => withColors(own(MATS.nucleolus(COL.nucleolus))),
    rer: () => own(MATS.rer(COL.rer)),
    ribosomes: () => own(MATS.ribo(COL.ribo)),
    ser: () => own(MATS.ser(COL.ser)),
    golgiPlates: () => own(MATS.golgiPlate(COL.golgi)),
    golgiTubes: () => own(MATS.golgiTube(COL.golgi)),
    vesicles: () => own(MATS.vesicle()),
    mitoOuter: () => own(MATS.mitoOuter(COL.mitoOuterOp)),
    mitoInner: () => own(MATS.mitoInner(COL.mitoMatrix)),
    cristae: () => withColors(own(MATS.crista(COL.crista))),
    cristaeInner: () => withColors(own(MATS.cristaLumen(COL.cristaLumen))),
    lysosomes: () => own(MATS.lyso(COL.lyso)),
    filament: color => own(MATS.filament(color)),
    cargo: () => own(MATS.cargo(COL.cargo)),
    motor: () => own(MATS.motor(COL.motor)),
    grain: () => MATS.grainPoints(GRAIN, cutPlane),
  };
}

// One tiny mesh for each kind of compiled shader the level draws when it opens (not the faint nucleus or the far spines, not shown then), so that they can be compiled while the package is on its way
// (engine/stage.js). The kind is what three.js compiles apart: the material, and whether the mesh is instanced, has copy colours or
// vertex colours. levels/neuronCell/neuronCell.test.js holds this list against the built scene.
export function standIns() {
  const M = materials(makeShared(), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0));
  const root = new THREE.Group();
  const tri = () => new THREE.PlaneGeometry(0.01, 0.01);
  const add = o => { o.frustumCulled = false; o.position.z = -1; root.add(o); };
  const mesh = m => add(new THREE.Mesh(tri(), m));
  const coloured = m => add(new THREE.Mesh(whiteVertices(tri()), m));
  const copy = m => add(new THREE.InstancedMesh(tri(), m, 1));
  const colouredCopy = m => add(whiteCopies(new THREE.InstancedMesh(tri(), m, 1)));
  mesh(M.soma()); mesh(M.somaLining());
  mesh(M.branch('axon')); mesh(M.branchLining('axon'));
  copy(M.spines());
  colouredCopy(M.line(COL.rim));
  coloured(M.envOuter()); coloured(M.envInner());
  colouredCopy(M.pores());   // also the Golgi plates
  colouredCopy(M.chromatin());
  mesh(M.rer());   // the bridges between the sheets (the sheets themselves are of the pores' kind)
  coloured(M.mitoOuter()); mesh(M.mitoInner());
  coloured(M.cristae()); coloured(M.cristaeInner());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  add(new THREE.Points(g, M.grain()));
  root.add(layerBands());
  return root;
}

export function build(ctx, pkg, place) {
  const X = pkg.manifest.extra;
  const root = new THREE.Group();
  const within = new THREE.Group();   // everything that only shows once the cell is cut open: lining, cut lines, organelles
  within.visible = false;
  const inside = new THREE.Group();   // the organelles (inside `within`, after the lining and the outer cut line)
  const byName = new Map();           // the names the package's parts use -> three.js objects
  const name = (n, o) => (byName.set(n, o), o);
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

  // a package mesh, with the membrane material's three attributes where it has them, and a bounding sphere the generator set by hand
  const geometry = n => {
    const g = pkg.geometry(n), count = g.attributes.position.count;
    if (X.constants[n]) for (const a of ATTRS) g.setAttribute(a, new THREE.BufferAttribute(a in X.constants[n] ? new Float32Array(count).fill(X.constants[n][a]) : pkg.array(`${n}.${a}`), 1));
    if (X.spheres[n]) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...X.spheres[n].slice(0, 3)), X.spheres[n][3]);
    return g;
  };
  // a set of copies of a small shape, their places a matrix of 3 x 4 each
  const copies = (n, material, extra) => {
    const m = pkg.array(`${n}.m`), count = m.length / 12, set = new InstSet(geometry(`${n}.shape`), material, count, BIG), a = set.mesh.instanceMatrix.array;
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 4; c++) { for (let j = 0; j < 3; j++) a[i * 16 + c * 4 + j] = m[i * 12 + c * 3 + j]; a[i * 16 + c * 4 + 3] = c === 3 ? 1 : 0; }
    }
    if (extra) extra(set); else whiteCopies(set.mesh);
    set.flush(); inside.add(set.mesh);
    return name(n, set.mesh);
  };
  // copies that are only a place and a size (`at`, one triple or quadruple each)
  const dots = (n, material, at, size, stride = 3, extra) => {
    const count = at.length / stride, set = new InstSet(geometry(`${n}.shape`), material, count, BIG);
    for (let i = 0; i < count; i++) set.set(i, at[i * stride], at[i * stride + 1], at[i * stride + 2], size ? size(i) : 1);
    if (extra) extra(set); else whiteCopies(set.mesh);
    set.flush(); inside.add(set.mesh);
    return name(n, set.mesh);
  };
  const colors = n => set => {
    const c = pkg.array(`${n}.color`), col = new THREE.Color();
    for (let i = 0; i < c.length / 3; i++) set.mesh.setColorAt(i, col.setRGB(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]));
  };
  const plain = (n, material, parent = inside) => {
    const g = geometry(n);
    if (material.vertexColors && !g.attributes.color) whiteVertices(g);
    const o = new THREE.Mesh(g, material); parent.add(o); return name(n, o);
  };

  // the branches the cell was grown from (points and radii), for the hit test
  const P = pkg.array('branch.P'), R = pkg.array('branch.R');
  let at = 0;
  const branches = X.branchN.map(n => { const b = { P: P.subarray(at * 3, (at + n) * 3), R: R.subarray(at, at + n), n }; at += n; return b; });

  // ---- the plasma membrane: the whole neuron's own meshes, in the whole neuron's own materials ----
  const shared = makeShared(), M = materials(shared, cutPlane);
  const cellMats = [];   // the membrane materials (they follow the look)
  const follow = m => { cellMats.push(m); return m; };
  const somaGeo = geometry('soma');
  const somaOuter = name('soma', new THREE.Mesh(somaGeo, follow(M.soma())));
  somaOuter.renderOrder = 2;
  const somaLining = name('soma-lining', new THREE.Mesh(somaGeo, follow(M.somaLining())));
  root.add(somaOuter); within.add(somaLining);
  const tube = (id, o = {}) => {
    const geo = geometry(id);
    const outer = name(id, new THREE.Mesh(geo, follow(M.branch(id, o)))), lin = name(`${id}-lining`, new THREE.Mesh(geo, follow(M.branchLining(id, o))));
    attachTubePick(outer, X.picks[id].map(([i, i0, i1]) => ({ b: branches[i], i0, i1 })), shared, cutPlane);
    lin.raycast = () => {};   // the inner face is not picked separately; the outer mesh answers for the branch
    root.add(outer); within.add(lin);
  };
  for (const k of ['apical', 'oblique', 'tuft', 'basal']) tube(k);
  tube('ais', { minK: 1.3 });
  tube('axon', { minK: 1.3 });

  // spines: the whole neuron's own, instanced, with the same levels of detail
  const spineMat = follow(M.spines());
  const at2 = pkg.geometry('spines').attributes;
  const S = { n: at2.position.count, pos: at2.position.array, dir: at2.normal.array, scale: pkg.array('spines.scale'), kind: pkg.array('spines.kind') };
  const shapes = level => [0, 1, 2].map(k => geometry(`spine-${level}-${k}`));
  const sp = spineSet(S, { high: shapes('high'), mid: shapes('mid'), low: geometry('spine-low') }, spineMat);
  sp.meshes.forEach((m, i) => name(`spines-${i}`, m));
  root.add(sp.group);
  // the faint nucleus the whole neuron shows through its membrane, until the cut opens and the envelope takes its place
  const nucMat = follow(M.nucleusFaint());
  const nucFaint = name('nucleusFaint', new THREE.Mesh(geometry('nucleusFaint'), nucMat));
  root.add(nucFaint);
  // the layers of the hippocampus behind the cell (the same backdrop as in the whole neuron)
  const bands = layerBands();
  root.add(bands);

  // the cut line: a dark line wherever a surface meets the cut plane. Its width follows the zoom (about 1.7 pixels, never thinner
  // than the real 5 nm bilayer), because the true bilayer is far less than a pixel at most zooms.
  const line = (n, color, px, parent) => {
    const set = makeLineSet(pkg.array(`${n}.seg`), color, px);
    set.mesh.material.dispose(); set.mesh.material = M.line(color);
    whiteCopies(set.mesh); parent.add(set.mesh); name(n, set.mesh); return set;
  };
  const rim = line('rim', COL.rim, 1.7, within);

  // per-view state of the cell materials and the spines: as in the whole neuron, starting in this place's default view
  const defaultCam = (() => { const c = new THREE.PerspectiveCamera(35, 1.6, 1, 1e5); c.position.set(...place.camera.pos); c.lookAt(...place.camera.target); c.updateMatrixWorld(); return c; })();
  root.add(within);
  cellView(shared, sp, spineMat, defaultCam);
  within.add(inside);

  // ---- the inside, in the order the generator draws it (kit/cell/build.js): nucleus, rough and smooth ER, Golgi, mitochondria,
  // lysosomes, filaments, cargo, crowd and grain ----
  plain('envOuter', M.envOuter());
  plain('envInner', M.envInner());
  const envRim = line('envRim', COL.envRim, 0.8, inside);
  copies('pores', M.pores());
  copies('chromatin', M.chromatin(), colors('chromatin'));
  plain('nucleolus', M.nucleolus()).position.set(...X.nucleolusAt);
  copies('sheets', M.rer());
  for (let i = 0; i < X.sheetBends; i++) copies(`sheetBend-${i}`, M.rer());
  plain('bridges', M.rer());
  dots('ribosomes', M.ribosomes(), pkg.array('ribosomes.p'), null);
  copies('ser', M.ser());
  copies('golgiPlates', M.golgiPlates());
  copies('golgiTubes', M.golgiTubes());
  { const ps = pkg.array('vesicles.ps'); dots('vesicles', M.vesicles(), ps, i => ps[i * 4 + 3], 4, colors('vesicles')); }
  plain('mitoOuter', M.mitoOuter()).renderOrder = 2;
  plain('mitoInner', M.mitoInner());
  { const cr = plain('cristae', M.cristae()), crIn = new THREE.Mesh(cr.geometry, M.cristaeInner()); inside.add(crIn); name('cristaeInner', crIn); }
  const mitoRim = line('mitoRim', COL.mitoRim, 1.4, inside);
  copies('lysosomes', M.lysosomes());
  // microtubules and neurofilaments: the points of their lines; the rods are set from them, as the generator sets them
  const lines = (n, counts) => {
    const p = pkg.array(`${n}.P`);
    let off = 0;
    return counts.map(k => { const pts = []; for (let i = 0; i < k; i++) pts.push([p[(off + i) * 3], p[(off + i) * 3 + 1], p[(off + i) * 3 + 2]]); off += k; return { pts }; });
  };
  const rodsOf = (n, list, radius, color) => {
    const rods = [];
    for (const f of list) for (let i = 0; i < f.pts.length - 1; i++) rods.push([f.pts[i], f.pts[i + 1]]);
    const set = new InstSet(geometry(`${n}.shape`), M.filament(color), rods.length, BIG);
    rods.forEach(([a, b], i) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) * 1.06; put(set, i, a, d, 0, radius, l, radius); });
    whiteCopies(set.mesh); set.flush(); inside.add(set.mesh); name(n, set.mesh);
  };
  const mts = lines('mt', X.mt);
  rodsOf('mt', mts, 0.0125, COL.mt);
  rodsOf('nf', lines('nf', X.nf), 0.005, COL.nf);
  // the cargo: vesicles on their motors, riding the microtubules (placed at each time from their records, which the package keeps as they are)
  const cargoPose = cargoPoser({ cargo: X.cargo, mts });
  const cargoSet = new InstSet(geometry('cargo.shape'), M.cargo(), X.cargo.length, BIG);
  const motorSet = new InstSet(geometry('motor.shape'), M.motor(), X.cargo.length, BIG);
  inside.add(whiteCopies(cargoSet.mesh), whiteCopies(motorSet.mesh)); name('cargo', cargoSet.mesh); name('motor', motorSet.mesh);
  function placeCargo(t) {
    X.cargo.forEach((c, i) => {
      const { at: p, up } = cargoPose(i, t), r0 = 0.0125;
      put(motorSet, i, [p[0] + up[0] * r0, p[1] + up[1] * r0, p[2] + up[2] * r0], up, 0, 1, 1, 1);
      const d = r0 + 0.06 + c.r;
      cargoSet.set(i, p[0] + up[0] * d, p[1] + up[1] * d, p[2] + up[2] * d, c.r);
    });
    cargoSet.flush(); motorSet.flush();
  }
  placeCargo(0);
  dots('polysomes', M.ribosomes(), pkg.array('polysomes.p'), null);
  // the grain: faint points that stand for the small proteins (not a part: nothing to pick, and it never hides a label's target)
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pkg.array('grain.p'), 3));
    const grain = new THREE.Points(g, M.grain());
    grain.raycast = () => {};
    grain.frustumCulled = false; grain.renderOrder = 1;
    inside.add(grain); name('grain', grain);
  }

  // ----- parts: the package lists the objects of each, in the order a click must try them -----
  const parts = pkg.manifest.parts.map(p => {
    const part = { id: p.id, name: p.name };
    if (p.body) part.body = p.body;
    part.sources = p.sources; part.text = p.text;
    part.objects = p.objects.map(n => { const o = byName.get(n); if (!o) throw new Error(`level ${pkg.manifest.id}: part ${p.id} names an object ${n} that is not in the package`); return o; });
    if (PENALTY[p.id]) part.anchorPenalty = PENALTY[p.id];
    if (p.id in X.anchorMinScale) part.anchorMinScale = X.anchorMinScale[p.id];
    return part;
  });

  // ---- the opening of the cut, and the per-frame work ----
  let look = 'realistic';
  let cutC = 0, moving = false, born = -1, wall = 0, lastClock = -1;
  function setCut(c) {
    cutC = c; cutPlane.constant = c;
    const on = c < ORGANELLES_BELOW;
    within.visible = on; nucFaint.visible = !on && look === 'realistic';
  }
  // looks: as in the whole neuron, the membrane surfaces (outer meshes, inner face, spines) take the stain palette; the organelles keep their colours
  function setLook(id) {
    if (!LOOKS[id]) return;
    look = id;
    const L = LOOKS[id];
    for (const m of cellMats) setLookOn(m, id);
    shared.uMot.value = L.mot; shared.uRim.value = L.rim; shared.uRimColor.value.set(L.rimColor); shared.uFogC.value.set(L.fog);
    sp.pmat.color.set(L.points);
    bands.visible = id === 'realistic';
    rim.mesh.material.color.set(id === 'stained' ? L.rimColor : COL.rim);
    nucFaint.visible = !within.visible && id === 'realistic';
    const scene = root.parent;
    if (scene) {
      if (!scene.userData.bg0) scene.userData.bg0 = { bg: scene.background };
      scene.background = L.bg === null ? scene.userData.bg0.bg : new THREE.Color(L.bg);
    }
  }
  setCut(0);
  function arrive() {
    setCut(CUT0); moving = true; born = -1; lastClock = -1;
    cellView(shared, sp, spineMat, defaultCam);
    if (place) place.animated = true;
  }
  const fwd = new THREE.Vector3();
  const self = {
    root, parts, setLayer() {}, cutPlane, arrive, setLook, getLook: () => look,
    get cut() { return cutC; },
    // explore mode: the cargo vesicles keep moving on the free-running clock (a smooth loop of the timeline's length)
    ambient(clock, dt, camera) { self.update((clock * AMB_SPEED) % DURATION, dt, null, camera); },
    update(t, dt, state, camera) {
      { const scene = root.parent; if (scene && look !== 'realistic' && !(scene.background && scene.background.isColor)) setLook(look); }
      if (moving) {
        // follows the real clock (not the frame time), so it takes the same time on a slow screen
        const clock = typeof performance !== 'undefined' ? performance.now() / 1000 : wall;
        const d = lastClock < 0 ? 0 : Math.min(0.5, Math.max(0, clock - lastClock));
        lastClock = clock; wall += d;
        if (born < 0) born = wall;
        const p = clamp01((wall - born - CUT_DELAY) / CUT_TIME);
        if (p >= 1) { setCut(0); moving = false; } else setCut(CUT0 * Math.pow(1 - p, 3));
      }
      if (place) place.animated = moving;
      placeCargo(t || 0);
      if (camera && camera.getWorldDirection) {
        cellView(shared, sp, spineMat, camera);
        // the cut lines keep a constant width on screen, and grow in as the plane reaches z = 0
        camera.getWorldDirection(fwd);
        const d = fwd.z < -0.05 ? -camera.position.z / fwd.z : camera.position.length();
        const unitPerPx = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / 800, k = clamp01(1 - cutC / 0.5);
        rim.fit(unitPerPx * Math.max(k, 0.01)); envRim.fit(unitPerPx * Math.max(k, 0.01)); mitoRim.fit(unitPerPx * Math.max(k, 0.01));
        rim.mesh.visible = envRim.mesh.visible = mitoRim.mesh.visible = k > 0.02;
      }
    },
  };
  return self;
}
