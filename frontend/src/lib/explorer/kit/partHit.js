// The one small interface to a mesh that holds many parts (a part mesh: kit/partMesh.js puts it on mesh.userData.partMesh). Everything
// that casts a ray or walks a part's meshes goes through here; an ordinary mesh goes the way it always has.
export const partMeshOf = o => o.userData?.partMesh || null;
// the id of the part under a ray hit
export function partAt(hit, partOf) {
  const pm = hit.object.userData?.partMesh;
  return pm ? pm.partAt(hit.faceIndex) : partOf.get(hit.object);
}
// false for a hit on a part of a part mesh that is hidden or faded: it is not there for a label's ray or the camera. (An ordinary mesh
// is always true here and below: the caller tests its material.)
export function hitDrawn(hit) {
  const pm = hit.object.userData?.partMesh;
  return !pm || pm.drawn(hit.faceIndex);
}
// false for a hit on a hidden part of a part mesh: for a click and a hover, which take a faded part as they take a faded ordinary mesh
export function hitShown(hit) {
  const pm = hit.object.userData?.partMesh;
  return !pm || pm.shown(hit.faceIndex);
}
// one part's meshes into partOf (mesh -> part id) and pickables (what a ray tests). A part mesh has no single part and is listed once.
export function addPickables(part, id, partOf, pickables) {
  for (const o of part.objects) o.traverse(m => {
    if (!m.isMesh) return;
    if (m.userData.partMesh) { if (!pickables.includes(m)) pickables.push(m); return; }
    partOf.set(m, id); pickables.push(m);
  });
}
