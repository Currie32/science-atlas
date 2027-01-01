// The moving of the leaflets and cords in their vertex shader (step mv-3a part 2b): the same maths as apply() in motion.js, from the texture
// that motion.frame() fills and the attributes of motion.attributes(). It goes after WARP_GLSL (the hinges and the cords' roots go exactly
// as the warp takes them, so that no join opens). Uniforms: uMove (the texture), uStill (1: as baked, to the last bit), uBlend (how far
// the cords have come from the baked ones toward the moment's).
import { HINGE, ROOT, TEXELS } from './motion.js';

const f = x => (Number.isInteger(x) ? x.toFixed(1) : String(x));

const common = `
uniform highp sampler2D uMove;
uniform float uStill;
uniform float uBlend;
vec4 mvTexel(int i) { return texelFetch(uMove, ivec2(i % ${TEXELS}, i / ${TEXELS}), 0); }
vec3 mvPos;
vec3 mvNormal;
`;

// a leaflet: uv = its place (u, v) on the table
const leaf = ({ layout, table: { nu, nv } }) => `
attribute vec3 aOff;
void moveSheet() {
  mvPos = position;
  mvNormal = normal;
  if (uStill > 0.5) return;
  float x = (uv.x - floor(uv.x)) * ${f(nu)};
  float y = clamp(uv.y, 0.0, 1.0) * ${f(nv - 1)};
  int i = int(floor(x)) % ${nu};
  int j = min(${nv - 2}, int(floor(y)));
  float fx = x - floor(x);
  float fy = y - float(j);
  int i2 = (i + 1) % ${nu};
  ivec4 node = ivec4(i * ${nv} + j, i2 * ${nv} + j, i * ${nv} + j + 1, i2 * ${nv} + j + 1);
  vec4 w = vec4((1.0 - fx) * (1.0 - fy), fx * (1.0 - fy), (1.0 - fx) * fy, fx * fy);
  vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    int t = ${layout.nodes} + node[k] * 3;
    r0 += w[k] * mvTexel(t);
    r1 += w[k] * mvTexel(t + 1);
    r2 += w[k] * mvTexel(t + 2);
  }
  mvPos = position + vec3(r0.w, r1.w, r2.w) + vec3(dot(r0.xyz, aOff), dot(r1.xyz, aOff), dot(r2.xyz, aOff)) - aOff;
  mvNormal = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  float glue = 1.0 - wSmooth(0.0, ${f(HINGE)}, uv.y);
  if (glue > 0.0) {
    mvPos += glue * (beatWarp(position) - mvPos);
    mvNormal += glue * (normal - mvNormal);
  }
}
`;

// the cords: uv = (strand, mm along it)
const cord = ({ layout }) => `
attribute vec4 aPoint;
attribute vec3 aCord;
vec3 mvTurn(vec3 v, float c, float k, vec3 x) { return c * x + cross(v, x) + v * (dot(v, x) * k); }
void moveSheet() {
  mvPos = position;
  mvNormal = normal;
  if (uStill > 0.5) return;
  ivec4 p = ivec4(aPoint + 0.5);
  float t = aCord.x;
  vec3 a = mvTexel(${layout.rest} + p.x).xyz, b = mvTexel(${layout.rest} + p.y).xyz, c = mvTexel(${layout.rest} + p.z).xyz, d = mvTexel(${layout.rest} + p.w).xyz;
  vec3 a2 = mvTexel(${layout.now} + p.x).xyz, b2 = mvTexel(${layout.now} + p.y).xyz, c2 = mvTexel(${layout.now} + p.z).xyz, d2 = mvTexel(${layout.now} + p.w).xyz;
  // the segment's direction as baked and now, and the shortest turn between them
  vec3 from = (c - a) * (1.0 - t) + (d - b) * t;
  vec3 to = (c2 - a2) * (1.0 - t) + (d2 - b2) * t;
  from /= max(length(from), 1e-6);
  to /= max(length(to), 1e-6);
  vec3 v = cross(from, to);
  float co = dot(from, to);
  float k = 1.0 / (1.0 + max(co, -0.99));
  vec3 middle = mix(b, c, t);
  vec3 off = position - middle;
  vec3 q = position + (mix(b2, c2, t) - middle) + mvTurn(v, co, k, off) - off;
  vec3 n = mvTurn(v, co, k, normal);
  // the last millimetres are carried with the leaflet's surface
  float e = aCord.y;
  if (e > 0.0) {
    int s = ${layout.strands} + int(aCord.z + 0.5) * 4;
    vec4 r0 = mvTexel(s), r1 = mvTexel(s + 1), r2 = mvTexel(s + 2);
    vec3 end = position - mvTexel(s + 3).xyz;
    vec3 leafAt = position + vec3(r0.w, r1.w, r2.w) + vec3(dot(r0.xyz, end), dot(r1.xyz, end), dot(r2.xyz, end)) - end;
    q += e * (leafAt - q);
    n += e * (vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)) - n);
  }
  mvPos = position + uBlend * (q - position);
  mvNormal = normal + uBlend * (n - normal);
  float glue = 1.0 - wSmooth(${f(ROOT[0])}, ${f(ROOT[1])}, uv.y);
  if (glue > 0.0) {
    mvPos += glue * (beatWarp(position) - mvPos);
    mvNormal += glue * (normal - mvNormal);
  }
}
`;

// motion: createMotion()'s; kind: 'leaflet' or 'cord'. -> the functions to put after WARP_GLSL: moveSheet() leaves the vertex in mvPos and
// mvNormal
export const moveGlsl = (motion, kind) => common + (kind === 'cord' ? cord(motion) : leaf(motion));
