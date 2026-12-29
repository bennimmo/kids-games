// The Edge of the Map: the land, the places and the things in them.
// x = east, z = south. 1 unit is about 1 metre. Everything comes from fixed seeds, so it's the same every time.
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, lathe, coil, cone, torus, box, put, join, clayMaterial, noise3, rng, clamp, lerp, smooth } from './clay.js';
import { buildPerson, BLUE } from './explorer.js';
import { PEOPLE } from './story.js';

export const BOUNDS = { x0: -190, x1: 200, z0: -215, z1: 165 };
export const TOWN = { x: 0, z: 0 }, BOG = { x: 0, z: 96 }, PEAKS = { x: 15, z: -142 }, WOOD = { x: -98, z: 6 }, COAST = { x: 104, z: 22 }, ROCK = { x: 160, z: -14 };
export const BARN = { x: 27, z: -17 };
const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);

// ---------------------------------------------------------------- the shape of the land
function rawHeight(x, z) {
  const n = noise3(x * 0.022, 3.1, z * 0.022), n2 = noise3(x * 0.07, 9.4, z * 0.07);
  let h = 3.4 + n * 2.6 + n2 * 0.5;
  // woods: rolling hills
  h += smooth(62, 20, dist(x, z, WOOD)) * (1.4 + noise3(x * 0.05, 1, z * 0.05) * 1.8);
  h = lerp(h, 3, smooth(48, 30, dist(x, z, TOWN)));
  h = lerp(h, 3.1, smooth(16, 9, dist(x, z, BARN)));
  // the bog sits low
  const db = dist(x, z, BOG);
  h = lerp(h, 1.25 + n2 * 0.25, smooth(46, 28, db));
  // edge of the land
  const e = Math.pow(Math.abs(x + 12) / 146, 3) + Math.pow(Math.abs(z + 22) / 168, 3) + noise3(x * 0.03, 20, z * 0.03) * 0.13;
  h = lerp(h, -5, smooth(0.8, 1.12, e));
  // east side slopes to a beach
  const beach = smooth(92, 134, x + noise3(4, 7, z * 0.03) * 7) * smooth(-75, -45, z) * smooth(105, 70, z);
  h = lerp(h, -4, beach);
  // the snowy peaks: a high flat top with steep sides
  const dp = dist(x, z, PEAKS) + noise3(x * 0.05, 5, z * 0.05) * 6;
  h = lerp(h, 34 + n * 1.2 + n2 * 0.7, smooth(56, 43, dp));
  // Lookout Rock, out at sea
  const dr = dist(x, z, ROCK) + noise3(x * 0.14, 8, z * 0.14) * 1.8;
  h = lerp(h, 11 + n2 * 0.4, smooth(18, 13, dr));
  return h;
}
const STEP = 2, NX = (BOUNDS.x1 - BOUNDS.x0) / STEP + 1, NZ = (BOUNDS.z1 - BOUNDS.z0) / STEP + 1;
let H = null;
function heights() {
  if (H) return H;
  H = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(BOUNDS.x0 + i * STEP, BOUNDS.z0 + j * STEP);
  return H;
}
export function ground(x, z) {
  heights();
  const fx = clamp((x - BOUNDS.x0) / STEP, 0, NX - 1.001), fz = clamp((z - BOUNDS.z0) / STEP, 0, NZ - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i], d = H[(j + 1) * NX + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); // same triangles as the mesh
}
export const slope = (x, z) => Math.hypot(ground(x + 1, z) - ground(x - 1, z), ground(x, z + 1) - ground(x, z - 1)) / 2;
export const canStand = (x, z) => ground(x, z) > 0.12 && slope(x, z) < 1.05;
export const isSea = (x, z) => ground(x, z) < 0.12;

const PATHS = [
  [[0, 12], [3, 28], [-3, 46], [2, 62], [0, 74]],              // town to bog
  [[-12, 0], [-30, 4], [-46, -2], [-62, 5], [-78, 3]],         // town to wood
  [[12, 2], [32, 7], [52, 4], [74, 14], [96, 20]],             // town to coast
  [[9, -8], [17, -13], [23, -14]],                             // to the barn
];
const PATH_PTS = PATHS.map(p => new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1]))).getPoints(40));
function pathDist(x, z) { let m = 99; for (const P of PATH_PTS) for (const p of P) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) m = d; } return m; }

const COL = { grass: 0x7fcf4d, grass2: 0x5fb944, dry: 0xd9b45c, wood: 0x4aa548, sand: 0xf7dc94, bog: 0x7d9a4a, mud: 0x8d7a4a, rock: 0xb58a6a, rock2: 0x9a7059, snow: 0xf7fbff, snow2: 0xcfe3f7, path: 0xe9c98a, sea: 0xdcc07e };
const C = {}; for (const k in COL) C[k] = new THREE.Color(COL[k]);
export function landColor(x, z, h, sl, out = new THREE.Color()) {
  const n = noise3(x * 0.05, 2, z * 0.05), n2 = noise3(x * 0.16, 6, z * 0.16);
  out.copy(C.grass).lerp(C.grass2, smooth(-0.3, 0.5, n));
  out.lerp(C.wood, smooth(66, 34, dist(x, z, WOOD)) * 0.85);
  out.lerp(C.dry, smooth(0.28, 0.42, noise3(x * 0.045 + 9, 11, z * 0.045)) * 0.75); // the land is drying out
  out.lerp(C.bog, smooth(46, 30, dist(x, z, BOG))); out.lerp(C.mud, smooth(38, 24, dist(x, z, BOG)) * smooth(-0.1, 0.4, n2) * 0.8);
  out.lerp(C.sand, smooth(1.9, 1.1, h) * smooth(34, 44, dist(x, z, BOG)));
  if (h < 0) out.lerp(C.sea, 0.6);
  const high = smooth(24, 30, h);
  out.lerp(C.snow, high).lerp(C.snow2, high * smooth(0, 0.5, n2) * 0.6);
  out.lerp(n2 > 0 ? C.rock : C.rock2, smooth(0.8, 1.15, sl));
  if (h > 0.4 && h < 20) { const d = pathDist(x, z); if (d < 4) out.lerp(C.path, smooth(2.7, 1.9, d + n2 * 0.5)); }
  if (dist(x, z, TOWN) < 15) out.lerp(C.path, smooth(13.5, 11.5, dist(x, z, TOWN) + n2));
  return out;
}

// ---------------------------------------------------------------- models
const roofed = (w, h, d, wall, roof, r = 0.9) => [
  box(w, h, d, wall, { round: 0.3, seg: 5, lump: 0.09, freq: 0.7 }),
  put(box(w + 0.9, 2.1 * r, d + 0.9, roof, { round: 0.22, seg: 6, lump: 0.08, freq: 0.7, warp: (x, y, z) => [x * (1 - y / (2.1 * r) * 0.93), y, z] }), 0, h - 0.12, 0),
];
const door = (x, z, c, s = 1) => [put(box(0.95 * s, 1.6 * s, 0.2, c, { round: 0.1, seg: 3, warp: (a, y, b) => [a * (y > 1.2 * s ? 1 - (y - 1.2 * s) * 0.6 : 1), y, b] }), x, 0, z), put(ball(0.07, 0.07, 0.07, 0xffd24a, { seg: 8 }), x + 0.3 * s, 0.8 * s, z + 0.13)];
const windw = (x, y, z, c = 0xffe58a) => [put(box(0.8, 0.8, 0.16, 0xfff6e0, { round: 0.08, seg: 2 }), x, y, z), put(box(0.58, 0.58, 0.16, c, { round: 0.06, seg: 2 }), x, y + 0.11, z + 0.06), put(coil([[-0.28, 0, 0], [0.28, 0, 0]], 0.03, 0xfff6e0, { seg: 5 }), x, y + 0.4, z + 0.15), put(coil([[0, -0.28, 0], [0, 0.28, 0]], 0.03, 0xfff6e0, { seg: 5 }), x, y + 0.4, z + 0.15)];
function house(wall, roof, doorC, { w = 4.2, h = 2.8, d = 3.6, chimney = true } = {}) {
  return join(roofed(w, h, d, wall, roof), door(0, d / 2 + 0.04, doorC), windw(-1.25, 1.05, d / 2 + 0.03), windw(1.25, 1.05, d / 2 + 0.03),
    chimney && put(box(0.6, 1.5, 0.6, 0xc9694a, { round: 0.12, seg: 2 }), w * 0.26, h + 0.5, -0.4),
    [-1.25, 1.25].map(x => [put(box(1, 0.3, 0.35, 0xa8693c, { round: 0.08, seg: 2 }), x, 0.72, d / 2 + 0.25), [-0.3, 0, 0.3].map((o, i) => put(ball(0.15, 0.13, 0.15, [0xff6fa8, 0xffd23f, 0xff7a3c][i], { seg: 8 }), x + o, 1.08, d / 2 + 0.28))]));
}
const kettle = () => join(
  lathe([[1.5, 0], [2.1, 0.25], [2.35, 1], [2.1, 1.9], [1.45, 2.5], [1.2, 2.6]], 0xff7a3c, { seg: 30, lump: 0.06, freq: 0.9 }),
  put(lathe([[1.25, 0], [1.3, 0.12], [1, 0.38], [0.4, 0.55]], 0xffb03c, { seg: 24 }), 0, 2.55, 0), put(ball(0.26, 0.26, 0.26, 0x2f7fe0), 0, 3.3, 0),
  coil([[1.9, 0.9, 0], [2.7, 1.2, 0], [3.0, 2.0, 0], [3.5, 2.4, 0]], 0.42, 0xff7a3c, { r1: 0.22, seg: 12 }),
  coil([[-1.5, 2.3, 0], [-1.6, 3.4, 0], [0, 4.2, 0], [1.6, 3.4, 0], [1.5, 2.3, 0]], 0.17, 0x7a4b2e, { seg: 9 }),
  put(lathe([[3.4, 0], [3.7, 0.2], [3.6, 0.55], [3.2, 0.6], [3.0, 0.3]], 0xd8c4a8, { seg: 30, lump: 0.05 }), 0, -0.15, 0),
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => put(ball(0.2, 0.2, 0.08, i % 2 ? 0xffe58a : 0xfff6e0, { seg: 9 }), Math.sin(i * 0.63) * 2.33, 1.05, Math.cos(i * 0.63) * 2.33, { ry: i * 0.63 })));
const treeA = (c, c2) => join(coil([[0, -0.4, 0], [0.12, 1, 0], [0, 2, 0.05]], 0.32, 0x9a6238, { r1: 0.2, seg: 8, steps: 5 }), put(ball(1.35, 1.2, 1.3, c, { seg: 14, lump: 0.15 }), 0, 2.9, 0), put(ball(0.95, 0.85, 0.95, c2, { seg: 12, lump: 0.1 }), 0.85, 2.4, 0.35), put(ball(0.9, 0.8, 0.9, c, { seg: 12, lump: 0.1 }), -0.85, 2.45, -0.2));
const treeB = (c, c2) => join(coil([[0, -0.4, 0], [0, 0.9, 0]], 0.26, 0x8a5a3c, { seg: 8, steps: 3 }), put(cone(1.35, 1.7, c, { seg: 13, lump: 0.08 }), 0, 0.7, 0), put(cone(1.05, 1.5, c2, { seg: 13, lump: 0.07 }), 0, 1.6, 0), put(cone(0.72, 1.35, c, { seg: 12, lump: 0.05 }), 0, 2.45, 0));
const bush = c => join(ball(0.75, 0.55, 0.7, c, { seg: 11, lump: 0.08 }), put(ball(0.5, 0.42, 0.5, c, { seg: 9 }), 0.55, -0.05, 0.2));
const flower = (c, d) => join(coil([[0, -0.1, 0], [0.03, 0.42, 0]], 0.035, 0x3f9a45, { seg: 5, steps: 2 }), [0, 1, 2, 3, 4].map(i => put(ball(0.11, 0.05, 0.08, c, { seg: 6, rows: 4 }), Math.cos(i * 1.257) * 0.12, 0.45, Math.sin(i * 1.257) * 0.12, { ry: -i * 1.257 })), put(ball(0.07, 0.06, 0.07, d, { seg: 6, rows: 4 }), 0.02, 0.48, 0));
const reed = () => join([[-0.1, 0.9], [0.06, 1.25], [0.18, 0.8]].map(([x, h], i) => [coil([[x, -0.2, 0], [x * 1.6, h, i * 0.08]], 0.035, 0x6f9a3c, { seg: 5, steps: 2 }), put(ball(0.075, 0.2, 0.075, 0x8a5a34, { seg: 7, rows: 5 }), x * 1.6, h, i * 0.08)]));
const rock = c => ball(0.8, 0.55, 0.65, c, { seg: 10, lump: 0.16 });
const cloud = () => join(ball(4, 1.8, 2.4, 0xffffff, { seg: 16, lump: 0.25 }), put(ball(2.6, 1.7, 2, 0xffffff, { seg: 14, lump: 0.2 }), 3.2, -0.3, 0.4), put(ball(2.8, 1.4, 2, 0xffffff, { seg: 14, lump: 0.2 }), -3.4, -0.4, 0));
const sign = (c = 0xc98a4b) => join(coil([[0, -0.3, 0], [0, 1.5, 0]], 0.1, 0x8a5a3c, { seg: 7 }), put(box(1.7, 0.95, 0.16, c, { round: 0.1, seg: 3 }), 0, 0.95, 0.06), [0.32, 0.52, 0.7].map((y, i) => put(coil([[-0.55, 0, 0], [0.55 - i * 0.18, 0, 0]], 0.035, 0x5a3a26, { seg: 5, steps: 3 }), 0, 0.95 + y, 0.17)));
function well() {
  return join(lathe([[1.3, 0], [1.45, 0.2], [1.4, 1], [1.15, 1.05], [1.05, 0.8]], 0xb9b2a8, { seg: 22, lump: 0.1, freq: 1.6 }), put(ball(1.0, 0.1, 1.0, 0x5a4636, { seg: 16 }), 0, 0.72, 0),
    [-1.15, 1.15].map(x => coil([[x, 0.6, 0], [x, 2.6, 0]], 0.11, 0x8a5a3c, { seg: 7 })), put(box(3.2, 1, 2.2, 0x2fa7b5, { round: 0.12, seg: 4, warp: (x, y, z) => [x, y, z * (1 - y * 0.92)] }), 0, 2.5, 0), coil([[-1.1, 2.1, 0], [1.1, 2.1, 0]], 0.09, 0x8a5a3c, { seg: 7 }), coil([[0, 2.1, 0], [0, 1.3, 0]], 0.03, 0xf0dcb0, { seg: 5 }), put(lathe([[0.2, 0], [0.26, 0.35], [0.2, 0.36], [0.16, 0.1]], 0x8a6a4a, { seg: 12 }), 0, 1, 0));
}
function barn() {
  const c = 0xe0523c, W = 0xfff2dc;
  return join(put(box(7, 3.6, 0.5, c, { round: 0.16, lump: 0.06 }), 0, 0, -3), [-3.3, 3.3].map(x => put(box(0.5, 3.6, 6, c, { round: 0.16, lump: 0.06 }), x, 0, 0)),
    put(box(8, 2.4, 7.2, 0x6b4a6e, { round: 0.22, lump: 0.08, warp: (x, y, z) => [x * (1 - y / 2.4 * 0.75), y, z] }), 0, 3.45, 0), [-3.3, 3.3].map(x => put(box(0.62, 3.6, 0.3, W, { round: 0.1, seg: 3 }), x, 0, 3)), put(box(7.2, 0.45, 0.35, W, { round: 0.12, seg: 6 }), 0, 3.3, 3.05),
    [[-2.2, -2], [-1.2, -2.2], [-1.7, -2.1, 0.8]].map(([x, z, y = 0]) => put(box(1, 0.8, 0.9, 0xf2c94c, { round: 0.14, seg: 3, lump: 0.09 }), x, y, z)));
}
function car() { // no petrol... yet
  const c = 0xf0483e;
  return join(put(box(2, 0.75, 3.7, c, { round: 0.32, lump: 0.05 }), 0, 0.4, 0), put(box(1.7, 0.85, 1.7, 0xffe9c9, { round: 0.3, seg: 4, warp: (x, y, z) => [x * (1 - y * 0.16), y, z * (1 - y * 0.2)] }), 0, 1.05, -0.35), put(box(1.35, 0.45, 0.2, 0x8fd9ea, { round: 0.08, seg: 2 }), 0, 1.25, 0.42, { rx: -0.2 }), [-1, 1].map(s => put(box(0.2, 0.42, 1.05, 0x8fd9ea, { round: 0.08, seg: 2 }), s * 0.79, 1.28, -0.35)),
    [-1, 1].map(s => [-1.15, 1.15].map(z => [put(torus(0.38, 0.17, 0x37324a), s * 1, 0.42, z, { rz: Math.PI / 2 }), put(ball(0.12, 0.25, 0.25, 0xf4ead6, { seg: 10 }), s * 1.04, 0.42, z)])), [-0.65, 0.65].map(x => put(ball(0.22, 0.22, 0.12, 0xffe58a, { seg: 10 }), x, 0.85, 1.86)), coil([[-0.8, 0.5, 1.95], [0.8, 0.5, 1.95]], 0.09, 0xd8d2c4, { seg: 7 }));
}
function boat() { // no sail... yet
  return join(put(box(2.6, 1.3, 6, 0x2f9fd0, { round: 0.3, seg: 8, lump: 0.05, warp: (x, y, z) => { const t = Math.abs(z) / 3; return [x * (1 - t * t * 0.75) * (0.62 + y * 0.32), y + t * t * 0.5, z]; } })), put(ball(0.95, 0.12, 2.3, 0xb9743c, { seg: 16 }), 0, 1.3, 0), coil([[0, 1, 0.3], [0, 6.2, 0.3]], 0.13, 0xc98a4b, { r1: 0.09, seg: 8 }), coil([[-1.7, 5.2, 0.35], [1.7, 5.2, 0.35]], 0.08, 0xc98a4b, { seg: 7 }), put(ball(0.18, 0.18, 0.18, 0xffd23f), 0, 6.35, 0.3));
}
function wreck() {
  const c = 0x9a6a44;
  return join(put(box(4.4, 2.6, 9, c, { round: 0.4, seg: 8, lump: 0.16, warp: (x, y, z) => { const t = Math.abs(z) / 4.5; return [x * (1 - t * t * 0.7) * (0.6 + y * 0.17), y + t * t * 1.1, z]; } }), 0, 0, 0, { rz: 0.42, rx: -0.12 }), coil([[-0.6, 2, 0], [-3, 6.4, 0.4]], 0.2, 0x7a5236, { r1: 0.13 }), coil([[-3.6, 4.3, -0.6], [-0.9, 5.7, 1]], 0.1, 0x7a5236), [0, 1, 2].map(i => put(ball(0.5, 0.35, 0.4, 0xb9a99a, { seg: 9, lump: 0.08 }), 2.4 + i * 0.7, 0.1, -2 + i * 1.8)));
}
function cave() { return join(put(ball(5, 4.4, 4, 0xa07a62, { seg: 20, lump: 0.6 }), 0, 0.6, 0), put(ball(1.7, 2, 1, 0x2a2030, { seg: 16, lump: 0.05 }), 0, 1.2, 3.35), coil([[-1.7, 0, 3.9], [-1.6, 2.9, 3.9]], 0.2, 0x8a5a3c), coil([[1.7, 0, 3.9], [1.6, 2.9, 3.9]], 0.2, 0x8a5a3c), coil([[-2, 3, 3.9], [2, 3, 3.9]], 0.22, 0x8a5a3c), [-0.55, 0.55].map(x => coil([[x, 0.05, 3.6], [x, 0.05, 7]], 0.07, 0x7d8794, { seg: 6 })), [4.2, 5.2, 6.2].map(z => coil([[-0.9, 0, z], [0.9, 0, z]], 0.1, 0x7a5236, { seg: 6 }))); }
const cart = () => join(put(box(1.5, 0.9, 1.9, 0x7d8794, { round: 0.16, seg: 4, warp: (x, y, z) => [x * (0.82 + y * 0.2), y, z * (0.82 + y * 0.2)] }), 0, 0.42, 0), put(ball(0.55, 0.2, 0.7, 0x37324a), 0, 1.25, 0), [[-0.7, 0.6], [0.7, 0.6], [-0.7, -0.6]].map(([x, z]) => put(torus(0.24, 0.08, 0x37324a), x, 0.32, z, { rz: Math.PI / 2 })));
function windmill() { return join(lathe([[1.9, 0], [2, 0.3], [1.5, 4.6], [1.35, 5]], 0xfff2dc, { seg: 22, lump: 0.08 }), put(cone(1.9, 1.8, 0x2fa7b5, { seg: 18 }), 0, 4.9, 0), door(0, 1.95, 0x2f7fe0), windw(0, 2.7, 1.62)); }
function sails() { return join([0, 1, 2, 3].map(i => put(join(coil([[0, 0, 0], [0, 3.4, 0]], 0.09, 0x8a5a3c, { seg: 6 }), put(box(0.95, 2.5, 0.1, i % 2 ? 0xffd23f : 0xf0483e, { round: 0.05, seg: 3 }), 0.5, 0.8, 0)), 0, 0, 0, { rz: i * Math.PI / 2 })), ball(0.3, 0.3, 0.25, 0x8a5a3c)); }
const fence = () => join([-1.1, 0, 1.1].map(x => put(box(0.22, 1.05, 0.2, 0xfff2dc, { round: 0.08, seg: 2 }), x, -0.1, 0)), [0.35, 0.68].map(y => coil([[-1.35, y, 0.05], [1.35, y, 0.05]], 0.065, 0xfff2dc, { seg: 6, steps: 4 })));
function tent() { return join(put(box(3.4, 2.5, 3.6, 0xffa62b, { round: 0.12, seg: 6, lump: 0.07, warp: (x, y, z) => [x * (1 - y / 2.5 * 0.96), y, z] })), put(box(1.3, 1.7, 0.15, 0x5a3a56, { round: 0.05, seg: 4, warp: (x, y, z) => [x * (1 - y / 1.7 * 0.9), y, z] }), 0, 0.05, 1.8), [-1, 0, 1].map(s => coil([[s * 0.35, 0.12, 3.4], [-s * 0.35, 0.18, 3.9]], 0.12, 0x8a5a3c, { seg: 6 })), put(torus(0.75, 0.16, 0xa9b2bd, { lump: 0.08 }), 0, 0.05, 3.7)); }
const holed = (n, c = 0xa9b2c4) => { // a tall stone with n holes
  const h = 2.9; return join(box(1.5, h, 0.7, c, { round: 0.32, lump: 0.12, seg: 5 }), Array.from({ length: n }, (_, i) => [1, -1].map(s => put(ball(0.27, 0.27, 0.08, 0x39405a, { seg: 12, lump: 0.01 }), 0, n === 1 ? 1.9 : 2.25 - i * 0.85, s * 0.36))));
};
const deadTree = () => join(coil([[0, -0.3, 0], [0.1, 1.2, 0], [0, 2.1, 0]], 0.28, 0x7a5a48, { r1: 0.2 }), coil([[0, 1.5, 0], [0.7, 2, 0.1], [1.1, 2.7, 0]], 0.13, 0x7a5a48, { r1: 0.05 }), coil([[0.05, 1.2, 0], [-0.6, 1.6, 0.2]], 0.12, 0x7a5a48, { r1: 0.05 }), coil([[0.9, 0.12, 1.1], [2.5, 0.2, 1.7]], 0.22, 0x7a5a48, { r1: 0.1 }));
const mound = c => ball(0.95, 0.42, 0.85, c, { seg: 14, lump: 0.07 });
const flagpole = c => join(coil([[0, -0.2, 0], [0, 3, 0]], 0.07, 0xf0dcb0, { seg: 6 }), put(box(1.1, 0.7, 0.08, c, { round: 0.04, seg: 5, warp: (x, y, z) => [x, y, z + Math.sin(x * 4) * 0.1] }), 0.6, 2.2, 0));
function clayTable() { return join(put(box(2.6, 0.25, 1.6, 0xc98a4b, { round: 0.1, seg: 5 }), 0, 0.95, 0), [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]].map(([x, z]) => coil([[x, 0, z], [x, 1, z]], 0.12, 0x8a5a3c, { seg: 7 })), [0x2f7fe0, 0xf0483e, 0xffd23f, 0x2fbf71].map((c, i) => put(ball(0.26, 0.23, 0.26, c, { seg: 12, lump: 0.05 }), -0.9 + i * 0.6, 1.38, (i % 2) * 0.3 - 0.15))); }
function museum() {
  return join(box(7.4, 3.4, 4.6, 0xfff2dc, { round: 0.28, lump: 0.08 }), put(box(8.4, 0.5, 5.6, 0xa45be0, { round: 0.2, seg: 6 }), 0, 3.3, 0), put(box(7.4, 1.8, 4.6, 0xa45be0, { round: 0.2, lump: 0.06, warp: (x, y, z) => [x * (1 - y / 1.8 * 0.93), y, z] }), 0, 3.7, 0.2), [-2.7, -1.1, 1.1, 2.7].map(x => put(lathe([[0.36, 0], [0.42, 0.15], [0.3, 0.3], [0.28, 2.9], [0.42, 3.1], [0.4, 3.3]], 0xffe2b0, { seg: 13 }), x, 0, 2.75)), door(0, 2.34, 0x8a4bc0, 1.35), put(ball(0.5, 0.5, 0.16, 0xffd23f), 0, 4.35, 2.5), put(box(8, 0.25, 1.5, 0xe6d2b4, { round: 0.1, seg: 6 }), 0, -0.05, 3.1));
}
export function ventModel(c) { return join(lathe([[1.2, -0.15], [1.35, 0.05], [1, 0.3], [0.72, 0.62], [0.55, 0.6], [0.45, 0.35]], 0x8d7a4a, { seg: 18, lump: 0.08 }), put(ball(0.5, 0.16, 0.5, c, { seg: 14 }), 0, 0.5, 0)); }
export function tankModel() { return join(lathe([[0.2, 0], [0.27, 0.06], [0.27, 0.62], [0.15, 0.76]], 0x2fa7b5, { seg: 16, lump: 0.01 }), put(torus(0.275, 0.035, 0xffd23f), 0, 0.35, 0), put(ball(0.09, 0.09, 0.09, 0xf0483e, { seg: 9 }), 0, 0.83, 0)); }

// the balloon: envelope (flat until it has gas), basket, ropes
export function buildBalloon() {
  const g = new THREE.Group(), m = clayMaterial({ scale: 0.4, bump: 0.45 });
  const stripes = [0xf0483e, 0xfff2dc, 0xffb52b, 0xfff2dc, 0x2fa7b5, 0xfff2dc];
  const prof = []; for (let i = 0; i <= 26; i++) { const t = i / 26; prof.push([Math.max(0.12, 3.5 * Math.pow(Math.sin(Math.PI * Math.pow(0.07 + t * 0.92, 0.78)), 0.85)), t * 7.6]); }
  const env = new THREE.Mesh(lathe(prof, 0xffffff, { seg: 48, lump: 0.07, freq: 0.6, paint: (x, y, z) => (y < 0.35 ? 0xb9743c : stripes[Math.floor(((Math.atan2(z, x) / 6.2832) + 1) * 12) % 6]) }), m);
  env.castShadow = true;
  const basket = new THREE.Mesh(join(lathe([[0.75, 0], [0.95, 0.08], [1.05, 1.0], [1.12, 1.1], [0.98, 1.12], [0.88, 0.95], [0.8, 0.25]], 0xc98a4b, { seg: 22, lump: 0.05, freq: 3 }), put(torus(1.07, 0.09, 0x8a4f2c), 0, 1.08, 0), put(torus(0.99, 0.05, 0xe0a860), 0, 0.4, 0), put(torus(1.02, 0.05, 0xe0a860), 0, 0.72, 0)), m);
  basket.castShadow = true;
  const ropes = new THREE.Mesh(join([0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + 0.785; return coil([[Math.cos(a) * 1.02, 1.05, Math.sin(a) * 1.02], [Math.cos(a) * 0.75, 3.5, Math.sin(a) * 0.75]], 0.04, 0x7a4b2e, { seg: 5, steps: 3 }); }), put(lathe([[0.2, 0], [0.26, 0.2], [0.16, 0.4]], 0x7d8794, { seg: 10 }), 0, 2.75, 0)), m);
  const flame = new THREE.Mesh(join(cone(0.26, 1, 0xffa62b, { seg: 9 }), put(cone(0.14, 0.65, 0xfff09a, { seg: 8 }), 0, 0, 0.1)), new THREE.MeshBasicMaterial({ vertexColors: true }));
  flame.position.y = 3.15; flame.visible = false;
  g.add(env, basket, ropes, flame);
  g.userData = { env, ropes, flame, setFull(f) { // 0 = lying flat, 1 = up
    const e = f * f * (3 - 2 * f);
    env.position.set(lerp(-4.2, 0, e), lerp(0.05, 3.45, e), lerp(1.6, 0, e));
    env.scale.set(lerp(1.05, 1, e), lerp(0.085, 1, Math.pow(e, 0.8)), lerp(0.8, 1, e)); env.rotation.z = (1 - e) * 0.04; ropes.visible = f > 0.85;
  } };
  g.userData.setFull(0);
  return g;
}

// treasures for the museum
export const TREASURES = [
  { id: 'spoon', name: 'The Tiny Spoon', x: -20, z: 21, at: 'town', c: 0xd8d2c4, say: 'Too small for soup. Just right for a mouse.' },
  { id: 'cog', name: 'A Brass Cog', x: 42, z: -30, at: 'barn', c: 0xe0a63c, say: 'It still turns. But what did it come from?' },
  { id: 'boot', name: 'A Bog Boot', x: -21, z: 109, at: 'bog', c: 0x8a5a3c, say: 'Just the left one. Somebody hopped home.' },
  { id: 'marble', name: 'The Green Marble', x: 25, z: 84, at: 'bog', c: 0x2fbf71, say: 'If you hold it up, the world looks upside down.' },
  { id: 'acorn', name: 'A Golden Acorn', x: -121, z: -14, at: 'wood', c: 0xffc928, say: 'Heavy as a stone. No squirrel could lift it.' },
  { id: 'owl', name: 'The Clay Owl', x: -84, z: 40, at: 'wood', c: 0xb98a5a, say: 'Its eyes seem to follow you.' },
  { id: 'key', name: 'A Rusty Key', x: -128, z: 38, at: 'wood', c: 0xc9694a, say: 'It must open something, somewhere.' },
  { id: 'shell', name: 'The Singing Shell', x: 107, z: 58, at: 'coast', c: 0xff9fc0, say: 'Put it to your ear. Is that the sea, or a voice?' },
  { id: 'bottle', name: 'A Message in a Bottle', x: 108, z: -26, at: 'coast', c: 0x5fd0c0, say: 'The note says: "Do not trust the map. The map stops too soon."' },
  { id: 'glass', name: "A Sailor's Spyglass", x: 164, z: -10, at: 'rock', c: 0xe0a63c, say: 'Scratched on the side are two letters: C.W.' },
  { id: 'fossil', name: 'A Curly Fossil', x: -10, z: -152, at: 'peaks', c: 0xcbb89a, say: 'A sea creature, high on a mountain. How did it get here?' },
  { id: 'bell', name: 'The Silent Bell', x: 38, z: -160, at: 'peaks', c: 0x9fc6e8, say: 'Ring it and nothing happens. But the birds all look up.' },
];
function treasureModel(t) {
  const c = t.c, h = { spoon: () => [put(ball(0.22, 0.08, 0.3, c), 0, 0, 0.3), coil([[0, 0, 0.1], [0, 0.03, -0.6]], 0.06, c)], cog: () => [torus(0.3, 0.12, c), [0, 1, 2, 3, 4, 5, 6, 7].map(i => put(ball(0.1, 0.12, 0.1, c, { seg: 8 }), Math.cos(i * 0.785) * 0.45, 0, Math.sin(i * 0.785) * 0.45))].map(x => x), boot: () => [put(box(0.35, 0.7, 0.35, c, { seg: 3 }), 0, -0.2, 0), put(ball(0.2, 0.18, 0.36, c), 0, -0.12, 0.2)], owl: () => [ball(0.3, 0.42, 0.28, c), [-1, 1].map(s => [put(ball(0.12, 0.12, 0.06, 0xfff6e0, { seg: 9 }), s * 0.12, 0.14, 0.24), put(ball(0.05, 0.05, 0.04, 0x222230, { seg: 7 }), s * 0.12, 0.14, 0.3)]), put(cone(0.06, 0.14, 0xffa62b, { seg: 7 }), 0, 0.03, 0.27, { rx: 1.6 })], acorn: () => [ball(0.26, 0.36, 0.26, c), put(ball(0.31, 0.18, 0.31, 0x8a5a3c), 0, 0.24, 0), put(coil([[0, 0, 0], [0.04, 0.2, 0]], 0.04, 0x8a5a3c), 0, 0.38, 0)], key: () => [put(torus(0.2, 0.06, c), 0, 0.3, 0, { rx: 1.57 }), coil([[0, 0.1, 0], [0, -0.45, 0]], 0.06, c), coil([[0, -0.4, 0], [0.2, -0.4, 0]], 0.05, c), coil([[0, -0.22, 0], [0.16, -0.22, 0]], 0.05, c)], bottle: () => [lathe([[0.18, 0], [0.24, 0.05], [0.24, 0.5], [0.09, 0.68], [0.09, 0.85]], c, { seg: 14 }), put(ball(0.08, 0.1, 0.08, 0xb9743c, { seg: 8 }), 0, 0.9, 0)], glass: () => [coil([[-0.5, 0, 0], [0.05, 0.1, 0]], 0.13, 0x7a4b2e), coil([[0.05, 0.1, 0], [0.5, 0.18, 0]], 0.18, c)], bell: () => [lathe([[0.36, 0], [0.38, 0.05], [0.24, 0.3], [0.2, 0.5], [0.08, 0.62]], c, { seg: 16 }), put(ball(0.08, 0.08, 0.08, 0x5a4636, { seg: 8 }), 0, 0, 0)], shell: () => [0, 1, 2, 3, 4].map(i => coil([[0, -0.2, 0], [Math.sin((i - 2) * 0.35) * 0.55, Math.cos((i - 2) * 0.35) * 0.5, 0.05]], 0.05, i % 2 ? 0xfff0e0 : c, { r1: 0.13, seg: 8 })), fossil: () => { const p = []; for (let i = 0; i < 16; i++) p.push([Math.cos(i * 0.75) * (0.05 + i * 0.024), Math.sin(i * 0.75) * (0.05 + i * 0.024), 0]); return [coil(p, 0.05, c, { r1: 0.12, steps: 34 })]; } }[t.id];
  return join(h ? h() : ball(0.3, 0.3, 0.3, c));
}

// ---------------------------------------------------------------- put it all together
export async function buildWorld(scene, Q, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const mat = clayMaterial({ scale: 0.36, bump: 0.5 }), landMat = clayMaterial({ scale: 0.12, bump: 0.55, rough: 0.72 }), small = clayMaterial({ scale: 0.6, bump: 0.35 });
  const colliders = [], things = [], live = [];
  const W = { colliders, things, live, people: {}, treasures: {}, mat, small };
  heights(); progress(0.15); await wait();

  // land, in tiles so what's off screen isn't drawn
  const TX = 6, TZ = 6, tx = (NX - 1) / TX, tz = (NZ - 1) / TZ, col = new THREE.Color();
  const cols = new Float32Array(NX * NZ * 3), nor = new Float32Array(NX * NZ * 3);
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const k = (j * NX + i) * 3, hh = (a, b) => H[clamp(b, 0, NZ - 1) * NX + clamp(a, 0, NX - 1)];
      const dx = (hh(i + 1, j) - hh(i - 1, j)) / (2 * STEP), dz = (hh(i, j + 1) - hh(i, j - 1)) / (2 * STEP), l = Math.hypot(dx, 1, dz);
      nor[k] = -dx / l; nor[k + 1] = 1 / l; nor[k + 2] = -dz / l;
      landColor(BOUNDS.x0 + i * STEP, BOUNDS.z0 + j * STEP, H[j * NX + i], Math.hypot(dx, dz), col);
      cols[k] = col.r; cols[k + 1] = col.g; cols[k + 2] = col.b;
    }
    if (j % 30 === 0) { progress(0.15 + 0.35 * j / NZ); await wait(); }
  }
  W.landColors = cols; W.NX = NX; W.NZ = NZ; W.heights = H;
  const land = W.land = new THREE.Group(); scene.add(land);
  for (let b = 0; b < TZ; b++) for (let a = 0; a < TX; a++) {
    const i0 = Math.round(a * tx), i1 = Math.round((a + 1) * tx), j0 = Math.round(b * tz), j1 = Math.round((b + 1) * tz), w = i1 - i0 + 1, d = j1 - j0 + 1;
    const P = new Float32Array(w * d * 3), N = new Float32Array(w * d * 3), K = new Float32Array(w * d * 3), I = [];
    let top = -99;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const q = (j * w + i) * 3, s = (j0 + j) * NX + i0 + i;
      P[q] = BOUNDS.x0 + (i0 + i) * STEP; P[q + 1] = H[s]; P[q + 2] = BOUNDS.z0 + (j0 + j) * STEP; top = Math.max(top, H[s]);
      for (let e = 0; e < 3; e++) { N[q + e] = nor[s * 3 + e]; K[q + e] = cols[s * 3 + e]; }
      if (i < w - 1 && j < d - 1) { const v = j * w + i; I.push(v, v + w, v + 1, v + 1, v + w, v + w + 1); }
    }
    if (top < -3) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(I);
    const m = new THREE.Mesh(g, landMat); m.receiveShadow = true; land.add(m);
  }
  progress(0.55); await wait();

  // sea
  const seaOff = { value: new THREE.Vector3() };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), clayMaterial({ color: 0x25a5d8, vertexColors: false, scale: 0.07, bump: 1.1, rough: 0.32, boil: seaOff }));
  sea.position.y = -0.05; sea.receiveShadow = true; scene.add(sea);
  live.push(t => { const k = Math.floor(t * 6) / 6; seaOff.value.set(k * 0.02, 0, k * 0.013); });

  // buildings and big things: merged into a few meshes by place
  const batch = {};
  const add = (key, geo, x, z, { ry = 0, s = 1, y = null, r = 0, dy = 0 } = {}) => { (batch[key] ||= []).push(put(geo, x, (y ?? ground(x, z)) + dy, z, { ry, s })); if (r) colliders.push({ x, z, r }); };
  const thing = (id, x, z, label, o = {}) => { const t = { id, x, z, y: ground(x, z), r: 3.4, label, ...o }; things.push(t); return t; };

  add('town', kettle(), 0, 0, { r: 4 }); thing('kettle', 0, 0, 'Look at the kettle', { r: 6.2 });
  const homes = [[-16, -13, 0.85, 0xffe2b0, 0xf0583e, 0x2f7fe0], [-20, 6, 1.75, 0xbfe8f0, 0x2f9fd0, 0xf0483e], [15, 15, -2.4, 0xffd0dc, 0xe85a98, 0x2fa7b5], [-12, 19, 2.6, 0xfff0a8, 0x37a86a, 0xf0583e], [21, 6, -1.7, 0xd8f0b8, 0xff9a2b, 0x8a4bc0], [2, -21, 0.05, 0xffdcc0, 0x3f7fd0, 0xffb52b]];
  for (const [x, z, ry, a, b, c] of homes) add('town', house(a, b, c), x, z, { ry, r: 3.1 });
  add('town', museum(), -4 - 26, -14, { ry: 1.05, r: 4.6 }); colliders.push({ x: -29, z: -14, r: 4.8 }); thing('museum', -25.6, -11.6, 'Go in the museum', { r: 4 });
  add('town', well(), 10, -13, { r: 1.7 }); thing('well', 10, -13, 'Look in the well', { r: 3.8 });
  add('town', clayTable(), -8, 9.5, { ry: 0.6, r: 1.5 }); thing('table', -8, 9.5, 'Clay table', { r: 3.4 });
  add('town', barn(), BARN.x + 8, BARN.z - 5, { ry: -0.75 }); for (const [a, b] of [[-3.3, -2], [-3.3, 0], [-3.3, 2], [3.3, -2], [3.3, 0], [3.3, 2], [0, -3], [-1.7, -2.6], [1.7, -3]]) { const c = Math.cos(-0.75), s = Math.sin(-0.75); colliders.push({ x: BARN.x + 8 + a * c + b * s, z: BARN.z - 5 - a * s + b * c, r: 1 }); }
  add('town', windmill(), 33, 17, { ry: -1.1, r: 2.4 });
  { const s = new THREE.Mesh(sails(), mat); s.position.set(33 + Math.sin(-1.1) * 1.9, ground(33, 17) + 4.4, 17 + Math.cos(-1.1) * 1.9); s.rotation.y = -1.1; s.castShadow = true; scene.add(s); live.push(t => { s.rotation.z = Math.floor(t * 12) / 12 * 0.5; }); }
  for (const [x, z, ry] of [[16, -23, 0.1], [18.7, -23.4, 0.1], [-25, 14, 1.2], [-24, 16.7, 1.2], [9, 22, -0.4], [11.6, 23, -0.4]]) add('town', fence(), x, z, { ry, r: 0.9 });
  add('town', sign(), 4.5, 15, { ry: 0.1, r: 0.4 }); thing('sign-town', 4.5, 15, 'Read the sign');

  // bog
  const vents = W.vents = [];
  const vent = (id, x, z, c, key) => { add(key, ventModel(c), x, z, { r: 1.2 }); const t = thing(id, x, z, 'Try the bubbles', { r: 3.6 }); vents.push({ ...t, c, kind: id.split('-')[1] }); };
  vent('vent-green', -13, 92, 0x4ccf5a, 'bog'); vent('vent-purple', 3, 108, 0xa45be0, 'bog'); vent('vent-gold', 16, 98, 0xffc928, 'bog');
  add('bog', sign(0xa9a06a), -2, 79, { ry: -0.1, r: 0.4 }); thing('sign-bog', -2, 79, 'Read the old sign');
  const r = rng(42), poolG = [];
  for (const [x, z, s] of [[-8, 101, 4.4], [9, 91, 3.4], [-19, 100, 3.6], [20, 107, 4.2], [-3, 118, 4.6], [-27, 88, 3], [30, 94, 3.2], [8, 116, 2.6]]) poolG.push(put(ball(s, 0.22, s * 0.8, 0x3f9a8a, { seg: 20, lump: 0.05 }), x, ground(x, z) + 0.02, z));
  { const m = new THREE.Mesh(join(poolG), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 })); m.receiveShadow = true; scene.add(m); }

  // wood, coast, rock, peaks
  add('wood', car(), -101, 21, { ry: 0.7, r: 2 }); thing('car', -101, 21, 'Look at the car', { r: 4.2 });
  add('wood', cave(), -112, -34, { ry: 0.5, r: 5 }); add('wood', cart(), -107.5, -24, { ry: 0.5, r: 1.2 }); thing('cart', -107.5, -24, 'Look at the mine cart', { r: 3.8 });
  add('wood', sign(), -72, 0, { ry: 0.9, r: 0.4 }); thing('sign-wood', -72, 0, 'Read the sign');
  add('coast', boat(), 113, 34, { ry: 1.1, y: 0.35, r: 2.4 }); thing('boat', 112, 34, 'Look at the boat', { r: 5 });
  add('coast', wreck(), 112, -6, { ry: 0.6, r: 3.6 }); thing('wreck', 111, -5, 'Look at the wreck', { r: 6 });
  add('coast', sign(), 90, 15, { ry: -0.9, r: 0.4 }); thing('sign-coast', 90, 15, 'Read the sign');
  vent('vent-gold-rock', 155, -19, 0xffc928, 'rock'); add('rock', flagpole(0xffd23f), 166, -17, { r: 0.4 }); add('rock', sign(), 159, -7, { ry: 0.4, r: 0.4 }); thing('note-rock', 159, -7, 'Read the note');
  // Three places to dig. Only one has two holes AND the broken tree.
  add('peaks', flagpole(0xf0483e), 13, -124, { r: 0.4 });
  add('peaks', tent(), 3, -134, { ry: 0.7, r: 2.2 }); thing('note-camp', 5, -130.5, "Read the note on the tent", { r: 3.4 });
  add('peaks', holed(1), -10, -140, { ry: 0.6, r: 1 }); add('peaks', deadTree(), -14, -136, { r: 0.6 }); add('peaks', mound(0xe6eef8), -9, -135.5, { r: 0.5 });
  add('peaks', holed(2), 34, -136, { ry: -0.5, r: 1 }); add('peaks', treeB(0x3f9a7a, 0x4fae8a), 39, -133, { r: 0.8 }); add('peaks', mound(0xe6eef8), 33, -131, { r: 0.5 });
  add('peaks', holed(2), 18, -162, { ry: 0.1, r: 1 }); add('peaks', deadTree(), 23, -160, { ry: 2, r: 0.6 }); add('peaks', mound(0xe6eef8), 17, -157, { r: 0.5 });
  thing('dig-a', -9, -135.5, 'Dig here', { r: 2.8 }); thing('dig-b', 33, -131, 'Dig here', { r: 2.8 }); thing('dig-c', 17, -157, 'Dig here', { r: 2.8 });
  vent('vent-gold-peaks', 27, -147, 0xffc928, 'peaks');
  // crags round the rim
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + r() * 0.2, R = 40 + r() * 4, x = PEAKS.x + Math.cos(a) * R, z = PEAKS.z + Math.sin(a) * R, h = 5 + r() * 9; if (Math.sin(a) > 0.72) continue; add('peaks', join(cone(3.2 + r() * 1.5, h, 0xa58a80, { seg: 12, lump: 0.5 }), put(cone(1.9, h * 0.55, 0xffffff, { seg: 11, lump: 0.2 }), 0, h * 0.5, 0)), x, z, { dy: -1, r: 2.6 }); }
  progress(0.7); await wait();

  for (const k in batch) { const m = new THREE.Mesh(join(batch[k]), mat); m.castShadow = m.receiveShadow = true; scene.add(m); }

  // lots of small things, drawn together
  const spots = [];
  const free = (x, z, rr) => pathDist(x, z) > 2.6 + rr && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + rr) && !things.some(t => Math.hypot(t.x - x, t.z - z) < 3.6 + rr) && !TREASURES.some(t => Math.hypot(t.x - x, t.z - z) < 1.5 + rr) && Math.hypot(x - BARN.x, z - BARN.z) > 11;
  const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  function scatter(geo, n, area, ok, { s0 = 0.8, s1 = 1.3, rr = 1, solid = 0, shadow = true, sink = 0 } = {}) {
    const list = [];
    for (let tries = 0; list.length < n && tries < n * 14; tries++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * area.r, x = area.x + Math.cos(a) * d, z = area.z + Math.sin(a) * d, h = ground(x, z), sl = slope(x, z);
      if (h < 0.7 || sl > 0.9 || !ok(x, z, h) || !free(x, z, rr)) continue;
      if (rr > 0.5 && spots.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + rr)) continue;
      const s = lerp(s0, s1, r()); if (rr > 0.5) spots.push([x, z, rr]);
      if (solid) colliders.push({ x, z, r: solid * s });
      list.push(M4.compose(new THREE.Vector3(x, h - sink, z), q4.setFromAxisAngle(up, r() * 6.283), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s)).clone());
    }
    // split by quarter so off-screen ones are skipped
    const cells = {}; for (const m of list) { const k = Math.floor((m.elements[12] + 200) / 80) + ',' + Math.floor((m.elements[14] + 220) / 80); (cells[k] ||= []).push(m); }
    for (const k in cells) { const im = new THREE.InstancedMesh(geo, small, cells[k].length); cells[k].forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  }
  const all = { x: -5, z: -10, r: 165 }, low = (x, z, h) => h < 14, D = Q.scatter;
  const notBog = (x, z, h) => h < 14 && dist(x, z, BOG) > 40, inTown = (x, z) => dist(x, z, TOWN) < 27;
  scatter(treeA(0x4db348, 0x6cc94c), 48 * D, { ...WOOD, r: 60 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z), { rr: 2.1, solid: 0.5 });
  scatter(treeB(0x2f9a5a, 0x49b45c), 46 * D, { ...WOOD, r: 58 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z), { rr: 1.9, solid: 0.5, s1: 1.5 });
  scatter(treeA(0xff8fb8, 0xffb0cc), 14 * D, { x: 30, z: 5, r: 62 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z) && h > 2.2, { rr: 2.4, solid: 0.5 });
  scatter(treeA(0x7ccf45, 0x9adb52), 44 * D, all, (x, z, h) => notBog(x, z, h) && !inTown(x, z) && h > 2.2, { rr: 2.4, solid: 0.5 });
  scatter(treeB(0x3f9a7a, 0xffffff), 16 * D, { ...PEAKS, r: 38 }, (x, z, h) => h > 30, { rr: 2, solid: 0.5 });
  progress(0.85); await wait();
  scatter(bush(0x5fbf45), 70 * D, all, notBog, { rr: 0.9, sink: -0.25, s0: 0.6 });
  scatter(rock(0xb9a99a), 50 * D, all, (x, z, h) => h < 14 && dist(x, z, TOWN) > 20, { rr: 0.9, solid: 0.7, sink: -0.1, s0: 0.5, s1: 1.5 });
  scatter(reed(), 90 * D, { ...BOG, r: 40 }, (x, z, h) => h < 2.4, { rr: 0.4, shadow: false });
  for (const [c, d] of [[0xff6fa8, 0xffe58a], [0xfff6e0, 0xffb52b], [0xffd23f, 0xff7a3c], [0xa77bf0, 0xffe58a]]) scatter(flower(c, d), 60 * D, { x: -5, z: 0, r: 95 }, (x, z, h) => notBog(x, z, h) && h > 2, { rr: 0.2, shadow: false, s0: 0.9, s1: 1.6 });

  // sky: clouds, far islands you'll reach one day
  const skyMat = clayMaterial({ scale: 0.1, bump: 0.3, rough: 0.9, emissive: 0x8fb8d8, emissiveIntensity: 0.28 });
  const cg = cloud(), clouds = [];
  for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(cg, skyMat); m.position.set(r() * 480 - 240, 62 + r() * 34, r() * 460 - 240); m.scale.setScalar(1 + r() * 1.5); m.rotation.y = r() * 0.8 - 0.4; scene.add(m); clouds.push([m, 0.8 + r()]); }
  live.push((t, dt) => clouds.forEach(([m, v]) => { m.position.x += v * dt; if (m.position.x > 260) m.position.x = -260; }));
  for (const [x, y, z, s] of [[150, 66, -150, 1.5], [185, 80, -118, 0.9], [118, 84, -196, 1]]) {
    const g = new THREE.Mesh(join(ball(11, 3, 9, 0x7fcf4d, { seg: 20, lump: 0.5 }), put(ball(10.4, 8, 8.4, 0xa5714b, { seg: 18, lump: 1.2 }), 0, -4.4, 0), put(house(0xffe2b0, 0xf0583e, 0x2f7fe0), 1, 2.6, 0, { ry: -0.6 }), put(treeA(0x4db348, 0x6cc94c), -5, 2.2, 1), put(treeA(0xff8fb8, 0xffb0cc), 6, 2, 2)), mat);
    g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g); live.push(t => { g.position.y = y + Math.sin(t * 0.4 + x) * 1.2; });
  }
  // a whale, out to sea
  { const w = new THREE.Mesh(join(ball(5, 2.6, 2.6, 0x4f86c9, { seg: 20, lump: 0.1, paint: (x, y) => (y < -0.7 ? 0xf3ead8 : 0x4f86c9) }), coil([[-4, 0.3, 0], [-6.6, 1.5, 0], [-7.6, 2.9, 0]], 1.3, 0x4f86c9, { r1: 0.4 }), [-1, 1].map(s => put(ball(0.6, 0.25, 1.4, 0x4f86c9), -7.7, 3, s * 1.1)), [-1, 1].map(s => put(ball(0.3, 0.3, 0.2, 0x1b1a24, { seg: 10 }), 3.1, 0.35, s * 1.98))), mat);
    scene.add(w); live.push(t => { const a = t * 0.05; w.position.set(168 + Math.cos(a) * 16, -1.1 + Math.sin(t * 0.55) * 1.3, 62 + Math.sin(a) * 16); w.rotation.set(0, -a - Math.PI / 2, Math.sin(t * 0.55 + 0.6) * 0.16); }); }

  // bubbles over the vents, steam from the kettle
  const puffs = [], bub = ball(0.3, 0.3, 0.3, 0xffffff, { seg: 10 });
  const puffer = (x, y, z, c, n, kind, s = 1) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, transparent: true, opacity: 0.9 }); for (let i = 0; i < n; i++) { const p = new THREE.Mesh(bub, m); scene.add(p); puffs.push({ p, x, y, z, o: i / n, kind, s }); } };
  for (const v of vents) puffer(v.x, v.y + 0.6, v.z, v.c, 5, v.kind);
  puffer(3.6, ground(0, 0) + 2.6, 0, 0xffffff, 3, 'steam', 1.2);
  live.push(t => { const k = Math.floor(t * 12) / 12; for (const f of puffs) {
    let u = (k * (f.kind === 'steam' ? 0.22 : 0.35) + f.o) % 1; const w = Math.sin(k * 3 + f.o * 20) * 0.3;
    if (f.kind === 'green') { const a = f.o * 40; f.p.position.set(f.x + Math.cos(a) * u * 1.6, f.y + Math.sin(Math.min(1, u * 1.2) * Math.PI) * 0.7 - u * 0.5, f.z + Math.sin(a) * u * 1.6); f.p.scale.setScalar(f.s * (1 - u * 0.4)); }       // plop over the side and sink
    else if (f.kind === 'purple') { f.p.position.set(f.x + w * u, f.y + Math.min(u, 0.6) * 2.6, f.z + f.o - 0.5); f.p.scale.setScalar(u < 0.6 ? 0.4 + u * 1.7 : u < 0.68 ? 1.9 : 0.001); } // grow, then pop
    else { f.p.position.set(f.x + w + u * (f.kind === 'steam' ? 1 : 0), f.y + u * (f.kind === 'steam' ? 3.4 : 8), f.z + Math.cos(k * 2 + f.o * 9) * 0.3); f.p.scale.setScalar(f.s * Math.min(1, u * 5) * (1 - u * u * 0.9)); }
  } });

  // birds
  { const bg = ball(0.35, 0.28, 0.5, 0xf0483e, { seg: 10 }), wg = put(ball(0.6, 0.06, 0.28, 0xffa62b, { seg: 9 }), 0.6, 0, 0);
    for (let i = 0; i < 7; i++) { const b = new THREE.Group(), a = new THREE.Mesh(wg, small), c = new THREE.Mesh(wg, small); c.rotation.y = Math.PI; const pa = new THREE.Group(), pb = new THREE.Group(); pa.add(a); pb.add(c); b.add(new THREE.Mesh(bg, small), pa, pb); scene.add(b); const cx = r() * 180 - 90, cz = r() * 180 - 80, R = 10 + r() * 16, y = 15 + r() * 14;
      live.push(t => { const k = Math.floor((t + i) * 12) / 12, an = t * 0.35 + i * 2; b.position.set(cx + Math.cos(an) * R, y + Math.sin(t + i) * 1.4, cz + Math.sin(an) * R); b.rotation.y = -an; pa.rotation.z = Math.sin(k * 13) * 0.7; pb.rotation.z = -Math.sin(k * 13) * 0.7; }); } }

  // people
  for (const id in PEOPLE) { const p = PEOPLE[id], g = buildPerson({ ...BLUE, scarf: 0, pack: 0, cheeks: 1, ...p.look }, { col: p.col, trim: p.trim }); g.position.set(p.x, ground(p.x, p.z), p.z); g.rotation.y = p.ry || 0; g.scale.setScalar(p.s || 1); scene.add(g); W.people[id] = g; g.userData.home = p.ry || 0; colliders.push({ x: p.x, z: p.z, r: 0.75 }); thing('person-' + id, p.x, p.z, 'Talk to ' + p.name, { r: 3.2, person: id }); }

  // treasures and the empty tank
  for (const t of TREASURES) { const m = new THREE.Mesh(treasureModel(t), mat); m.castShadow = true; m.scale.setScalar(1.15); m.position.set(t.x, ground(t.x, t.z) + 0.75, t.z); scene.add(m); W.treasures[t.id] = m; live.push(k => { if (m.visible) { m.rotation.y = Math.floor(k * 12) / 12 * 1.4; m.position.y = ground(t.x, t.z) + 0.8 + Math.sin(k * 2.4 + t.x) * 0.12; } }); }
  W.tank = new THREE.Mesh(tankModel(), mat); W.tank.castShadow = true; W.tank.position.set(BARN.x - 2.2, ground(BARN.x - 2.2, BARN.z + 2.6), BARN.z + 2.6); W.tank.scale.setScalar(1.25); scene.add(W.tank);
  thing('tank', BARN.x + 3, BARN.z + 2.4, 'Pick up the gas tank', { r: 2.6 });
  W.balloon = buildBalloon(); scene.add(W.balloon);
  progress(1);
  return W;
}
