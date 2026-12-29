// The Edge of the Map: the shape of the land.
// The big outdoor world, plus "zones" (inside the mine, under the sea, the moon...) that sit far away to the east,
// 2000 apart, so ground(x, z) works the same everywhere.
import * as THREE from '../../js/vendor/three.module.min.js';
import { noise3, clamp, lerp, smooth } from './clay.js';

export const BOUNDS = { x0: -350, x1: 350, z0: -215, z1: 225 };
export const TOWN = { x: 0, z: 0 }, BOG = { x: 0, z: 96 }, PEAKS = { x: 15, z: -142 }, WOOD = { x: -98, z: 6 }, COAST = { x: 104, z: 22 }, ROCK = { x: 160, z: -14 };
export const BARN = { x: 27, z: -17 }, STAR = { x: 104, z: -118 }, SANDS = { x: -245, z: 12 }, OASIS = { x: -226, z: 24 }, TEMPLE = { x: -302, z: 8 };
export const ISLES = [{ id: 'mango', x: 235, z: 75, r: 26 }, { id: 'parrot', x: 290, z: 15, r: 20 }, { id: 'nut', x: 300, z: 130, r: 21 }, { id: 'far', x: 255, z: -120, r: 14 }];
export const dist = (x, z, p) => Math.hypot(x - p.x, z - p.z);

// a dried-up river, from the foot of the peaks to the far sea
const curve = p => new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])));
export const RIVER = curve([[-30, -90], [-36, -62], [-43, -34], [-41, -2], [-37, 28], [-42, 58], [-68, 84], [-96, 104], [-122, 132]]).getPoints(90);
const lineDist = (P, x, z) => { let m = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
export const riverDist = (x, z) => (x > -10 || x < -140 || z < -100 ? 99 : lineDist(RIVER, x, z));

export const canyonX = z => -268 + noise3(3, 14, z * 0.04) * 5;
const sandsD = (x, z) => Math.hypot((x - SANDS.x) / 82, (z - SANDS.z) / 78) + noise3(x * 0.03, 31, z * 0.03) * 0.06;

function rawHeight(x, z) {
  const n = noise3(x * 0.022, 3.1, z * 0.022), n2 = noise3(x * 0.07, 9.4, z * 0.07);
  let h = 3.4 + n * 2.6 + n2 * 0.5;
  h += smooth(62, 20, dist(x, z, WOOD)) * (1.4 + noise3(x * 0.05, 1, z * 0.05) * 1.8); // woods: rolling hills
  h = lerp(h, 3, smooth(48, 30, dist(x, z, TOWN)));
  h = lerp(h, 3.1, smooth(16, 9, dist(x, z, BARN)));
  h = lerp(h, 1.25 + n2 * 0.25, smooth(46, 28, dist(x, z, BOG))); // the bog sits low
  // edge of the land
  const e = Math.pow(Math.abs(x + 12) / 146, 3) + Math.pow(Math.abs(z + 22) / 168, 3) + noise3(x * 0.03, 20, z * 0.03) * 0.13;
  h = lerp(h, -5, smooth(0.8, 1.12, e));
  // east side slopes to a beach
  h = lerp(h, -4, smooth(92, 134, x + noise3(4, 7, z * 0.03) * 7) * smooth(-75, -45, z) * smooth(105, 70, z));
  if (z > -100 && z < 140) { const rd = riverDist(x, z); if (rd < 4 && h > 0.5) h -= 0.6 * smooth(3.2, 1.4, rd) * smooth(0.5, 1.6, h) * smooth(2, 4.5, Math.abs(z + 1)); } // (not under the bridge)
  // the snowy peaks: a high flat top with steep sides
  h = lerp(h, 34 + n * 1.2 + n2 * 0.7, smooth(56, 43, dist(x, z, PEAKS) + noise3(x * 0.05, 5, z * 0.05) * 6));
  // Star Hill
  h = lerp(h, 24 + n2 * 0.4, smooth(32, 25, dist(x, z, STAR) + noise3(x * 0.08, 12, z * 0.08) * 2.5));
  // the Dry Sands, with a deep canyon down the middle
  if (x < -120) {
    const m = smooth(1.08, 0.88, sandsD(x, z)), road = x < -215 ? 0 : smooth(-128, -165, x) * smooth(46, 26, Math.abs(z - 10));
    if (m > 0 || road > 0) {
      let d = 3.8 + Math.sin(x * 0.11 + noise3(x * 0.03, 40, z * 0.03) * 4) * 1.1 + n * 1.2; d = lerp(d, 3.4, smooth(24, 14, dist(x, z, OASIS)));
      const c = Math.abs(x - canyonX(z)); d = lerp(d, 10, smooth(30, 13, c)); if (x < -285) d = lerp(d, 10, smooth(34, 24, dist(x, z, TEMPLE)));
      d = lerp(d, 0.8, smooth(8, 4.6, c)); h = lerp(h, d, Math.max(m, road));
    }
  }
  if (x > 200) for (const i of ISLES) h = lerp(h, 3.3 + n2 * 0.5, smooth(i.r * 1.25, i.r * 0.78, dist(x, z, i) + noise3(x * 0.09, 17, z * 0.09) * 3.5));
  h = lerp(h, 11 + n2 * 0.4, smooth(18, 13, dist(x, z, ROCK) + noise3(x * 0.14, 8, z * 0.14) * 1.8)); // Lookout Rock, out at sea
  return h;
}

// ---------------------------------------------------------------- zones
const blob = (x, z, list) => { let m = 99; for (const [a, b, r, c, d] of list) { // circles, or fat lines when c, d are given
  let q; if (c === undefined) q = Math.hypot(x - a, z - b) - r; else { const dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1); q = Math.hypot(a + dx * t - x, b + dz * t - z) - r; } if (q < m) m = q; } return m; };
const CAVES = [[0, -12, 22], [0, -12, 6, 8, 14], [8, 14, 5, 26, 36], [0, -12, 6, 50, -40], [50, -42, 17], [0, -12, 5, -44, -40], [-46, -42, 14]];
export const SKY_ISLES = [[0, 24, 15, 10], [-34, -2, 12, 12], [6, -32, 15, 15], [44, 0, 13, 11.5], [44, -48, 9, 18]];
export const SKY_BRIDGES = [[0, 1], [1, 2], [0, 3], [2, 4]];
const crater = (x, z, a, b, r) => { const d = Math.hypot(x - a, z - b) / r; return d > 1.5 ? 0 : d < 0.8 ? -r * 0.1 : r * 0.1 * smooth(1.5, 1.05, d) - r * 0.2 * smooth(1.05, 0.8, d); };
const CR = [[-24, -20, 13], [28, -34, 17], [38, 20, 10], [-40, 24, 12], [4, 44, 9], [-8, -52, 9]];
export const ZONES = {
  mine: { x: 2000, R: 96, name: 'The Old Mine', h: (x, z) => { const c = blob(x, z, CAVES), hall = Math.hypot(x / 84, (z - 58) / 34); let h = lerp(3 + noise3(x * 0.1, 1, z * 0.1) * 0.5, 15 + noise3(x * 0.08, 2, z * 0.08) * 5, smooth(-0.5, 4.5, c + noise3(x * 0.2, 5, z * 0.2) * 1.6)); if (c > 0) h = lerp(h, -5 + noise3(x * 0.09, 7, z * 0.09) * 2, smooth(1, 0.9, hall)); return h; },
    c: [0x7a6690, 0x5d4d78, 0x4a3c62], sky: 0x181126, fog: [30, 130], hemi: [0xb9a8ff, 0x8a6a7a, 1.7], sun: [0xffd9a0, 1.4], step: 2 },
  sunken: { x: 4000, R: 96, r: 68, name: 'The Sunken City', h: (x, z) => 3 + noise3(x * 0.05, 1, z * 0.05) * 1.1 + smooth(62, 82, Math.hypot(x, z) + noise3(x * 0.05, 3, z * 0.05) * 6) * 16,
    c: [0xf0dc9c, 0xd9c58a, 0x4f9a9a], sky: 0x2f9fc0, fog: [22, 105], hemi: [0xb8f4ff, 0x4f8fa0, 1.7], sun: [0xd8fff4, 1.5], step: 2 },
  sky: { x: 6000, R: 90, name: 'The Sky Islands', h: (x, z) => { for (const [a, b, r, h] of SKY_ISLES) if (Math.hypot(x - a, z - b) < r - 0.4) return h; for (const [i, j] of SKY_BRIDGES) { const a = SKY_ISLES[i], b = SKY_ISLES[j], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz); if (t > 0 && t < 1 && Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 1.5) { const l = Math.hypot(dx, dz), u = clamp((t * l - a[2] + 0.6) / (l - a[2] - b[2] + 1.2), 0, 1); return lerp(a[3], b[3], u); } } return -40; },
    exact: true, sky: 0xbfe6ff, fog: [120, 330], hemi: [0xf0faff, 0xd8c0e0, 1.6], sun: [0xfff0d6, 2.4] },
  moon: { x: 8000, R: 92, name: 'The Moon', h: (x, z) => { let h = 6 + noise3(x * 0.05, 1, z * 0.05) * 1.2; for (const c of CR) h += crater(x, z, ...c); const d = Math.hypot(x, z); return h - smooth(56, 92, d) * 26; }, r: 60,
    c: [0xf2e6c0, 0xd8c8a4, 0xb9a88c], sky: 0x120f2c, fog: [90, 260], hemi: [0xd8dcff, 0x6a5a8a, 1.0], sun: [0xfff4e0, 2.6], step: 2 },
  source: { x: 10000, R: 90, name: 'The Source', h: (x, z) => { const c = blob(x, z, [[0, 26, 20], [0, 26, 9, 0, -18], [0, -18, 5, 0, -44], [0, -54, 23]]); return lerp(3 + noise3(x * 0.08, 1, z * 0.08) * 0.35, 22 + noise3(x * 0.07, 2, z * 0.07) * 7, smooth(0, 5, c + noise3(x * 0.15, 4, z * 0.15) * 1.6)); },
    c: [0xcdb07a, 0xb99a68, 0x9a86a8], sky: 0xf3e6da, fog: [40, 170], hemi: [0xfff4ec, 0xd0a8a0, 1.6], sun: [0xffe6c0, 2.2], step: 2 },
};
export const zoneAt = x => (x < 1000 ? null : Object.keys(ZONES)[Math.round(x / 2000) - 1] || null);

const STEP = 2;
function makeField(x0, z0, nx, nz, fn) { const H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = fn(x0 + i * STEP, z0 + j * STEP); return { x0, z0, nx, nz, H }; }
let main = null; const fields = {};
export function mainField() { return (main ||= makeField(BOUNDS.x0, BOUNDS.z0, (BOUNDS.x1 - BOUNDS.x0) / STEP + 1, (BOUNDS.z1 - BOUNDS.z0) / STEP + 1, rawHeight)); }
export function zoneField(id) { const Z = ZONES[id], n = Z.R + 1; return (fields[id] ||= makeField(Z.x - Z.R, -Z.R, n, n, (x, z) => Z.h(x - Z.x, z))); }
export function ground(x, z) {
  const id = zoneAt(x); if (id && ZONES[id].exact) return ZONES[id].h(x - ZONES[id].x, z);
  const f = id ? zoneField(id) : mainField(), { nx, nz, H } = f;
  const fx = clamp((x - f.x0) / STEP, 0, nx - 1.001), fz = clamp((z - f.z0) / STEP, 0, nz - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); // same triangles as the mesh
}
export const slope = (x, z) => Math.hypot(ground(x + 1, z) - ground(x - 1, z), ground(x, z + 1) - ground(x, z - 1)) / 2;
export function canStand(x, z) {
  const id = zoneAt(x); if (id) { const Z = ZONES[id]; if (Z.exact) return ground(x, z) > 0; if (Math.hypot(x - Z.x, z) > (Z.r || Z.R - 4)) return false; }
  return ground(x, z) > 0.12 && slope(x, z) < 1.05;
}
export const isSea = (x, z) => !zoneAt(x) && ground(x, z) < 0.12;
// sand too hot for clay feet (the oasis, the canyon edge and the far side are cooler)
export const hotSand = (x, z) => x < -178 && x > canyonX(z) + 4 && sandsD(x, z) < 1.02 && dist(x, z, OASIS) > 25 && Math.hypot(x + 256, z - 8) > 11;
export const inSands = (x, z) => x < -160 && sandsD(x, z) < 1.08;

export const PATHS = [
  [[0, 12], [3, 28], [-3, 46], [2, 62], [0, 74]],              // town to bog
  [[-12, 0], [-30, 4], [-46, -2], [-62, 5], [-78, 3]],         // town to wood
  [[12, 2], [32, 7], [52, 4], [74, 14], [96, 20]],             // town to coast
  [[9, -8], [17, -13], [23, -14]],                             // to the barn
  [[-78, 3], [-90, 9], [-112, 13], [-136, 10], [-162, 10], [-194, 10], [-214, 18]], // wood to the sands
  [[36, 6], [46, -8], [52, -22], [54, -31]],                   // to the station
];
const PATH_PTS = PATHS.map(p => curve(p).getPoints(40));
let PD = null;
export function pathDist(x, z) { let m = 99; for (const P of PATH_PTS) for (const p of P) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) m = d; } return m; }

const COL = { grass: 0x7fcf4d, grass2: 0x5fb944, dry: 0xd9b45c, wood: 0x4aa548, sand: 0xf7dc94, bog: 0x7d9a4a, mud: 0x8d7a4a, rock: 0xb58a6a, rock2: 0x9a7059, snow: 0xf7fbff, snow2: 0xcfe3f7, path: 0xe9c98a, sea: 0xdcc07e, dune: 0xf6b765, dune2: 0xeb9a55, red: 0xd9694a, red2: 0xf0a070, bed: 0xb99a78, wet: 0x5fc4d8, lush: 0x4fd06a };
const C = {}; for (const k in COL) C[k] = new THREE.Color(COL[k]);
export function landColor(x, z, h, sl, out, pd, wet) {
  const n = noise3(x * 0.05, 2, z * 0.05), n2 = noise3(x * 0.16, 6, z * 0.16);
  out.copy(C.grass).lerp(C.grass2, smooth(-0.3, 0.5, n));
  out.lerp(C.wood, smooth(66, 34, dist(x, z, WOOD)) * 0.85);
  if (wet) out.lerp(C.lush, 0.45 + n2 * 0.2); else out.lerp(C.dry, smooth(0.28, 0.42, noise3(x * 0.045 + 9, 11, z * 0.045)) * 0.75); // the land is drying out
  out.lerp(C.bog, smooth(46, 30, dist(x, z, BOG))); out.lerp(C.mud, smooth(38, 24, dist(x, z, BOG)) * smooth(-0.1, 0.4, n2) * 0.8);
  out.lerp(C.sand, smooth(1.9, 1.1, h) * smooth(34, 44, dist(x, z, BOG)));
  if (x < -120) { const s = Math.max(smooth(1.04, 0.9, sandsD(x, z)), x < -215 ? 0 : smooth(-138, -160, x) * smooth(48, 30, Math.abs(z - 10))); if (s > 0) { out.lerp(C.dune, s).lerp(C.dune2, s * smooth(0.1, 0.5, Math.sin((x + z * 0.3) * 0.5 + n * 5))); out.lerp(C.grass2, smooth(22, 13, dist(x, z, OASIS) + n2 * 4)); if (Math.abs(x - canyonX(z)) < 12) out.lerp(Math.sin(h * 2.6) > 0 ? C.red : C.red2, smooth(0.5, 0.9, sl)); } }
  if (h < 0) out.lerp(C.sea, 0.6);
  const rd = riverDist(x, z); if (rd < 4 && h > 0.2) out.lerp(wet ? C.sand : C.bed, smooth(3.4, 2.2, rd + n2 * 0.5)).lerp(C.wet, wet ? 0 : smooth(1, 0.2, rd) * 0.8);
  const high = smooth(27, 31, h); out.lerp(C.snow, high).lerp(C.snow2, high * smooth(0, 0.5, n2) * 0.6);
  if (!(x < -170)) out.lerp(n2 > 0 ? C.rock : C.rock2, smooth(0.8, 1.15, sl));
  if (h > 0.4 && h < 20 && pd < 4) out.lerp(C.path, smooth(2.7, 1.9, pd + n2 * 0.5));
  if (dist(x, z, TOWN) < 15) out.lerp(C.path, smooth(13.5, 11.5, dist(x, z, TOWN) + n2));
  return out;
}
// colours and slopes for the whole outdoor world
export function paintMain(wet, step = () => {}) {
  const { nx, nz, H } = mainField(), cols = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), col = new THREE.Color(); if (!PD) { PD = new Float32Array(nx * nz).fill(99); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = BOUNDS.x0 + i * STEP, z = BOUNDS.z0 + j * STEP; if (H[j * nx + i] > 0.4 && x > -225 && x < 100 && z > -40 && z < 80) PD[j * nx + i] = pathDist(x, z); } }
  const hh = (a, b) => H[clamp(b, 0, nz - 1) * nx + clamp(a, 0, nx - 1)];
  for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) {
    const k = (j * nx + i) * 3, dx = (hh(i + 1, j) - hh(i - 1, j)) / (2 * STEP), dz = (hh(i, j + 1) - hh(i, j - 1)) / (2 * STEP), l = Math.hypot(dx, 1, dz);
    nor[k] = -dx / l; nor[k + 1] = 1 / l; nor[k + 2] = -dz / l; if (H[j * nx + i] < -3.5) { cols[k] = C.sea.r; cols[k + 1] = C.sea.g; cols[k + 2] = C.sea.b; continue; }
    landColor(BOUNDS.x0 + i * STEP, BOUNDS.z0 + j * STEP, H[j * nx + i], Math.hypot(dx, dz), col, PD[j * nx + i], wet); cols[k] = col.r; cols[k + 1] = col.g; cols[k + 2] = col.b;
  } step(j / nz); }
  return { cols, nor };
}
// one mesh of ground out of part of a field
export function fieldMesh(f, i0, i1, j0, j1, cols, nor, mat, minTop = -1e9) {
  const w = i1 - i0 + 1, d = j1 - j0 + 1, P = new Float32Array(w * d * 3), N = new Float32Array(w * d * 3), K = new Float32Array(w * d * 3), I = []; let top = -1e9;
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
    const q = (j * w + i) * 3, s = (j0 + j) * f.nx + i0 + i; P[q] = f.x0 + (i0 + i) * STEP; P[q + 1] = f.H[s]; P[q + 2] = f.z0 + (j0 + j) * STEP; top = Math.max(top, f.H[s]);
    for (let e = 0; e < 3; e++) { N[q + e] = nor[s * 3 + e]; K[q + e] = cols[s * 3 + e]; }
    if (i < w - 1 && j < d - 1) { const v = j * w + i; I.push(v, v + w, v + 1, v + 1, v + w, v + w + 1); }
  }
  if (top < minTop) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.part = [i0, i1, j0, j1]; return m;
}
export function recolor(land, wet) { const { nx } = mainField(), { cols } = paintMain(wet); for (const m of land.children) { const [i0, i1, j0, j1] = m.userData.part, a = m.geometry.attributes.color; let q = 0; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let e = 0; e < 3; e++) a.array[q++] = cols[(j * nx + i) * 3 + e]; a.needsUpdate = true; } return cols; }
export function zoneMesh(id, mat) {
  const Z = ZONES[id], f = zoneField(id), { nx, nz, H } = f, cols = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3), [a, b, c] = Z.c.map(v => new THREE.Color(v)), col = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3, h = (p, q) => H[clamp(q, 0, nz - 1) * nx + clamp(p, 0, nx - 1)], dx = (h(i + 1, j) - h(i - 1, j)) / 4, dz = (h(i, j + 1) - h(i, j - 1)) / 4, l = Math.hypot(dx, 1, dz); nor[k] = -dx / l; nor[k + 1] = 1 / l; nor[k + 2] = -dz / l;
    col.copy(a).lerp(b, smooth(-0.2, 0.4, noise3(i * 0.17, 3, j * 0.17))).lerp(c, smooth(0.5, 1.1, Math.hypot(dx, dz))); cols[k] = col.r; cols[k + 1] = col.g; cols[k + 2] = col.b; }
  return fieldMesh(f, 0, nx - 1, 0, nz - 1, cols, nor, mat);
}
