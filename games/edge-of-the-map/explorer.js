// The Edge of the Map: people made of clay (your explorer and everyone you meet).
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, lathe, coil, cone, torus, box, put, join, tint, noise3, clayMaterial } from './clay.js';
import { buildDrawn, poseDrawn, cleanDraw } from './draw.js';

export const COLORS = [0x2f7fe0, 0x23b5d3, 0x2fbf71, 0x9bd136, 0xffc928, 0xff8f2b, 0xf0483e, 0xff6fa8, 0xa45be0, 0x8a5a3c, 0xf4ead6, 0x4a4f63];
const css = c => '#' + c.toString(16).padStart(6, '0');
export const swatch = css;

// what you can pick. `need` = treasures to find first
export const PARTS = {
  body: [['drop', 'Wobbly'], ['tall', 'Tall'], ['round', 'Round'], ['small', 'Small']],
  eyes: [['big', 'Big'], ['dot', 'Dots'], ['sleepy', 'Sleepy'], ['one', 'Just one']],
  mouth: [['smile', 'Smile'], ['grin', 'Grin'], ['wavy', 'Wavy'], ['oh', 'Oh!']],
  nose: [['none', 'None'], ['button', 'Button'], ['long', 'Long'], ['beak', 'Beak']],
  brows: [['none', 'None'], ['thin', 'Thin'], ['bushy', 'Bushy']],
  top: [['none', 'None'], ['bear', 'Bear ears'], ['bunny', 'Bunny ears'], ['horns', 'Horns'], ['feelers', 'Feelers'], ['tuft', 'Tuft'], ['mohawk', 'Mohawk']],
  hat: [['none', 'None'], ['explorer', 'Explorer'], ['beanie', 'Beanie'], ['tophat', 'Top hat'], ['crown', 'Crown', 3], ['pirate', 'Pirate', 6], ['propeller', 'Propeller', 10], ['viking', 'Viking', 15], ['wizard', 'Wizard', 20], ['chef', 'Chef', 28], ['pilot', "Wren's hat", 40]],
};
export const TOGGLES = { extras: [['tail', 'Tail'], ['spots', 'Spots'], ['cheeks', 'Cheeks']], gear: [['scarf', 'Scarf'], ['goggles', 'Goggles'], ['pack', 'Backpack']] };
export const BLUE = { body: 'drop', color: 0, swirl: -1, trim: 6, eyes: 'big', mouth: 'smile', nose: 'none', brows: 'none', top: 'none', hat: 'none', tail: 0, spots: 0, cheeks: 1, scarf: 1, goggles: 0, pack: 1 };
export function randomLook(have = 0) {
  const pick = a => a[Math.floor(Math.random() * a.length)], L = {};
  for (const k in PARTS) L[k] = pick(PARTS[k].filter(p => (p[2] || 0) <= have))[0];
  if (L.hat !== 'none' && Math.random() < 0.5) L.top = 'none';
  L.color = Math.floor(Math.random() * 12); L.swirl = Math.random() < 0.4 ? Math.floor(Math.random() * 12) : -1; L.trim = Math.floor(Math.random() * 12);
  for (const k of ['tail', 'spots', 'cheeks', 'scarf', 'goggles', 'pack']) L[k] = Math.random() < 0.45 ? 1 : 0;
  return L;
}
// only known values get through (saves can be old or broken)
export function cleanLook(l = {}) {
  const o = { ...BLUE };
  for (const k in PARTS) if (PARTS[k].some(p => p[0] === l[k])) o[k] = l[k];
  for (const k of ['color', 'swirl', 'trim']) if (Number.isInteger(l[k]) && l[k] >= (k === 'swirl' ? -1 : 0) && l[k] < COLORS.length) o[k] = l[k];
  for (const k of ['tail', 'spots', 'cheeks', 'scarf', 'goggles', 'pack']) if (k in l) o[k] = l[k] ? 1 : 0;
  const d = l.draw && cleanDraw(l.draw); if (d) o.draw = d;
  return o;
}

const SHAPE = {
  drop: { h: 1.62, R: 0.56, face: 0.47, r: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.56)), 0.78) },
  tall: { h: 1.75, R: 0.43, face: 0.74, r: t => Math.pow(Math.sin(Math.PI * t), 0.34) },
  round: { h: 1.32, R: 0.7, face: 0.6, r: t => Math.pow(Math.sin(Math.PI * t), 0.52) },
  small: { h: 1.0, R: 0.46, face: 0.6, r: t => Math.pow(Math.sin(Math.PI * t), 0.45) },
};
const LEG = 0.26;
export const boil = { value: new THREE.Vector3() };
let mat = null, shiny = null;
export const material = () => (mat ||= clayMaterial({ scale: 0.62, bump: 0.42, rough: 0.55, boil }));
export const gloss = () => (shiny ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18 }));

// hats, sitting on y = 0 round a head of radius hr
export function hatParts(k, hr, tr) {
  const H = [];
  if (k === 'explorer') H.push(lathe([[hr * 1.65, 0], [hr * 1.85, 0.04], [hr * 1.6, 0.09], [hr * 1.05, 0.1], [hr * 0.98, 0.26], [hr * 0.8, 0.38], [hr * 0.3, 0.41]], 0xd9a860), put(torus(hr * 1.03, 0.04, tr), 0, 0.13, 0));
  if (k === 'beanie') H.push(lathe([[hr * 1.05, -0.02], [hr * 1.12, 0.06], [hr * 1.0, 0.16], [hr * 0.8, 0.3], [hr * 0.35, 0.4]], tr), put(torus(hr * 1.06, 0.06, 0xfff3dc), 0, 0.03, 0), put(ball(0.1, 0.1, 0.1, 0xfff3dc, { seg: 12 }), 0, 0.45, 0));
  if (k === 'tophat') H.push(lathe([[hr * 1.4, 0], [hr * 1.55, 0.03], [hr * 1.35, 0.07], [hr * 0.92, 0.09], [hr * 0.9, 0.3], [hr * 0.98, 0.52], [hr * 0.9, 0.56], [hr * 0.3, 0.57]], 0x37324a), put(torus(hr * 0.95, 0.045, tr), 0, 0.13, 0));
  if (k === 'crown') { H.push(lathe([[hr * 1.0, 0], [hr * 1.08, 0.03], [hr * 1.1, 0.2], [hr * 0.98, 0.21], [hr * 0.96, 0.05]], 0xffc928)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; H.push(put(cone(0.09, 0.2, 0xffc928, { seg: 8 }), Math.cos(a) * hr, 0.17, Math.sin(a) * hr), put(ball(0.045, 0.045, 0.045, i % 2 ? 0xf0483e : 0x2f7fe0, { seg: 8 }), Math.cos(a) * hr, 0.38, Math.sin(a) * hr)); } }
  if (k === 'pirate') { H.push(lathe([[hr * 1.1, 0], [hr * 1.15, 0.05], [hr * 0.95, 0.22], [hr * 0.5, 0.32]], 0x2c2a38), put(box(hr * 3, 0.42, 0.12, 0x2c2a38, { round: 0.06, warp: (x, y, z) => [x * (1 - y * 0.8), y - Math.abs(x) * 0.18, z] }), 0, 0.02, hr * 0.9), put(ball(0.085, 0.08, 0.04, 0xfff8e8, { seg: 12 }), 0, 0.24, hr * 0.9 + 0.09), coil([[-0.12, 0.09, hr * 0.9 + 0.09], [0.12, 0.17, hr * 0.9 + 0.09]], 0.02, 0xfff8e8, { seg: 6 }), coil([[-0.12, 0.17, hr * 0.9 + 0.09], [0.12, 0.09, hr * 0.9 + 0.09]], 0.02, 0xfff8e8, { seg: 6 })); }
  if (k === 'viking') H.push(lathe([[hr * 1.08, 0], [hr * 1.12, 0.06], [hr * 0.95, 0.22], [hr * 0.6, 0.36], [hr * 0.15, 0.42]], 0xa9b4c4), put(torus(hr * 1.06, 0.045, 0xe0a63c), 0, 0.05, 0), [-1, 1].map(s => coil([[s * hr * 0.95, 0.14, 0], [s * (hr + 0.24), 0.2, 0], [s * (hr + 0.3), 0.46, 0.02]], 0.085, 0xfff2dc, { r1: 0.02 })));
  if (k === 'wizard') H.push(lathe([[hr * 1.75, 0], [hr * 1.85, 0.03], [hr * 1.1, 0.08], [hr * 0.95, 0.14], [hr * 0.6, 0.48], [hr * 0.25, 0.86], [hr * 0.05, 1.02]], 0x5a3fb0), put(torus(hr * 1.0, 0.045, tr), 0, 0.12, 0), [[0.3, 0.25], [-0.5, 0.42], [0.1, 0.6]].map(([a, y]) => put(ball(0.05, 0.05, 0.03, 0xffd23f, { seg: 7 }), Math.sin(a) * hr * (1.02 - y * 0.9), y, Math.cos(a) * hr * (1.02 - y * 0.9))));
  if (k === 'chef') H.push(lathe([[hr * 1.0, 0], [hr * 1.03, 0.04], [hr * 1.0, 0.28], [hr * 0.9, 0.3]], 0xfffaf0), [0, 1, 2, 3, 4].map(i => put(ball(hr * 0.55, hr * 0.5, hr * 0.55, 0xfffaf0, { seg: 11 }), Math.cos(i * 1.257) * hr * 0.6, 0.42, Math.sin(i * 1.257) * hr * 0.6)), put(ball(hr * 0.7, hr * 0.5, hr * 0.7, 0xfffaf0, { seg: 11 }), 0, 0.5, 0));
  if (k === 'pilot') H.push(lathe([[hr * 1.1, -0.06], [hr * 1.15, 0.02], [hr * 1.0, 0.2], [hr * 0.6, 0.34], [hr * 0.15, 0.38]], 0x8a4f2c), put(torus(hr * 1.1, 0.035, 0x5a3420), 0, 0.06, 0), [-1, 1].map(s => [put(ball(0.11, 0.17, 0.07, 0x8a4f2c, { seg: 10 }), s * hr * 1.02, -0.08, 0), put(torus(0.1, 0.03, 0xffd23f), s * 0.12, 0.13, hr * 1.06, { rx: 1.571 }), put(ball(0.09, 0.09, 0.03, 0x8fd9ea, { seg: 10, lump: 0 }), s * 0.12, 0.13, hr * 1.06)]));
  if (k === 'propeller') H.push(lathe([[hr * 1.05, 0], [hr * 1.08, 0.05], [hr * 0.9, 0.2], [hr * 0.4, 0.31]], tr, { paint: (x, y, z) => (Math.floor((Math.atan2(z, x) + 3.15) / 1.05) % 2 ? tr : 0xffd23f) }), coil([[0, 0.3, 0], [0, 0.45, 0]], 0.03, 0x4a4f63));
  return H.flat(9);
}
export function propeller() { const p = new THREE.Mesh(join(put(ball(0.3, 0.03, 0.07, 0xf0483e), 0.22, 0, 0), put(ball(0.3, 0.03, 0.07, 0x2f7fe0), -0.22, 0, 0)), material()); p.castShadow = true; return p; }

// Makes a clay person. Feet at y 0, looking along +z.
// `col` / `trim` can be given as real colours for townsfolk.
export function buildPerson(look, { col, trim, shadow = true } = {}) {
  if (look.draw) return buildDrawn(look.draw);
  const L = look, S = SHAPE[L.body] || SHAPE.drop, c = col ?? COLORS[L.color], c2 = L.swirl >= 0 ? COLORS[L.swirl] : null, tr = trim ?? COLORS[L.trim];
  const root = new THREE.Group(), bodyG = new THREE.Group(); root.add(bodyG); bodyG.position.y = LEG;
  const add = (parent, geo, m = material()) => { const k = new THREE.Mesh(geo, m); k.castShadow = shadow; k.receiveShadow = false; parent.add(k); return k; };
  const rAt = t => S.R * S.r(t), bend = t => (L.body === 'drop' ? -0.3 * Math.pow(Math.max(0, t - 0.55) / 0.45, 2) : 0);
  const mix = new THREE.Color(), cA = new THREE.Color(c), cB = new THREE.Color(c2 ?? c);
  const swirl = c2 === null ? null : (x, y, z) => { const v = Math.sin(y * 6.5 + Math.atan2(z, x) * 2 + noise3(x * 2, y * 2, z * 2) * 1.6); return mix.copy(cA).lerp(cB, Math.min(1, Math.max(0, v * 2.4 + 0.3))); };
  const dark = cA.clone().multiplyScalar(0.72).getHex(THREE.SRGBColorSpace);

  // body
  const prof = []; for (let i = 0; i <= 18; i++) { const t = 0.012 + i / 18 * 0.976; prof.push([Math.max(0.03, rAt(t)), t * S.h]); }
  const body = lathe(prof, c, { seg: 26, lump: 0.028, freq: 2.4, seed: 3 });
  { const P = body.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + bend(P.getY(i) / S.h)); body.computeVertexNormals(); if (swirl) tint(body, c, swirl); }
  const parts = [body];
  const surf = (ang, t) => { const r = rAt(t); return [Math.sin(ang) * r + bend(t), t * S.h, Math.cos(ang) * r]; };
  if (L.spots) for (const [a, t, s] of [[2.5, 0.7, 0.12], [3.4, 0.45, 0.15], [1.5, 0.3, 0.1], [-1.5, 0.55, 0.13], [0.9, 0.2, 0.09], [-2.3, 0.25, 0.12], [-0.8, 0.25, 0.08]]) { const [x, y, z] = surf(a, t); parts.push(put(ball(s, s, 0.04, dark, { seg: 10 }), x, y, z, { ry: a })); }
  if (L.tail) parts.push(coil([[0, 0.2, -rAt(0.15) * 0.8], [0.05, 0.12, -rAt(0.15) - 0.3], [0.12, 0.3, -rAt(0.15) - 0.55], [0.05, 0.55, -rAt(0.15) - 0.5]], 0.12, c, { r1: 0.07 }));

  // face
  const F = S.face, fy = F * S.h, fz = rAt(F), k = L.body === 'small' ? 0.86 : L.body === 'tall' ? 0.88 : 1;
  const white = 0xfffdf6, black = 0x1b1a24, glossy = [];
  const front = (x, y) => { const t = y / S.h, r = rAt(Math.min(0.98, t)); return Math.sqrt(Math.max(0.01, r * r - x * x)); };
  const eye = (x, y, r, pr) => {
    const z = front(x, y) - r * 0.3;
    glossy.push(put(ball(r, r, r * 0.8, white, { seg: 16, lump: 0 }), x, y, z), put(ball(pr, pr, pr * 0.5, black, { seg: 12, lump: 0 }), x * 0.93, y - r * 0.05, z + r * 0.72), put(ball(pr * 0.3, pr * 0.3, pr * 0.2, white, { seg: 8, lump: 0 }), x * 0.93 + pr * 0.35, y + pr * 0.35, z + r * 0.72 + pr * 0.42));
  };
  const ey = fy + 0.1 * k, ex = 0.19 * k;
  if (L.eyes === 'one') eye(0, ey, 0.25 * k, 0.12 * k);
  else for (const s of [-1, 1]) {
    if (L.eyes === 'dot') glossy.push(put(ball(0.065, 0.08, 0.05, black, { seg: 12, lump: 0 }), s * ex * 0.9, ey, front(s * ex * 0.9, ey)));
    else eye(s * ex, ey, 0.175 * k, 0.085 * k);
    if (L.eyes === 'sleepy') parts.push(put(ball(0.19 * k, 0.12 * k, 0.17 * k, dark, { seg: 14 }), s * ex, ey + 0.09 * k, front(ex, ey) - 0.04));
  }
  const by = ey + (L.eyes === 'one' ? 0.33 : 0.25) * k;
  if (L.brows !== 'none') for (const s of [-1, 1]) { const w = 0.11 * k, x = s * ex * 1.05, z = front(x, by) + 0.02; parts.push(coil([[x - w, by - 0.01, z - 0.01], [x, by + 0.035, z + 0.015], [x + w, by - 0.01, z - 0.01]], L.brows === 'bushy' ? 0.05 : 0.024, 0x3b2a2a, { seg: 7 })); }
  const my = fy - 0.17 * k, mz = (x, y) => front(x, y) + 0.01;
  const line = pts => parts.push(coil(pts.map(([x, y]) => [x * k, my + y * k, mz(x * k, my + y * k)]), 0.024, 0x40202c, { seg: 7 }));
  if (L.mouth === 'smile') line([[-0.15, 0.03], [-0.08, -0.03], [0, -0.05], [0.08, -0.03], [0.15, 0.03]]);
  if (L.mouth === 'wavy') line([[-0.16, 0], [-0.08, 0.035], [0, -0.02], [0.08, 0.035], [0.16, 0]]);
  if (L.mouth === 'oh') parts.push(put(ball(0.065 * k, 0.08 * k, 0.04, 0x40202c, { seg: 12 }), 0, my, mz(0, my) - 0.015));
  if (L.mouth === 'grin') { parts.push(put(ball(0.16 * k, 0.085 * k, 0.05, 0x5a1f30, { seg: 14 }), 0, my, mz(0, my) - 0.02)); parts.push(put(box(0.2 * k, 0.05, 0.03, white, { round: 0.015, seg: 2, lump: 0 }), 0, my + 0.018, mz(0, my) + 0.02)); }
  const ny = ey - 0.13 * k, nz = front(0, ny);
  if (L.nose === 'button') parts.push(put(ball(0.075, 0.065, 0.06, dark, { seg: 12 }), 0, ny, nz + 0.02));
  if (L.nose === 'long') parts.push(coil([[0, ny, nz - 0.05], [0, ny - 0.02, nz + 0.16], [0, ny - 0.07, nz + 0.3]], 0.07, dark, { r1: 0.06 }));
  if (L.nose === 'beak') parts.push(put(cone(0.12, 0.32, 0xffa62b), 0, ny, nz - 0.03, { rx: Math.PI / 2 }));
  if (L.cheeks) for (const s of [-1, 1]) { const x = s * 0.31 * k, y = fy - 0.07, z = front(x, y); parts.push(put(ball(0.07, 0.05, 0.03, 0xff7f9f, { seg: 10 }), x, y, z, { ry: Math.atan2(x, z) })); }

  // on top
  const T = 0.93, ty = T * S.h, tw = rAt(0.84), tx = bend(0.9);
  const hx = L.body === 'drop' ? bend(0.75) : 0;
  if (L.top === 'bear') for (const s of [-1, 1]) { const y = S.h * (L.body === 'drop' ? 0.78 : 0.93), x = s * rAt(y / S.h) * 1.02 + hx * 0.6; parts.push(put(ball(0.16, 0.17, 0.09, c), x, y + 0.04, 0), put(ball(0.09, 0.1, 0.05, 0xffb3b8, { seg: 10 }), x, y + 0.04, 0.06)); }
  if (L.top === 'bunny') for (const s of [-1, 1]) { const y = S.h * (L.body === 'drop' ? 0.74 : 0.92), x = s * rAt(y / S.h) * 0.75 + hx; parts.push(coil([[x, y, 0], [x + s * 0.05, y + 0.3, 0], [x + s * 0.12, y + 0.62, -0.05]], 0.095, c, { r1: 0.075 }), coil([[x, y + 0.12, 0.06], [x + s * 0.05, y + 0.32, 0.065], [x + s * 0.1, y + 0.55, 0.01]], 0.045, 0xffb3b8, { seg: 7 })); }
  if (L.top === 'horns') for (const s of [-1, 1]) { const y = S.h * (L.body === 'drop' ? 0.74 : 0.9), x = s * rAt(y / S.h) * 0.85 + hx; parts.push(coil([[x, y, 0], [x + s * 0.18, y + 0.14, 0], [x + s * 0.2, y + 0.38, 0]], 0.085, 0xf6e7c4, { r1: 0.025 })); }
  if (L.top === 'feelers') for (const s of [-1, 1]) parts.push(coil([[tx + s * 0.06, ty, 0], [tx + s * 0.14, ty + 0.3, 0.02], [tx + s * 0.26, ty + 0.42, 0.06]], 0.028, dark, { seg: 7 }), put(ball(0.08, 0.08, 0.08, tr, { seg: 12 }), tx + s * 0.28, ty + 0.44, 0.06));
  if (L.top === 'tuft') for (const [a, l] of [[-0.5, 0.26], [0, 0.36], [0.5, 0.26]]) parts.push(coil([[tx, ty - 0.02, 0], [tx + a * 0.25, ty + l * 0.7, 0], [tx + a * 0.6, ty + l, 0.05]], 0.06, dark, { r1: 0.02, seg: 7 }));
  if (L.top === 'mohawk') for (let i = 0; i < 5; i++) { const a = -0.75 + i * 0.42, r = L.body === 'drop' ? 0.16 : rAt(0.8) * 0.8; parts.push(put(cone(0.1, 0.34, tr, { seg: 9 }), tx, ty - 0.1 + Math.cos(a) * 0.12, Math.sin(-a) * r, { rx: -a })); }

  // hats sit round the head
  const hatT = L.body === 'drop' ? 0.76 : 0.85, hy = hatT * S.h, hr = Math.max(0.2, rAt(hatT) * 1.04), H = [];
  H.push(...hatParts(L.hat, hr, tr));
  if (H.length) { const m = add(bodyG, join(H)); m.position.set(hx + (L.body === 'drop' ? -0.02 : 0), hy, 0); if (L.body === 'drop') m.rotation.z = 0.12; }
  let prop = null;
  if (L.hat === 'propeller') { prop = propeller(); bodyG.add(prop); prop.position.set(hx, hy + 0.48, 0); }

  // things you wear
  const sy = (L.body === 'tall' ? 0.52 : L.body === 'drop' ? 0.24 : 0.3), sr = rAt(sy);
  if (L.scarf) parts.push(put(torus(sr * 1.02, 0.085, tr), 0, sy * S.h, 0), coil([[0.16, sy * S.h, sr + 0.03], [0.2, sy * S.h - 0.16, sr + 0.12], [0.24, sy * S.h - 0.32, sr + 0.06]], 0.075, tr, { r1: 0.09 }));
  if (L.goggles) { const gy = Math.min(ey + 0.27 * k, S.h * 0.88), gr = rAt(gy / S.h); parts.push(put(torus(gr * 1.02, 0.035, 0x5a4030), 0, gy, 0)); for (const s of [-1, 1]) { const z = front(s * 0.13, gy); parts.push(put(torus(0.105, 0.035, 0xc98a3a), s * 0.13, gy, z + 0.05, { rx: Math.PI / 2 })); glossy.push(put(ball(0.1, 0.1, 0.03, 0x8fe0f0, { seg: 12, lump: 0 }), s * 0.13, gy, z + 0.05)); } }
  if (L.pack) { const py = S.h * 0.22, pz = -rAt(0.36) - 0.12; parts.push(put(box(0.52, 0.55, 0.3, 0xb9743c, { round: 0.12, seg: 3 }), 0, py, pz), put(box(0.36, 0.22, 0.12, 0xd9944f, { round: 0.05, seg: 2 }), 0, py + 0.06, pz - 0.18), put(coil([[-0.3, 0, 0], [0.3, 0, 0]], 0.1, tr), 0, py + 0.62, pz)); }
  add(bodyG, join(parts)); add(bodyG, join(glossy), gloss());

  // arms and legs
  const at = L.body === 'tall' ? 0.45 : 0.36, ar = rAt(at), arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * ar * 0.88, at * S.h, 0); bodyG.add(a); arms.push(a);
    add(a, coil([[0, 0, 0], [s * 0.15, -0.12, 0.02], [s * 0.2, -0.32, 0.06]], 0.085, c, { r1: 0.1 }));
    const l = new THREE.Group(); l.position.set(s * S.R * 0.42, LEG + 0.1, 0); root.add(l); legs.push(l);
    add(l, join(coil([[0, 0.08, 0], [0, -0.2, 0]], 0.115, dark), put(ball(0.15, 0.1, 0.21, dark, { seg: 12 }), 0, -0.27, 0.06)));
  }
  root.userData = { bodyG, arms, legs, prop, height: LEG + S.h + (H.length ? 0.35 : 0) };
  return root;
}

// Moves arms and legs, 12 poses a second like stop-motion. speed 0..1
export function posePerson(p, time, { speed = 0, cheer = 0, talk = 0, off = 0, hold = false, sit = 0 } = {}) {
  if (p.userData.drawn) return poseDrawn(p, time, { speed, cheer, talk, off, sit });
  const u = p.userData, t = Math.floor((time + off) * 12) / 12;
  const w = Math.sin(t * 11) * speed, b = Math.abs(Math.cos(t * 11)) * speed, br = Math.sin(t * 2.2);
  u.legs[0].rotation.x = w * 0.85 - sit * 1.4; u.legs[1].rotation.x = -w * 0.85 - sit * 1.4;
  u.arms[0].rotation.x = -w * 0.8; u.arms[1].rotation.x = w * 0.8;
  const up = Math.max(cheer * (2.3 + Math.sin(t * 16) * 0.25), hold ? 2.4 : 0);
  const wave = talk * (0.5 + Math.sin(t * 7) * 0.4);
  u.arms[0].rotation.z = -up - br * 0.05; u.arms[1].rotation.z = up + br * 0.05 + wave;
  const sq = 1 + br * 0.012 + b * 0.05 + talk * Math.sin(t * 13) * 0.02 + cheer * Math.sin(t * 16) * 0.05;
  u.bodyG.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  u.bodyG.position.y = LEG + b * 0.06; u.bodyG.rotation.z = w * 0.06; u.bodyG.rotation.x = speed * 0.09;
  if (u.prop) u.prop.rotation.y = t * 14;
}
export const disposePerson = p => p.traverse(o => o.geometry && o.geometry.dispose());
