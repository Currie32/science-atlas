// Snapshot of the brain place (step 6b, plans/whole-body/6b-brain-kit.md): every mesh in the order of the scene, with vertex and
// triangle counts, hashes of position, index and colour (rounded to 1e-6) and the material's colour, opacity and transparent flag.
// A record of what the place builds (every mesh's counts, box and data hashes, and the parts): it fails on any change nobody meant. Regenerate it
// (delete the fixture and run this test) after a change that is meant to alter the brain, and say so in the commit (last: step 6s44, the sulci).
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as registry from '../registry.js';
import './brain.js';

const FIXTURE = new URL('./__snapshots__/brain.json', import.meta.url);
const r6 = x => { const v = Math.round(x * 1e6) / 1e6; return Object.is(v, -0) ? 0 : v; };
const sha = nums => createHash('sha256').update(Array.from(nums, r6).join(',')).digest('hex').slice(0, 16);

function meshInfo(o) {
  const g = o.geometry, pos = g.attributes.position;
  const info = { name: o.name || null, vertices: pos.count, triangles: g.index ? g.index.count / 3 : pos.count / 3, positionHash: sha(pos.array) };
  if (g.index) info.indexHash = createHash('sha256').update(Array.from(g.index.array).join(',')).digest('hex').slice(0, 16);
  if (g.attributes.normal) info.normalHash = sha(g.attributes.normal.array);
  if (g.attributes.color) info.vertexColorHash = sha(g.attributes.color.array);
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  info.material = { color: '#' + m.color.getHexString(), opacity: r6(m.opacity), transparent: !!m.transparent, vertexColors: !!m.vertexColors, side: m.side };
  info.renderOrder = o.renderOrder;
  info.position = o.position.toArray().map(r6);
  info.scale = o.scale.toArray().map(r6);
  return info;
}

function snapshot() {
  const b = registry.get('brain').build();
  const meshes = [];
  b.root.updateMatrixWorld(true);
  b.root.traverse(o => { if (o.isMesh) meshes.push(o); });
  const parts = b.parts.map(p => ({ id: p.id, meshes: p.objects.map(o => meshes.indexOf(o)) }));
  return { meshes: meshes.map(meshInfo), parts };
}

describe('brain: build snapshot', () => {
  it('matches the committed fixture', () => {
    const snap = JSON.parse(JSON.stringify(snapshot()));
    if (!existsSync(FIXTURE)) writeFileSync(FIXTURE, JSON.stringify(snap, null, 1) + '\n');
    const want = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    expect(snap.parts).toEqual(want.parts);
    expect(snap.meshes).toEqual(want.meshes);
  }, 180000);
});
