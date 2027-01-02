// Where a bone stands in the body (step sk-1): from the bone's own frame (mm) into the body kit's (cm: y up, front -x, the left side +z).
// The left and right bones are mirror images, and so are their places.

// the thighbone: its head's middle level with the top of the greater trochanter (the height the body's hip landmark gives), its knee end under the
// kneecap's place; leaning as the bone was drawn (condyles level)
export function placeFemur(bone, frame, side = 'left') {
  const { hip, knee } = frame.landmarks, y0 = hip[1] - bone.landmarks.head[1] / 10, x0 = knee[0] - 0.1, z0 = knee[2] * (side === 'left' ? 1 : -1);
  return p => [x0 + p[0] / 10, y0 + p[1] / 10, z0 + p[2] / 10];
}
export const PLACE = { femur: placeFemur };
