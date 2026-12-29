// The Edge of the Map: the clay look.
// Shapes are lumpy, welded and coloured per vertex. One material adds fingerprints and dents
// (a small texture made here, laid on from three sides, so nothing needs UVs).
import * as THREE from '../../js/vendor/three.module.min.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// smooth value noise, -1..1
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = t => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const p = (a, b, c) => hash(xi + a, yi + b, zi + c);
  const l = lerp;
  return l(l(l(p(0, 0, 0), p(1, 0, 0), u), l(p(0, 1, 0), p(1, 1, 0), u), v),
    l(l(p(0, 0, 1), p(1, 0, 1), u), l(p(0, 1, 1), p(1, 1, 1), u), v), w) * 2 - 1;
}

// ---------------------------------------------------------------- texture
// R,G = slope of the surface, B = height. Tiles.
let tex = null;
function clayTexture() {
  if (tex) return tex;
  const N = 256, H = new Float32Array(N * N), r = rng(7);
  const add = (x, y, v) => { H[((y % N + N) % N) * N + ((x % N + N) % N)] += v; };
  // broad dents
  for (let i = 0; i < 26; i++) {
    const cx = r() * N, cy = r() * N, R = 9 + r() * 24, d = (r() < 0.7 ? -1 : 0.7) * (0.35 + r() * 0.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const q = 1 - (x * x + y * y) / (R * R);
      if (q > 0) add(Math.floor(cx + x), Math.floor(cy + y), d * q * q * 1.6);
    }
  }
  // fingerprints: whorls of thin ridges inside an oval
  for (let i = 0; i < 9; i++) {
    const cx = r() * N, cy = r() * N, a = r() * 6.28, R = 24 + r() * 12, ca = Math.cos(a), sa = Math.sin(a), ox = r() * 6 - 3;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = x * ca + y * sa, v = (-x * sa + y * ca) * 1.45, q = 1 - (u * u + v * v) / (R * R);
      if (q <= 0) continue;
      const d = Math.hypot(u * 0.8 + ox, v * 0.75 + u * u * 0.012);
      add(Math.floor(cx + x), Math.floor(cy + y), Math.sin(d * 1.55) * 0.17 * Math.min(1, q * 2.5) - q * 0.3);
    }
  }
  // tool scratches
  for (let i = 0; i < 12; i++) {
    let x = r() * N, y = r() * N, a = r() * 6.28;
    for (let k = 0, n = 14 + r() * 34; k < n; k++) { a += (r() - 0.5) * 0.12; x += Math.cos(a); y += Math.sin(a); add(Math.floor(x), Math.floor(y), -0.32); }
  }
  for (let i = 0; i < N * N; i++) H[i] += (r() - 0.5) * 0.1;
  const px = new Uint8Array(N * N * 4), at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    px[i] = clamp(128 + (at(x - 1, y) - at(x + 1, y)) * 110, 0, 255);
    px[i + 1] = clamp(128 + (at(x, y - 1) - at(x, y + 1)) * 110, 0, 255);
    px[i + 2] = clamp(150 + at(x, y) * 55, 0, 255);
    px[i + 3] = 255;
  }
  tex = new THREE.DataTexture(px, N, N);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return tex;
}

// scale: prints per unit. bump: how deep they look. boil: tiny shake of the prints, like stop-motion.
export function clayMaterial({ scale = 0.55, bump = 0.55, rough = 0.62, color = 0xffffff, boil = null, vertexColors = true, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, vertexColors, roughness: rough, metalness: 0, ...rest });
  const u = { clayTex: { value: clayTexture() }, clayK: { value: new THREE.Vector2(scale, bump) }, clayOff: boil || { value: new THREE.Vector3() } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClayP; varying vec3 vClayN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClayP = position; vClayN = normal;\n#ifdef USE_INSTANCING\nvClayP += instanceMatrix[3].xyz * 0.37;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClayP; varying vec3 vClayN; uniform sampler2D clayTex; uniform vec2 clayK; uniform vec3 clayOff; uniform mat3 normalMatrix;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cw = abs(normalize(vClayN)); cw *= cw * cw; cw /= (cw.x + cw.y + cw.z);
        vec3 cp = vClayP * clayK.x + clayOff;
        vec3 ca = texture2D(clayTex, cp.zy).xyz, cb = texture2D(clayTex, cp.xz + 0.37).xyz, cc = texture2D(clayTex, cp.xy + 0.71).xyz;
        float ch = dot(cw, vec3(ca.z, cb.z, cc.z));
        diffuseColor.rgb *= 0.86 + 0.24 * ch;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 cg = cw.x * vec3(0.0, ca.y - 0.5, ca.x - 0.5) + cw.y * vec3(cb.x - 0.5, 0.0, cb.y - 0.5) + cw.z * vec3(cc.x - 0.5, cc.y - 0.5, 0.0);
        normal = normalize(normal + normalMatrix * cg * clayK.y * 2.0);`);
  };
  m.customProgramCacheKey = () => 'clay1';
  return m;
}

// ---------------------------------------------------------------- shapes
const tmp = new THREE.Color();
// rows of points, each row a closed ring; the ends close to a point.
function skin(rows, color, { lump = 0.03, freq = 2.2, seed = 1, paint = null } = {}) {
  const n = rows[0].length, V = [], I = [];
  const mid = r => { const c = [0, 0, 0]; r.forEach(p => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }); return c; };
  V.push(mid(rows[0]));
  rows.forEach(r => r.forEach(p => V.push(p)));
  V.push(mid(rows[rows.length - 1]));
  const id = (i, j) => 1 + i * n + (j % n), last = V.length - 1;
  for (let j = 0; j < n; j++) I.push(0, id(0, j), id(0, j + 1));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) I.push(id(i, j), id(i + 1, j), id(i, j + 1), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1));
  for (let j = 0; j < n; j++) I.push(last, id(rows.length - 1, j + 1), id(rows.length - 1, j));
  const g = new THREE.BufferGeometry(), P = new Float32Array(V.length * 3);
  V.forEach((p, i) => P.set(p, i * 3));
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  let vol = 0; // make sure the outside faces out
  for (let k = 0; k < I.length; k += 3) { const a = V[I[k]], b = V[I[k + 1]], c = V[I[k + 2]]; vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (vol < 0) for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  g.setIndex(I);
  g.computeVertexNormals();
  if (lump) {
    const N = g.attributes.normal.array, o = seed * 13.7;
    for (let i = 0; i < P.length; i += 3) {
      const d = lump * (noise3(P[i] * freq + o, P[i + 1] * freq, P[i + 2] * freq + o) + 0.4 * noise3(P[i] * freq * 2.7, P[i + 1] * freq * 2.7 + o, P[i + 2] * freq * 2.7));
      P[i] += N[i] * d; P[i + 1] += N[i + 1] * d; P[i + 2] += N[i + 2] * d;
    }
    g.computeVertexNormals();
  }
  return tint(g, color, paint);
}
export function tint(g, color, paint) {
  const P = g.attributes.position.array, C = new Float32Array(P.length);
  tmp.set(color);
  for (let i = 0; i < P.length; i += 3) {
    if (paint) tmp.set(paint(P[i], P[i + 1], P[i + 2]) ?? color);
    C[i] = tmp.r; C[i + 1] = tmp.g; C[i + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
}
// spin a profile [[radius, y], ...] (bottom to top) round the y axis
export function lathe(pts, color, { seg = 20, ...o } = {}) {
  return skin(pts.map(([r, y]) => Array.from({ length: seg }, (_, j) => { const a = -j / seg * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; })), color, o);
}
export function ball(rx, ry, rz, color, { seg = 18, rows = Math.round(seg * 0.6), ...o } = {}) {
  const R = [];
  for (let i = 1; i < rows; i++) {
    const t = i / rows * Math.PI, s = Math.sin(t), y = -Math.cos(t) * ry;
    R.push(Array.from({ length: seg }, (_, j) => { const a = -j / seg * Math.PI * 2; return [Math.cos(a) * s * rx, y, Math.sin(a) * s * rz]; }));
  }
  R.unshift(R[0].map(p => [p[0] * 0.3, -ry * 0.995, p[2] * 0.3])); R.push(R[R.length - 1].map(p => [p[0] * 0.3, ry * 0.995, p[2] * 0.3]));
  return skin(R, color, { lump: Math.min(rx, ry, rz) * 0.06, freq: 1.6 / Math.max(rx, ry, rz), ...o });
}
// soft-cornered box, sitting on y = 0. `warp(x, y, z)` can bend it (x,z in units, y 0..h)
export function box(w, h, d, color, { round = 0.18, seg = 6, warp = null, ...o } = {}) {
  const r = Math.min(round, w / 2, h / 2, d / 2), ring = [];
  const hx = w / 2 - r, hz = d / 2 - r, n = 3;
  // one ring: rounded rectangle, unit "inset" 0..1 gives corner radius
  const make = (rr, y) => {
    const out = [], cs = [[hx, hz, 0], [-hx, hz, 1], [-hx, -hz, 2], [hx, -hz, 3]];
    cs.forEach(([cx, cz, q], k) => {
      for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; out.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]); }
      const [nx, nz] = cs[(k + 1) % 4], a = (q + 1) * Math.PI / 2, x0 = cx + Math.cos(a) * rr, z0 = cz + Math.sin(a) * rr, x1 = nx + Math.cos(a) * rr, z1 = nz + Math.sin(a) * rr;
      for (let i = 1; i < seg; i++) out.push([lerp(x0, x1, i / seg), y, lerp(z0, z1, i / seg)]);
    });
    return out.reverse();
  };
  const flat = (f, y) => make(0, y).map(p => [p[0] * f, y, p[2] * f]);
  ring.push(flat(0.45, 0));
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; ring.push(make(Math.sin(a) * r, r - Math.cos(a) * r)); }
  for (let i = 1; i < seg; i++) ring.push(make(r, lerp(r, h - r, i / seg)));
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; ring.push(make(Math.cos(a) * r, h - r + Math.sin(a) * r)); }
  ring.push(flat(0.45, h));
  if (warp) ring.forEach(R => R.forEach((p, i) => { R[i] = warp(...p); }));
  return skin(ring, color, { lump: 0.04, freq: 1.1, ...o });
}
// a rolled sausage of clay through points
export function coil(points, r, color, { r1 = r, seg = 9, steps = points.length * 4, ...o } = {}) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), rows = [];
  const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), prev = new THREE.Vector3(0.13, 0.2, 1).normalize();
  const ringAt = (t, k, push) => {
    c.getPoint(t, P); c.getTangent(t, T);
    A.copy(prev).addScaledVector(T, -prev.dot(T)).normalize(); prev.copy(A); B.crossVectors(T, A);
    P.addScaledVector(T, push);
    const rr = lerp(r, r1, t) * k;
    rows.push(Array.from({ length: seg }, (_, j) => { const a = -j / seg * Math.PI * 2, x = Math.cos(a) * rr, y = Math.sin(a) * rr; return [P.x + A.x * x + B.x * y, P.y + A.y * x + B.y * y, P.z + A.z * x + B.z * y]; }));
  };
  ringAt(0, 0.3, -r * 0.85); ringAt(0, 0.75, -r * 0.55);
  for (let i = 0; i <= steps; i++) ringAt(i / steps, 1, 0);
  ringAt(1, 0.75, r1 * 0.55); ringAt(1, 0.3, r1 * 0.85);
  return skin(rows, color, { lump: r * 0.08, freq: 1.2 / r * 0.4, ...o });
}
export const cone = (r, h, color, o = {}) => lathe([[r * 0.5, 0], [r * 0.93, h * 0.02], [r, h * 0.09], [r * 0.82, h * 0.27], [r * 0.6, h * 0.48], [r * 0.38, h * 0.7], [r * 0.2, h * 0.88], [r * 0.09, h * 0.97]], color, { seg: 14, lump: r * 0.05, freq: 1.4 / r, ...o });
export function torus(R, r, color, o = {}) {
  const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.2832; pts.push([Math.cos(a) * R, 0, Math.sin(a) * R]); }
  return coil(pts, r, color, { steps: 28, ...o });
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
// move / turn / scale a shape (changes it, returns it)
export function put(g, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
  const v = Array.isArray(s) ? s : [s, s, s];
  M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(...v));
  return g.applyMatrix4(M);
}
// stick shapes together into one
export function join(...list) {
  list = list.flat(9).filter(Boolean);
  let nv = 0, ni = 0;
  list.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; });
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let v = 0, i = 0;
  for (const g of list) {
    P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3); C.set(g.attributes.color.array, v * 3);
    const a = g.index.array; for (let k = 0; k < a.length; k++) I[i + k] = a[k] + v;
    v += g.attributes.position.count; i += a.length; g.dispose();
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3));
  o.setIndex(new THREE.BufferAttribute(I, 1));
  return o;
}
