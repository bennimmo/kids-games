// The Edge of the Map: explorers you draw yourself.
// A drawn loop is puffed up into clay. Lines pulled out of it become arms, legs, ears or tails.
// Bits (eyes, hats, moustaches...) are stuck on anywhere.
// Saved as look.draw = { c, b: [x, y, ...], limbs: [{ c, w, p }], blobs: [{ c, p }], marks: [{ c, p }], bits: [{ k, x, y, s, r, c }] }
// in hundredths, with (0, 0) at the middle of the body.
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, coil, cone, torus, box, lathe, put, join, tint, noise3, clamp } from './clay.js';
import { COLORS, hatParts, propeller, material, gloss } from './explorer.js';

const CAP = { limbs: 12, blobs: 6, marks: 14, bits: 32 };
const un = a => { const o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i] / 100, a[i + 1] / 100]); return o; };
export const pack = pts => pts.flatMap(p => [Math.round(p[0] * 100), Math.round(p[1] * 100)]);
const len = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
export const area = p => { let a = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; a += q[0] * n[1] - n[0] * q[1]; }); return Math.abs(a / 2); };
// n evenly spaced points along a line (or round a loop)
export function even(pts, n, loop = false) {
  const p = loop ? [...pts, pts[0]] : pts, L = len(p) || 1e-6, out = []; let i = 1, at = 0;
  for (let k = 0; k < n; k++) {
    const want = L * k / (loop ? n : n - 1); let seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    while (at + seg < want && i < p.length - 1) { at += seg; i++; seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); }
    const t = seg ? clamp((want - at) / seg, 0, 1) : 0; out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]);
  }
  return out;
}
export const calm = (p, loop, times = 2) => { for (let k = 0; k < times; k++) p = p.map((q, i) => { if (!loop && (!i || i === p.length - 1)) return q; const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + q[0] * 2 + b[0]) / 4, (a[1] + q[1] * 2 + b[1]) / 4]; }); return p; };

function wind(poly, x, y) { // not zero = inside, even where the line crosses itself
  let w = 0; for (let i = 0; i < poly.length; i++) { const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length], s = (bx - ax) * (y - ay) - (x - ax) * (by - ay); if (ay <= y) { if (by > y && s > 0) w++; } else if (by <= y && s < 0) w--; } return w;
}

// how much paper a loop covers (a figure of eight counts both halves)
function cover(p) { const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y; let n = 0; for (let i = 0; i < 400; i++) if (wind(p, x + (i % 20 + 0.5) / 20 * w, y + ((i / 20 | 0) + 0.5) / 20 * h)) n++; return n / 400 * w * h; }

// A puffed-up shape: how thick it is everywhere, and its outline.
export function puffed(poly, { depth = 0.9, cell = 0 } = {}) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const h = cell || Math.max(x1 - x0, y1 - y0, 0.2) / 32, nx = Math.ceil((x1 - x0) / h) + 7, ny = Math.ceil((y1 - y0) / h) + 7, ox = x0 - 3 * h, oy = y0 - 3 * h, N = nx * ny;
  const segs = poly.map((a, i) => [a, poly[(i + 1) % poly.length]]).filter(([a, b]) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[1] - a[1]) / l * h * 0.3, v = -(b[0] - a[0]) / l * h * 0.3; return !(wind(poly, mx + u, my + v) && wind(poly, mx - u, my - v)); });
  const dist = (x, y) => { let m = 1e9; for (const [a, b] of segs) { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), q = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); if (q < m) m = q; } return wind(poly, x, y) ? m : -m; };
  const d = new Float32Array(N), u = new Float32Array(N), s = new Float32Array(N);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) d[j * nx + i] = dist(ox + i * h, oy + j * h);
  // like a soap film blown up from inside: thick in the middle, thin at the edge
  for (let k = 0; k < 160; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (d[q] > 0) u[q] += 1.86 * ((u[q - 1] + u[q + 1] + u[q - nx] + u[q + nx] + 4 * h * h) / 4 - u[q]); }
  // carry the slope out past the edge, so the outline is smooth and not stepped
  const ok = new Uint8Array(N); for (let q = 0; q < N; q++) if (d[q] > 1.4 * h) { s[q] = u[q] / d[q]; ok[q] = 1; }
  if (!ok.some(Boolean)) for (let q = 0; q < N; q++) if (d[q] > 0) { s[q] = Math.max(u[q] / d[q], h); ok[q] = 1; }
  for (let k = 0; k < 8; k++) { const was = ok.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (was[q]) continue; let a = 0, n = 0; for (const o of [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1]) if (was[q + o]) { a += s[q + o]; n++; } if (n) { s[q] = a / n; ok[q] = 1; } } }
  for (let q = 0; q < N; q++) if (d[q] <= 1.4 * h) u[q] = d[q] * (s[q] || h);
  const grid = (a, x, y) => { const fx = clamp((x - ox) / h, 0, nx - 1.001), fy = clamp((y - oy) / h, 0, ny - 1.001), i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, q = j * nx + i; return (a[q] * (1 - tx) + a[q + 1] * tx) * (1 - ty) + (a[q + nx] * (1 - tx) + a[q + nx + 1] * tx) * ty; };
  let top = 0; for (const v of u) top = Math.max(top, v);
  const dep = Math.min(depth, 0.72 / Math.sqrt(top || 1));
  return { x0, x1, y0, y1, h, nx, ny, ox, oy, u, dep, thick: Math.sqrt(top) * dep, poly, dist,
    front: (x, y) => Math.sqrt(Math.max(0, grid(u, x, y))) * dep,
    out: (x, y) => { const e = h, a = dist(x - e, y) - dist(x + e, y), b = dist(x, y - e) - dist(x, y + e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; },
    row: y => { let a = 1e9, b = -1e9; for (let i = 0; i <= 60; i++) { const x = x0 + (x1 - x0) * i / 60; if (wind(poly, x, y)) { a = Math.min(a, x); b = Math.max(b, x); } } return a > b ? null : [a, b]; } };
}
// ...and its clay skin (surface nets)
export function puffMesh(S, color, { lump = 0.02, seed = 3, paint = null } = {}) {
  const { h, nx, ny, ox, oy, u, dep, thick } = S, m = Math.ceil(thick / h) + 2, nz = m * 2 + 1, N = nx * ny, f = (i, j, k) => { const z = (k - m) * h / dep; return u[j * nx + i] - z * z; };
  const id = new Int32Array(N * nz).fill(-1), V = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; let neg = 0; for (let q = 0; q < 8; q++) { const v = f(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); c.push(v); if (v < 0) neg++; }
    if (!neg || neg === 8) continue; let X = 0, Y = 0, Z = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const e = a | b; if ((c[a] < 0) === (c[e] < 0)) continue; const t = c[a] / (c[a] - c[e]); X += (a & 1) + (b === 1 ? t : 0); Y += (a >> 1 & 1) + (b === 2 ? t : 0); Z += (a >> 2) + (b === 4 ? t : 0); n++; }
    id[(k * ny + j) * nx + i] = V.length / 3; V.push(ox + (i + X / n) * h, oy + (j + Y / n) * h, (k + Z / n - m) * h);
  }
  const at = (i, j, k) => id[(k * ny + j) * nx + i], quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = f(i, j, k) >= 0;
    if (a !== f(i + 1, j, k) >= 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k), !a);
    if (a !== f(i, j + 1, k) >= 0) quad(at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1), !a);
    if (a !== f(i, j, k + 1) >= 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k), !a);
  }
  const g = new THREE.BufferGeometry(), P = new Float32Array(V); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const M = g.attributes.normal.array; for (let i = 0; i < P.length; i += 3) { const v = lump * (noise3(P[i] * 2.4 + seed, P[i + 1] * 2.4, P[i + 2] * 2.4) + 0.4 * noise3(P[i] * 6, P[i + 1] * 6 + seed, P[i + 2] * 6)); P[i] += M[i] * v; P[i + 1] += M[i + 1] * v; P[i + 2] += M[i + 2] * v; }
  g.computeVertexNormals(); return tint(g, color, paint);
}

// ---------------------------------------------------------------- bits you can stick on
// at: face = on the front, edge = pokes out of the side, hat = sits on top, back = behind, wrap = goes all the way round
const W = 0xfffdf6, K = 0x1b1a24, INK = 0x40202c, smoothBall = (a, b, c, col) => ball(a, b, c, col, { seg: 16, lump: 0 });
const eye = (r, p) => [smoothBall(r, r, r * 0.8, W), put(smoothBall(p, p, p * 0.5, K), 0, -r * 0.05, r * 0.68), put(smoothBall(p * 0.32, p * 0.32, p * 0.2, W), p * 0.35, p * 0.35, r * 0.68 + p * 0.42)];
const star = (n, r, r2, d, c) => puffMesh(puffed(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, q = i % 2 ? r2 : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), { depth: d, cell: r / 9 }), c, { lump: 0.004 });
const roll = (p, r, c, o = {}) => coil(p, r, c, { seg: 7, ...o });
export const BITS = {
  eye: { tab: 'eyes', at: 'face', name: 'Eye', r: 0.18, g: () => eye(0.18, 0.09) },
  bigeye: { tab: 'eyes', at: 'face', name: 'Big eye', r: 0.28, g: () => eye(0.28, 0.13) },
  dot: { tab: 'eyes', at: 'face', name: 'Dot eye', r: 0.08, g: () => [smoothBall(0.07, 0.085, 0.05, K)] },
  sleepy: { tab: 'eyes', at: 'face', name: 'Sleepy eye', r: 0.19, g: () => eye(0.18, 0.09), m: c => [put(ball(0.2, 0.13, 0.18, c, { seg: 14 }), 0, 0.09, 0)] },
  cross: { tab: 'eyes', at: 'face', name: 'Grumpy eye', r: 0.19, g: () => eye(0.18, 0.09), m: c => [put(box(0.4, 0.1, 0.2, c, { round: 0.045, seg: 2, lump: 0.01 }), 0, 0.07, 0.04, { rz: -0.35 })] },
  shades: { tab: 'eyes', at: 'face', name: 'Sunglasses', r: 0.3, g: () => [-1, 1].map(s => put(smoothBall(0.17, 0.13, 0.05, 0x24222e), s * 0.18, 0, 0.1)), m: c => [roll([[-0.42, 0.05, -0.02], [-0.2, 0.1, 0.1], [0, 0.07, 0.12], [0.2, 0.1, 0.1], [0.42, 0.05, -0.02]], 0.03, c)] },
  brow: { tab: 'eyes', at: 'face', name: 'Eyebrow', r: 0.14, m: c => [roll([[-0.13, -0.02, 0.01], [0, 0.03, 0.035], [0.13, -0.02, 0.01]], 0.045, c)] },
  smile: { tab: 'mouths', at: 'face', name: 'Smile', r: 0.17, m: () => [roll([[-0.17, 0.05, 0], [-0.08, -0.03, 0.02], [0, -0.05, 0.02], [0.08, -0.03, 0.02], [0.17, 0.05, 0]], 0.026, INK)] },
  grin: { tab: 'mouths', at: 'face', name: 'Grin', r: 0.18, m: () => [ball(0.18, 0.1, 0.05, 0x5a1f30, { seg: 14 }), put(box(0.24, 0.055, 0.035, W, { round: 0.015, seg: 2, lump: 0 }), 0, 0.02, 0.035)] },
  tongue: { tab: 'mouths', at: 'face', name: 'Tongue out', r: 0.17, m: () => [ball(0.16, 0.08, 0.045, 0x5a1f30, { seg: 14 }), put(ball(0.07, 0.12, 0.04, 0xff7f9f, { seg: 12 }), 0.03, -0.08, 0.04, { rx: -0.2 })] },
  oh: { tab: 'mouths', at: 'face', name: 'Oh!', r: 0.09, m: () => [ball(0.075, 0.095, 0.04, INK, { seg: 12 })] },
  wavy: { tab: 'mouths', at: 'face', name: 'Wavy', r: 0.17, m: () => [roll([[-0.18, 0, 0], [-0.09, 0.04, 0.015], [0, -0.025, 0.02], [0.09, 0.04, 0.015], [0.18, 0, 0]], 0.026, INK)] },
  fang: { tab: 'mouths', at: 'face', name: 'Fang', r: 0.08, m: () => [put(cone(0.05, 0.15, W, { seg: 10 }), 0, 0.05, 0.02, { rx: Math.PI })] },
  moustache: { tab: 'mouths', at: 'face', name: 'Moustache', r: 0.24, m: c => [-1, 1].map(s => roll([[0, 0, 0.05], [s * 0.12, 0.02, 0.06], [s * 0.23, -0.05, 0.02], [s * 0.31, 0.05, 0]], 0.07, c, { r1: 0.02 })) },
  beard: { tab: 'mouths', at: 'face', name: 'Beard', r: 0.24, m: c => [[-0.2, 0, 0.2], [-0.1, -0.06, 0.28], [0, -0.08, 0.32], [0.1, -0.06, 0.28], [0.2, 0, 0.2]].map(([x, y, l]) => roll([[x, y, 0.02], [x * 0.9, y - l * 0.5, 0.07], [x * 0.7, y - l, 0.05]], 0.075, c, { r1: 0.025 })) },
  nose: { tab: 'mouths', at: 'face', name: 'Nose', r: 0.09, m: c => [put(ball(0.085, 0.075, 0.08, c, { seg: 12 }), 0, 0, 0.03)] },
  longnose: { tab: 'mouths', at: 'face', name: 'Long nose', r: 0.12, m: c => [coil([[0, 0, -0.05], [0, -0.02, 0.18], [0, -0.08, 0.34]], 0.075, c, { r1: 0.065 })] },
  beak: { tab: 'mouths', at: 'face', name: 'Beak', r: 0.13, m: c => [put(cone(0.13, 0.34, c), 0, 0, -0.03, { rx: Math.PI / 2 })], c: 5 },
  explorer: { tab: 'hats', at: 'hat', name: 'Explorer' }, beanie: { tab: 'hats', at: 'hat', name: 'Beanie' }, tophat: { tab: 'hats', at: 'hat', name: 'Top hat' },
  crown: { tab: 'hats', at: 'hat', name: 'Crown', need: 3 }, pirate: { tab: 'hats', at: 'hat', name: 'Pirate', need: 6 }, propeller: { tab: 'hats', at: 'hat', name: 'Propeller', need: 10 },
  viking: { tab: 'hats', at: 'hat', name: 'Viking', need: 15 }, wizard: { tab: 'hats', at: 'hat', name: 'Wizard', need: 20 }, chef: { tab: 'hats', at: 'hat', name: 'Chef', need: 28 }, pilot: { tab: 'hats', at: 'hat', name: "Wren's hat", need: 40 },
  bow: { tab: 'hats', at: 'face', name: 'Bow', r: 0.2, m: c => [...[-1, 1].map(s => put(ball(0.13, 0.1, 0.06, c, { seg: 12 }), s * 0.13, 0, 0.05, { rz: s * 0.35 })), put(ball(0.055, 0.06, 0.06, c, { seg: 10 }), 0, 0, 0.08)], c: 7 },
  flower: { tab: 'hats', at: 'face', name: 'Flower', r: 0.17, m: c => [...[0, 1, 2, 3, 4].map(i => put(ball(0.08, 0.08, 0.04, c, { seg: 10 }), Math.sin(i * 1.257) * 0.1, Math.cos(i * 1.257) * 0.1, 0.03)), put(ball(0.06, 0.06, 0.05, 0xffd23f, { seg: 10 }), 0, 0, 0.06)], c: 7 },
  bear: { tab: 'ears', at: 'edge', name: 'Round ear', r: 0.17, own: 1, m: c => [put(ball(0.17, 0.18, 0.09, c), 0, 0.08, 0), put(ball(0.1, 0.11, 0.05, 0xffb3b8, { seg: 10 }), 0, 0.09, 0.06)] },
  cat: { tab: 'ears', at: 'edge', name: 'Pointy ear', r: 0.17, own: 1, m: c => [put(cone(0.18, 0.36, c), 0, -0.06, 0, { s: [1, 1, 0.55] }), put(cone(0.1, 0.23, 0xffb3b8), 0, -0.01, 0.06, { s: [1, 1, 0.5] })] },
  bunny: { tab: 'ears', at: 'edge', name: 'Long ear', r: 0.2, own: 1, m: c => [coil([[0, -0.08, 0], [0, 0.26, 0.01], [0.04, 0.58, -0.04]], 0.1, c, { r1: 0.075 }), roll([[0, 0.08, 0.065], [0, 0.28, 0.075], [0.03, 0.5, 0.025]], 0.045, 0xffb3b8)] },
  horn: { tab: 'ears', at: 'edge', name: 'Horn', r: 0.14, m: c => [coil([[0, -0.08, 0], [0.04, 0.14, 0], [0, 0.36, 0]], 0.09, c, { r1: 0.025 })], c: 10 },
  feeler: { tab: 'ears', at: 'edge', name: 'Feeler', r: 0.14, m: c => [roll([[0, -0.06, 0], [0.03, 0.22, 0.02], [0.1, 0.38, 0.06]], 0.03, 0x4a4f63), put(ball(0.085, 0.085, 0.085, c, { seg: 12 }), 0.11, 0.42, 0.07)] },
  tuft: { tab: 'ears', at: 'edge', name: 'Hair', r: 0.18, m: c => [-0.5, 0, 0.5].map(a => roll([[a * 0.08, -0.06, 0], [a * 0.3, 0.18, 0], [a * 0.62, 0.32 - Math.abs(a) * 0.16, 0.05]], 0.065, c, { r1: 0.02 })), c: 9 },
  spike: { tab: 'ears', at: 'edge', name: 'Spike', r: 0.12, m: c => [put(cone(0.11, 0.3, c, { seg: 10 }), 0, -0.06, 0)], c: 5 },
  wing: { tab: 'ears', at: 'edge', name: 'Wing', r: 0.24, m: c => [0, 1, 2].map(i => put(ball(0.09, 0.27 - i * 0.045, 0.05, c, { seg: 12 }), 0.02 - i * 0.1, 0.2 - i * 0.05, -0.08 - i * 0.02, { rz: 0.15 + i * 0.4 })), c: 10 },
  scarf: { tab: 'extras', at: 'wrap', name: 'Scarf', c: 6 },
  pack: { tab: 'extras', at: 'back', name: 'Backpack', r: 0.3, m: c => [put(box(0.52, 0.55, 0.3, 0xb9743c, { round: 0.12, seg: 3 }), 0, -0.3, -0.12), put(box(0.36, 0.22, 0.12, 0xd9944f, { round: 0.05, seg: 2 }), 0, -0.24, -0.3), roll([[-0.36, 0.3, -0.12], [0.36, 0.3, -0.12]], 0.11, c)], c: 6 },
  spot: { tab: 'extras', at: 'face', name: 'Spot', r: 0.11, m: c => [ball(0.12, 0.12, 0.035, c, { seg: 12 })], c: 4 },
  cheek: { tab: 'extras', at: 'face', name: 'Cheek', r: 0.08, m: c => [ball(0.08, 0.06, 0.03, c, { seg: 10 })], c: 7 },
  star: { tab: 'extras', at: 'face', name: 'Star', r: 0.16, m: c => [put(star(5, 0.17, 0.085, 0.7, c), 0, 0, 0.02)], c: 4 },
  heart: { tab: 'extras', at: 'face', name: 'Heart', r: 0.16, m: c => [put(puffMesh(puffed(Array.from({ length: 26 }, (_, i) => { const t = i / 26 * 6.283; return [0.0098 * 16 * Math.sin(t) ** 3, 0.0098 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }), { depth: 0.7, cell: 0.018 }), c, { lump: 0.004 }), 0, 0, 0.02)], c: 6 },
  button: { tab: 'extras', at: 'face', name: 'Button', r: 0.09, m: c => [ball(0.085, 0.085, 0.035, c, { seg: 14 }), ...[-1, 1].map(s => put(ball(0.016, 0.016, 0.012, K, { seg: 7 }), s * 0.028, 0, 0.034))], c: 4 },
  bowtie: { tab: 'extras', at: 'face', name: 'Bow tie', r: 0.2, m: c => [...[-1, 1].map(s => put(cone(0.11, 0.22, c, { seg: 10 }), s * 0.2, 0, 0.05, { rz: s * Math.PI / 2 })), put(ball(0.05, 0.06, 0.06, 0xffd23f, { seg: 10 }), 0, 0, 0.07)], c: 6 },
};
export const BIT_TABS = [['eyes', 'Eyes'], ['mouths', 'Faces'], ['hats', 'Hats'], ['ears', 'Ears'], ['extras', 'Extras']];

function bitGeo(b, S) { // -> { clay: [], shiny: [] } standing at 0,0 and facing you
  const D = BITS[b.k], c = COLORS[b.c]; let clay = [], shiny = [];
  if (D.at === 'hat') clay = hatParts(b.k, 0.36, c);
  else if (D.at === 'wrap') {
    const q = S && S.row(b.y), rx = (q ? (q[1] - q[0]) / 2 : 0.4) * 1.02 + 0.02, rz = Math.max(0.12, S ? S.front(q ? (q[0] + q[1]) / 2 : 0, b.y) : 0.4) * 1.05;
    clay = [put(torus(1, 0.09 / Math.sqrt(rx * rz), c), 0, 0, 0, { s: [rx, Math.sqrt(rx * rz), rz] }), coil([[rx * 0.3, 0, rz * 0.98], [rx * 0.36, -0.16, rz + 0.08], [rx * 0.42, -0.32, rz + 0.03]], 0.075, c, { r1: 0.09 })];
  } else { if (D.m) clay = D.m(c); if (D.g) shiny = D.g(); }
  return { clay: clay.flat(9), shiny: shiny.flat(9) };
}
export function bitAt(b, S) { // where it sits on the body: [x, y, z, rx, ry, rz, size]
  const D = BITS[b.k], r = (b.r || 0) * Math.PI / 12, x = b.x, y = b.y, s = b.s;
  if (D.at === 'wrap') { const q = S.row(y); return [q ? (q[0] + q[1]) / 2 : x, y, 0, 0, 0, r, 1]; }
  if (D.at === 'hat') return [x, y, 0, 0, 0, r, s];
  if (D.at === 'back') return [x, y, -S.front(x, y), 0, 0, r, s];
  if (D.at === 'edge') { const [ox, oy] = S.out(x, y), flip = b.k === 'wing' && ox < 0; return [x, y, Math.min(0.06, S.front(x, y) * 0.3), 0, flip ? Math.PI : 0, (Math.atan2(-ox, oy) * (flip ? -1 : 1)) + r, s]; }
  const e = 0.05, z = S.front(x, y), gx = clamp((S.front(x + e, y) - S.front(x - e, y)) / (2 * e), -1.2, 1.2), gy = clamp((S.front(x, y + e) - S.front(x, y - e)) / (2 * e), -1.2, 1.2);
  return [x, y, z - (D.r > 0.15 && D.g ? D.r * s * 0.25 : 0.005), Math.atan(gy) * 0.75, -Math.atan(gx) * 0.75, r, s];
}
const setAt = (o, [x, y, z, rx, ry, rz, s]) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.setScalar(s); };
export function bitGroup(b, S, shadow = true) {
  const G = new THREE.Group(), { clay, shiny } = bitGeo(b, S);
  for (const [l, m] of [[clay, material()], [shiny, gloss()]]) if (l.length) { const k = new THREE.Mesh(join(l), m); k.castShadow = shadow; G.add(k); }
  if (b.k === 'propeller') { const p = propeller(); p.position.y = 0.48; G.add(p); G.userData.prop = p; }
  if (S) setAt(G, bitAt(b, S)); G.userData.bit = b; return G;
}

// ---------------------------------------------------------------- what a drawn line means
export function limbKind(p, S) { const a = p[0], b = p[p.length - 1], H = S.y1 - S.y0, dx = Math.abs(b[0] - a[0]), dy = b[1] - a[1]; return dy < 0 && -dy > dx * 0.8 && a[1] < S.y0 + H * 0.42 ? 'leg' : dy > 0 && a[1] > S.y0 + H * 0.62 && dy > dx * 0.7 ? 'top' : 'arm'; }
export function readLine(pts, S) {
  const L = len(pts), inn = pts.map(p => S.dist(p[0], p[1])), inside = inn.filter(d => d > -0.02).length / pts.length;
  if (inside > 0.9) return L < 0.07 ? { spot: pts[0] } : { mark: even(pts, clamp(Math.round(L / 0.09), 4, 14)) };
  if (L < 0.12) return null;
  const a = pts[0], b = pts[pts.length - 1];
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < L * 0.22 && area(pts) > 0.025) { // a loop: another lump of clay, pushed on
    let p = calm(even(pts, 28, true), true, 2); const near = p.reduce((m, q) => { const d = S.dist(...q); return d > m[0] ? [d, q] : m; }, [-1e9, null]);
    if (near[0] < 0.06) { const o = S.out(...near[1]), k = 0.06 - near[0]; p = p.map(q => [q[0] - o[0] * k, q[1] - o[1] * k]); }
    return { blob: p };
  }
  let p = inn[0] >= inn[inn.length - 1] ? pts : [...pts].reverse(); const d = p.map(q => S.dist(...q));
  let i = 0; if (d[0] > 0) { while (i < p.length - 1 && d[i + 1] > 0) i++; }
  p = p.slice(i); const o = S.out(...p[0]), k = 0.1 - S.dist(...p[0]); p = [[p[0][0] - o[0] * k, p[0][1] - o[1] * k], ...p.slice(d[0] > 0 ? 1 : 0)];
  if (len(p) < 0.14 || p.length < 2) return null;
  return { limb: calm(even(p, 8), false, 1) };
}

// ---------------------------------------------------------------- the whole explorer
export function limbMesh(l, S, bodyC) {
  const p = Array.isArray(l.p[0]) ? l.p : un(l.p), c = COLORS[l.c], kind = limbKind(p, S), o = p[0], n = p.length - 1, r = l.w / 100, q = p.map(([x, y], i) => [x - o[0], y - o[1], kind === 'arm' ? i / n * 0.1 : 0]), e = q[n], parts = [coil(q, r, c, { r1: kind === 'top' ? r * 0.75 : r * 1.12, seg: 10, steps: 18 })];
  if (kind === 'leg') parts.push(put(ball(r * 1.35, r * 0.95, r * 1.9, c, { seg: 12 }), e[0], e[1] - r * 0.1, r * 0.6));
  const g = new THREE.Group(), m = new THREE.Mesh(join(parts), material()); m.castShadow = true; g.add(m); g.position.set(o[0], o[1], kind === 'top' ? -0.02 : 0);
  const side = o[0] + e[0] * 0.5 < (S.x0 + S.x1) / 2 ? -1 : 1, down = Math.atan2(e[0] * side, -e[1]); // 0 = hanging down, 3.1 = straight up
  g.userData = { kind, side, lift: clamp(2.5 - down, 0, 2.5), low: o[1] + Math.min(...q.map(v => v[1])) - r * 1.1, high: o[1] + Math.max(...q.map(v => v[1])) + r, wide: Math.max(...q.map(v => Math.abs(v[0] + o[0]))) + r }; void bodyC;
  return g;
}
export const lineMesh = (m, S) => coil((Array.isArray(m.p[0]) ? m.p : un(m.p)).map(([x, y]) => [x, y, S.front(x, y) + 0.004]), 0.03, COLORS[m.c], { seg: 7 });

let last = { key: '', S: null };
export function bodyShape(d) { const key = d.b.join(); if (last.key !== key) last = { key, S: puffed(un(d.b)) }; return last.S; }

// Same promises as buildPerson: feet at y 0, looking along +z. With `edit`, (0, 0) is the middle and nothing is joined up.
export function buildDrawn(d, { edit = false } = {}) {
  const S = bodyShape(d), root = new THREE.Group(), all = new THREE.Group(), bodyG = new THREE.Group(); root.add(all); all.add(bodyG);
  const mesh = (g, m = material()) => { const k = new THREE.Mesh(g, m); k.castShadow = true; bodyG.add(k); return k; };
  const parts = [puffMesh(S, COLORS[d.c]), ...d.blobs.map((b, i) => put(puffMesh(puffed(un(b.p)), COLORS[b.c], { seed: 5 + i }), 0, 0, i % 2 ? -0.02 : 0.02)), ...d.marks.map(m => lineMesh(m, S))];
  const limbs = d.limbs.map(l => limbMesh(l, S)), legs = limbs.filter(l => l.userData.kind === 'leg'), props = [], bits = [];
  for (const l of limbs) (l.userData.kind === 'leg' ? all : bodyG).add(l);
  if (edit) { mesh(join(parts)); for (const b of d.bits) { const g = bitGroup(b, S); bodyG.add(g); bits.push(g); if (g.userData.prop) props.push(g.userData.prop); } }
  else {
    const shiny = [], o = new THREE.Object3D();
    for (const b of d.bits) { const g = bitGeo(b, S); setAt(o, bitAt(b, S)); o.updateMatrix(); for (const q of g.clay) parts.push(q.applyMatrix4(o.matrix)); for (const q of g.shiny) shiny.push(q.applyMatrix4(o.matrix)); if (b.k === 'propeller') { const h = new THREE.Group(), p = propeller(); setAt(h, bitAt(b, S)); p.position.y = 0.48; h.add(p); bodyG.add(h); props.push(p); } }
    mesh(join(parts)); if (shiny.length) mesh(join(shiny), gloss());
  }
  let low = S.y0, high = S.y1, wide = Math.max(-S.x0, S.x1);
  for (const b of d.blobs) for (const [x, y] of un(b.p)) { low = Math.min(low, y); high = Math.max(high, y); wide = Math.max(wide, Math.abs(x)); }
  for (const l of limbs) { low = Math.min(low, l.userData.low); high = Math.max(high, l.userData.high); wide = Math.max(wide, l.userData.wide); }
  for (const b of d.bits) if (BITS[b.k].at === 'hat') high = Math.max(high, b.y + 0.45 * b.s);
  const k = edit ? 1 : Math.min(2.05 / (high - low), 1.3 / wide, 1.35); // everyone ends up about the same size
  if (!edit) { all.scale.setScalar(k); all.position.y = -low * k; }
  root.userData = { drawn: true, all, bodyG, limbs, legs, props, bits, S, base: 0, hop: !legs.length, height: (high - low) * k, tank: [S.x1 * 0.62, Math.max(S.y0, -0.35), -S.thick - 0.12, 0.8 / k] };
  return root;
}

export function poseDrawn(p, time, { speed = 0, cheer = 0, talk = 0, off = 0, sit = 0 } = {}) {
  const u = p.userData, t = Math.floor((time + off) * 12) / 12, w = Math.sin(t * 11) * speed, br = Math.sin(t * 2.2), b = Math.abs(Math.cos(t * 11)) * speed; let n = 0;
  for (const g of u.limbs) {
    const { kind, side, lift } = g.userData;
    if (kind === 'leg') g.rotation.x = (n++ % 2 ? -1 : 1) * w * 0.8 - sit * 1.4;
    else if (kind === 'arm') { g.rotation.x = side * w * 0.55 * (lift / 2.5); g.rotation.z = side * (cheer * (lift + Math.sin(t * 16) * 0.25) + br * 0.05 + (side > 0 ? talk * (0.4 + Math.sin(t * 7) * 0.3) * Math.min(1, lift) : 0)); }
    else g.rotation.z = Math.sin(t * 2.2 + side) * 0.05 + w * 0.12;
  }
  const hop = u.hop ? Math.abs(Math.sin(t * 8)) * Math.min(1, speed + cheer) : 0, sq = 1 + br * 0.012 + b * 0.04 + hop * 0.1 + talk * Math.sin(t * 13) * 0.02 + cheer * Math.sin(t * 16) * 0.04;
  u.bodyG.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); u.bodyG.position.y = b * (u.hop ? 0 : 0.05) + hop * 0.28; u.bodyG.rotation.z = w * 0.06; u.bodyG.rotation.x = speed * 0.08;
  for (const q of u.props) q.rotation.y = t * 14;
}

// ---------------------------------------------------------------- saved drawings can be old or broken
const nums = (a, min, max) => Array.isArray(a) && a.length >= min * 2 && a.length <= max * 2 && a.length % 2 === 0 && a.every(v => Number.isFinite(v) && Math.abs(v) < 400) ? a.map(Math.round) : null;
const col = (c, d = 0) => (Number.isInteger(c) && c >= 0 && c < COLORS.length ? c : d);
export function cleanDraw(d) {
  if (!d || typeof d !== 'object') return null; const b = nums(d.b, 8, 80); if (!b || cover(un(b)) < 0.04) return null;
  const list = (k, f) => (Array.isArray(d[k]) ? d[k] : []).slice(0, CAP[k]).map(x => x && f(x)).filter(Boolean), c = col(d.c);
  return { c, b,
    limbs: list('limbs', l => { const p = nums(l.p, 2, 16); return p && { c: col(l.c, c), w: clamp(+l.w || 10, 4, 24), p }; }),
    blobs: list('blobs', l => { const p = nums(l.p, 8, 40); return p && area(un(p)) > 0.004 && { c: col(l.c, c), p }; }),
    marks: list('marks', l => { const p = nums(l.p, 2, 20); return p && { c: col(l.c, c), p }; }),
    bits: list('bits', l => typeof l.k === 'string' && Object.hasOwn(BITS, l.k) && Number.isFinite(l.x) && Number.isFinite(l.y) && { k: l.k, x: clamp(l.x, -3, 3), y: clamp(l.y, -3, 3), s: clamp(+l.s || 1, 0.4, 2.6), r: Math.round(+l.r || 0) % 24, c: col(l.c, c) }) };
}
export const roomFor = (d, k) => d[k].length < CAP[k];

// first loop -> a body in the middle, a sensible size. Gives back how it was moved, for the swelling.
export function makeBody(pts, c) {
  if (pts.length < 5 || len(pts) < 0.7) return null;
  let p = calm(even(pts, 56, true), true, 2); if (cover(p) < 0.07) return null;
  const xs = p.map(q => q[0]), ys = p.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  if (Math.min(w, h) < 0.14) return null;
  const k = clamp(1, 0.95 / Math.max(w, h), 1.35 / Math.max(w, h)); p = p.map(q => [(q[0] - cx) * k, (q[1] - cy) * k]);
  const d = { c, b: pack(p), limbs: [], blobs: [], marks: [], bits: [] }; return { d, from: { x: cx, y: cy, s: 1 / k } };
}
// two eyes and a smile, where a face would go
export function firstFace(d) {
  const S = bodyShape(d), H = S.y1 - S.y0; let best = null;
  for (let i = 0; i < 9; i++) { const y = S.y0 + H * (0.5 + i * 0.045), q = S.row(y); if (!q) continue; const w = q[1] - q[0], v = Math.min(w, 0.85) - Math.abs(i - 4) * 0.03; if (!best || v > best.v) best = { v, y, x: (q[0] + q[1]) / 2, w }; }
  const f = best || { x: 0, y: 0, w: 0.6 }, s = clamp(f.w / 0.95, 0.45, 1.1), r = v => Math.round(v * 100) / 100;
  for (const e of [-1, 1]) d.bits.push({ k: 'eye', x: r(f.x + e * 0.2 * s), y: r(f.y), s: r(s), r: 0, c: 0 });
}
export function drawForMe() {
  const R = (a, b) => a + Math.random() * (b - a), I = n => Math.floor(Math.random() * n), pick = a => a[I(a.length)], c = I(COLORS.length - 1), a1 = R(0, 6), n = pick([0, 2, 3]), tall = R(0.75, 1.35), pts = [];
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, k = 0.6 * (1 + 0.1 * Math.sin(a * n + a1) - 0.16 * Math.sin(a)); pts.push([Math.cos(a) * k / Math.sqrt(tall), Math.sin(a) * k * Math.sqrt(tall)]); }
  const { d } = makeBody(pts, c); firstFace(d); const S = bodyShape(d), add = (p, w) => { const l = readLine(even(p, 14), S); if (l && l.limb) d.limbs.push({ c, w, p: pack(l.limb) }); }, w = pick([8, 11, 14]), lx = (S.x1 - S.x0) * 0.22, q = S.row(-0.02) || [S.x0, S.x1], ly = R(0.25, 0.5), up = R(-0.3, 0.3);
  for (const s of [-1, 1]) { add([[s * lx, S.y0 + 0.25], [s * lx, S.y0 - ly]], w); const x = s < 0 ? q[0] : q[1]; add([[x - s * 0.05, 0], [x + s * 0.25, up * 0.5], [x + s * 0.38, up]], w); }
  const fx = (d.bits[0].x + d.bits[1].x) / 2, fy = d.bits[0].y, z = d.bits[0].s, bit = (k, x, y, s = z, cc) => d.bits.push({ k, x, y, s, r: 0, c: cc ?? BITS[k].c ?? c });
  bit(pick(['smile', 'grin', 'oh', 'wavy', 'tongue', 'moustache']), fx, fy - 0.3 * z, z, 9);
  const top = pick(['bear', 'cat', 'bunny', 'horn', 'feeler', 'hat', 'tuft']), t = S.row(S.y1 - 0.14) || [-0.2, 0.2];
  if (top === 'hat') bit(pick(['explorer', 'beanie', 'tophat']), (t[0] + t[1]) / 2, S.y1 - 0.13, clamp((t[1] - t[0]) / 0.72, 0.5, 1.5), I(11)); else if (top === 'tuft') bit('tuft', (t[0] + t[1]) / 2, S.y1 - 0.02, 1, I(11)); else for (const s of [0, 1]) bit(top, t[s], S.y1 - 0.14, 0.9);
  if (Math.random() < 0.5) bit('scarf', 0, S.y0 + (S.y1 - S.y0) * 0.26, 1, I(11)); if (Math.random() < 0.4) bit('pack', 0, 0, 0.9, 6);
  return d;
}
