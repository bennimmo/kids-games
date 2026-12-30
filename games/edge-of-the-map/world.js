// The Edge of the Map: the places outdoors and the things in them (the shape of the land is in land.js).
// x = east, z = south. 1 unit is about 1 metre. Everything comes from fixed seeds, so it's the same every time.
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, lathe, coil, cone, torus, box, put, join, clayMaterial, rng, lerp, smooth } from './clay.js';
import { buildPerson, BLUE } from './explorer.js';
import { PEOPLE } from './story.js';
import { MORE_TREASURES } from './tale.js';
import * as M from './more.js';
import { PUT, LIVE, ACTS, EAT, makeProp } from './props.js';
import { BOUNDS, TOWN, BOG, PEAKS, WOOD, COAST, ROCK, BARN, STAR, SANDS, OASIS, TEMPLE, ISLES, ZONES, RIVER, dist, ground, slope, canStand, inSands, pathDist, canyonX, mainField, paintMain, fieldMesh, recolor } from './land.js';

// ---------------------------------------------------------------- models
const roofed = (w, h, d, wall, roof, r = 0.9) => [
  box(w, h, d, wall, { round: 0.3, seg: 5, lump: 0.09, freq: 0.7 }),
  put(box(w + 0.9, 2.1 * r, d + 0.9, roof, { round: 0.22, seg: 6, lump: 0.08, freq: 0.7, warp: (x, y, z) => [x * (1 - y / (2.1 * r) * 0.93), y, z] }), 0, h - 0.12, 0),
];
const door = (x, z, c, s = 1) => [put(box(0.95 * s, 1.6 * s, 0.2, c, { round: 0.1, seg: 3, warp: (a, y, b) => [a * (y > 1.2 * s ? 1 - (y - 1.2 * s) * 0.6 : 1), y, b] }), x, 0, z), put(ball(0.07, 0.07, 0.07, 0xffd24a, { seg: 8 }), x + 0.3 * s, 0.8 * s, z + 0.13)];
const windw = (x, y, z, c = 0xffe58a) => [put(box(0.8, 0.8, 0.16, 0xfff6e0, { round: 0.08, seg: 2 }), x, y, z), put(box(0.58, 0.58, 0.16, c, { round: 0.06, seg: 2 }), x, y + 0.11, z + 0.06), put(coil([[-0.28, 0, 0], [0.28, 0, 0]], 0.03, 0xfff6e0, { seg: 5 }), x, y + 0.4, z + 0.15), put(coil([[0, -0.28, 0], [0, 0.28, 0]], 0.03, 0xfff6e0, { seg: 5 }), x, y + 0.4, z + 0.15)];
const lit = (at, ...g) => { const o = join(...g); o.userData.glow = at; return o; };
function house(wall, roof, doorC, { w = 4.2, h = 2.8, d = 3.6, chimney = true } = {}) {
  return lit([[-1.25, 1.5, d / 2 + 0.25], [1.25, 1.5, d / 2 + 0.25]], roofed(w, h, d, wall, roof), door(0, d / 2 + 0.04, doorC), windw(-1.25, 1.05, d / 2 + 0.03), windw(1.25, 1.05, d / 2 + 0.03),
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
export const treeA = (c, c2) => join(coil([[0, -0.4, 0], [0.12, 1, 0], [0, 2, 0.05]], 0.32, 0x9a6238, { r1: 0.2, seg: 8, steps: 5 }), put(ball(1.35, 1.2, 1.3, c, { seg: 14, lump: 0.15 }), 0, 2.9, 0), put(ball(0.95, 0.85, 0.95, c2, { seg: 12, lump: 0.1 }), 0.85, 2.4, 0.35), put(ball(0.9, 0.8, 0.9, c, { seg: 12, lump: 0.1 }), -0.85, 2.45, -0.2));
const treeB = (c, c2) => join(coil([[0, -0.4, 0], [0, 0.9, 0]], 0.26, 0x8a5a3c, { seg: 8, steps: 3 }), put(cone(1.35, 1.7, c, { seg: 13, lump: 0.08 }), 0, 0.7, 0), put(cone(1.05, 1.5, c2, { seg: 13, lump: 0.07 }), 0, 1.6, 0), put(cone(0.72, 1.35, c, { seg: 12, lump: 0.05 }), 0, 2.45, 0));
const bush = c => join(ball(0.75, 0.55, 0.7, c, { seg: 11, lump: 0.08 }), put(ball(0.5, 0.42, 0.5, c, { seg: 9 }), 0.55, -0.05, 0.2));
const flower = (c, d) => join(coil([[0, -0.1, 0], [0.03, 0.42, 0]], 0.035, 0x3f9a45, { seg: 5, steps: 2 }), [0, 1, 2, 3, 4].map(i => put(ball(0.11, 0.05, 0.08, c, { seg: 6, rows: 4 }), Math.cos(i * 1.257) * 0.12, 0.45, Math.sin(i * 1.257) * 0.12, { ry: -i * 1.257 })), put(ball(0.07, 0.06, 0.07, d, { seg: 6, rows: 4 }), 0.02, 0.48, 0));
const reed = () => join([[-0.1, 0.9], [0.06, 1.25], [0.18, 0.8]].map(([x, h], i) => [coil([[x, -0.2, 0], [x * 1.6, h, i * 0.08]], 0.035, 0x6f9a3c, { seg: 5, steps: 2 }), put(ball(0.075, 0.2, 0.075, 0x8a5a34, { seg: 7, rows: 5 }), x * 1.6, h, i * 0.08)]));
const rock = c => ball(0.8, 0.55, 0.65, c, { seg: 10, lump: 0.16 });
const cloud = () => join(ball(4, 1.8, 2.4, 0xffffff, { seg: 16, lump: 0.25 }), put(ball(2.6, 1.7, 2, 0xffffff, { seg: 14, lump: 0.2 }), 3.2, -0.3, 0.4), put(ball(2.8, 1.4, 2, 0xffffff, { seg: 14, lump: 0.2 }), -3.4, -0.4, 0));
export const sign = (c = 0xc98a4b) => join(coil([[0, -0.3, 0], [0, 1.5, 0]], 0.1, 0x8a5a3c, { seg: 7 }), put(box(1.7, 0.95, 0.16, c, { round: 0.1, seg: 3 }), 0, 0.95, 0.06), [0.32, 0.52, 0.7].map((y, i) => put(coil([[-0.55, 0, 0], [0.55 - i * 0.18, 0, 0]], 0.035, 0x5a3a26, { seg: 5, steps: 3 }), 0, 0.95 + y, 0.17)));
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
function wreck() {
  const c = 0x9a6a44;
  return join(put(box(4.4, 2.6, 9, c, { round: 0.4, seg: 8, lump: 0.16, warp: (x, y, z) => { const t = Math.abs(z) / 4.5; return [x * (1 - t * t * 0.7) * (0.6 + y * 0.17), y + t * t * 1.1, z]; } }), 0, 0, 0, { rz: 0.42, rx: -0.12 }), coil([[-0.6, 2, 0], [-3, 6.4, 0.4]], 0.2, 0x7a5236, { r1: 0.13 }), coil([[-3.6, 4.3, -0.6], [-0.9, 5.7, 1]], 0.1, 0x7a5236), [0, 1, 2].map(i => put(ball(0.5, 0.35, 0.4, 0xb9a99a, { seg: 9, lump: 0.08 }), 2.4 + i * 0.7, 0.1, -2 + i * 1.8)));
}
function cave() { return join(put(ball(5, 4.4, 4, 0xa07a62, { seg: 20, lump: 0.6 }), 0, 0.6, 0), put(ball(1.7, 2, 1, 0x2a2030, { seg: 16, lump: 0.05 }), 0, 1.2, 3.35), coil([[-1.7, 0, 3.9], [-1.6, 2.9, 3.9]], 0.2, 0x8a5a3c), coil([[1.7, 0, 3.9], [1.6, 2.9, 3.9]], 0.2, 0x8a5a3c), coil([[-2, 3, 3.9], [2, 3, 3.9]], 0.22, 0x8a5a3c), [-0.55, 0.55].map(x => coil([[x, 0.05, 3.6], [x, 0.05, 7]], 0.07, 0x7d8794, { seg: 6 })), [4.2, 5.2, 6.2].map(z => coil([[-0.9, 0, z], [0.9, 0, z]], 0.1, 0x7a5236, { seg: 6 }))); }
function windmill() { return join(lathe([[1.9, 0], [2, 0.3], [1.5, 4.6], [1.35, 5]], 0xfff2dc, { seg: 22, lump: 0.08 }), put(cone(1.9, 1.8, 0x2fa7b5, { seg: 18 }), 0, 4.9, 0), door(0, 1.95, 0x2f7fe0), windw(0, 2.7, 1.62)); }
function sails() { return join([0, 1, 2, 3].map(i => put(join(coil([[0, 0, 0], [0, 3.4, 0]], 0.09, 0x8a5a3c, { seg: 6 }), put(box(0.95, 2.5, 0.1, i % 2 ? 0xffd23f : 0xf0483e, { round: 0.05, seg: 3 }), 0.5, 0.8, 0)), 0, 0, 0, { rz: i * Math.PI / 2 })), ball(0.3, 0.3, 0.25, 0x8a5a3c)); }
const fence = () => join([-1.1, 0, 1.1].map(x => put(box(0.22, 1.05, 0.2, 0xfff2dc, { round: 0.08, seg: 2 }), x, -0.1, 0)), [0.35, 0.68].map(y => coil([[-1.35, y, 0.05], [1.35, y, 0.05]], 0.065, 0xfff2dc, { seg: 6, steps: 4 })));
export function tent() { return join(put(box(3.4, 2.5, 3.6, 0xffa62b, { round: 0.12, seg: 6, lump: 0.07, warp: (x, y, z) => [x * (1 - y / 2.5 * 0.96), y, z] })), put(box(1.3, 1.7, 0.15, 0x5a3a56, { round: 0.05, seg: 4, warp: (x, y, z) => [x * (1 - y / 1.7 * 0.9), y, z] }), 0, 0.05, 1.8), [-1, 0, 1].map(s => coil([[s * 0.35, 0.12, 3.4], [-s * 0.35, 0.18, 3.9]], 0.12, 0x8a5a3c, { seg: 6 })), put(torus(0.75, 0.16, 0xa9b2bd, { lump: 0.08 }), 0, 0.05, 3.7)); }
export const holed = (n, c = 0xa9b2c4) => { // a tall stone with n holes
  const h = 2.9; return join(box(1.5, h, 0.7, c, { round: 0.32, lump: 0.12, seg: 5 }), Array.from({ length: n }, (_, i) => [1, -1].map(s => put(ball(0.27, 0.27, 0.08, 0x39405a, { seg: 12, lump: 0.01 }), 0, n === 1 ? 1.9 : 2.25 - i * 0.85, s * 0.36))));
};
const deadTree = () => join(coil([[0, -0.3, 0], [0.1, 1.2, 0], [0, 2.1, 0]], 0.28, 0x7a5a48, { r1: 0.2 }), coil([[0, 1.5, 0], [0.7, 2, 0.1], [1.1, 2.7, 0]], 0.13, 0x7a5a48, { r1: 0.05 }), coil([[0.05, 1.2, 0], [-0.6, 1.6, 0.2]], 0.12, 0x7a5a48, { r1: 0.05 }), coil([[0.9, 0.12, 1.1], [2.5, 0.2, 1.7]], 0.22, 0x7a5a48, { r1: 0.1 }));
export const mound = c => ball(0.95, 0.42, 0.85, c, { seg: 14, lump: 0.07 });
export const flagpole = c => join(coil([[0, -0.2, 0], [0, 3, 0]], 0.07, 0xf0dcb0, { seg: 6 }), put(box(1.1, 0.7, 0.08, c, { round: 0.04, seg: 5, warp: (x, y, z) => [x, y, z + Math.sin(x * 4) * 0.1] }), 0.6, 2.2, 0));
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
  ...MORE_TREASURES.map(t => ({ ...t, x: t.x + (t.zone ? ZONES[t.zone].x : 0) })),
];
export function treasureModel(t) {
  if (t.kind) return join(M.simple(t.kind, t.c));
  const c = t.c, h = { spoon: () => [put(ball(0.22, 0.08, 0.3, c), 0, 0, 0.3), coil([[0, 0, 0.1], [0, 0.03, -0.6]], 0.06, c)], cog: () => [torus(0.3, 0.12, c), [0, 1, 2, 3, 4, 5, 6, 7].map(i => put(ball(0.1, 0.12, 0.1, c, { seg: 8 }), Math.cos(i * 0.785) * 0.45, 0, Math.sin(i * 0.785) * 0.45))].map(x => x), boot: () => [put(box(0.35, 0.7, 0.35, c, { seg: 3 }), 0, -0.2, 0), put(ball(0.2, 0.18, 0.36, c), 0, -0.12, 0.2)], owl: () => [ball(0.3, 0.42, 0.28, c), [-1, 1].map(s => [put(ball(0.12, 0.12, 0.06, 0xfff6e0, { seg: 9 }), s * 0.12, 0.14, 0.24), put(ball(0.05, 0.05, 0.04, 0x222230, { seg: 7 }), s * 0.12, 0.14, 0.3)]), put(cone(0.06, 0.14, 0xffa62b, { seg: 7 }), 0, 0.03, 0.27, { rx: 1.6 })], acorn: () => [ball(0.26, 0.36, 0.26, c), put(ball(0.31, 0.18, 0.31, 0x8a5a3c), 0, 0.24, 0), put(coil([[0, 0, 0], [0.04, 0.2, 0]], 0.04, 0x8a5a3c), 0, 0.38, 0)], key: () => [put(torus(0.2, 0.06, c), 0, 0.3, 0, { rx: 1.57 }), coil([[0, 0.1, 0], [0, -0.45, 0]], 0.06, c), coil([[0, -0.4, 0], [0.2, -0.4, 0]], 0.05, c), coil([[0, -0.22, 0], [0.16, -0.22, 0]], 0.05, c)], bottle: () => [lathe([[0.18, 0], [0.24, 0.05], [0.24, 0.5], [0.09, 0.68], [0.09, 0.85]], c, { seg: 14 }), put(ball(0.08, 0.1, 0.08, 0xb9743c, { seg: 8 }), 0, 0.9, 0)], glass: () => [coil([[-0.5, 0, 0], [0.05, 0.1, 0]], 0.13, 0x7a4b2e), coil([[0.05, 0.1, 0], [0.5, 0.18, 0]], 0.18, c)], bell: () => [lathe([[0.36, 0], [0.38, 0.05], [0.24, 0.3], [0.2, 0.5], [0.08, 0.62]], c, { seg: 16 }), put(ball(0.08, 0.08, 0.08, 0x5a4636, { seg: 8 }), 0, 0, 0)], shell: () => [0, 1, 2, 3, 4].map(i => coil([[0, -0.2, 0], [Math.sin((i - 2) * 0.35) * 0.55, Math.cos((i - 2) * 0.35) * 0.5, 0.05]], 0.05, i % 2 ? 0xfff0e0 : c, { r1: 0.13, seg: 8 })), fossil: () => { const p = []; for (let i = 0; i < 16; i++) p.push([Math.cos(i * 0.75) * (0.05 + i * 0.024), Math.sin(i * 0.75) * (0.05 + i * 0.024), 0]); return [coil(p, 0.05, c, { r1: 0.12, steps: 34 })]; } }[t.id];
  return join(h ? h() : ball(0.3, 0.3, 0.3, c));
}

// places to keep empty: where you arrive, park and dig
const KEEP = [[-29, -28, 6], [2.5, 9.5, 2.5], [47, 6.5, 3], [52, 9, 4], [-211, 18, 3], [58.4, -34, 3], [-104, -17, 3], [-281.5, 8.6, 3], [-256, 8.6, 3], [101.5, -109, 3], [-101, 21, 5], [-9.4, -11.6, 3], [4, -108, 5], [0, 12, 3], [2003, 6, 5], [4002, 36, 5], [5997, 29, 6], [8000, 18, 5], [10001, 33, 6], [10000, -22, 4]];
// ---------------------------------------------------------------- helpers, used outdoors and in the zones
// A kit puts things in one group. ox = where the zone starts (0 outdoors).
export function kit(W, group, ox = 0) {
  const batch = {}, K = {
    add(key, geo, x, z, { ry = 0, s = 1, y = null, r = 0, dy = 0 } = {}) { const Y = (y ?? ground(x + ox, z)) + dy; for (const [a, b, c] of geo.userData.glow || []) (group.userData.glows ||= []).push([x + (a * Math.cos(ry) + c * Math.sin(ry)) * s, Y + b * s, z + (c * Math.cos(ry) - a * Math.sin(ry)) * s]); (batch[key] ||= []).push(put(geo, x, (y ?? ground(x + ox, z)) + dy, z, { ry, s })); if (r) W.colliders.push({ x: x + ox, z, r }); },
    wall(x, z, r) { W.colliders.push({ x: x + ox, z, r }); },
    thing(id, x, z, label, o = {}) { const t = { id, x: x + ox, z, y: ground(x + ox, z), r: 3.4, label, ...o }; W.things.push(t); return t; },
    mesh(geo, x, z, { ry = 0, s = 1, y = null, dy = 0, mat = W.mat, shadow = true } = {}) { const m = new THREE.Mesh(geo, mat); m.position.set(x, (y ?? ground(x + ox, z)) + dy, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m; },
    // only there some of the time
    only(o, test, col = null) { W.cond.push({ o, test, col, r: col ? col.r : 0 }); return o; },
    flush() { for (const k in batch) { const m = new THREE.Mesh(join(batch[k]), W.mat); m.castShadow = m.receiveShadow = true; group.add(m); delete batch[k]; if (k[0] === '~') { m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere; W.lod.push({ o: m, x: b.center.x + ox, z: b.center.z, d: 70 + b.radius }); } } },
    // is there room here? (nothing in the way of the story)
    fits(x, z, rr) {
      const X = x + ox; if (!canStand(X, z) || slope(X, z) > 0.55 || (!ox && (pathDist(x, z) < 1.5 + rr || dist(x, z, BARN) < 9 + rr || (Math.abs(x - 55.5) < 4 && z < -20 && z > -58) || (x > -14 && x < 22 && z < -92 && z > -112)))) return false;
      return !W.colliders.some(c => Math.hypot(c.x - X, c.z - z) < Math.max(0, c.r) + rr + 0.9) && !W.things.some(t => Math.hypot(t.x - X, t.z - z) < (t.prop ? 1.2 : 2.6) + rr) && !TREASURES.some(t => Math.hypot(t.x - X, t.z - z) < 1.6 + rr) && !Object.values(PEOPLE).some(p => (p.zone ? ZONES[p.zone].x : 0) === ox && Math.hypot(p.x - x, p.z - z) < 1.9 + rr) && !KEEP.some(k => Math.hypot(k[0] - X, k[1] - z) < k[2] + rr);
    },
    // the bits and bobs of one place. If a spot is taken, look round for the nearest free one
    props(place) {
      for (const [k, x0, z0, ry, R, label, ...lines] of PUT[place] || []) {
        let at = null; for (let n = 0; n < 130 && !at; n++) { const a = n * 2.4, d = Math.sqrt(n) * 0.85, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; if (K.fits(x, z, R || 0.8)) at = [x, z]; }
        if (!at) { (W.noRoom ||= []).push(place + ':' + k); continue; } const [x, z] = at, L = LIVE[k], act = ACTS[k]; K.add('~' + place, L ? L.still() : makeProp(k), x, z, { ry, r: R }); if (k === 'pond') W.pondAt = at;
        const parts = L && L.parts.length ? L.parts.map(([p, geo, rot]) => { const c = Math.cos(ry), s = Math.sin(ry), h = new THREE.Group(), m = new THREE.Mesh(geo(), W.mat); h.position.set(x + p[0] * c + p[2] * s, ground(x + ox, z) + p[1], z - p[0] * s + p[2] * c); h.rotation.y = ry; m.castShadow = m.receiveShadow = true; if (rot) m.rotation.set(...rot); h.add(m); group.add(h); W.lod.push({ o: h, x: x + ox, z, d: 70 }); return m; }) : null;
        const bounce = k === 'bouncer'; if (label || bounce || act) K.thing(bounce ? 'bounce' : 'prop-' + place + '-' + k, x, z, bounce ? 'Bounce!' : act || label, { r: (R || 0.8) + 1.9, prop: 1, ry, act: act && (EAT[k] ? 'munch' : k), parts, lines: lines[0] ? lines : null });
      }
    },
    person(id, p) {
      const g = buildPerson({ ...BLUE, scarf: 0, pack: 0, cheeks: 1, ...p.look }, { col: p.col, trim: p.trim }), c = { x: p.x + ox, z: p.z, r: 0.75 }, tid = p.id || 'person-' + id;
      g.position.set(p.x, ground(p.x + ox, p.z) + (p.up || 0), p.z); g.rotation.y = g.userData.home = p.ry || 0; g.scale.setScalar(p.s || 1); g.userData.ox = ox; group.add(g); W.people[id] = g; W.colliders.push(c);
      const t = K.thing(tid, p.x, p.z, 'Talk to ' + p.name, { r: 3.2, person: id, if: p.if }); if (p.if) K.only(g, p.if, c);
      if (p.walk) { const [cx, cz, R, v] = p.walk; K.live((k, dt) => { if (g.userData.wait) { g.userData.wait = 0; return; } const a = g.userData.a = (g.userData.a || 0) + dt * v / R; const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; g.position.set(x, ground(x + ox, z), z); g.userData.home = -a; g.userData.go = 0.8; c.x = t.x = x + ox; c.z = t.z = z; }); }
      return g;
    },
    treasure(t) {
      const m = new THREE.Mesh(treasureModel(t), W.mat), x = t.x - ox; m.castShadow = true; m.scale.setScalar(1.15); const y = ground(t.x, t.z) + 0.8; m.position.set(x, y, t.z); group.add(m); W.treasures[t.id] = m;
      K.live(k => { if (m.visible) { m.rotation.y = Math.floor(k * 12) / 12 * 1.4; m.position.y = y + Math.sin(k * 2.4 + t.x) * 0.12; } });
    },
    // little animals that hop about near one spot
    critters(geo, x, z, n, R, { hop = 0.25, v = 1, s = 1 } = {}) { for (let i = 0; i < n; i++) { const m = K.mesh(geo, x, z, { s: s * (0.85 + (i % 3) * 0.12) }), q = { x: x + Math.cos(i * 2.4) * R * 0.6, z: z + Math.sin(i * 2.4) * R * 0.6, t: i * 1.3, a: i * 2 }; m.position.set(q.x, ground(q.x + ox, q.z), q.z);
      K.live((k, dt) => { const far = W.eye && Math.hypot(W.eye.x - ox - x, W.eye.z - z) > 75 + R; if (m.visible === far) m.visible = !far; if (far) return; q.t -= dt; if (q.t < 0) { q.t = 1.5 + (i * 0.7 + k) % 2.5; const a = q.a = Math.random() * 6.283, d = R * Math.random(), nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d; if (ground(nx + ox, nz) > 0.2) { q.tx = nx; q.tz = nz; } } if (q.tx === undefined) return; const dx = q.tx - q.x, dz = q.tz - q.z, l = Math.hypot(dx, dz); if (l < 0.1) { m.position.y = ground(q.x + ox, q.z); return; } const w = Math.min(l, v * 1.6 * dt); q.x += dx / l * w; q.z += dz / l * w; const f = Math.floor(k * 12) / 12; m.position.set(q.x, ground(q.x + ox, q.z) + Math.abs(Math.sin(f * 7 + i)) * hop, q.z); m.rotation.y = Math.atan2(dx, dz); }); } },
    live(f) { (group.userData.live ||= []).push(f); },
    // lots of the same thing at given spots: [x, z, size, turn]
    many(geo, list, { mat = W.small, sink = 0, shadow = true } = {}) { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s = 1, ry = 0, y], i) => { o.position.set(x, (y ?? ground(x + ox, z)) - sink, z); o.rotation.y = ry; o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); return im; },
  };
  return K;
}
const mangoTree = () => join(treeA(0x3fa84a, 0x57c45c), [[1.1, 2.0, 0.9], [-0.9, 2.1, 0.9], [0.2, 2.0, 1.25], [0.4, 2.3, -1.2], [-1.4, 2.4, 0]].map(([x, y, z]) => put(ball(0.2, 0.26, 0.2, 0xffa62b, { seg: 9 }), x, y, z)));
const machine = () => join(put(box(2.4, 1.2, 1.4, 0xf0483e, { round: 0.2 }), 0, 0, 0), put(lathe([[0.9, 0.7], [0.3, 0]], 0xffd23f, { seg: 14 }), -0.6, 1.2, 0), coil([[0.7, 1.2, 0], [0.7, 2.5, 0], [0.1, 2.5, 0]], 0.12, 0x7d8794), put(box(0.5, 0.4, 0.5, 0x7d8794), -0.05, 2.1, 0), coil([[1.1, 0.9, 0.4], [1.8, 0.9, 0.4], [1.8, 0.5, 0.4]], 0.12, 0x2fa7b5), put(torus(0.4, 0.1, 0x2f7fe0), 0, 0.65, 0.75, { rx: 1.571 }));
const bridge = () => join(Array.from({ length: 9 }, (_, i) => put(box(0.62, 0.14, 3.6, i % 2 ? 0xc98a4b : 0xb9793f, { round: 0.04, seg: 3 }), -2.8 + i * 0.7, -0.02, 0)), [-1.85, 1.85].map(z => [coil([[-3, 0.95, z], [0, 1.1, z], [3, 0.95, z]], 0.1, 0x8a5a3c, { seg: 7 }), [-3, 0, 3].map(x => coil([[x, -0.4, z], [x, 1.1, z]], 0.12, 0x8a5a3c, { seg: 7 }))]));
const perch = () => join(coil([[0, -0.2, 0], [0, 1.1, 0]], 0.12, 0x8a5a3c), coil([[-0.5, 1.1, 0], [0.5, 1.1, 0]], 0.1, 0x8a5a3c));
const TRAIN = [[55.5, 3.9, -31], [55.5, 4.1, -42], [60, 6.4, -55], [71, 11, -69], [83, 17, -81], [92, 22.4, -91], [97, 24.6, -101], [98.5, 24.6, -112]];

// ---------------------------------------------------------------- put it all together
export async function buildWorld(scene, Q, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const mat = clayMaterial({ scale: 0.36, bump: 0.5 }), landMat = clayMaterial({ scale: 0.12, bump: 0.55, rough: 0.72 }), small = clayMaterial({ scale: 0.6, bump: 0.35 });
  const main = new THREE.Group(); scene.add(main);
  const W = { colliders: [], things: [], cond: [], lod: [], zones: {}, people: {}, treasures: {}, mat, small, landMat, main, TRAIN }, { colliders, things } = W;
  const K = kit(W, main), { add, thing, mesh, only, live } = K;
  const f = mainField(), { nx: NX, nz: NZ, H } = f; progress(0.15); await wait();

  // land, in tiles so what's off screen isn't drawn
  const { cols, nor } = paintMain(false); progress(0.4); await wait();
  W.landColors = cols; W.NX = NX; W.NZ = NZ; W.heights = H;
  const land = W.land = new THREE.Group(), TX = 11, TZ = 7; main.add(land);
  for (let b = 0; b < TZ; b++) for (let a = 0; a < TX; a++) { const m = fieldMesh(f, Math.round(a * (NX - 1) / TX), Math.round((a + 1) * (NX - 1) / TX), Math.round(b * (NZ - 1) / TZ), Math.round((b + 1) * (NZ - 1) / TZ), cols, nor, landMat, -3); if (m) land.add(m); }
  progress(0.55); await wait();

  // sea
  const seaOff = { value: new THREE.Vector3() };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 1500).rotateX(-Math.PI / 2), clayMaterial({ color: 0x25a5d8, vertexColors: false, scale: 0.07, bump: 1.1, rough: 0.32, boil: seaOff }));
  sea.position.y = -0.05; sea.receiveShadow = true; main.add(sea);
  live(t => { const k = Math.floor(t * 6) / 6; seaOff.value.set(k * 0.02, 0, k * 0.013); });

  // --- Kettle Town
  add('town', kettle(), 0, 0, { r: 4 }); thing('kettle', 0, 0, 'Look at the kettle', { r: 6.2 });
  const homes = [[-16, -13, 0.85, 0xffe2b0, 0xf0583e, 0x2f7fe0], [-20, 6, 1.75, 0xbfe8f0, 0x2f9fd0, 0xf0483e], [15, 15, -2.4, 0xffd0dc, 0xe85a98, 0x2fa7b5], [-12, 19, 2.6, 0xfff0a8, 0x37a86a, 0xf0583e], [21, 6, -1.7, 0xd8f0b8, 0xff9a2b, 0x8a4bc0], [2, -21, 0.05, 0xffdcc0, 0x3f7fd0, 0xffb52b]];
  homes.forEach(([x, z, ry, a, b, c], i) => { add('town', house(a, b, c), x, z, { ry, r: 3.1 }); for (const s of [-1, 1]) { const u = s * 2.1, v = 2.5, px = x + u * Math.cos(ry) + v * Math.sin(ry), pz = z - u * Math.sin(ry) + v * Math.cos(ry); add('town', M.pot([0xe0784a, 0x2fa7b5, 0xd9944f][i % 3], [0xff6fa8, 0xffd23f, 0xf0483e, 0xa77bf0][(i + (s > 0 ? 1 : 0)) % 4]), px, pz, { s: 1.2 }); } });
  add('town', museum(), -30, -14, { ry: 1.05 }); K.wall(-29, -14, 4.8); thing('museum', -25.6, -11.6, 'Go in the museum', { r: 4 });
  add('town', well(), 10, -13, { r: 1.7 }); thing('well', 10, -13, 'Look in the well', { r: 3.8 });
  add('town', clayTable(), -8, 9.5, { ry: 0.6, r: 1.5 }); thing('table', -8, 9.5, 'Clay table', { r: 3.4 });
  add('town', barn(), BARN.x + 8, BARN.z - 5, { ry: -0.75 }); for (const [a, b] of [[-3.3, -2], [-3.3, 0], [-3.3, 2], [3.3, -2], [3.3, 0], [3.3, 2], [0, -3], [-1.7, -2.6], [1.7, -3]]) { const c = Math.cos(-0.75), s = Math.sin(-0.75); K.wall(BARN.x + 8 + a * c + b * s, BARN.z - 5 - a * s + b * c, 1); }
  add('town', windmill(), 33, 17, { ry: -1.1, r: 2.4 });
  { const s = mesh(sails(), 33 + Math.sin(-1.1) * 1.9, 17 + Math.cos(-1.1) * 1.9, { y: ground(33, 17) + 4.4, ry: -1.1 }); live(t => { s.rotation.z = Math.floor(t * 12) / 12 * 0.5; }); }
  for (const [x, z, ry] of [[16, -23, 0.1], [18.7, -23.4, 0.1], [-25, 14, 1.2], [-24, 16.7, 1.2], [9, 22, -0.4], [11.6, 23, -0.4], [14, -25, 1.5], [13.8, -27.7, 1.6], [21.2, -25, 1.5]]) add('town', fence(), x, z, { ry, r: 0.9 });
  add('town', sign(), 4.5, 15, { ry: 0.1, r: 0.4 }); thing('sign-town', 4.5, 15, 'Read the sign');
  add('town', M.stall(0xf0483e, [0xd9944f, 0xe8b06a, 0xd9944f, 0xc98040, 0xe8b06a, 0xd9944f, 0xe8b06a, 0xc98040]), 8.8, 9.6, { ry: -2.4, r: 1.6 });
  add('town', M.stall(0x2fbf71, [0xf0483e, 0xffd23f, 0x9bd136, 0xff8f2b, 0xa45be0, 0xf0483e, 0xffd23f, 0x9bd136, 0xff8f2b]), -12.2, -6.6, { ry: 1.1, r: 1.6 });
  const lamps = [[-4.6, 12.8], [-13.4, 3.4], [13, 4.2], [5.4, -12.4], [-12, -10.4], [4.2, 26]]; for (const [x, z] of lamps) add('town', M.lamp(), x, z, { r: 0.35 });
  const G2 = (x, z) => ground(x, z) + 2.95, str = (a, b) => add('town', M.bunting(a[0], G2(...a), a[1], b[0], G2(...b), b[1]), 0, 0, { y: 0 }); str(lamps[0], lamps[1]); str(lamps[1], lamps[4]); str(lamps[2], lamps[3]);
  // the two hand stones: pals.js watches for two explorers standing on them
  W.pads = [[-32, -28], [-26, -28]]; for (const [x, z] of W.pads) add('town', join(lathe([[1.3, -0.3], [1.35, 0.06], [1.15, 0.14], [0.1, 0.15]], 0x8d86b8, { seg: 20, lump: 0.04 }), put(ball(0.34, 0.05, 0.4, 0xffd23f, { seg: 12 }), 0, 0.14, 0), [-0.3, -0.1, 0.1, 0.3].map(a => put(ball(0.085, 0.05, 0.26, 0xffd23f, { seg: 8 }), a * 1.05, 0.14, 0.52 - Math.abs(a) * 0.35)), put(ball(0.24, 0.05, 0.09, 0xffd23f, { seg: 8 }), 0.42, 0.14, 0.02, { ry: 0.6 })), x, z);
  add('town', join([-1, 1].map(s => put(box(0.8, 3.4, 0.8, 0x9a93c4, { round: 0.2, lump: 0.1 }), s * 1.3, -0.2, 0, { rz: s * 0.05 })), put(box(4, 0.8, 1, 0x8d86b8, { round: 0.22, lump: 0.1, seg: 5 }), 0, 3, 0), put(ball(0.42, 0.42, 0.14, 0xffd23f, { seg: 14 }), 0, 3.4, 0.48)), -29, -31.5, { r: 1.7 }); thing('stones', -29, -31, 'Read the old stone', { r: 3.2, lines: ['"**Two** hands to wake us. One is no good at all."', 'There are two round stones on the ground. You can only stand on **one** at a time.'] });
  for (const [x, z, ry] of [[0.4, -8, 0], [-8.8, 2.6, 1.4], [-3, 26, 1.4]]) { add('town', M.bench(), x, z, { ry, r: 0.9 }); thing('rest', x, z, 'Sit down', { r: 2.6, prop: 1, ry, act: 'bench' }); }
  for (const [x, z] of [[12.8, -14.6], [13.6, -13.8], [30.5, 13], [43.8, 17], [6.6, 11.9]]) add('town', M.barrel(), x, z, { r: 0.6 });
  for (const [x, z, ry] of [[-14.4, -4.6, 0.3], [-14.9, -5.7, 1], [27, -26, 0.5], [38, 17.5, 0.2]]) add('town', M.crate(), x, z, { ry, r: 0.6 });
  K.critters(M.sheepBody(), 17.6, -28.5, 3, 4, { hop: 0.12, v: 0.6 }); K.critters(M.sheepBody(), 30, 34, 3, 6, { hop: 0.12, v: 0.6 });
  add('town', bridge(), -41, -1, { ry: 0.25 }); add('town', sign(), -36.5, 3.4, { ry: 0.6, r: 0.4 }); thing('sign-river', -36.5, 3.4, 'Read the sign');
  // Fitz's garage, and the glider
  add('town', M.garage(), 43, 14, { ry: Math.PI }); for (const x of [41, 43, 45]) K.wall(x, 14.2, 2.4); add('town', M.pump(), 48, 9.6, { ry: Math.PI, r: 0.9 }); thing('pump-town', 48, 9.6, 'Use the pump', { r: 3.2 });
  add('town', sign(0xffd23f), 38, 25.5, { ry: 0.5, r: 0.4 }); W.glider = mesh(M.gliderBody(), 36.5, 23.5, { ry: 0.4, dy: -0.6 }); K.wall(36.5, 23.5, 1); only(W.glider, F => !F.glider_ok); thing('glider', 36.5, 23.8, 'Look at the glider', { r: 3.8 });

  // --- Bubble Bog
  const vents = W.vents = [];
  W.vent = (k, group, id, x, z, c, ox = 0) => { k.add(id, ventModel(c), x, z, { r: 1.2 }); const t = k.thing(id, x, z, 'Try the bubbles', { r: 3.6 }); puffer(group, x, t.y + 0.6, z, c, 5, id.split('-')[1]); vents.push(t); };
  const r = rng(42), poolG = [];
  const puffs = [], bub = ball(0.3, 0.3, 0.3, 0xffffff, { seg: 10 });
  const puffer = W.puffer = (group, x, y, z, c, n, kind, s = 1) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, transparent: true, opacity: 0.9 }); for (let i = 0; i < n; i++) { const p = new THREE.Mesh(bub, m), q = { p, x, y, z, o: i / n, kind, s }; group.add(p); (group.userData.live ||= []).push(t => puffStep(q, t)); } };
  function puffStep(f, t) { const k = Math.floor(t * 12) / 12;
    const u = (k * (f.kind === 'steam' ? 0.22 : 0.35) + f.o) % 1, w = Math.sin(k * 3 + f.o * 20) * 0.3;
    if (f.kind === 'green') { const a = f.o * 40; f.p.position.set(f.x + Math.cos(a) * u * 1.6, f.y + Math.sin(Math.min(1, u * 1.2) * Math.PI) * 0.7 - u * 0.5, f.z + Math.sin(a) * u * 1.6); f.p.scale.setScalar(f.s * (1 - u * 0.4)); }       // plop over the side and sink
    else if (f.kind === 'purple') { f.p.position.set(f.x + w * u, f.y + Math.min(u, 0.6) * 2.6, f.z + f.o - 0.5); f.p.scale.setScalar(u < 0.6 ? 0.4 + u * 1.7 : u < 0.68 ? 1.9 : 0.001); } // grow, then pop
    else { f.p.position.set(f.x + w + u * (f.kind === 'steam' ? 1 : 0), f.y + u * (f.kind === 'steam' ? 3.4 : 8), f.z + Math.cos(k * 2 + f.o * 9) * 0.3); f.p.scale.setScalar(f.s * Math.min(1, u * 5) * (1 - u * u * 0.9)); }
  }
  const vent = (id, x, z, c) => W.vent(K, main, id, x, z, c);
  vent('vent-green', -13, 92, 0x4ccf5a); vent('vent-purple', 3, 108, 0xa45be0); vent('vent-gold', 16, 98, 0xffc928);
  add('bog', sign(0xa9a06a), -2, 79, { ry: -0.1, r: 0.4 }); thing('sign-bog', -2, 79, 'Read the old sign');
  for (const [x, z, s] of [[-8, 101, 4.4], [9, 91, 3.4], [-19, 100, 3.6], [20, 107, 4.2], [-3, 118, 4.6], [-27, 88, 3], [30, 94, 3.2], [8, 116, 2.6]]) poolG.push(put(ball(s, 0.22, s * 0.8, 0x3f9a8a, { seg: 20, lump: 0.05 }), x, ground(x, z) + 0.02, z));
  poolG.push(put(ball(6, 0.3, 4.6, 0x2fb4c8, { seg: 24, lump: 0.05 }), OASIS.x - 4, ground(OASIS.x - 4, OASIS.z - 6) + 0.02, OASIS.z - 6));
  W.wetMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16 }); mesh(join(poolG), 0, 0, { y: 0, mat: W.wetMat, shadow: false });
  add('bog', M.hut(0xb9a06a, 0x8a9a3c, 1), -15, 79, { ry: 0.7, r: 1.9 }); add('bog', M.hut(0xa99a7a, 0x7a6a9a, 1), 14, 80, { ry: -0.6, r: 1.9 }); add('bog', M.hut(0xc9a878, 0x5f9a6a, 1), 27, 115, { ry: -2.2, r: 1.9 });
  add('bog', M.lamp(), -4.5, 81.5, { r: 0.35 }); for (const [x, z] of [[-17.5, 82], [16.5, 82.5]]) add('bog', M.barrel(0x7d8a4a), x, z, { r: 0.6 });
  add('bog', join(put(ball(2.6, 1.7, 2.3, 0x8d7a4a, { seg: 18, lump: 0.2 }), 0, 0.2, 0), put(ball(0.75, 0.8, 0.5, 0x2a2030, { seg: 14 }), 0, 0.8, 2.05), put(torus(0.8, 0.14, 0x6f9a3c), 0, 0.8, 2.15, { rx: 1.571 })), 33, 85, { ry: -1.2, r: 2.3 }); thing('ball-bog', 30.6, 86, 'Look in the tunnel', { r: 3 });
  K.critters(M.frogBody(), 5, 98, 5, 11, { hop: 0.6, v: 1.6 }); K.critters(M.frogBody(), -18, 92, 3, 7, { hop: 0.6, v: 1.6 });

  // --- Deep Wood
  add('wood', cave(), -112, -34, { ry: 0.5, r: 5 });
  add('wood', sign(), -72, 0, { ry: 0.9, r: 0.4 }); thing('sign-wood', -72, 0, 'Read the sign');
  add('wood', M.treehouse(), -83, -19, { ry: 0.6, r: 1.5 }); { const c = Math.cos(0.6), s = Math.sin(0.6); thing('treehouse', -83 + 1.4 * c + 3.6 * s, -19 - 1.4 * s + 3.6 * c, 'Climb the treehouse', { r: 2.8, ry: 0.6, act: 'tower', climb: [[0, 0, 0], [0, 4.6, -1.1], [-0.5, 4.62, -1.75]], say: 'You can see right over the **trees**! Drag to look about.', jump: 'Jump down!', leap: [-76, -10, 3, 1.3] }); } for (const [x, z, ry] of [[-90, 20, 0.6], [-116, 2, 2], [-78, -34, 1.2]]) add('wood', M.log(), x, z, { ry, r: 1.1 });
  add('wood', treeA(0x3fa04a, 0x57b84c), -68, 33, { s: 1.75, r: 0.9 }); add('wood', M.nest(), -66.3, 34.6, { dy: 4.7, s: 1.3 }); add('wood', coil([[0, 0, 0], [1.8, 0.4, 1.6]], 0.16, 0x9a6238), -68, 33, { dy: 4.3 }); thing('tall-wood', -66, 35, F => (F.tall ? 'Stretch up tall' : 'Look up at the nest'), { r: 3.2 });
  { const c = W.cart = new THREE.Group(), w = new THREE.Mesh(M.cartWheel(), mat); c.add(new THREE.Mesh(M.cartBody(), mat), w); c.children.forEach(m => { m.castShadow = true; }); c.position.set(-107.5, ground(-107.5, -24), -24); c.rotation.y = 0.5; main.add(c); only(w, F => F.cart_ok); K.wall(-107.5, -24, 1.2); thing('cart', -107.5, -24, F => (F.cart_ok ? 'Get in the mine cart' : 'Look at the mine cart'), { r: 3.8 }); }

  // --- Wreck Coast and Lookout Rock
  add('coast', wreck(), 112, -6, { ry: 0.6, r: 3.6 }); thing('wreck', 111, -5, 'Look at the wreck', { r: 6 });
  thing('flat-coast', 107.6, -9.4, F => (F.flat ? 'Go flat and slide under' : 'Look at the gap'), { r: 2.2 });
  add('coast', sign(), 90, 15, { ry: -0.9, r: 0.4 }); thing('sign-coast', 90, 15, 'Read the sign');
  add('coast', M.lighthouse(), 96, 66, { r: 2.3 }); thing('lighthouse', 96, 68.4, 'Go up the lighthouse', { r: 2.8, ry: 0, act: 'tower', inside: 1, climb: [[0, 0, 0.2], [0, 8, -0.8], [0.3, 8, -0.75]], say: 'What a **view**! Drag to look about.', jump: 'Jump in the sea!', leap: [122, 62, 7, 2.1] }); for (const [x, z, c, ry] of [[100, 44, 0xf0483e, 0.3], [105, 50, 0x2f7fe0, 1.2], [99, 34, 0xffb52b, 2]]) add('coast', M.parasol(c), x, z, { ry, r: 0.5 });
  add('coast', M.barrel(), 104, 33, { r: 0.6 }); add('coast', M.crate(), 104.4, 26.6, { r: 0.6 }); K.critters(M.crabBody(), 105, 42, 5, 7, { hop: 0.05, v: 1.4 }); K.critters(M.crabBody(), 103, 4, 3, 5, { hop: 0.05, v: 1.4 });
  thing('chain', 97, 52, 'Pick up the chain', { r: 2.4, if: F => !F.chain }); only(mesh(join([0, 1, 2, 3, 4].map(i => put(torus(0.2, 0.06, 0x9aa4b4), i * 0.3 - 0.6, 0.12, Math.sin(i * 1.4) * 0.12, { rx: i % 2 ? 1.2 : 0.2 }))), 97, 52, { s: 1.3 }), F => !F.chain);
  thing('rope', 105.5, 0.8, 'Pick up the rope', { r: 2.4, if: F => !F.rope }); only(mesh(join([0, 1, 2, 3].map(i => put(torus(0.55 - (i % 2) * 0.08, 0.13, 0xe0b878), 0, 0.12 + i * 0.2, 0))), 105.5, 0.8), F => !F.rope);
  vent('vent-gold-rock', 155, -19, 0xffc928); add('rock', flagpole(0xffd23f), 166, -17, { r: 0.4 }); add('rock', sign(), 159, -7, { ry: 0.4, r: 0.4 }); thing('note-rock', 159, -7, 'Read the note');
  thing('hat', 153, -11, 'Pick up the hat', { r: 2.4, if: F => !F.hat && !F.petrol }); only(mesh(lathe([[0.62, 0], [0.66, 0.05], [0.4, 0.09], [0.36, 0.34], [0.2, 0.44]], 0x4ea04a, { seg: 16 }), 153, -11, { dy: 0.05, s: 1.2 }), F => !F.hat && !F.petrol);

  // --- Snowy Peaks. Three places to dig. Only one has two holes AND the broken tree.
  add('peaks', flagpole(0xf0483e), 13, -124, { r: 0.4 });
  add('peaks', tent(), 3, -134, { ry: 0.7, r: 2.2 }); thing('note-camp', 5, -130.5, 'Read the note on the tent', { r: 3.4 });
  add('peaks', holed(1), -10, -140, { ry: 0.6, r: 1 }); add('peaks', deadTree(), -14, -136, { r: 0.6 }); add('peaks', mound(0xe6eef8), -9, -135.5, { r: 0.5 });
  add('peaks', holed(2), 34, -136, { ry: -0.5, r: 1 }); add('peaks', treeB(0x3f9a7a, 0x4fae8a), 39, -133, { r: 0.8 }); add('peaks', mound(0xe6eef8), 33, -131, { r: 0.5 });
  add('peaks', holed(2), 18, -162, { ry: 0.1, r: 1 }); add('peaks', deadTree(), 23, -160, { ry: 2, r: 0.6 }); add('peaks', mound(0xe6eef8), 17, -157, { r: 0.5 });
  const dig = F => !F.page1; thing('dig-a', -9, -135.5, 'Dig here', { r: 2.8, if: dig }); thing('dig-b', 33, -131, 'Dig here', { r: 2.8, if: dig }); thing('dig-c', 17, -157, 'Dig here', { r: 2.8, if: dig });
  vent('vent-gold-peaks', 27, -147, 0xffc928);
  add('peaks', M.snowman(), 22, -128, { ry: -0.4, r: 1 }); add('peaks', M.igloo(), -7, -121, { ry: 0.8, r: 2.6 }); K.critters(M.penguinBody(), 24, -138, 6, 7, { hop: 0.16, v: 0.8 });
  for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283 + r() * 0.2, R = 40 + r() * 4, x = PEAKS.x + Math.cos(a) * R, z = PEAKS.z + Math.sin(a) * R, h = 5 + r() * 9; if (Math.sin(a) > 0.72) continue; add('peaks', join(cone(3.2 + r() * 1.5, h, 0xa58a80, { seg: 12, lump: 0.5 }), put(cone(1.9, h * 0.55, 0xffffff, { seg: 11, lump: 0.2 }), 0, h * 0.5, 0)), x, z, { dy: -1, r: 2.6 }); } // crags round the rim
  progress(0.65); await wait();

  // --- the station, the railway and Star Hill
  add('rail', M.station(), 50, -34, { ry: Math.PI / 2 }); for (const z of [-38, -36, -34, -32, -30]) K.wall(50, z, 1.6);
  add('rail', M.rails(TRAIN), 0, 0, { y: 0 }); add('rail', M.trestles(TRAIN, ground), 0, 0, { y: 0 });
  { const x = 65.5, z = -62.5, ry = Math.atan2(11, -14); add('rail', ball(9, 11, 6, 0xa9998a, { seg: 22, lump: 0.8 }), x, z, { ry, r: 6.5 }); add('rail', ball(6.5, 2, 4.4, 0x6cc94c, { seg: 18, lump: 0.4 }), x, z, { ry, dy: 10 }); for (const s of [-1, 1]) add('rail', M.tunnel(), x + Math.sin(ry) * s * 5.6, z + Math.cos(ry) * s * 5.6, { ry: ry + (s > 0 ? 0 : Math.PI), y: 7.6 + s * 2 }); }
  W.train = mesh(M.trainBody(), 0, 0); thing('train', 57.5, -33, F => (F.train_ok ? 'All aboard!' : 'Look at the train'), { r: 3.6 }); thing('train-back', 98.5, -110, 'Take the train', { r: 4 }); K.wall(98.5, -112, 1.6);
  add('star', M.observatory(), 112, -125, { ry: -0.4, r: 3.8 }); thing('scope', 110, -120.4, 'Look through the telescope', { r: 2.6 });
  add('star', M.pad(), 91, -127); W.rocket = mesh(M.rocketBody(), 91, -127, { dy: 0.35 }); K.wall(91, -127, 2.4); thing('rocket', 91, -127, F => (F.rocket_ok ? 'Get in the rocket' : 'Look at the rocket'), { r: 5 });
  for (const [x, z] of [[101, -107], [106, -112], [97, -121]]) add('star', M.lamp(), x, z, { r: 0.35 }); add('star', M.bench(), 114, -112, { ry: -2.4, r: 0.9 }); thing('rest', 114, -112, 'Sit down', { r: 2.6, prop: 1, ry: -2.4, act: 'bench' });

  // --- the Dry Sands
  add('sands', M.marketTent(), -221, 31, { ry: 2.4, r: 2.9 }); add('sands', M.pot(0xe0784a, 0x4db348), -216.5, 33); add('sands', M.crate(0xd98a5a), -224.6, 34, { r: 0.6 }); add('sands', M.barrel(), -225.6, 31.4, { r: 0.6 });
  add('sands', M.pump(), -212, 14, { ry: 0.4, r: 0.9 }); thing('pump-sands', -212, 14, 'Use the pump', { r: 3.2 });
  for (const [x, z, s] of [[-195, 45, 1.3], [-198, 48, 1], [-192.5, 48, 1.1], [-196.6, 51, 1.4], [-191, 44, 0.8]]) add('sands', M.cactus(s), x, z, { ry: x, r: 0.6 }); thing('look-cactus', -196, 44, 'Search the cactus patch', { r: 4 });
  add('sands', M.face(), -238, 62, { ry: 2.7, r: 2.8 }); thing('look-face', -237, 59, 'Search by the big face', { r: 4.5 });
  add('sands', M.bones(), -206, -38, { ry: 0.5 }); for (const [x, z] of [[-208.4, -41], [-203.6, -41], [-205, -31], [-200, -33.5]]) K.wall(x, z, 0.6); thing('look-bones', -204, -34, 'Search under the bones', { r: 4.5 });
  only(mesh(M.camel(), -203, -33.4, { ry: 2 }), F => !F.camel); only(mesh(M.camel(), -211, 31, { ry: 2.6 }), F => F.camel);
  add('sands', M.post(), -258.5, 8, { ry: 0, r: 0.5 }); add('sands', M.post(), -279.5, 8, { ry: Math.PI, r: 0.5 }); W.zipY = [ground(-258.5, 8) + 4.4, ground(-279.5, 8) + 4.4];
  only(mesh(coil([[-258.5, W.zipY[0], 8], [-269, Math.min(...W.zipY) - 0.5, 8], [-279.5, W.zipY[1], 8]], 0.06, 0xe0b878, { seg: 6 }), 0, 0, { y: 0 }), F => F.zip_ok);
  thing('zip-east', -257.6, 8, F => (F.zip_ok ? 'Ride the zip wire' : 'Look at the tall post'), { r: 3 }); thing('zip-west', -280.4, 8, F => (F.zip_ok ? 'Ride the zip wire' : 'Look at the tall post'), { r: 3 });
  add('sands', M.temple(), TEMPLE.x, TEMPLE.z, { ry: Math.PI / 2 }); for (const z of [2, 5, 8, 11, 14]) for (const x of [-298.6, -304]) K.wall(x, z, 2.7);
  add('sands', sign(0xe9b878), -289.4, 13.5, { ry: 1.3, r: 0.4 }); thing('sign-temple', -289.4, 13.5, 'Read the stone', { r: 3.2 }); thing('door-bear', -295, 12, 'The bear door', { r: 2.7 }); thing('door-river', -295, 8, 'The river door', { r: 2.7 }); thing('door-baby', -295, 4, 'The baby door', { r: 2.7 });
  for (const [x, z] of [[-287, 1], [-287, 16.5]]) add('sands', M.column(0xe9b878, 4, 1), x, z, { r: 0.9 });
  progress(0.75); await wait();

  // --- the hidden isles
  add('mango', M.hut(0xffd8a0, 0x2fa7b5), 237, 81, { ry: -2.6, r: 1.9 }); add('mango', M.barrel(0x3fb8a0), 233.6, 79.6, { r: 0.6 }); add('mango', M.barrel(0x3fb8a0), 228.8, 69, { r: 0.6 });
  for (const [x, z] of [[243, 66], [249, 72], [240, 60], [247, 80], [229, 86]]) add('mango', mangoTree(), x, z, { ry: x, r: 0.7 }); thing('mango', 243, 66, 'Pick a mango', { r: 3 });
  let sx = 222; while (ground(sx, 70) > 0.5) sx -= 0.5; add('mango', M.jetty(5), sx + 2, 70, { ry: -Math.PI / 2, y: -0.1 }); W.subAt = [sx - 2.6, 73.4]; W.sub = mesh(M.subBody(), sx - 2.6, 73.4, { y: 0.1, ry: -Math.PI / 2 }); live(t => { W.sub.position.y = 0.15 + Math.sin(t * 1.3) * 0.12; }); thing('sub', sx - 0.4, 71.6, F => (F.sub_ok ? 'Get in the submarine' : 'Look at the submarine'), { r: 5 });
  add('parrot', sign(), 289, 13, { ry: 0.1, r: 0.4 }); thing('sign-parrots', 289, 13, 'Read the sign', { r: 2.8 }); for (const x of [285.4, 289, 292.6]) add('parrot', perch(), x, 7.6, { dy: 0 });
  add('parrot', M.palm(), 299.5, 17, { r: 0.7, s: 1.3 }); thing('dig-palm', 298.5, 18.6, 'Dig by the palm', { r: 2.7 }); add('parrot', ball(2.2, 2.4, 2, 0x9a9aa8, { seg: 16, lump: 0.3 }), 281, 20, { r: 2.1 }); thing('dig-rock', 283.4, 21.4, 'Dig by the rock', { r: 2.7 });
  add('parrot', join([0, 1, 2, 3, 4, 5, 6].map(i => put(ball(0.32, 0.16, 0.26, [0xff9fc0, 0xffe2c0, 0xa77bf0][i % 3], { seg: 9 }), Math.cos(i * 0.9) * 1.3, 0.1, Math.sin(i * 0.9) * 1.3, { ry: i }))), 292, 26); thing('dig-shells', 292, 26, 'Dig by the shells', { r: 2.7 });
  add('nut', machine(), 291.5, 136, { ry: 0.9, r: 1.6 }); add('nut', M.hut(0xe8c890, 0x5fae4a), 303, 138, { ry: -2.8, r: 1.9 }); for (const [x, z] of [[293.4, 131], [294, 138.4], [299, 134.6]]) add('nut', put(ball(0.32, 0.32, 0.32, 0x8a5a34, { seg: 10 }), 0, 0.28, 0), x, z);
  add('far', flagpole(0xf0483e), 257, -122, { r: 0.4 }); add('far', sign(), 254, -117, { ry: 0.2, r: 0.4 }); thing('note-far', 254, -117, 'Read the note', { r: 3 });
  thing('whale-shore', 113.5, 47, 'Splash the water', { r: 4.5, if: F => !F.whale_ok });

  // --- big feathers, for the glider
  W.feathers = []; const FG = () => join(coil([[0, -0.5, 0], [0, 0.6, 0.06]], 0.035, 0xfff6e0, { seg: 6 }), put(ball(0.2, 0.46, 0.05, 0xff8f2b, { seg: 12 }), 0, 0.2, 0.02), put(ball(0.13, 0.26, 0.055, 0xffd23f, { seg: 10 }), 0, 0.02, 0.025));
  [[-52, -26], [38, 56], [88, -34], [-13, -150], [-204, 27]].forEach(([x, z], i) => { const m = mesh(FG(), x, z, { dy: 0.8, s: 1.2 }), y = m.position.y; only(m, F => !F['feather' + (i + 1)]); live(k => { m.rotation.y = Math.floor(k * 12) / 12 * 1.2; m.position.y = y + Math.sin(k * 2 + i) * 0.14; }); W.feathers.push({ x, z, n: i + 1 }); });
  for (const p of ['town', 'bog', 'wood', 'coast', 'rock', 'peaks', 'star', 'sands', 'mango', 'parrot', 'nut', 'far']) K.props(p);
  { const b = M.toadstool && makeProp('buoy'); for (const [x, z] of [[134, 20], [142, 52], [178, 60], [208, 40], [262, 100]]) { const m = mesh(b, x, z, { y: 0, shadow: false }); (main.userData.glows ||= []).push([x, 1.9, z]); live(t => { m.position.y = Math.sin(t * 1.1 + x) * 0.18; m.rotation.z = Math.sin(t * 0.8 + z) * 0.12; }); } }
  K.flush();

  // lots of small things, drawn together
  const spots = [];
  const free = (x, z, rr) => pathDist(x, z) > 2.6 + rr && !colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + rr) && !things.some(t => Math.hypot(t.x - x, t.z - z) < 3.6 + rr) && !TREASURES.some(t => Math.hypot(t.x - x, t.z - z) < 1.5 + rr) && Math.hypot(x - BARN.x, z - BARN.z) > 11 && !W.feathers.some(t => Math.hypot(t.x - x, t.z - z) < 2 + rr) && (rr < 0.6 || !(Math.abs(x - 55.5) < 4 && z < -20 && z > -58)) && dist(x, z, { x: 48, z: 6 }) > 7 && dist(x, z, { x: -101, z: 21 }) > 4 + rr && !(x > -14 && x < 22 && z < -92 && z > -112);
  const M4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  function scatter(geo, n, area, ok, { s0 = 0.8, s1 = 1.3, rr = 1, solid = 0, shadow = true, sink = 0 } = {}) {
    const list = [];
    for (let tries = 0; list.length < n && tries < n * 14; tries++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * area.r, x = area.x + Math.cos(a) * d, z = area.z + Math.sin(a) * d, h = ground(x, z);
      if (h < 0.7 || slope(x, z) > 0.9 || !ok(x, z, h) || !free(x, z, rr)) continue;
      if (rr > 0.5 && spots.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + rr)) continue;
      const s = lerp(s0, s1, r()); if (rr > 0.5) spots.push([x, z, rr]);
      if (solid) colliders.push({ x, z, r: solid * s });
      list.push(M4.compose(new THREE.Vector3(x, h - sink, z), q4.setFromAxisAngle(up, r() * 6.283), new THREE.Vector3(s, s * (0.9 + r() * 0.25), s)).clone());
    }
    const cells = {}; for (const m of list) { const k = Math.floor((m.elements[12] + 360) / 80) + ',' + Math.floor((m.elements[14] + 220) / 80); (cells[k] ||= []).push(m); } // by square, so off-screen ones are skipped
    for (const k in cells) { const im = new THREE.InstancedMesh(geo, small, cells[k].length); cells[k].forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); main.add(im); if (rr < 1.8) { const b = im.boundingSphere; W.lod.push({ o: im, x: b.center.x, z: b.center.z, d: b.radius + (rr < 0.45 ? 34 : rr < 0.8 ? 48 : 85) }); } }
  }
  const all = { x: -5, z: -10, r: 165 }, D = Q.scatter, home = x => x > -150 && x < 200;
  const notBog = (x, z, h) => h < 14 && home(x) && !inSands(x, z) && dist(x, z, BOG) > 40, inTown = (x, z) => dist(x, z, TOWN) < 27;
  scatter(treeA(0x4db348, 0x6cc94c), 48 * D, { ...WOOD, r: 60 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z), { rr: 2.1, solid: 0.5 });
  scatter(treeB(0x2f9a5a, 0x49b45c), 46 * D, { ...WOOD, r: 58 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z), { rr: 1.9, solid: 0.5, s1: 1.5 });
  scatter(treeA(0xff8fb8, 0xffb0cc), 14 * D, { x: 30, z: 5, r: 62 }, (x, z, h) => notBog(x, z, h) && !inTown(x, z) && h > 2.2, { rr: 2.4, solid: 0.5 });
  scatter(treeA(0x7ccf45, 0x9adb52), 44 * D, all, (x, z, h) => notBog(x, z, h) && !inTown(x, z) && h > 2.2, { rr: 2.4, solid: 0.5 });
  scatter(treeB(0x3f9a7a, 0xffffff), 16 * D, { ...PEAKS, r: 38 }, (x, z, h) => h > 30, { rr: 2, solid: 0.5 });
  scatter(treeB(0x4f6ab8, 0x7a8fe0), 9 * D, { ...STAR, r: 24 }, (x, z, h) => h > 20, { rr: 2, solid: 0.5 });
  const PL = M.palm(); scatter(PL, 12 * D, { ...OASIS, r: 22 }, () => true, { rr: 1.8, solid: 0.5 }); for (const i of ISLES) scatter(PL, (i.id === 'nut' ? 16 : i.id === 'far' ? 3 : 8) * D, i, (x, z, h) => h > 0.9, { rr: 1.8, solid: 0.5 });
  progress(0.85); await wait();
  scatter(M.cactus(1), 26 * D, { ...SANDS, r: 76 }, (x, z) => inSands(x, z) && dist(x, z, OASIS) > 24 && Math.abs(x - canyonX(z)) > 12, { rr: 1.2, solid: 0.5, s0: 0.6 });
  scatter(rock(0xd98a5a), 30 * D, { ...SANDS, r: 78 }, (x, z) => inSands(x, z) && Math.abs(x - canyonX(z)) > 9, { rr: 0.9, solid: 0.7, sink: -0.1, s0: 0.5, s1: 1.9 });
  scatter(bush(0x5fbf45), 70 * D, all, notBog, { rr: 0.9, sink: -0.25, s0: 0.6 }); for (const i of [...ISLES, { ...OASIS, r: 20 }]) scatter(bush(0x4fc05a), 7 * D, i, (x, z, h) => h > 1.2, { rr: 0.9, sink: -0.25, s0: 0.6 });
  scatter(rock(0xb9a99a), 50 * D, all, (x, z, h) => h < 14 && home(x) && !inSands(x, z) && dist(x, z, TOWN) > 20, { rr: 0.9, solid: 0.7, sink: -0.1, s0: 0.5, s1: 1.5 });
  scatter(reed(), 90 * D, { ...BOG, r: 40 }, (x, z, h) => h < 2.4, { rr: 0.4, shadow: false });
  scatter(M.toadstool(0xa45be0), 24 * D, { ...BOG, r: 38 }, () => true, { rr: 0.5, s0: 0.7, s1: 2 }); scatter(M.toadstool(0xf0483e), 44 * D, { ...WOOD, r: 50 }, (x, z, h) => notBog(x, z, h), { rr: 0.5, s0: 0.6, s1: 1.5 });
  for (const [c, d] of [[0xff6fa8, 0xffe58a], [0xfff6e0, 0xffb52b], [0xffd23f, 0xff7a3c], [0xa77bf0, 0xffe58a]]) { const g = flower(c, d); scatter(g, 60 * D, { x: -5, z: 0, r: 95 }, (x, z, h) => notBog(x, z, h) && h > 2, { rr: 0.2, shadow: false, s0: 0.9, s1: 1.6 }); for (const i of ISLES) scatter(g, 8 * D, i, (x, z, h) => h > 1.4, { rr: 0.2, shadow: false, s0: 0.9, s1: 1.6 }); scatter(g, 8 * D, { ...STAR, r: 22 }, (x, z, h) => h > 20, { rr: 0.2, shadow: false, s0: 0.9, s1: 1.6 }); }

  // sky: clouds, and the islands you can reach one day
  const skyMat = W.skyMat = clayMaterial({ scale: 0.1, bump: 0.3, rough: 0.9, emissive: 0x8fb8d8, emissiveIntensity: 0.28 });
  const cg = W.cloudGeo = cloud(), clouds = [];
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(cg, skyMat); m.position.set(r() * 720 - 360, 62 + r() * 34, r() * 460 - 240); m.scale.setScalar(1 + r() * 1.5); m.rotation.y = r() * 0.8 - 0.4; main.add(m); clouds.push([m, 0.8 + r()]); }
  live((t, dt) => clouds.forEach(([m, v]) => { m.position.x += v * dt; if (m.position.x > 380) m.position.x = -380; }));
  for (const [x, y, z, s] of [[150, 66, -150, 1.5], [185, 80, -118, 0.9], [118, 84, -196, 1]]) {
    const g = new THREE.Mesh(join(ball(11, 3, 9, 0x7fcf4d, { seg: 20, lump: 0.5 }), put(ball(10.4, 8, 8.4, 0xa5714b, { seg: 18, lump: 1.2 }), 0, -4.4, 0), put(house(0xffe2b0, 0xf0583e, 0x2f7fe0), 1, 2.6, 0, { ry: -0.6 }), put(treeA(0x4db348, 0x6cc94c), -5, 2.2, 1), put(treeA(0xff8fb8, 0xffb0cc), 6, 2, 2)), mat);
    g.position.set(x, y, z); g.scale.setScalar(s); main.add(g); live(t => { g.position.y = y + Math.sin(t * 0.4 + x) * 1.2; });
  }
  puffer(main, 3.6, ground(0, 0) + 2.6, 0, 0xffffff, 3, 'steam', 1.2);
  { const g = new THREE.Group(); main.add(g); const s = []; for (let i = 0; i < 8; i++) { const p = new THREE.Mesh(bub, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); g.add(p); s.push({ p, x: 3.6, y: ground(0, 0) + 2.8, z: (i % 3 - 1) * 0.5, o: i / 8, kind: 'steam', s: 3 }); } live(t => { if (g.visible) for (const q of s) puffStep(q, t); }); only(g, F => F.done); } // the kettle boils again

  // the river, once the water is back
  { const n = RIVER.length, V = [], I = [], w = 2.3; for (let i = 0; i < n; i++) { const p = RIVER[i], a = RIVER[Math.max(0, i - 1)], b = RIVER[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, y = Math.max(ground(p.x, p.z) + 0.32, 0.02) - (Math.abs(p.z + 1) < 4 ? 0.42 : 0); for (const s of [-1, 1]) V.push(p.x + nx * w * s, y, p.z + nz * w * s); if (i < n - 1) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const off = { value: new THREE.Vector3() }, m = new THREE.Mesh(g, clayMaterial({ color: 0x35b4e6, vertexColors: false, scale: 0.2, bump: 0.9, rough: 0.25, boil: off })); m.material.side = THREE.DoubleSide; m.receiveShadow = true; main.add(m); live(t => { off.value.set(0, 0, -Math.floor(t * 8) / 8 * 0.12); }); only(m, F => F.done); }
  W.setWet = on => { if (!!W.wet === !!on) return; W.wet = on; W.landColors = recolor(land, on); };

  // birds
  { const bg = ball(0.35, 0.28, 0.5, 0xf0483e, { seg: 10 }), wg = put(ball(0.6, 0.06, 0.28, 0xffa62b, { seg: 9 }), 0.6, 0, 0);
    for (let i = 0; i < 10; i++) { const b = new THREE.Group(), a = new THREE.Mesh(wg, small), c = new THREE.Mesh(wg, small); c.rotation.y = Math.PI; const pa = new THREE.Group(), pb = new THREE.Group(); pa.add(a); pb.add(c); b.add(new THREE.Mesh(bg, small), pa, pb); main.add(b); const cx = i > 6 ? 280 - (i - 7) * 20 : r() * 180 - 90, cz = i > 6 ? (i - 7) * 60 + 15 : r() * 180 - 80, R = 10 + r() * 16, y = 15 + r() * 14;
      live(t => { const k = Math.floor((t + i) * 12) / 12, an = t * 0.35 + i * 2; b.position.set(cx + Math.cos(an) * R, y + Math.sin(t + i) * 1.4, cz + Math.sin(an) * R); b.rotation.y = -an; pa.rotation.z = Math.sin(k * 13) * 0.7; pb.rotation.z = -Math.sin(k * 13) * 0.7; }); } }

  for (const id in PEOPLE) if (!PEOPLE[id].zone) K.person(id, PEOPLE[id]);
  for (const t of TREASURES) if (!t.hidden && !t.zone) K.treasure(t);
  W.tank = new THREE.Mesh(tankModel(), mat); W.tank.castShadow = true; W.tank.scale.setScalar(1.25); scene.add(W.tank);
  thing('tank', BARN.x + 3, BARN.z + 2.4, 'Pick up the gas tank', { r: 2.6, if: F => F.sawBalloon && !F.tank });
  W.balloon = buildBalloon(); scene.add(W.balloon);
  progress(1);
  return W;
}
