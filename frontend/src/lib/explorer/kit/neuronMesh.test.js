import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import * as NAV from '../nav.js';
import { ca1, growCA1 } from './pyramidal.js';
import { cellMaterial, makeShared, PAL, buildSpines, updateSpineLod, nearestBranch, somaGeometry, somaStages } from './neuronMesh.js';
import '../places/index.js';
import * as registry from '../registry.js';

// near-1: the camera's probe rays miss a branch 1 µm wide, and the near plane then cut it away ("spines float in the air")
describe('close to a thin branch', () => {
  const cell = ca1(), at = registry.get('neuron').timeline.steps.find(s => s.id === 'dendrites').focusOn[0].at, dist = 24;
  const camAt = near => {
    const c = new THREE.PerspectiveCamera(35, 1.34, near, 3400);
    c.position.set(at[0], at[1], at[2] + dist); c.lookAt(...at); c.updateMatrixWorld(); c.updateProjectionMatrix();
    return c;
  };
  it('nearestBranch finds the branch in front of the camera', () => {
    const d = nearestBranch(cell)(new THREE.Vector3(at[0], at[1], at[2] + dist));
    expect(d).toBeGreaterThan(dist - 3); expect(d).toBeLessThan(dist + 1);
    const near = NAV.clipPlanes(NAV.nearestOf(497, d), 1000, 1500).near;
    expect(near).toBeLessThan(dist / 10);
  });
  it('the spines are filled again when only the near plane moves', () => {
    const sp = buildSpines(cell, cellMaterial(makeShared(), PAL.spines)), all = c => c.hi + c.mid + c.low;
    const behind = all(updateSpineLod(sp, camAt(24.9), 100)), full = all(updateSpineLod(sp, camAt(1.2), 100));
    expect(full).toBeGreaterThan(behind);
  });
});

describe('the soma surface made in stages (step perf-6: "Inside a neuron" meshes it in idle moments)', () => {
  it('is the same mesh to the bit as made at once, in several steps', { timeout: 60000 }, () => {
    const a = growCA1(), b = growCA1();   // two cells that grow the same, so that each is meshed once
    let steps = 0;
    for (const s = somaStages(b); !s.next().done; steps++);
    expect(steps).toBeGreaterThanOrEqual(4);
    const want = somaGeometry(a), got = somaGeometry(b);
    for (const name of ['position', 'normal', 'aR', 'aShade', 'aFade']) expect(got.attributes[name].array, name).toEqual(want.attributes[name].array);
    expect(got.index.array).toEqual(want.index.array);
  });
});
