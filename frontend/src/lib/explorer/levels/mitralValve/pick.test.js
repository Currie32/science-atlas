// Ray tests on a mesh that the warp moves in its shader (pick.js): the hit is where the moved surface is drawn, which is checked against
// the same surface moved vertex by vertex and tested plainly.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { MovedMesh } from './pick.js';
import { warp } from '../../kit/heart/warp.js';
import { beat, STILL } from '../../kit/heart/beat.js';

describe('picking on the beating wall', () => {
  // a tube of about the wall's size and place
  const geometry = new THREE.CylinderGeometry(30, 20, 80, 120, 80, true).translate(0, -40, 0);
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const moved = s => {
    const g = geometry.clone(), P = g.attributes.position.array, q = [0, 0, 0];
    for (let i = 0; i < P.length; i += 3) { warp([P[i], P[i + 1], P[i + 2]], s, q); P.set(q, i); }
    return new THREE.Mesh(g, material);
  };
  it('hits where the surface is drawn, within 1 mm in nine rays of ten (2 mm where a ray grazes), and is the plain test in the still state', () => {
    let now = STILL;
    const mesh = new MovedMesh(geometry, material, () => now), caster = new THREE.Raycaster();
    const rays = [];
    for (let i = 0; i < 40; i++) {
      const from = new THREE.Vector3(150 * Math.cos(i * 0.7), 40 * Math.sin(i * 1.3), 150 * Math.sin(i * 0.7));
      const to = new THREE.Vector3(8 * Math.sin(i), -20 - (i % 10) * 6, 8 * Math.cos(i * 2));
      rays.push(new THREE.Ray(from, to.sub(from).normalize()));
    }
    const first = (m, ray) => { caster.ray.copy(ray); return caster.intersectObject(m, false)[0]; };
    for (const s of [STILL, beat(150), beat(324), beat(504)]) {
      now = s;
      const plain = moved(s);
      const off = [];
      let hits = 0;
      for (const ray of rays) {
        const a = first(mesh, ray), b = first(plain, ray);
        if (!b) continue;
        hits++;
        expect(a, 'a hit').toBeTruthy();
        off.push(a.point.distanceTo(b.point));
      }
      expect(hits).toBeGreaterThan(25);
      off.sort((x, y) => x - y);
      expect(off[Math.floor(off.length * 0.9)]).toBeLessThan(1);
      expect(off.at(-1)).toBeLessThan(2);
    }
  });
});
