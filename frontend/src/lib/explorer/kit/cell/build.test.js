import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { buildSource } from '../../levels/neuronCell/bake.js';

// buildCell (reached through the level's bake, which hands it the colours, cut lines and label data) keeps no module-level state:
// two builds in a row give the same meshes (names, counts, hashes of positions, instance matrices and colours) and the same parts.
const sha = a => createHash('sha256').update(Array.from(a, x => Math.round(x * 1e6) / 1e6).join(',')).digest('hex').slice(0, 16);
function rows() {
  const b = buildSource();
  const ms = [];
  b.root.traverse(o => { if (o.isMesh || o.isPoints) ms.push(o); });
  return {
    meshes: ms.map(o => ({
      name: o.name, instances: o.isInstancedMesh ? o.count : 0, vertices: o.geometry.attributes.position.count, pos: sha(o.geometry.attributes.position.array),
      mat: o.isInstancedMesh ? sha(o.instanceMatrix.array.slice(0, o.count * 16)) : null, ic: o.instanceColor ? sha(o.instanceColor.array) : null,
      color: o.material.color ? o.material.color.getHex() : null,
    })),
    parts: b.parts.map(p => [p.id, p.objects.length]),
  };
}

describe('buildCell', () => {
  it('twice gives equal mesh rows and parts (no module-level state)', () => {
    const a = rows(), b = rows();
    expect(a.meshes.length).toBe(55);
    expect(b).toEqual(a);
  }, 120000);
});
