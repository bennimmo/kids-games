// The Edge of the Map: the inside places. Each one is built the first time you go there.
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, box, coil, cone, lathe, torus, put, join, clayMaterial, rng } from './clay.js';
import { ZONES, SKY_ISLES, SKY_BRIDGES, ground, canStand, zoneMesh } from './land.js';
import { kit, treeA, holed, flagpole, sign, tent, mound, TREASURES } from './world.js';
import { PEOPLE } from './story.js';
import * as M from './more.js';

const WET = 0x35b4e6;
// the mine railway: pieces of track, x y z from the middle of the zone
export const TRACK = {
  0: [[-72, 13, 44], [-58, 11, 52], [-44, 9.5, 57], [-30, 9, 56]],
  red: [[-30, 9, 56], [-20, 9.5, 68], [-34, 11, 80], [-54, 11, 76], [-60, 10, 64], [-46, 9.2, 57], [-30, 9, 56]],
  green: [[-30, 9, 56], [-20, 10, 46], [-32, 12, 36], [-50, 11, 40], [-54, 10, 50], [-44, 9.2, 56], [-30, 9, 56]],
  1: [[-30, 9, 56], [-12, 8.2, 58], [8, 9, 64], [26, 7, 62]],
  bats: [[26, 7, 62], [44, 9, 74], [64, 11, 64], [58, 11, 48], [42, 9, 50], [26, 7, 62]],
  2: [[26, 7, 62], [40, 5, 56], [42, 3.6, 44], [30, 3.4, 37], [19, 3.4, 26], [9.5, 3.5, 13.5]],
};
export function buildZone(id, W, Q) {
  const Z = ZONES[id], ox = Z.x, group = new THREE.Group(), K = kit(W, group, ox), { add, thing, mesh, only, live, many, wall } = K, r = rng(id.length * 77 + 5), F = [];
  group.position.x = ox; group.visible = false; W.main.parent.add(group);
  const g = (x, z) => ground(x + ox, z), D = Q.scatter;
  // spots where small things can go
  const spots = (n, R, ok = () => true, s0 = 0.7, s1 = 1.4) => { const out = []; for (let t = 0; out.length < n && t < n * 12; t++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!canStand(x + ox, z) || !ok(x, z)) continue; if (W.things.some(q => Math.hypot(q.x - ox - x, q.z - z) < 3.4) || W.colliders.some(c => Math.hypot(c.x - ox - x, c.z - z) < c.r + 1) || TREASURES.some(q => Math.hypot(q.x - ox - x, q.z - z) < 1.6)) continue; out.push([x, z, s0 + r() * (s1 - s0), r() * 6.28]); } return out; };
  if (!Z.exact) { const m = zoneMesh(id, id === 'moon' ? clayMaterial({ scale: 0.16, bump: 0.7, rough: 0.8 }) : W.landMat); m.position.x = -ox; group.add(m); F.push(m); }
  const extra = {}, props = () => { K.props(id); return true; };

  if (id === 'mine') {
    const glow = c => clayMaterial({ scale: 0.4, bump: 0.3, rough: 0.3, emissive: c, emissiveIntensity: 0.45 });
    for (const k in TRACK) { add('rail', M.rails(TRACK[k]), 0, 0, { y: 0 }); const t = M.trestles(TRACK[k], g); if (t) add('rail', t, 0, 0, { y: 0 }); }
    extra.cart = mesh(join(M.cartBody(), M.cartWheel()), 9.5, 13.5, { ry: -2.6 }); wall(9.5, 13.5, 1.3); thing('cart-back', 9.2, 12.6, 'Ride back up', { r: 3.4 });
    const cr = c => M.crystal(c);
    // two colours at the first split, on tall rocks beside the track
    [[-22, 66, 0xf0483e], [-14, 61.5, 0x2f8ff0], [-21, 46, 0x2fbf71]].forEach(([x, z, c]) => mesh(cr(c), x, z, { y: 9.4, s: 2.4, mat: glow(c) })); for (const [x, z] of [[-22, 66], [-14, 61.5], [-21, 46]]) add('rail', lathe([[2.4, -8], [1.6, 0], [1.3, 9], [0.6, 9.6]], 0x6d5a86, { seg: 14, lump: 0.3 }), x, z, { y: 0 });
    many(cr(0xa45be0), [[-20, -23, 2.6, 1], [20, -20, 2.2, 2], [62, -52, 2.8, 0], [40, -55, 2, 1], [-56, -52, 2.2, 3]], { mat: glow(0xa45be0) });
    add('in', M.heap(0x3a3548, 12), -13, -21, { s: 1.4, r: 1.7 }); thing('coal', -13, -21, 'Look at the heap', { r: 3.8 });
    mesh(M.candles(), 12, -25); wall(12, -25, 0.6); thing('candles', 12, -25, 'Look in the box', { r: 3 });
    for (const [x, z] of [[-7, 2], [8, -4], [-20, -10], [16, -28], [-34, -36], [36, -36]]) add('in', M.lamp(), x, z, { r: 0.35 });
    add('in', M.crate(), 9, -15, { r: 0.6 }); add('in', M.barrel(), 7.6, -16.4, { r: 0.6 }); add('in', M.bench(), 2, -16.6, { r: 0.9 });
    // the wall with the king: he counts three, one, two
    const fish = (x, y) => put(join(ball(0.28, 0.16, 0.06, 0xffd8a0, { seg: 10 }), put(ball(0.1, 0.14, 0.05, 0xffd8a0, { seg: 7 }), -0.32, 0, 0)), x, y, 0.42);
    add('in', join(box(7.4, 4, 0.8, 0x6d5a86, { round: 0.3, lump: 0.12 }), put(ball(0.5, 0.6, 0.08, 0xffb87a), -2.7, 1.9, 0.42), [-0.3, 0, 0.3].map(x => put(cone(0.13, 0.4, 0xffd23f, { seg: 7 }), -2.7 + x, 2.4, 0.42)), [fish(-1.4, 2.7), fish(-1.4, 2.1), fish(-1.4, 1.5), fish(0.6, 2.1), fish(2.6, 2.5), fish(2.6, 1.7)], [-0.4, 1.6].map(x => coil([[x, 1, 0.42], [x, 3.1, 0.42]], 0.05, 0xffd8a0, { seg: 6 }))), -50, -50, { ry: 0.35 }); for (const s of [-2.6, 0, 2.6]) wall(-50 + s, -50 - s * 0.35, 1); thing('mine-wall', -49.5, -47.5, 'Look at the pictures', { r: 4.5 });
    // four heaps: 2, 4, 8 and an empty one
    const one = lathe([[0.16, -0.1], [0.2, 0.55], [0.03, 0.85]], 0x5fd0ff, { seg: 6, lump: 0.02 }), P = []; [2, 4, 8].forEach((n, i) => { for (let k = 0; k < n; k++) P.push([46 + i * 5 + (k % 4) * 0.62 - 0.9, -53 + Math.floor(k / 4) * 0.75, 1, k]); }); many(one, P, { mat: glow(0x5fd0ff) }); add('in', mound(0x4a3c62), 61, -52.6, { s: 1.2 });
    add('in', join(box(1.5, 1, 1, 0x9a8ab0, { round: 0.14 }), put(ball(0.22, 0.22, 0.1, 0xffd23f), 0, 0.6, 0.52)), 53, -48, { r: 0.9 }); thing('mine-lock', 53, -47.4, 'Look at the stone box', { r: 3.4 });
    props(); for (const [c, n] of [[0xa45be0, 12], [0x2f9fe8, 12], [0xff6fa8, 8], [0x5fe0c0, 8]]) many(cr(c), spots(n * D, 70, (x, z) => z < 6, 0.6, 1.7), { mat: glow(c) });
    many(ball(0.8, 0.6, 0.7, 0x5d4d78, { seg: 10, lump: 0.15 }), spots(26 * D, 70, (x, z) => z < 6, 0.4, 1.4), { sink: 0.1 });
    { const bg = join(ball(0.25, 0.22, 0.3, 0x3a3048, { seg: 9 }), [-1, 1].map(s => put(ball(0.45, 0.05, 0.2, 0x4a3c62, { seg: 8 }), s * 0.5, 0.05, 0))); for (let i = 0; i < 8; i++) { const b = mesh(bg, 50, 60, { y: 14 }); live(t => { const a = t * 1.1 + i * 0.8, k = Math.floor(t * 12) / 12; b.position.set(50 + Math.cos(a) * (6 + i), 13 + Math.sin(k * 9 + i) * 0.6, 60 + Math.sin(a) * (5 + i)); b.rotation.set(0, -a, Math.sin(k * 15) * 0.5); }); } }
  }

  if (id === 'sunken') {
    const S = 0xd8e4d0, S2 = 0xb8d0c4;
    extra.spot = [2, 36];
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.26, x = Math.cos(a) * 15, z = Math.sin(a) * 15; add('city', M.column(i % 3 ? S : S2, i % 4 === 1 ? 2.4 : 5.2, i % 4 === 1), x, z, { r: 0.9 }); }
    add('city', lathe([[9.5, -0.2], [9.6, 0.1], [9, 0.16], [0.4, 0.17]], 0xe8dcb8, { seg: 32, lump: 0.05 }), 0, 0, { dy: 0.1 });
    // round houses
    const dome = c => join(lathe([[2.6, -0.2], [2.7, 0.3], [2.6, 2.2], [2, 3.6], [0.9, 4.4], [0.2, 4.6]], c, { seg: 22, lump: 0.08 }), put(box(1.2, 1.9, 0.4, 0x3a6a80, { round: 0.15, seg: 3 }), 0, 0, 2.55), [-1, 1].map(s => put(ball(0.42, 0.42, 0.16, 0xffe58a, { seg: 12 }), s * 1.55, 2, 2.05, { ry: s * 0.65 })), put(ball(0.35, 0.35, 0.35, 0xffd23f), 0, 4.8, 0));
    [[-24, 6, 1.4, 0xffb0a0], [-21, 24, 2.2, 0xbfe8f0], [24, 8, -1.6, 0xd8c8ff], [22, 26, -2.4, 0xffe2a8], [-27, -16, 0.9, 0xc0f0d0], [28, -13, -1, 0xffc0dc]].forEach(([x, z, ry, c]) => add('city', dome(c), x, z, { ry, r: 3 }));
    for (const x of [-9, 9]) for (const z of [-22, -30]) add('city', M.column(S, 5.4), x, z, { r: 0.9 });
    // the palace: a gate with a slab in it, and the throne behind
    add('palace', M.gate(S, 0xffd23f, 5, 6.4), 0, -40); for (const s of [-1, 1]) { add('palace', box(11, 5.4, 1.6, S2, { round: 0.25, seg: 9, lump: 0.1 }), s * 9.3, -40, { ry: s * 0.12 }); for (let i = 0; i < 5; i++) wall(s * (4 + i * 2.5), -40 - i * 0.2, 1.4); add('palace', lathe([[2.2, 0], [2.3, 0.4], [1.9, 7], [2.3, 7.6], [2.2, 8.2]], S, { seg: 18, lump: 0.08 }), s * 16, -41, { r: 2.3 }); add('palace', cone(2.6, 3.4, 0xff8fb8, { seg: 16 }), s * 16, -41, { dy: 8 }); add('palace', box(9, 4.6, 1.4, S2, { round: 0.25, seg: 8, lump: 0.1 }), s * 15, -51, { ry: Math.PI / 2 }); for (const z of [-45, -48, -51, -54, -57]) wall(s * 15, z, 1.5); }
    add('palace', box(30, 5.4, 1.6, S2, { round: 0.25, seg: 12, lump: 0.1 }), 0, -61); for (let x = -14; x <= 14; x += 2.6) wall(x, -61, 1.5);
    add('palace', join(box(2.2, 1, 1.8, 0xa45be0, { round: 0.2 }), put(box(2.2, 3.6, 0.6, 0xffd23f, { round: 0.25 }), 0, 0, -0.8), [-0.7, 0, 0.7].map(x => put(ball(0.25, 0.25, 0.25, 0xf0483e, { seg: 9 }), x, 3.7, -0.8))), 0, -58, { r: 1.4 }); { const fb = mesh(M.fishBody(0xff8f2b), 0, -57.6, { dy: 1.6, s: 1.6 }); live(t => { fb.rotation.y = Math.sin(t) * 0.5; }); }
    extra.slab = mesh(join(M.slab(0x8fb0b8, 5.4, 6), [-1.5, 0, 1.5].map(x => put(torus(0.5, 0.12, 0xffd23f), x, 1.7, 0.42, { rx: 1.571 }))), 0, -40); const cs = [-1.8, 0, 1.8].map(x => { const c = { x: ox + x, z: -40, r: 1.1 }; W.colliders.push(c); return c; }); cs.forEach((c, i) => only(i ? new THREE.Object3D() : extra.slab, f => !f.page6, c)); thing('palace', 0, -38, 'Look at the palace door', { r: 4 });
    const st = mesh(M.fallenStar(), -7, -3, { dy: 1.2, s: 1.1, mat: clayMaterial({ scale: 0.5, bump: 0.3, emissive: 0xffd040, emissiveIntensity: 0.5 }) }); st.rotation.z = 0.4; live(t => { st.rotation.y = Math.floor(t * 12) / 12 * 0.4; }); wall(-7, -3, 1.2); thing('star', -7, -3, 'Look at the star', { r: 3.6 });
    props(); for (const [c, n] of [[0xff6fa8, 22], [0xff8f2b, 18], [0xa45be0, 14]]) many(M.coral(c), spots(n * D, 62, (x, z) => Math.hypot(x, z) > 11 && !(Math.abs(x) < 5), 0.7, 2.2));
    many(M.weed(), spots(80 * D, 64, (x, z) => Math.hypot(x, z) > 12, 0.7, 1.9), { shadow: false }); many(ball(0.8, 0.55, 0.65, 0x7fb0a8, { seg: 10, lump: 0.16 }), spots(24 * D, 62, (x, z) => Math.hypot(x, z) > 12, 0.5, 1.6), { sink: 0.1 });
    [0xff8f2b, 0xffd23f, 0xff6fa8, 0x9bd136].forEach((c, k) => { const geo = M.fishBody(c); for (let i = 0; i < 6; i++) { const f = mesh(geo, 0, 0, { y: 8, s: 1.2, mat: W.small, shadow: false }), cx = Math.cos(k * 1.7) * 24, cz = Math.sin(k * 1.7) * 24; live(t => { const a = t * 0.35 + i * 0.22 + k; f.position.set(cx + Math.cos(a) * (12 + i % 3), 6.5 + k + Math.sin(t * 1.4 + i) * 0.5, cz + Math.sin(a) * (12 + i % 3)); f.rotation.y = -a + Math.sin(Math.floor(t * 12) / 12 * 8 + i) * 0.2; }); } });
    { const geo = ball(0.16, 0.16, 0.16, 0xe8fbff, { seg: 8, lump: 0 }), m = new THREE.MeshStandardMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.6, roughness: 0.1 }); for (let i = 0; i < 26; i++) { const b = mesh(geo, 0, 0, { y: 0, mat: m, shadow: false, s: 0.7 + (i % 4) * 0.3 }), x = Math.cos(i * 2.4) * (8 + i * 1.6), z = Math.sin(i * 2.4) * (8 + i * 1.6), y = g(x, z); live(t => { const u = (t * 0.12 + i * 0.137) % 1; b.position.set(x + Math.sin(t * 2 + i) * 0.4, y + u * 16, z); }); } }
  }

  if (id === 'sky') {
    SKY_ISLES.forEach(([x, z, R, h]) => { const m = mesh(M.islandBase(R, h), x, z, { y: h, mat: W.landMat }); F.push(m); });
    SKY_BRIDGES.forEach(([i, j]) => { const a = SKY_ISLES[i], b = SKY_ISLES[j], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), P = []; for (let d = a[2] - 1; d <= l - b[2] + 1; d += 0.72) P.push([d, 0]); const G = P.map(([d], n) => { const x = a[0] + dx * d / l, z = a[1] + dz * d / l; return put(box(3, 0.16, 0.6, n % 2 ? 0xe0a860 : 0xc98a4b, { round: 0.05, seg: 2 }), x, g(x, z) - 0.1, z, { ry }); }); const rope = s => coil(P.filter((_, n) => n % 4 === 0 || n === P.length - 1).map(([d]) => { const x = a[0] + dx * d / l, z = a[1] + dz * d / l; return [x + dz / l * s, g(x, z) + 1, z - dx / l * s]; }), 0.07, 0xfff2dc, { seg: 6 }); const m = mesh(join(G, rope(1.5), rope(-1.5)), 0, 0, { y: 0 }); F.push(m); });
    W.vent(K, group, 'vent-gold-sky', 9, 19, 0xffc928);
    add('sky', M.hut(0xffe2f0, 0x7fb0f0), -38, 3, { ry: 1.2, r: 1.9 }); add('sky', M.hut(0xe0f0ff, 0xff9fc0), 46, -8, { ry: -0.8, r: 1.9 }); add('sky', M.bench(), -29, 4, { ry: -2, r: 0.9 }); add('sky', tent(), 14, -24, { ry: -0.8, r: 2.2 });
    const blk = extra.black = mesh(M.blackEnv(), 50, 4); wall(50, 4, 1.4); live(t => { blk.rotation.z = Math.sin(t * 0.8) * 0.02; }); only(blk, f => !f.done);
    // three bells
    [[-3.6, 1.5, 0xe0a63c], [0.4, 1.05, 0xffc928], [3.6, 0.68, 0xfff0a0]].forEach(([dx, s, c]) => add('sky', M.bellOn(s, c), 4 + dx, -39, { r: 1 })); add('sky', join(box(1.1, 0.7, 0.8, 0xc98a4b, { round: 0.1 }), put(ball(0.16, 0.16, 0.08, 0xffd23f), 0, 0.45, 0.42)), 9.6, -38, { r: 0.7 }); thing('bells', 4.4, -37.4, 'Play the bells', { r: 4.4 });
    add('sky', sign(), 2, -25, { ry: 0.2, r: 0.4 }); thing('note-bells', 2, -25, 'Read the note', { r: 3 });
    props(); many(treeA(0xff9fc8, 0xffc0dc), spots(16 * D, 60, (x, z) => Math.hypot(x, z - 28) > 6 && Math.hypot(x - 5, z + 33) > 10 && Math.hypot(x - 42, z - 1) > 5 && SKY_ISLES.some(i => Math.hypot(x - i[0], z - i[1]) < i[2] - 2.5), 0.8, 1.2).map(p => { wall(p[0], p[1], 0.6); return p; }));
    for (const c of [0xffd23f, 0xff6fa8, 0xa77bf0]) many(join(coil([[0, -0.1, 0], [0.03, 0.42, 0]], 0.035, 0x3f9a45, { seg: 5, steps: 2 }), [0, 1, 2, 3, 4].map(i => put(ball(0.11, 0.05, 0.08, c, { seg: 6, rows: 4 }), Math.cos(i * 1.257) * 0.12, 0.45, Math.sin(i * 1.257) * 0.12))), spots(26 * D, 62, () => true, 0.9, 1.7), { shadow: false });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 30 + (i % 6) * 16, m = mesh(W.cloudGeo, 0, 0, { y: 0, mat: W.skyMat, shadow: false, s: 1.2 + (i % 3) * 0.7 }); live(t => { m.position.set(Math.cos(a) * d + Math.sin(t * 0.05 + i) * 6, (i % 5) * 5 - 20, Math.sin(a) * d); }); }
  }

  if (id === 'moon') {
    add('m', M.pad(), -6, 22); extra.rocket = mesh(M.rocketBody(), -6, 22, { dy: 0.35 }); wall(-6, 22, 2.4); thing('rocket-back', -6, 22, 'Get in the rocket', { r: 5 });
    add('m', flagpole(0xf0483e), 11, 21, { r: 0.4 }); thing('moon-flag', 11, 21, 'Look at the flag', { r: 3 });
    // three trails of boot prints
    const trail = (kind, x0, z0, a, turn, n, idn) => { const L = []; let x = x0, z = z0; for (let i = 0; i < n; i++) { L.push([x + Math.cos(a) * (i % 2 ? 0.35 : -0.35), z - Math.sin(a) * (i % 2 ? 0.35 : -0.35), 1.25, a, g(x, z) + 0.05]); x += Math.sin(a) * 1.7; z += Math.cos(a) * 1.7; a += turn; } many(M.footprint(kind), L, { shadow: false }); thing(idn, x0, z0, 'Follow these prints', { r: 3 }); };
    trail('toes', -9, -3, -2.2, 0.05, 15, 'prints-toes'); trail('star', 1, -8, 2.8, 0.05, 14, 'prints-star'); trail('plain', 11, 1, 1.8, 0.05, 14, 'prints-plain');
    props(); many(ball(0.9, 0.7, 0.8, 0xc9b894, { seg: 11, lump: 0.2 }), spots(46 * D, 58, (x, z) => Math.hypot(x - 1, z) > 9, 0.4, 2.1).map(p => { if (p[2] > 1) wall(p[0], p[1], p[2] * 0.75); return p; }), { sink: 0.15 });
    add('m', join(M.hut(0xf6f0d8, 0x8fd9ea), put(coil([[0, 3.4, 0], [0.1, 4.6, 0]], 0.05, 0x7d8794), 0, 0, 0), put(ball(0.2, 0.2, 0.2, 0xf0483e), 0.1, 4.7, 0)), 9, 11, { ry: -1, r: 1.9 });
    const e = mesh(M.bigEye(), 34, -100, { y: 42, s: 1.3, shadow: false }); live(t => { e.rotation.y = t * 0.03; }); // home
    { const P = new Float32Array(900); for (let i = 0; i < 300; i++) { const a = r() * 6.283, y = r() * 0.9 + 0.02, q = Math.sqrt(1 - y * y) * 330; P[i * 3] = Math.cos(a) * q; P[i * 3 + 1] = y * 330; P[i * 3 + 2] = Math.sin(a) * q; } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); group.add(new THREE.Points(G, new THREE.PointsMaterial({ color: 0xfff6d8, size: 3, sizeAttenuation: false, fog: false }))); }
  }

  if (id === 'source') {
    add('s', M.gate(0xe8d2b0, 0xffd23f, 8, 9), 0, -30); extra.slab = mesh(M.slab(0xa9988a, 8.6, 8.6), 0, -30); const cs = [-3.4, -1.2, 1.2, 3.4].map(x => { const c = { x: ox + x, z: -30, r: 1.4 }; W.colliders.push(c); return c; }); cs.forEach((c, i) => only(i ? new THREE.Object3D() : extra.slab, f => !f.done, c)); for (const s of [-1, 1]) wall(s * 4.6, -30, 1.2);
    thing('source-door', 0, -28.2, 'Look at the great door', { r: 4 });
    const ring = [0xffd23f, 0x2fa7b5, 0xf0483e, 0x2fbf71, 0xa45be0, 0xff8f2b, 0x2f7fe0]; ring.forEach((c, i) => { const a = (i / 7) * 6.283, m = mesh(ball(0.42, 0.42, 0.14, c, { seg: 14 }), Math.sin(a) * 2.6, -29.5, { y: g(0, -30) + 5 + Math.cos(a) * 2.6 }); only(m, f => !f.done); });
    add('s', tent(), -5.4, -17, { ry: 0.9, r: 2.2 }); add('s', M.crate(), 7, -17, { r: 0.6 }); add('s', M.lamp(), 6.4, -24, { r: 0.35 }); add('s', M.lamp(), -6.4, -24, { r: 0.35 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add('s', M.column(0xe8d2b0, 4 + (i % 3), i % 3 === 1), s * (8.6 - i * 0.12), 12 - i * 6, { r: 0.8 });
    props(); many(M.crystal(0x8fe0f0), spots(24 * D, 60, () => true, 0.6, 1.6)); many(ball(0.8, 0.6, 0.7, 0xb99a68, { seg: 10, lump: 0.15 }), spots(28 * D, 50, (x, z) => Math.abs(x) > 3, 0.4, 1.3), { sink: 0.1 }); add('s', holed(3, 0xc9b094), -11, 28, { r: 1 }); add('s', holed(2, 0xc9b094), 12, 24, { r: 1 });
    // the spring behind the door, and the water that comes out of it
    const wm = clayMaterial({ color: WET, vertexColors: false, scale: 0.22, bump: 0.9, rough: 0.2, boil: (extra.flow = { value: new THREE.Vector3() }) }); extra.water = new THREE.Group(); group.add(extra.water); extra.water.position.y = g(0, -54);
    const pool = new THREE.Mesh(ball(17, 0.8, 17, WET, { seg: 40, lump: 0.1 }), wm), river = new THREE.Mesh(box(6.4, 0.9, 1, WET, { round: 0.3, seg: 8, lump: 0 }), wm); pool.position.set(0, 0, -56); river.position.set(0, -0.2, -40); extra.water.add(pool, river); extra.river = river;
    extra.jets = [[0, -58, 1.6, 15], [-7, -54, 0.9, 9], [7, -54, 0.9, 9]].map(([x, z, R, h]) => { const j = new THREE.Mesh(join(lathe([[R, -0.4], [R * 0.6, h * 0.3], [R * 0.7, h * 0.75], [R * 1.7, h], [R * 2.4, h * 0.86], [R * 2, h * 0.95], [R * 0.5, h * 1.06]], WET, { seg: 18, lump: 0.15 })), wm); j.position.set(x, 0, z); extra.water.add(j); return j; });
    extra.setFlow = u => { extra.water.visible = u > 0; const k = Math.max(0.01, Math.min(1, u * 2)); extra.jets.forEach((j, i) => { j.scale.set(1, k * (1 + Math.sin(u * 40 + i) * 0.06), 1); }); pool.scale.set(k, 1, k); const L = Math.max(0.01, (u - 0.45) / 0.55) * 82; river.scale.z = L; river.position.z = -44 + L / 2; };
    live(t => { const k = Math.floor(t * 12) / 12; extra.flow.value.set(0, 0, -k * 0.5); extra.jets.forEach((j, i) => { if (extra.done) j.scale.y = 1 + Math.sin(k * 6 + i * 2) * 0.07; }); }); extra.setFlow(0);
  }

  for (const k in PEOPLE) if (PEOPLE[k].zone === id) K.person(k, PEOPLE[k]);
  for (const t of TREASURES) if (t.zone === id && !t.hidden) K.treasure(t);
  K.flush();
  return (W.zones[id] = { id, group, floors: F, ...extra });
}
