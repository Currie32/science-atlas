// Systems of a place (plans/body-room/body-room-1.md, step 5): which systems (skeleton, organs, ...) are switched on for each place,
// their loading, fading in and out and freeing, and the skin switch. A system is a package of its own (levels/loader.js loadSystem);
// it belongs to the instance of its place: loaded when switched on, its parts join the instance's parts (search, hover, select,
// labels) once its shaders are compiled, and it is freed when it is switched off or the place's instance is disposed. What was
// switched on is remembered here, so coming back to the place loads it again. Shares state through the engine context `c`.
import * as THREE from 'three';
import * as loader from '../levels/loader.js';
import { createRng } from '../rng.js';
import * as kit from '../kit/index.js';
import { addPickables } from '../kit/partHit.js';
import { disposeObject } from '../kit/dispose.js';

export const FADE_S = 0.4;       // a system fades in or out in about this long
const COMPILE_CAP_MS = 4000;     // what waits for its shaders goes on by then (as engine/instances.js warmUp)

// io: the loader's { systemsOf, systemPlace, loadSystem, releaseSystem } (tests pass their own)
export function createSystems(c, io = loader) {
  const wanted = new Map();   // place id -> Set of the system ids that are switched on
  const bare = new Set();     // the places whose skin is switched off
  let failed = null;          // { place, label }: the last load that failed, until a switch is touched again

  const wantedOf = place => { if (!wanted.has(place)) wanted.set(place, new Set()); return wanted.get(place); };
  const instancesOf = place => [...c.cache.values()].filter(i => i.id === place);
  const forget = id => { if (c.selectedId === id) c.selectedId = null; if (c.hoverId === id) { c.hoverId = null; if (c.tip) c.tip.style.opacity = 0; } };
  function release(id) { if (![...c.cache.values()].some(i => i.systems?.has(id))) io.releaseSystem(id); }

  // a system's parts into and out of its instance: a click, a label and the camera find them only while it is in
  function join(inst, rec) {
    for (const p of rec.built.parts) { inst.parts.set(p.id, p); addPickables(p, p.id, inst.partOf, inst.pickables); }
    rec.joined = true;
  }
  function leave(inst, rec) {
    if (!rec.joined) return;
    rec.joined = false;
    const gone = new Set();
    for (const p of rec.built.parts) { inst.parts.delete(p.id); forget(p.id); for (const o of p.objects) o.traverse(m => gone.add(m)); }
    for (const m of gone) inst.partOf.delete(m);
    for (let i = inst.pickables.length - 1; i >= 0; i--) if (gone.has(inst.pickables[i])) inst.pickables.splice(i, 1);
  }
  // take a system out of an instance and free it
  function drop(inst, id) {
    const rec = inst.systems?.get(id);
    if (!rec) return;
    inst.systems.delete(id);
    leave(inst, rec);
    if (rec.built) {
      const list = inst.scene.userData.systems;
      inst.scene.remove(rec.built.root);
      list.splice(list.indexOf(rec.built), 1);
      if (rec.built.dispose) rec.built.dispose(); else disposeObject(rec.built.root);
    }
    release(id);
  }

  // compile a built system's shaders without blocking: see-through (while it fades) and solid, for the screen and for the cross-fade's
  // render target. compileAsync takes the hidden meshes too (the ghost of a part mesh).
  function compile(inst, built) {
    const { renderer, camera } = c, prev = renderer.getRenderTarget(), jobs = [];
    for (const alpha of [0.5, 1]) {
      built.setAlpha?.(alpha);
      for (const target of [c.warmTarget(), null]) { renderer.setRenderTarget(target); jobs.push(renderer.compileAsync(built.root, camera, inst.scene)); }
    }
    built.setAlpha?.(0);
    renderer.setRenderTarget(prev);
    return Promise.race([Promise.allSettled(jobs), new Promise(done => setTimeout(done, COMPILE_CAP_MS))]);
  }

  function start(inst, id) {
    const rec = { built: null, joined: false, leaving: false, alpha: 0 };
    inst.systems.set(id, rec);
    // false once it was switched off again, or its instance was disposed
    const still = () => !c.disposed && c.cache.get(inst.key) === inst && inst.systems.get(id) === rec;
    io.loadSystem(id).then(system => {
      if (!still()) return release(id);
      const built = system.build({ THREE, rng: createRng(id), kit, layer: null, redraw: () => { if (!c.disposed) c.invalidate(); } }, inst.built);
      rec.built = built;
      built.root.visible = false;
      inst.scene.add(built.root);
      (inst.scene.userData.systems ||= []).push(built);
      return compile(inst, built).then(() => {
        if (!still()) return;   // drop() has freed it
        built.root.visible = true;
        join(inst, rec);
        c.invalidate(3); c.emit(true);
      });
    }).catch(err => {
      if (!still()) return;
      console.error(`could not load system ${id}:`, err);
      fail(inst.id, id);
    });
  }
  function fail(place, id) {
    wantedOf(place).delete(id);
    for (const inst of instancesOf(place)) drop(inst, id);
    failed = { place, label: io.systemsOf(place).find(s => s.id === id)?.label || id };
    c.invalidate(3); c.emit(true);
  }

  function apply(inst, id, on) {
    const rec = inst.systems.get(id);
    if (on) {
      if (!rec) start(inst, id);
      else if (rec.leaving) { rec.leaving = false; join(inst, rec); }
    } else if (rec) {
      if (!rec.joined) drop(inst, id);   // still on its way
      else { leave(inst, rec); rec.leaving = true; }
    }
  }

  // ---------- what the engine calls ----------
  function set(id, on) {
    const place = io.systemPlace(id);
    if (!place || !!on === wantedOf(place).has(id)) return false;
    failed = null;
    if (on) wantedOf(place).add(id); else wantedOf(place).delete(id);
    for (const inst of instancesOf(place)) apply(inst, id, !!on);
    return true;
  }
  function setSkin(on, place = c.current.id) {
    if (!!on === !bare.has(place)) return false;
    if (on) bare.delete(place); else bare.add(place);
    for (const inst of instancesOf(place)) {
      inst.built.skin?.show(!!on);
      if (!on && inst.built.skin) forget(inst.built.skin.part);
    }
    return true;
  }
  // a new instance of a place gets what is switched on for it
  function attach(inst) {
    inst.systems = new Map();
    if (bare.has(inst.id)) inst.built.skin?.show(false);
    for (const id of wanted.get(inst.id) || []) start(inst, id);
  }
  function detach(inst) { for (const id of [...(inst.systems?.keys() || [])]) drop(inst, id); }
  // one frame of the fades -> something moved (another frame is needed)
  function step(dt) {
    let moving = false;
    for (const inst of c.cache.values()) for (const [id, rec] of inst.systems || []) {
      if (!rec.joined && !rec.leaving) continue;
      const goal = rec.leaving ? 0 : 1;
      if (rec.alpha === goal) { if (rec.leaving) { drop(inst, id); moving = true; } continue; }
      rec.alpha = goal ? Math.min(1, rec.alpha + dt / FADE_S) : Math.max(0, rec.alpha - dt / FADE_S);
      rec.built.setAlpha?.(rec.alpha);
      moving = true;
    }
    return moving;
  }
  // the skin's part id while a system is in (a click through the skin takes what is behind it), else null
  const through = inst => (inst.built.skin && !bare.has(inst.id) && [...(inst.systems?.values() || [])].some(r => r.joined) ? inst.built.skin.part : null);
  // the switches of a place, for the page: nothing is fetched
  const list = (place, variant = 'h') => io.systemsOf(place).map(s => {
    const on = wantedOf(place).has(s.id);
    return { id: s.id, name: s.name, label: s.label, on, loading: on && !c.cache.get(`${place}|${variant}`)?.systems?.get(s.id)?.joined };
  });

  const api = { set, setSkin, attach, detach, step, through, list, skinOn: place => !bare.has(place), error: place => (failed?.place === place ? failed.label : null) };
  c.systems = api;
  return api;
}
