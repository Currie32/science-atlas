// Place instances: one built scene per place and variant (healthy / Alzheimer's), cached and disposed when more than one level
// away; the look a place is in; loading packaged levels on demand and ahead of time; compiling a place's shaders without
// blocking and making its picking trees. Shares its state through the engine context `c` (see ../engine.js).
import * as THREE from 'three';
import * as registry from '../registry.js';
import { loadLevel, isReady, releaseLevel } from '../levels/loader.js';
import { createRng } from '../rng.js';
import * as kit from '../kit/index.js';
import * as LB from '../labels.js';
import { prepareRaycast } from '../kit/raycast.js';

export function createInstances(c) {
  const { renderer, camera, bgTex, envTex, glowTex } = c;
  // ---------- place instances ----------
  // A child starts in the look its parent is in, if it offers a look of the same id (zooming in must not change the picture), unless the
  // reader chose a look in the child. A child that does not offer the parent's look is in its first look.
  function inheritLook(id) {
    const p = registry.get(id);
    if (!p || !p.looks || c.lookChosen.has(id)) return;
    const pl = p.parent && c.lookById.get(p.parent), want = pl && p.looks.some(l => l.id === pl) ? pl : p.looks[0].id;
    if ((c.lookById.get(id) || p.looks[0].id) === want) return;
    c.lookById.set(id, want);
    for (const inst of c.cache.values()) if (inst.id === id && inst.built.setLook) inst.built.setLook(want);
  }
  const layerFor = v => (v === 'alzheimers' ? 'alzheimers' : null);

  function getInstance(id, variant = 'h') {
    const key = `${id}|${variant}`;
    if (c.cache.has(key)) return c.cache.get(key);
    const place = registry.get(id);
    if (typeof place.build !== 'function') throw new Error(`place ${id} is a level package that is not loaded yet`);
    // `redraw` asks for a frame: a level that gets something from a worker while the motion is paused has no other way to be drawn again
    const redraw = () => { if (!c.disposed) c.invalidate?.(); };
    const built = place.build({ THREE, rng: createRng(place.id), kit, layer: layerFor(variant), redraw });
    const scene = new THREE.Scene();
    scene.background = bgTex;
    scene.environment = envTex;
    scene.environmentIntensity = 0.32;
    const key1 = new THREE.DirectionalLight(0xffffff, 1.5); key1.position.set(-3, 5, 6);
    const back = new THREE.DirectionalLight(0xc8d4ff, 0.6); back.position.set(4, 1, -4);
    scene.add(key1, back, new THREE.HemisphereLight(0xfff2f4, 0x6a5a58, 0.4));
    scene.add(built.root);
    scene.userData.built = built;   // lets drawScene hand a place the camera it is about to be drawn with (see built.view)
    if (built.setLook && c.lookById.has(id)) built.setLook(c.lookById.get(id));
    const inst = { id, variant, key, place, built, scene, markers: [], partOf: new Map(), parts: new Map(), pickables: [], tintK: new Map() };
    for (const p of built.parts) {
      inst.parts.set(p.id, p);
      for (const o of p.objects) o.traverse(m => { if (m.isMesh) { inst.partOf.set(m, p.id); inst.pickables.push(m); } });
    }
    // glowing markers where child places sit
    for (const child of registry.children(id)) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95, toneMapped: false }));
      sprite.position.set(...child.anchor.at);
      sprite.renderOrder = 20;
      scene.add(sprite);
      inst.markers.push({ child, sprite });
    }
    c.cache.set(key, inst);
    return inst;
  }
  function disposeInstance(inst) {
    if (inst.built.dispose) inst.built.dispose();   // e.g. unregisters the place's level-of-detail groups
    kit.disposeObject(inst.scene);
    for (const m of inst.markers) m.sprite.material.dispose();
    c.cache.delete(inst.key);
  }
  function prune() {
    const keep = new Set([c.current.id]);
    const cp = registry.get(c.current.id);
    if (cp.parent) keep.add(cp.parent);
    for (const ch of registry.children(c.current.id)) keep.add(ch.id);
    if (c.tr) { keep.add(c.tr.from.id); keep.add(c.tr.to.id); }
    for (const inst of [...c.cache.values()]) if (!keep.has(inst.id)) { disposeInstance(inst); if (registry.get(inst.id).pkg) releaseLevel(inst.id); }
    // a packaged level that was loaded ahead of time but is no longer a neighbour
    for (const p of registry.all()) if (p.pkg && isReady(p.id) && !keep.has(p.id) && p.id !== c.loading) releaseLevel(p.id);
  }

  // ---------- packaged levels: loading on demand, and loading ahead ----------
  // A packaged level (see levels/loader.js) has no build() until its package is fetched and decoded. When a move needs one
  // that is not there, the move waits (the page shows "Loading ..."), then carries on exactly as it was asked.
  let asked = Promise.resolve();   // the load a move is waiting for: it has the line before the loads made ahead
  function whenReady(id, resume) {
    if (isReady(id)) return true;
    if (c.loading) return false;   // one at a time; the caller's move is dropped (checkTriggers also waits while loading)
    c.loading = id;
    const mine = c.ask;
    c.emit(true);
    const load = loadLevel(id);
    asked = load.catch(() => {});
    load.then(() => {
      if (c.disposed) return;
      c.loading = null; c.emit(true);
      if (mine === c.ask) resume();
    }, err => {
      if (c.disposed) return;
      console.error(`could not load level ${id}:`, err);
      c.loading = null; c.queue = []; c.hold = 0; if (!c.tr) c.freeRT?.(); c.emit(true);
    });
    return false;
  }
  // upload a place's textures now, so the first frame does not stall on it
  function initTextures(inst) {
    inst.scene.traverse(o => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.map && m.map.isTexture) renderer.initTexture(m.map);
    });
  }

  // The neighbours of the place on screen are made ready while the page is idle, one after another: the children first (one that looks
  // at least twice as large as any other in the default view goes first of all: it is the one the reader most likely opens; else the
  // registry's order), the parent last (it was usually just left, so it is still here). Two rows, so that a zoom is usually only the
  // animation: the downloads, one at a time, each starting as soon as the one before has arrived (the line is never idle and never
  // shared); and the work in the page (build, shaders, textures, picking trees), finished for one level before the next is built.
  function neighbours() {
    const p = registry.get(c.current.id), kids = registry.children(p.id), eye = p.camera?.pos;
    const size = k => (eye && k.anchor ? k.anchor.radius / Math.hypot(...k.anchor.at.map((v, i) => v - eye[i])) : 0);
    const [first, second] = [...kids].sort((a, b) => size(b) - size(a));
    if (second && size(first) >= 2 * size(second)) kids.splice(0, kids.length, first, ...kids.filter(k => k !== first));
    return [...kids.map(k => k.id), ...(p.parent ? [p.parent] : [])];
  }
  const idle = fn => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300));
  const idleMoment = () => new Promise(done => idle(done));
  const pause = ms => new Promise(done => setTimeout(done, ms));
  let row = 0;                    // counts prefetch() calls: the work of an earlier one stops at its next step
  let line = Promise.resolve();   // the downloads made ahead
  const over = mine => c.disposed || mine !== row;
  // the reader is moving, a move is under way, or the first frames of the visit are not drawn yet
  const busy = () => !!(c.tr || c.loading || c.readerBusy?.() || c.drawn?.() === false);
  // waits for an idle moment with the reader still; false when this row of work is over. (The idle callback's timeout fires while the
  // page is busy too: that is why the reader is asked again after it.)
  async function turn(mine) {
    for (;;) {
      if (over(mine)) return false;
      if (busy()) { await pause(100); continue; }
      await idleMoment();
      if (!over(mine) && !busy()) return true;
    }
  }
  // what the first ray would make (kit/raycast.js), one object an idle moment, so that no ray has to make it all at once
  async function makeTrees(inst, mine) {
    for (let i = 0; i < inst.pickables.length;) {
      if (!(await turn(mine)) || c.cache.get(inst.key) !== inst) return;
      while (i < inst.pickables.length && !prepareRaycast(inst.pickables[i++]));
    }
  }
  async function download(n, mine) {
    await asked;
    if (over(mine) || isReady(n)) return;
    try { await loadLevel(n); } catch (err) { console.warn(`could not load level ${n} ahead of time:`, err); return; }
    if (!c.disposed && n !== c.current.id && n !== c.loading && !neighbours().includes(n) && !c.cache.has(`${n}|h`)) releaseLevel(n);   // we moved on while it loaded
  }
  async function makeAhead(n, mine) {
    if (!(await turn(mine)) || !isReady(n)) return;
    const inst = getInstance(n, 'h');
    warmUp(inst); initTextures(inst);
    await inst.warm;
    await makeTrees(inst, mine);
  }
  function prefetch() {
    const here = c.current.id, mine = ++row;
    const save = typeof navigator !== 'undefined' && !!navigator.connection?.saveData;   // the browser asks to save data: nothing is downloaded ahead
    const failed = n => err => console.warn(`could not make level ${n} ready ahead of time:`, err);
    // first the trees of the level on screen (the one a visit opens on, or one reached before its turn)
    let bench = (async () => { for (const inst of [...c.cache.values()]) if (inst.id === here) await makeTrees(inst, mine); })().catch(failed(here));
    let first = true;
    for (const n of neighbours()) {
      if (!registry.get(n).pkg) continue;
      let arrived = Promise.resolve();
      if (!save) {
        if (first) line = line.then(idleMoment);
        arrived = line = line.then(() => download(n, mine)).catch(failed(n));
        first = false;
      }
      bench = bench.then(() => arrived).then(() => makeAhead(n, mine)).catch(failed(n));
    }
  }

  // the fade state a place shows on arrival (its timeline starts at 0, nothing selected), set before it is first drawn or compiled
  function snapArrival(id) {
    const p = registry.get(id);
    const step = null;   // every place opens in explore mode: nothing is faded for a step (a tour fades the rest in when it starts)
    c.variants(p).forEach(([v]) => LB.snapFade(getInstance(id, v).parts, step, c.focus, null));
  }
  // compile a place's shaders without blocking (in parallel where the GPU offers KHR_parallel_shader_compile), both for the
  // cross-fade (drawn into a render target: a tiny one of the same kind, see warmTarget in transitions.js) and for the screen, which
  // need different shader variants; the transition waits at the edge of the new place until they are ready instead of freezing on
  // its first frame
  function warmUp(inst) {
    if (inst.warm) return;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(c.warmTarget()); const a = renderer.compileAsync(inst.scene, camera);
    renderer.setRenderTarget(null); const b = renderer.compileAsync(inst.scene, camera);
    renderer.setRenderTarget(prev);
    // (never wait longer than 4 s, even if a driver never reports the shaders ready: what waits on inst.warm goes on too)
    inst.warm = new Promise(resolve => {
      const done = () => { inst.ready = true; c.invalidate(); resolve(); };
      Promise.all([a, b]).then(done, done);
      setTimeout(done, 4000);
    });
  }

  Object.assign(c, { inheritLook, getInstance, disposeInstance, prune, whenReady, prefetch, warmUp, snapArrival });
}
