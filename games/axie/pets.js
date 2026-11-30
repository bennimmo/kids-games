// Pet Pals – the other pets: dog (puppy → dog), cat (kitten → cat), tortoise.
// Same style as the axolotl (draw.js): soft shading, glossy eyes, outlines, shine.
// Each is drawn facing right with its feet on y = 50 (pet's own coordinates), so the game
// stands it on the floor. a = { col, dir, t, swim (walk speed 0..1), face, blink, wear, pattern, sick, age }.
import { drawAxolotl, rad2, mix, eyeOpen, eyeClosed, drawPattern, drawWearBack, drawWearFront } from './draw.js';

const TAU = Math.PI * 2;
const clamp01 = v => Math.max(0, Math.min(1, v));

export function drawPet(ctx, x, y, s, a) {
  if (a.species === 'dog') return drawDog(ctx, x, y, s, a);
  if (a.species === 'cat') return drawCat(ctx, x, y, s, a);
  if (a.species === 'tortoise') return drawTortoise(ctx, x, y, s, a);
  return drawAxolotl(ctx, x, y, s, a);
}

// Where to tap (ellipse in the pet's own coordinates).
export function hitBox(species) {
  if (species === 'dog' || species === 'cat') return { cx: 10, cy: 0, rx: 95, ry: 55 };
  if (species === 'tortoise') return { cx: 10, cy: 10, rx: 85, ry: 45 };
  return { cx: -25, cy: 0, rx: 110, ry: 55 };
}

// Colours with a poorly tint.
function tones(a) {
  const k = a.sick ? 0.3 : 0;
  const t = c => (k ? mix(c, '#b6d98a', k) : c);
  const body = t(a.col.body), belly = t(a.col.belly), acc = t(a.col.gill), dark = a.col.dark;
  return { body, belly, acc, dark, hi: mix(body, '#ffffff', 0.45), lo: mix(body, dark, 0.55), line: mix(dark, '#000000', 0.2) };
}
const shadeY = (ctx, y0, y1, c) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c.hi); g.addColorStop(0.45, c.body); g.addColorStop(1, c.lo);
  return g;
};
const stroke = (ctx, path, c, w = 1.8, al = 0.45) => { ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = c.line; ctx.lineWidth = w; ctx.stroke(path); ctx.restore(); };

// A leg from the hip down to the floor (y = 50), swinging when walking.
function leg(ctx, c, hx, hy, w, swing, far, foot = 50) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(swing);
  const len = foot - hy;
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, far ? c.lo : c.body); g.addColorStop(1, far ? mix(c.lo, '#000', 0.15) : c.lo);
  const p = new Path2D();
  p.moveTo(-w * 0.6, 0); p.lineTo(-w * 0.5, len - w * 0.5); p.quadraticCurveTo(-w * 0.55, len + 1, w * 0.1, len + 1);
  p.lineTo(w * 0.75, len + 1); p.quadraticCurveTo(w * 0.85, len - 2, w * 0.5, len - w * 0.6); p.lineTo(w * 0.6, 0); p.closePath();
  ctx.fillStyle = g; ctx.fill(p);
  stroke(ctx, p, c, 1.4, far ? 0.3 : 0.45);
  // little toes
  ctx.strokeStyle = c.line; ctx.globalAlpha = 0.3; ctx.lineWidth = 1;
  for (const k of [0.15, 0.45]) { ctx.beginPath(); ctx.moveTo(w * k, len - 3); ctx.lineTo(w * k, len + 1); ctx.stroke(); }
  ctx.restore();
}

// Mouths for the furry pets: from under the nose, curling back.
function furMouth(ctx, f, nx, ny, mw, t, c) {
  const lip = mix(c.dark, '#5a2a35', 0.5);
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = lip; ctx.lineWidth = 2;
  const my = ny + mw * 0.55;
  ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx, my); ctx.stroke();
  if (f === 'eat' || f === 'giggle' || f === 'joy') {
    const o = f === 'eat' ? 2 + Math.abs(Math.sin(t * 14)) * 6 : f === 'joy' ? 5 : 7;
    ctx.fillStyle = '#8c2f48';
    ctx.beginPath();
    ctx.moveTo(nx - mw * 0.9, my - 1);
    ctx.quadraticCurveTo(nx - mw * 0.2, my + o * 1.5, nx + mw * 0.45, my - 1);
    ctx.closePath(); ctx.fill();
    if (f !== 'eat') { // tongue (panting)
      ctx.fillStyle = '#ff8fa8';
      ctx.beginPath(); ctx.ellipse(nx - mw * 0.2, my + o * 0.9 + Math.sin(t * 9) * 1.2, mw * 0.32, o * 0.75, 0, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(nx - mw * 0.9, my - 1); ctx.quadraticCurveTo(nx - mw * 0.45, my + 2, nx, my); ctx.quadraticCurveTo(nx + mw * 0.25, my + 2, nx + mw * 0.45, my - 1); ctx.stroke();
  } else if (f === 'sad' || f === 'yuck') {
    ctx.beginPath(); ctx.moveTo(nx - mw * 0.8, my + 4); ctx.quadraticCurveTo(nx - mw * 0.4, my - 1, nx, my); ctx.stroke();
  } else if (f === 'sick') {
    ctx.beginPath(); ctx.moveTo(nx, my);
    for (let i = 1; i <= 4; i++) ctx.lineTo(nx - i * mw * 0.22, my + (i % 2 ? 2.5 : -1));
    ctx.stroke();
  } else if (f === 'hungry' || f === 'wow') {
    ctx.fillStyle = '#8c2f48'; ctx.beginPath(); ctx.ellipse(nx - mw * 0.3, my + 4, 3.5, 4.5, 0, 0, TAU); ctx.fill();
  } else {
    // happy w-shaped smile
    ctx.beginPath(); ctx.moveTo(nx - mw * 0.75, my - 1); ctx.quadraticCurveTo(nx - mw * 0.4, my + 4, nx, my); ctx.stroke();
  }
  ctx.restore();
}

function blush(ctx, x, y, r, sick) {
  const ck = sick ? 'rgba(120,170,60,' : 'rgba(255,110,140,';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, ck + '.4)'); g.addColorStop(1, ck + '0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.65, 0, 0, TAU); ctx.fill();
}

function eyes(ctx, a, E, c, kind) {
  const f = a.face;
  const happyShut = f === 'giggle';
  const shut = f === 'sleep' || happyShut || a.blink;
  const lid = f === 'sleepy' ? 0.45 : f === 'sick' ? 0.35 : 0;
  const look = f === 'wow' || f === 'hungry' ? 0.8 : 0;
  for (const e of [E[1], E[0]]) {
    const o = { x: e[0], y: e[1], r: e[2] };
    if (shut) eyeClosed(ctx, o, happyShut);
    else if (kind === 'cat') catEye(ctx, o, f === 'wow' || f === 'hungry', lid, c.body);
    else eyeOpen(ctx, o, look, lid, c.body);
  }
  if (f === 'sad' || f === 'yuck') {
    const e = E[0];
    ctx.save(); ctx.strokeStyle = 'rgba(40,25,35,.7)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e[0] - e[2], e[1] - e[2] * 1.5); ctx.quadraticCurveTo(e[0], e[1] - e[2] * 1.9, e[0] + e[2], e[1] - e[2] * 1.9); ctx.stroke();
    ctx.restore();
  }
}

// Cat eye: green-gold iris with a slit pupil.
function catEye(ctx, e, wide, lid, lidCol) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, e.r + 2, e.r + 1.5, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(e.x - e.r * 0.3, e.y - e.r * 0.3, 0, e.x, e.y, e.r);
  g.addColorStop(0, '#e6f59a'); g.addColorStop(0.6, '#8fc43a'); g.addColorStop(1, '#4b7a1c');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,10,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.ellipse(e.x + e.r * 0.1, e.y, wide ? e.r * 0.55 : e.r * 0.22, e.r * 0.85, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(e.x - e.r * 0.35, e.y - e.r * 0.4, e.r * 0.3, e.r * 0.24, -0.5, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(e.x + e.r * 0.4, e.y + e.r * 0.35, e.r * 0.12, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  if (lid > 0) {
    ctx.fillStyle = lidCol;
    ctx.beginPath(); ctx.rect(e.x - e.r - 2, e.y - e.r - 2, e.r * 2 + 4, (e.r * 2 + 2) * lid); ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ Dog
export function drawDog(ctx, x, y, s, a) {
  const c = tones(a), t = a.t;
  const yk = clamp01(1 - (a.age || 0) / 8);          // 1 = little puppy
  const sleeping = a.face === 'sleep';
  const walk = a.swim || 0;
  const legL = sleeping ? 6 : 20 + (1 - yk) * 14;
  const bRx = 46 - yk * 9, bRy = 22 + yk * 1.5;
  const bx = -10, by = 50 - legL - bRy + 4 + (sleeping ? 4 : 0) + Math.sin(t * 11) * walk * 1.2;
  const hR = 24 + yk * 9;
  const hx = bx + bRx - 4, hy = by - bRy * 0.55 - hR * 0.45 + (sleeping ? hR * 0.55 : 0);
  const happy = ['joy', 'giggle', 'eat', 'ok'].includes(a.face);
  const an = {
    hat: [hx - hR * 0.05, hy - hR * 1.05, hR * 1.45],
    eyes: [[hx + hR * 0.36, hy - hR * 0.16, 5.4 + yk * 2.6], [hx + hR * 0.8, hy - hR * 0.24, (5.4 + yk * 2.6) * 0.72]],
    neck: [hx - hR * 0.55, hy + hR * 0.8, 0.7 + (1 - yk) * 0.15],
    back: [bx - 4, by - bRy - 2],
  };
  ctx.save();
  ctx.translate(x, y); ctx.scale(s * a.dir, s);
  ctx.lineJoin = 'round';
  drawWearBack(ctx, a, an);

  // tail
  const wag = happy ? Math.sin(t * 14) * 0.6 : Math.sin(t * 3) * 0.15;
  ctx.save();
  ctx.translate(bx - bRx + 6, by - bRy * 0.35);
  ctx.rotate(-0.9 + wag);
  ctx.strokeStyle = c.body; ctx.lineWidth = 9 - yk * 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-14, -10, -12, -26 + yk * 6); ctx.stroke();
  ctx.strokeStyle = c.hi; ctx.lineWidth = 3; ctx.globalAlpha = 0.5;
  ctx.beginPath(); ctx.moveTo(-2, -3); ctx.quadraticCurveTo(-13, -11, -12, -22 + yk * 6); ctx.stroke();
  ctx.restore();

  // legs (far side first)
  const sw = ph => (sleeping ? 0 : Math.sin(t * 11 + ph) * 0.5 * walk);
  const lw = 11 + yk * 3;
  if (!sleeping) { leg(ctx, c, bx - bRx * 0.55, by + bRy * 0.3, lw, sw(Math.PI), true); leg(ctx, c, bx + bRx * 0.55, by + bRy * 0.3, lw, sw(0), true); }

  // body
  const bodyP = new Path2D();
  bodyP.ellipse(bx, by, bRx, bRy, 0, 0, TAU);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
  ctx.fillStyle = shadeY(ctx, by - bRy, by + bRy, c); ctx.fill(bodyP);
  ctx.restore();
  ctx.save(); ctx.clip(bodyP);
  ctx.fillStyle = c.belly; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.ellipse(bx + bRx * 0.35, by + bRy * 0.75, bRx * 0.75, bRy * 0.55, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  if (a.col.spots) {
    ctx.fillStyle = a.col.gill;
    for (const [u, v, r] of [[-0.6, -0.3, 6], [-0.2, 0.2, 5], [0.25, -0.45, 7], [0.55, 0.1, 4], [-0.85, 0.15, 4], [0.05, -0.05, 3]]) { ctx.beginPath(); ctx.ellipse(bx + u * bRx, by + v * bRy, r, r * 0.8, 0, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(bx - bRx * 0.1, by - bRy * 0.6, bRx * 0.6, bRy * 0.18, 0, 0, TAU); ctx.fill();
  ctx.restore();
  if (a.pattern) drawPattern(ctx, a.pattern, a.col, t, bodyP);
  stroke(ctx, bodyP, c);

  if (!sleeping) { leg(ctx, c, bx - bRx * 0.4, by + bRy * 0.35, lw, sw(0), false); leg(ctx, c, bx + bRx * 0.7, by + bRy * 0.35, lw, sw(Math.PI), false); }
  else { // paws tucked in front
    ctx.fillStyle = c.body;
    for (const dx of [bRx * 0.55, bRx * 0.95]) { ctx.beginPath(); ctx.ellipse(bx + dx, 47, 10, 5, 0, 0, TAU); ctx.fill(); }
  }

  // far ear (behind the head)
  ctx.fillStyle = mix(c.acc, '#000000', 0.15);
  ctx.beginPath(); ctx.ellipse(hx + hR * 0.3, hy - hR * 0.65, hR * 0.28, hR * 0.45, 0.5, 0, TAU); ctx.fill();

  // head
  const headP = new Path2D();
  headP.ellipse(hx, hy, hR, hR * 0.92, 0, 0, TAU);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillStyle = rad2(ctx, hx - hR * 0.3, hy - hR * 0.45, 2, hx, hy, hR * 1.2, [[0, c.hi], [0.55, c.body], [1, c.lo]]);
  ctx.fill(headP);
  ctx.restore();
  stroke(ctx, headP, c);
  if (a.col.spots) { ctx.save(); ctx.clip(headP); ctx.fillStyle = a.col.gill; ctx.beginPath(); ctx.ellipse(hx - hR * 0.35, hy - hR * 0.5, hR * 0.3, hR * 0.22, 0.3, 0, TAU); ctx.fill(); ctx.restore(); }
  // muzzle
  const mx = hx + hR * 0.72, my = hy + hR * 0.3;
  const muzP = new Path2D();
  muzP.ellipse(mx, my, hR * 0.6, hR * 0.42, -0.08, 0, TAU);
  ctx.fillStyle = rad2(ctx, mx - 3, my - 5, 1, mx, my, hR * 0.7, [[0, '#ffffff'], [0.5, c.belly], [1, mix(c.belly, c.dark, 0.25)]]);
  ctx.fill(muzP);
  stroke(ctx, muzP, c, 1.4, 0.3);
  // shine
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(hx - hR * 0.25, hy - hR * 0.6, hR * 0.32, hR * 0.12, -0.3, 0, TAU); ctx.fill();
  blush(ctx, hx + hR * 0.32, hy + hR * 0.28, hR * 0.28, a.sick);
  eyes(ctx, a, an.eyes, c, 'dog');
  // nose
  const nx = mx + hR * 0.5, ny = my - hR * 0.18;
  ctx.fillStyle = '#2b2024';
  ctx.beginPath(); ctx.ellipse(nx, ny, hR * 0.2, hR * 0.15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(nx - hR * 0.06, ny - hR * 0.06, hR * 0.07, hR * 0.04, -0.3, 0, TAU); ctx.fill();
  furMouth(ctx, a.face, nx - hR * 0.08, ny + hR * 0.12, hR * 0.45, t, c);

  // near ear: floppy, swings
  const sway = Math.sin(t * 3) * 0.08 + walk * Math.sin(t * 11) * 0.1;
  ctx.save();
  ctx.translate(hx - hR * 0.15, hy - hR * 0.7);
  ctx.rotate(sway);
  const earP = new Path2D();
  earP.moveTo(-hR * 0.15, 0);
  earP.bezierCurveTo(-hR * 0.75, hR * 0.05, -hR * 0.75, hR * 0.95, -hR * 0.35, hR * 1.1);
  earP.bezierCurveTo(-hR * 0.05, hR * 1.15, hR * 0.15, hR * 0.6, hR * 0.25, hR * 0.05);
  earP.closePath();
  ctx.fillStyle = shadeY(ctx, 0, hR * 1.1, { hi: mix(c.acc, '#fff', 0.2), body: c.acc, lo: mix(c.acc, '#000', 0.2) });
  ctx.fill(earP);
  stroke(ctx, earP, c, 1.4, 0.4);
  ctx.restore();

  drawWearFront(ctx, a, an);
  ctx.restore();
}

// ------------------------------------------------------------------ Cat
export function drawCat(ctx, x, y, s, a) {
  const c = tones(a), t = a.t;
  const yk = clamp01(1 - (a.age || 0) / 8);          // 1 = little kitten
  const sleeping = a.face === 'sleep';
  const walk = a.swim || 0;
  const legL = sleeping ? 4 : 22 + (1 - yk) * 14;
  const bRx = 46 - yk * 10, bRy = 18 + yk * 2;
  const bx = -10, by = 50 - legL - bRy + 3 + (sleeping ? 6 : 0) + Math.sin(t * 10) * walk;
  const hR = 22 + yk * 9;
  const hx = bx + bRx - 2, hy = by - bRy * 0.6 - hR * 0.45 + (sleeping ? hR * 0.6 : 0);
  const an = {
    hat: [hx + hR * 0.05, hy - hR * 1.15, hR * 1.4],
    eyes: [[hx + hR * 0.33, hy - hR * 0.12, 5.6 + yk * 2.8], [hx + hR * 0.78, hy - hR * 0.18, (5.6 + yk * 2.8) * 0.75]],
    neck: [hx - hR * 0.45, hy + hR * 0.82, 0.62 + (1 - yk) * 0.15],
    back: [bx - 4, by - bRy - 2],
  };
  ctx.save();
  ctx.translate(x, y); ctx.scale(s * a.dir, s);
  ctx.lineJoin = 'round';
  drawWearBack(ctx, a, an);

  // long curly tail
  const sw = Math.sin(t * 2.2) * 0.25;
  ctx.save();
  ctx.translate(bx - bRx + 4, by - 2);
  ctx.lineCap = 'round';
  const tl = 46 - yk * 10;
  const tail = new Path2D();
  tail.moveTo(0, 0);
  tail.bezierCurveTo(-tl * 0.6, -tl * 0.1, -tl * (0.7 + sw), -tl * 0.9, -tl * (0.2 + sw * 2), -tl * 1.1);
  ctx.strokeStyle = c.body; ctx.lineWidth = 8 - yk * 1.5; ctx.stroke(tail);
  if (a.col.stripes) { ctx.setLineDash([5, 6]); ctx.strokeStyle = a.col.gill; ctx.lineWidth = 8 - yk * 1.5; ctx.globalAlpha = 0.5; ctx.stroke(tail); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  ctx.strokeStyle = c.hi; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.45; ctx.stroke(tail); ctx.globalAlpha = 1;
  ctx.restore();

  const swing = ph => (sleeping ? 0 : Math.sin(t * 10 + ph) * 0.45 * walk);
  const lw = 9 + yk * 3;
  if (!sleeping) { leg(ctx, c, bx - bRx * 0.55, by + bRy * 0.3, lw, swing(Math.PI), true); leg(ctx, c, bx + bRx * 0.6, by + bRy * 0.3, lw, swing(0), true); }

  const bodyP = new Path2D();
  bodyP.ellipse(bx, by, bRx, bRy, 0, 0, TAU);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
  ctx.fillStyle = shadeY(ctx, by - bRy, by + bRy, c); ctx.fill(bodyP);
  ctx.restore();
  ctx.save(); ctx.clip(bodyP);
  ctx.fillStyle = c.belly; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.ellipse(bx + bRx * 0.4, by + bRy * 0.8, bRx * 0.7, bRy * 0.5, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  if (a.col.stripes) {
    ctx.strokeStyle = a.col.gill; ctx.globalAlpha = 0.45; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) { const sx = bx + i * bRx * 0.24; ctx.beginPath(); ctx.moveTo(sx, by - bRy); ctx.quadraticCurveTo(sx - 4, by - bRy * 0.2, sx + 1, by + bRy * 0.3); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  if (a.col.spots) {
    for (const [u, v, r, k] of [[-0.55, -0.4, 13, 0], [0.2, -0.5, 11, 1], [-0.05, 0.1, 8, 0], [0.6, -0.2, 7, 1]]) {
      ctx.fillStyle = k ? a.col.dark : a.col.gill; ctx.beginPath(); ctx.ellipse(bx + u * bRx, by + v * bRy, r, r * 0.75, 0.3, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(bx - bRx * 0.1, by - bRy * 0.6, bRx * 0.6, bRy * 0.16, 0, 0, TAU); ctx.fill();
  ctx.restore();
  if (a.pattern) drawPattern(ctx, a.pattern, a.col, t, bodyP);
  stroke(ctx, bodyP, c);
  if (!sleeping) { leg(ctx, c, bx - bRx * 0.4, by + bRy * 0.35, lw, swing(0), false); leg(ctx, c, bx + bRx * 0.75, by + bRy * 0.35, lw, swing(Math.PI), false); }
  else { ctx.fillStyle = c.body; for (const dx of [bRx * 0.6, bRx * 0.95]) { ctx.beginPath(); ctx.ellipse(bx + dx, 47, 9, 4.5, 0, 0, TAU); ctx.fill(); } }

  // ears: pointy triangles with pink inside
  const ear = (ex, ey, rot, far) => {
    ctx.save();
    ctx.translate(ex, ey); ctx.rotate(rot);
    const p = new Path2D();
    p.moveTo(-hR * 0.32, 0); p.quadraticCurveTo(-hR * 0.12, -hR * 0.75, 0, -hR * 0.78); p.quadraticCurveTo(hR * 0.12, -hR * 0.75, hR * 0.32, 0); p.closePath();
    ctx.fillStyle = far ? c.lo : c.body; ctx.fill(p);
    stroke(ctx, p, c, 1.4, 0.4);
    ctx.fillStyle = far ? '#d48a9a' : '#ffb3c1';
    ctx.beginPath(); ctx.moveTo(-hR * 0.17, -hR * 0.05); ctx.quadraticCurveTo(0, -hR * 0.6, hR * 0.17, -hR * 0.05); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  ear(hx + hR * 0.45, hy - hR * 0.62, 0.35, true);

  const headP = new Path2D();
  headP.ellipse(hx, hy, hR, hR * 0.9, 0, 0, TAU);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  ctx.fillStyle = rad2(ctx, hx - hR * 0.3, hy - hR * 0.45, 2, hx, hy, hR * 1.2, [[0, c.hi], [0.55, c.body], [1, c.lo]]);
  ctx.fill(headP);
  ctx.restore();
  ctx.save(); ctx.clip(headP);
  if (a.col.stripes) {
    ctx.strokeStyle = a.col.gill; ctx.globalAlpha = 0.5; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(hx + i * hR * 0.2, hy - hR * 0.9); ctx.lineTo(hx + i * hR * 0.15, hy - hR * 0.55); ctx.stroke(); }
  }
  if (a.col.spots) { ctx.fillStyle = a.col.gill; ctx.beginPath(); ctx.ellipse(hx - hR * 0.4, hy - hR * 0.45, hR * 0.45, hR * 0.35, 0.3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = c.belly; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.ellipse(hx + hR * 0.55, hy + hR * 0.45, hR * 0.6, hR * 0.38, 0, 0, TAU); ctx.fill();
  ctx.restore();
  stroke(ctx, headP, c);
  ear(hx - hR * 0.25, hy - hR * 0.68, -0.2, false);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(hx - hR * 0.2, hy - hR * 0.55, hR * 0.3, hR * 0.11, -0.3, 0, TAU); ctx.fill();
  blush(ctx, hx + hR * 0.3, hy + hR * 0.32, hR * 0.26, a.sick);
  eyes(ctx, a, an.eyes, c, 'cat');
  // whisker pads, nose, mouth, whiskers
  const px = hx + hR * 0.82, py = hy + hR * 0.32;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px - hR * 0.12, py, hR * 0.16, 0, TAU); ctx.arc(px + hR * 0.12, py, hR * 0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8fa3';
  ctx.beginPath(); ctx.moveTo(px - hR * 0.1, py - hR * 0.2); ctx.lineTo(px + hR * 0.12, py - hR * 0.2); ctx.lineTo(px + hR * 0.01, py - hR * 0.07); ctx.closePath(); ctx.fill();
  furMouth(ctx, a.face, px, py - hR * 0.06, hR * 0.32, t, c);
  ctx.strokeStyle = 'rgba(60,50,60,.45)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(px + hR * 0.15, py + i * 3); ctx.quadraticCurveTo(px + hR * 0.55, py + i * 6 - 2, px + hR * 0.85, py + i * 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - hR * 0.2, py + i * 3); ctx.quadraticCurveTo(px - hR * 0.55, py + i * 5, px - hR * 0.8, py + i * 8 + 2); ctx.stroke();
  }

  drawWearFront(ctx, a, an);
  ctx.restore();
}

// ------------------------------------------------------------------ Tortoise
export function drawTortoise(ctx, x, y, s, a) {
  const c = tones(a), t = a.t;
  const yk = clamp01(1 - (a.age || 0) / 8);
  const sleeping = a.face === 'sleep';
  const walk = a.swim || 0;
  const skin = { hi: mix(c.belly, '#fff', 0.3), body: mix(c.belly, '#8f9c6a', 0.45), lo: mix(c.belly, '#4c5a32', 0.6), line: c.line, dark: c.dark };
  const bob = Math.sin(t * 6) * walk * 1.5;
  const shW = 52 - yk * 10, shH = 48 - yk * 6;          // shell half-width, height
  const baseY = 32 + bob;
  const headOut = sleeping ? 0.35 : 1;
  const hR = 15 + yk * 5;
  const hx = shW - 4 + 24 * headOut + Math.sin(t * 1.5) * 1.5 * headOut, hy = baseY - 12 + (sleeping ? 6 : 0) + bob * 0.5;
  const an = {
    hat: [hx + 2, hy - hR * 1.25, hR * 1.9],
    eyes: [[hx + hR * 0.3, hy - hR * 0.25, 3.8 + yk * 2], [hx + hR * 0.72, hy - hR * 0.32, (3.8 + yk * 2) * 0.75]],
    neck: [hx - hR * 0.85, hy + hR * 0.55, 0.5],
    back: [-6, baseY - shH - 4],
  };
  ctx.save();
  ctx.translate(x, y); ctx.scale(s * a.dir, s);
  ctx.lineJoin = 'round';
  drawWearBack(ctx, a, an);

  // legs: chunky and round with little claws (drawn behind the shell, which hides the tops)
  const lg = (lx, far, ph) => {
    const lift = sleeping ? 0 : Math.max(0, Math.sin(t * 6 + ph)) * walk * 4;
    ctx.save();
    ctx.translate(lx, -lift);
    const p = new Path2D();
    p.moveTo(-10, baseY - 14);
    p.bezierCurveTo(-14, baseY + 2, -13, 44, -11, 48);
    p.quadraticCurveTo(0, 53, 12, 48);
    p.bezierCurveTo(13, 44, 14, baseY + 2, 10, baseY - 14);
    p.closePath();
    ctx.fillStyle = far ? skin.lo : rad2(ctx, -4, baseY + 4, 1, 0, baseY + 8, 22, [[0, skin.hi], [0.6, skin.body], [1, skin.lo]]);
    ctx.fill(p);
    stroke(ctx, p, c, 1.3, far ? 0.25 : 0.4);
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    for (const [dx, dy, r] of [[-5, baseY + 6, 2.4], [4, baseY + 10, 2], [-2, 40, 2.2], [6, 36, 1.6]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, TAU); ctx.fill(); }
    ctx.fillStyle = far ? 'rgba(80,70,50,.5)' : '#efe6d0';
    for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.ellipse(dx, 49, 2.2, 1.6, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  };
  if (!sleeping) { lg(-shW * 0.5, true, Math.PI); lg(shW * 0.55, true, 0); lg(-shW * 0.68, false, 0); lg(shW * 0.38, false, Math.PI); }
  // tail
  ctx.fillStyle = skin.body;
  ctx.beginPath(); ctx.moveTo(-shW + 4, baseY - 6); ctx.lineTo(-shW - 10, baseY + 2); ctx.lineTo(-shW + 6, baseY + 2); ctx.closePath(); ctx.fill();

  // neck + head
  const neckP = new Path2D();
  neckP.moveTo(shW - 14, baseY - 14); neckP.quadraticCurveTo(hx - hR * 0.6, hy - hR * 0.4, hx - hR * 0.3, hy - hR * 0.5);
  neckP.lineTo(hx - hR * 0.2, hy + hR * 0.6); neckP.quadraticCurveTo(hx - hR * 0.9, baseY + 2, shW - 14, baseY + 2); neckP.closePath();
  ctx.fillStyle = shadeY(ctx, baseY - 20, baseY + 4, skin); ctx.fill(neckP);
  const headP = new Path2D();
  headP.ellipse(hx, hy, hR * 1.1, hR * 0.85, 0.05, 0, TAU);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  ctx.fillStyle = rad2(ctx, hx - hR * 0.3, hy - hR * 0.4, 1, hx, hy, hR * 1.3, [[0, skin.hi], [0.55, skin.body], [1, skin.lo]]);
  ctx.fill(headP); ctx.restore();
  stroke(ctx, headP, c, 1.5, 0.4);
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(hx - hR * 0.15, hy - hR * 0.55, hR * 0.4, hR * 0.13, -0.2, 0, TAU); ctx.fill();
  blush(ctx, hx + hR * 0.2, hy + hR * 0.25, hR * 0.32, a.sick);
  eyes(ctx, a, an.eyes, skin, 'tortoise');
  // beak-ish smile
  const f = a.face;
  ctx.save();
  ctx.strokeStyle = mix(skin.lo, '#3a2a20', 0.5); ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  const mx0 = hx + hR * 1.05, my0 = hy + hR * 0.15;
  if (f === 'eat' || f === 'giggle') {
    const o = f === 'eat' ? 2 + Math.abs(Math.sin(t * 10)) * 4 : 4;
    ctx.fillStyle = '#8c2f48';
    ctx.beginPath(); ctx.moveTo(mx0, my0); ctx.quadraticCurveTo(hx + hR * 0.6, my0 + o * 1.4, hx + hR * 0.2, my0 + 2); ctx.quadraticCurveTo(hx + hR * 0.6, my0 + 2, mx0, my0); ctx.fill();
  } else if (f === 'sad' || f === 'yuck' || f === 'sick') {
    ctx.beginPath(); ctx.moveTo(mx0, my0 + 1); ctx.quadraticCurveTo(hx + hR * 0.6, my0 - 2, hx + hR * 0.25, my0 + 4); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(mx0, my0); ctx.quadraticCurveTo(hx + hR * 0.6, my0 + 5, hx + hR * 0.2, my0 - 1); ctx.stroke();
  }
  ctx.restore();

  // shell
  const shellP = new Path2D();
  shellP.moveTo(-shW, baseY);
  shellP.bezierCurveTo(-shW * 1.02, baseY - shH * 1.3, shW * 1.02, baseY - shH * 1.3, shW, baseY);
  shellP.closePath();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6;
  ctx.fillStyle = rad2(ctx, -shW * 0.25, baseY - shH * 0.9, 4, 0, baseY - shH * 0.3, shW * 1.2, [[0, mix(c.body, '#fff', 0.35)], [0.55, c.body], [1, c.lo]]);
  ctx.fill(shellP);
  ctx.restore();
  ctx.save(); ctx.clip(shellP);
  // scutes: a honeycomb of soft plates
  const sc = 15 - yk * 2;
  for (let row = 0; row < 4; row++) {
    for (let col2 = -5; col2 <= 5; col2++) {
      const cx = col2 * sc * 1.7 + (row % 2) * sc * 0.85, cy = baseY - 6 - row * sc * 1.45;
      const g = ctx.createRadialGradient(cx - 3, cy - 4, 1, cx, cy, sc);
      g.addColorStop(0, mix(c.body, '#fff', 0.3)); g.addColorStop(1, mix(c.body, c.acc, 0.25));
      ctx.fillStyle = g; ctx.strokeStyle = c.acc; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.95;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const an2 = Math.PI / 6 + k * Math.PI / 3; const px = cx + Math.cos(an2) * sc * 0.92, py = cy + Math.sin(an2) * sc * 0.92; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (a.col.spots) { // star tortoise: a little star burst on each plate
        ctx.strokeStyle = '#f2df9a'; ctx.lineWidth = 1.6;
        for (let k = 0; k < 6; k++) { const an2 = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an2) * sc * 0.6, cy + Math.sin(an2) * sc * 0.6); ctx.stroke(); }
      }
    }
  }
  ctx.globalAlpha = 1;
  // rim + shine
  ctx.fillStyle = mix(c.acc, c.body, 0.4);
  ctx.fillRect(-shW - 2, baseY - 7, shW * 2 + 4, 8);
  ctx.fillStyle = 'rgba(255,255,255,.4)';
  ctx.beginPath(); ctx.ellipse(-shW * 0.25, baseY - shH * 0.8, shW * 0.38, shH * 0.13, -0.2, 0, TAU); ctx.fill();
  ctx.restore();
  if (a.pattern) drawPattern(ctx, a.pattern, a.col, t, shellP);
  stroke(ctx, shellP, c, 2, 0.5);

  drawWearFront(ctx, a, an);
  ctx.restore();
}
