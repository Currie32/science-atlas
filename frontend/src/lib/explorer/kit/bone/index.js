// The bone generator (step sk-1): a row of sourced numbers -> a bone's mesh at true size, in mm, in the bone's own frame. A shape (shapes/*.js)
// turns the row into a field; here it is meshed, simplified to the bone's triangle budget and, for a right bone, mirrored. No three.js objects:
// plain arrays. Pure.
import femur from './shapes/femur.js';
import l3 from './shapes/l3.js';
import { marchBlocks, simplify, fieldNormals } from './mesh.js';

export const SHAPES = { femur, l3 };
export const BUDGET = { femur: 60000, l3: 40000 };

// { positions, normals, index, joint (0..1 per vertex, where cartilage lies), marched (triangles before simplifying), landmarks }
export const CELL = { femur: 1, l3: 0.6 };   // the grid step each is marched at
export function buildBone(row, { side = 'left', cartilage = true, cell = CELL[row.id], target = BUDGET[row.id] } = {}) {
  const shape = SHAPES[row.id](row, { cartilage });
  const raw = marchBlocks(shape.sd, shape.box, cell);
  const mesh = simplify(raw, target);
  const normals = fieldNormals(shape.sd, mesh.positions);
  const joint = new Float32Array(mesh.positions.length / 3);
  for (let i = 0; i < joint.length; i++) joint[i] = shape.joint(mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]);
  const bone = { positions: mesh.positions, normals, index: mesh.index, joint, marched: raw.index.length / 3, landmarks: shape.landmarks };
  return side === row.side || row.side === 'mid' ? bone : mirror(bone);
}
// the other side's bone: z turned over, and the triangles with it so that they still face out
export function mirror(bone) {
  const flip = a => a.map((q, i) => (i % 3 === 2 ? -q : q));
  const index = bone.index.slice();
  for (let i = 0; i < index.length; i += 3) { index[i + 1] = bone.index[i + 2]; index[i + 2] = bone.index[i + 1]; }
  const landmarks = Object.fromEntries(Object.entries(bone.landmarks).map(([k, x]) => [k, Array.isArray(x) ? [x[0], x[1], -x[2]] : x]));
  return { ...bone, positions: flip(bone.positions), normals: flip(bone.normals), index, landmarks };
}
