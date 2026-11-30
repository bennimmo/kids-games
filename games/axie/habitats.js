// Pet Pals – where each pet lives: tank (axolotl), room (dog, cat), garden (tortoise).
// The still parts are drawn once into a cache; only moving bits are drawn each frame.
import { drawTank } from './draw.js';

const TAU = Math.PI * 2;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const caches = {};

function cached(key, W, H, draw) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const k = `${W}x${H}x${dpr}`;
  if (caches[key] && caches[key].k === k) return caches[key].c;
  const c = document.createElement('canvas');
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  draw(g);
  caches[key] = { k, c };
  return c;
}

// o = { W, H, top, floorY, t }
export function drawHabitat(ctx, home, o) {
  if (home === 'room') return drawRoom(ctx, o);
  if (home === 'garden') return drawGarden(ctx, o);
  return drawTank(ctx, o);
}

// ---------------------------------------------------------------- Room
function drawRoom(ctx, o) {
  const { W, H, floorY, t } = o;
  const wallEnd = floorY - 34;
  ctx.drawImage(cached('room', W, H, g => {
    // wall
    let gr = g.createLinearGradient(0, 0, 0, wallEnd);
    gr.addColorStop(0, '#fbeedd'); gr.addColorStop(1, '#f1d9bb');
    g.fillStyle = gr; g.fillRect(0, 0, W, wallEnd);
    // wallpaper: soft stripes and little hearts
    g.fillStyle = 'rgba(255,170,150,.08)';
    for (let x = 0; x < W; x += 44) g.fillRect(x, 0, 18, wallEnd);
    g.fillStyle = 'rgba(240,140,150,.16)';
    for (let y = 30; y < wallEnd - 40; y += 64) for (let x = 31 + ((y / 64) % 2) * 22; x < W; x += 88) {
      g.beginPath(); g.moveTo(x, y + 4); g.bezierCurveTo(x - 7, y - 2, x - 3, y - 7, x, y - 3); g.bezierCurveTo(x + 3, y - 7, x + 7, y - 2, x, y + 4); g.fill();
    }
    // window with curtains
    const ww = Math.min(280, W * 0.32), wh = Math.min(190, (wallEnd - o.top) * 0.62);
    const wx = W * 0.66 - ww / 2, wy = o.top + 30;
    gr = g.createLinearGradient(0, wy, 0, wy + wh);
    gr.addColorStop(0, '#7cc8ff'); gr.addColorStop(1, '#d8f1ff');
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = '#7ccf6a'; g.beginPath(); g.ellipse(wx + ww * 0.3, wy + wh, ww * 0.45, wh * 0.22, 0, Math.PI, TAU); g.fill();
    g.fillStyle = '#5fb653'; g.beginPath(); g.ellipse(wx + ww * 0.8, wy + wh, ww * 0.4, wh * 0.16, 0, Math.PI, TAU); g.fill();
    g.fillStyle = '#fff';
    for (const [cx, cy, r] of [[0.3, 0.3, 16], [0.42, 0.26, 20], [0.55, 0.32, 14], [0.75, 0.5, 12], [0.85, 0.46, 15]]) { g.beginPath(); g.arc(wx + ww * cx, wy + wh * cy, r, 0, TAU); g.fill(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(wx, wy, ww, wh);
    g.lineWidth = 6; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2); g.stroke();
    g.fillStyle = '#e9dcc9'; g.fillRect(wx - 14, wy + wh + 2, ww + 28, 10);
    for (const side of [-1, 1]) {
      const cx = side < 0 ? wx - 8 : wx + ww + 8;
      gr = g.createLinearGradient(cx - 30, 0, cx + 30, 0);
      gr.addColorStop(0, '#ff9fb4'); gr.addColorStop(0.5, '#ffc2cf'); gr.addColorStop(1, '#ff8fa8');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - 26, wy - 14); g.lineTo(cx + 26, wy - 14); g.quadraticCurveTo(cx + 10 * side, wy + wh * 0.6, cx + 22, wy + wh + 20); g.lineTo(cx - 22, wy + wh + 20); g.quadraticCurveTo(cx - 10 * side, wy + wh * 0.6, cx - 26, wy - 14); g.fill();
    }
    g.fillStyle = '#c99a6a'; g.fillRect(wx - 50, wy - 20, ww + 100, 7);
    // a picture on the wall
    const px = W * 0.2, py = o.top + 50;
    g.fillStyle = '#b07a4a'; g.fillRect(px - 44, py - 34, 88, 68);
    g.fillStyle = '#fff6e8'; g.fillRect(px - 36, py - 26, 72, 52);
    g.fillStyle = '#ff7aa2'; g.beginPath(); g.moveTo(px, py + 14); g.bezierCurveTo(px - 22, py - 2, px - 12, py - 20, px, py - 8); g.bezierCurveTo(px + 12, py - 20, px + 22, py - 2, px, py + 14); g.fill();
    // skirting board
    g.fillStyle = '#ffffff'; g.fillRect(0, wallEnd - 16, W, 16);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, wallEnd - 2, W, 2);
    // wooden floor
    gr = g.createLinearGradient(0, wallEnd, 0, H);
    gr.addColorStop(0, '#c9915c'); gr.addColorStop(1, '#a56c3c');
    g.fillStyle = gr; g.fillRect(0, wallEnd, W, H - wallEnd);
    const r = rng(4);
    let y = wallEnd, h = 10, row = 0;
    g.strokeStyle = 'rgba(80,45,20,.25)'; g.lineWidth = 1.5;
    while (y < H) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      for (let x = (row % 2) * 70 + r() * 40; x < W; x += 140 + r() * 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.stroke(); }
      g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.04})`; g.fillRect(0, y + 1, W, h * 0.4);
      y += h; h *= 1.18; row++;
    }
    // rug
    const rx = W / 2, ry = floorY + 24, rw = Math.min(W * 0.36, 420);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(rx, ry + 4, rw, 40, 0, 0, TAU); g.fill();
    g.fillStyle = '#7fb6e8'; g.beginPath(); g.ellipse(rx, ry, rw, 38, 0, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.ellipse(rx, ry, rw - 14, 28, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#ffd56b'; g.lineWidth = 3; g.beginPath(); g.ellipse(rx, ry, rw - 30, 19, 0, 0, TAU); g.stroke();
  }), 0, 0, W, H);
  // sunbeam from the window
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,240,200,${0.06 + Math.sin(t * 0.5) * 0.015})`;
  const ww = Math.min(280, W * 0.32), wx = W * 0.66 - ww / 2;
  ctx.beginPath(); ctx.moveTo(wx, o.top + 30); ctx.lineTo(wx + ww, o.top + 30); ctx.lineTo(wx + ww - 60, floorY + 40); ctx.lineTo(wx - 160, floorY + 40); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- Garden
function drawGarden(ctx, o) {
  const { W, H, floorY, t } = o;
  const grassTop = floorY - 46;
  ctx.drawImage(cached('garden', W, H, g => {
    let gr = g.createLinearGradient(0, 0, 0, grassTop);
    gr.addColorStop(0, '#7cc8ff'); gr.addColorStop(1, '#dff4ff');
    g.fillStyle = gr; g.fillRect(0, 0, W, grassTop);
    // sun
    const sx = W * 0.85, sy = o.top + 50;
    gr = g.createRadialGradient(sx, sy, 10, sx, sy, 110);
    gr.addColorStop(0, 'rgba(255,240,150,.9)'); gr.addColorStop(1, 'rgba(255,240,150,0)');
    g.fillStyle = gr; g.fillRect(sx - 110, sy - 110, 220, 220);
    g.fillStyle = '#ffe066'; g.beginPath(); g.arc(sx, sy, 32, 0, TAU); g.fill();
    // hills
    g.fillStyle = '#a8dd8a';
    g.beginPath(); g.moveTo(0, grassTop); for (let x = 0; x <= W; x += 20) g.lineTo(x, grassTop - 60 - Math.sin(x * 0.006) * 40); g.lineTo(W, grassTop); g.fill();
    g.fillStyle = '#8fcf6f';
    g.beginPath(); g.moveTo(0, grassTop); for (let x = 0; x <= W; x += 20) g.lineTo(x, grassTop - 30 - Math.sin(x * 0.009 + 2) * 22); g.lineTo(W, grassTop); g.fill();
    // fence
    const fy = grassTop - 70;
    g.fillStyle = '#f4ead8';
    g.fillRect(0, fy + 18, W, 9); g.fillRect(0, fy + 48, W, 9);
    for (let x = 6; x < W; x += 34) {
      g.fillStyle = '#fbf3e6';
      g.beginPath(); g.moveTo(x, fy + 76); g.lineTo(x, fy + 6); g.lineTo(x + 10, fy - 4); g.lineTo(x + 20, fy + 6); g.lineTo(x + 20, fy + 76); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + 15, fy + 6, 5, 70);
    }
    // bushes along the fence
    const r = rng(8);
    for (let x = -20; x < W + 40; x += 90 + r() * 60) {
      const s = 28 + r() * 22;
      g.fillStyle = '#4f9e48';
      for (const [dx, dy, k] of [[0, 0, 1], [-s * 0.7, 8, 0.75], [s * 0.7, 8, 0.8]]) { g.beginPath(); g.arc(x + dx, grassTop - 6 + dy - s * 0.4, s * k, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(x - s * 0.2, grassTop - s * 0.8, s * 0.4, 0, TAU); g.fill();
    }
    // lawn
    gr = g.createLinearGradient(0, grassTop, 0, H);
    gr.addColorStop(0, '#7fcf5c'); gr.addColorStop(1, '#4fa83c');
    g.fillStyle = gr; g.fillRect(0, grassTop, W, H - grassTop);
    // mowing stripes
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let x = 0; x < W; x += 120) { g.beginPath(); g.moveTo(x, grassTop); g.lineTo(x + 60, grassTop); g.lineTo(x + 160, H); g.lineTo(x + 40, H); g.fill(); }
    // little flowers and tufts
    for (let i = 0; i < W / 14; i++) {
      const x = r() * W, y = grassTop + 10 + r() * (H - grassTop - 10);
      if (r() < 0.25) {
        const col = ['#ffffff', '#ffd54a', '#ff8fb1', '#b39dff'][Math.floor(r() * 4)];
        g.fillStyle = col;
        for (let k = 0; k < 5; k++) { const a = k * TAU / 5; g.beginPath(); g.arc(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, 0, TAU); g.fill(); }
        g.fillStyle = '#ffb300'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill();
      } else {
        g.strokeStyle = 'rgba(40,110,40,.5)'; g.lineWidth = 1.5;
        for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * 4, y - 7 - r() * 4); g.stroke(); }
      }
    }
  }), 0, 0, W, H);
  // drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 0.31 + t * 0.006 * (1 + i * 0.3)) % 1.3) * W - W * 0.15, y = o.top + 30 + i * 28;
    for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 26], [50, 0, 20], [24, 8, 18]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, TAU); ctx.fill(); }
  }
}

// Mud on the floor when a land pet's home is messy (rub it away).
export function drawDirt(ctx, W, H, floorY, dirt) {
  if (dirt <= 0.02) return;
  const r = rng(13);
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const x = r() * W, y = floorY - 20 + r() * (H - floorY + 10), rad = 14 + r() * 26;
    const a = Math.max(0, Math.min(1, dirt * 1.4 - r() * 0.5)) * 0.55;
    if (a <= 0) continue;
    ctx.fillStyle = `rgba(110,70,35,${a})`;
    ctx.beginPath();
    for (let k = 0; k < 9; k++) { const an = k * TAU / 9, rr = rad * (0.7 + r() * 0.4); k ? ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.5) : ctx.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.5); }
    ctx.closePath(); ctx.fill();
    if (r() < 0.5) { // paw print
      ctx.beginPath(); ctx.ellipse(x + rad, y - 10, 5, 4, 0, 0, TAU); ctx.fill();
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(x + rad + k * 4, y - 17, 2, 0, TAU); ctx.fill(); }
    }
  }
  ctx.restore();
}

// A big white egg (tortoise) with cracks.
export function drawBigEgg(ctx, x, y, s, crack, wob, t) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(Math.sin(t * 20) * wob * 0.15); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(0, 70, 60, 12, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-20, -30, 6, 0, 0, 90);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f3ecdf'); g.addColorStop(1, '#d9ccb6');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 56, 70, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(180,160,120,.35)';
  for (const [px, py, r] of [[-20, -20, 5], [18, 10, 4], [-8, 30, 6], [24, -34, 3], [-30, 18, 3]]) { ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-22, -36, 9, 16, 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a7a60'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const cracks = [[[-50, -6], [-30, 2], [-22, -12], [-6, -2]], [[46, -24], [30, -12], [40, 2], [22, 10]], [[-16, 50], [-4, 36], [10, 46], [18, 32]], [[-52, 22], [-34, 26], [-26, 14]]];
  for (let i = 0; i < Math.min(crack, cracks.length); i++) { ctx.beginPath(); cracks[i].forEach(([a, b], j) => (j ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.stroke(); }
  ctx.restore();
}

// A cardboard box with air holes and a bow (puppy / kitten arrives in it).
export function drawPetBox(ctx, x, y, s, wob, t, opened) {
  ctx.save();
  ctx.translate(x, y + 20); ctx.rotate(Math.sin(t * 22) * wob * 0.12); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(0, 62, 90, 14, 0, 0, TAU); ctx.fill();
  let g = ctx.createLinearGradient(0, -40, 0, 60);
  g.addColorStop(0, '#e2b27a'); g.addColorStop(1, '#b8844e');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-80, -30, 160, 90, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,25,.4)'; ctx.lineWidth = 2; ctx.stroke();
  // lid pops up a little with each tap
  const lift = Math.min(3, opened) * 6 + wob * 8;
  ctx.save(); ctx.translate(0, -30 - lift); ctx.rotate(-Math.min(3, opened) * 0.05);
  g = ctx.createLinearGradient(0, -22, 0, 0);
  g.addColorStop(0, '#f0c48e'); g.addColorStop(1, '#cf9a60');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-88, -22, 176, 24, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff6b9a'; ctx.fillRect(-10, -22, 20, 24);
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.bezierCurveTo(-30, -52, -50, -22, 0, -22); ctx.bezierCurveTo(50, -22, 30, -52, 0, -22); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ff6b9a'; ctx.fillRect(-10, -30, 20, 90);
  ctx.fillStyle = '#5a3a1e';
  for (const [hx, hy] of [[-50, 0], [-36, 14], [36, 0], [50, 14], [-50, 28], [50, 28]]) { ctx.beginPath(); ctx.arc(hx, hy, 4, 0, TAU); ctx.fill(); }
  // paw print
  ctx.fillStyle = 'rgba(90,55,25,.35)';
  ctx.beginPath(); ctx.ellipse(-48, 44, 7, 6, 0, 0, TAU); ctx.fill();
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(-48 + k * 6, 35, 2.6, 0, TAU); ctx.fill(); }
  ctx.restore();
}
