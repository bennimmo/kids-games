// Apex Hunter – flat 2D drawings: the zoomed corner you draw on, and the whole-track map.
import { prepTrack, at } from './line.js';

const wrap = (i, n) => ((i % n) + n) % n;

// A view that fits the corner window on screen, entry pointing roughly up.
export function makeView(t, win, W, H, box) {
  const p = prepTrack(t), n = p.n;
  const extra = Math.round(win.lead * 0.4);
  const pts = [];
  for (let i = win.i0 - extra; i <= win.i1 + extra; i += 2) { const k = wrap(i, n); pts.push([p.X[k], p.Y[k]]); }
  const e = at(t, win.i0);
  const r0 = Math.PI / 2 - Math.atan2(e.ty, e.tx);
  const pad = t.width * 1.6;
  let best = null;
  for (let d = -60; d <= 60; d += 10) {
    const r = r0 + (d * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of pts) { const xr = c * x - s * y, yr = s * x + c * y; x0 = Math.min(x0, xr); x1 = Math.max(x1, xr); y0 = Math.min(y0, yr); y1 = Math.max(y1, yr); }
    const sc = Math.min(box.w / (x1 - x0 + 2 * pad), box.h / (y1 - y0 + 2 * pad)) * (1 - Math.abs(d) / 600);
    if (!best || sc > best.sc) best = { sc, r, mx: (x0 + x1) / 2, my: (y0 + y1) / 2 };
  }
  return viewAt(best.sc, best.r, best.mx, best.my, box);
}

// Whole track, turned the same way as the corner view (for the zoom-in at the start).
export function trackView(t, r, box) {
  const p = prepTrack(t), c = Math.cos(r), s = Math.sin(r), pad = t.width * 3;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < p.n; i++) { const xr = c * p.X[i] - s * p.Y[i], yr = s * p.X[i] + c * p.Y[i]; x0 = Math.min(x0, xr); x1 = Math.max(x1, xr); y0 = Math.min(y0, yr); y1 = Math.max(y1, yr); }
  const sc = Math.min(box.w / (x1 - x0 + 2 * pad), box.h / (y1 - y0 + 2 * pad));
  return viewAt(sc, r, (x0 + x1) / 2, (y0 + y1) / 2, box);
}

// In-between view: f=0 -> a, f=1 -> b (zoom is smooth on a log scale).
export function mixView(a, b, f) {
  const sc = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * f);
  // keep the zoom natural: the centre moves at the same pace the scale changes
  const g = Math.abs(Math.log(b.s / a.s)) > 1e-6 ? (1 / sc - 1 / a.s) / (1 / b.s - 1 / a.s) : f;
  return viewAt(sc, b.r, a.mx + (b.mx - a.mx) * g, a.my + (b.my - a.my) * g, b.box);
}

export function viewAt(sc, r, mx, my, box) {
  const cs = Math.cos(r), sn = Math.sin(r);
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const m = [sc * cs, -sc * sn, -sc * sn, -sc * cs, cx - sc * mx, cy + sc * my]; // a b c d e f
  return {
    s: sc, m, r, mx, my, box,
    toScreen: (x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] }),
    toWorld: (sx, sy) => {
      const det = m[0] * m[3] - m[1] * m[2], X = sx - m[4], Y = sy - m[5];
      return { x: (m[3] * X - m[2] * Y) / det, y: (-m[1] * X + m[0] * Y) / det };
    },
  };
}

function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function offsetPath(ctx, t, i0, i1, u, step = 1) {
  ctx.beginPath();
  for (let i = i0; i <= i1; i += step) { const q = at(t, i, typeof u === 'function' ? u(i) : u); i === i0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y); }
}

// Draw the corner. o: { dpr, W, H, view, dim }
export function drawCorner(ctx, t, win, o) {
  const { dpr, W, H, view } = o, p = prepTrack(t), n = p.n, w = t.width, kart = (t.kind || t.car) === 'kart';
  const street = t.id === 'monaco';
  const ext = Math.round(win.lead * 0.9);
  const j0 = o.all ? win.i1 + ext - n - 2 : win.i0 - ext, j1 = win.i1 + ext;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = street ? '#8f8a80' : '#4e9a3c';
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(...view.m.map(v => v * dpr));
  const px = 1 / view.s; // one screen pixel in metres

  // mowing stripes
  if (!street) {
    const c0 = view.toWorld(0, 0), c1 = view.toWorld(W, H), c2 = view.toWorld(W, 0), c3 = view.toWorld(0, H);
    const xs = [c0.x, c1.x, c2.x, c3.x], ys = [c0.y, c1.y, c2.y, c3.y];
    const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
    const sw = kart ? 4 : 14;
    ctx.fillStyle = '#58a646';
    for (let x = Math.floor(X0 / sw) * sw; x < X1; x += sw * 2) ctx.fillRect(x, Y0, sw, Y1 - Y0);
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // run-off: gravel on the outside of corners (walls at Monaco)
  const thr = kart ? 1 / 30 : 1 / 180;
  const runs = [];
  let cur = null;
  for (let i = j0; i <= j1; i++) {
    const k = p.K[wrap(i, n)], on = Math.abs(k) > thr;
    if (on && cur && Math.sign(k) === cur.sg) cur.b = i;
    else if (on) { cur = { a: i, b: i, sg: Math.sign(k) }; runs.push(cur); }
    else cur = null;
  }
  const kerbW = kart ? 0.9 : 1.4, gravel = kart ? 4 : 16;
  if (!street) {
    ctx.strokeStyle = '#dcc690'; ctx.lineWidth = gravel; ctx.lineCap = 'butt';
    for (const r of runs) { const g = Math.round((kart ? 4 : 30) / t.step); offsetPath(ctx, t, r.a - g, r.b + g, -r.sg * (w / 2 + kerbW + gravel / 2)); ctx.stroke(); }
    ctx.lineCap = 'round';
  }
  // trees / buildings
  const R = rnd(t.id.length * 977 + win.i0 * 13);
  const center = [];
  for (let i = j0; i <= j1; i += 2) { const k = wrap(i, n); center.push([p.X[k], p.Y[k]]); }
  const c0 = view.toWorld(0, 0), c1 = view.toWorld(W, H), c2 = view.toWorld(W, 0), c3 = view.toWorld(0, H);
  const xs = [c0.x, c1.x, c2.x, c3.x], ys = [c0.y, c1.y, c2.y, c3.y];
  const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
  const clear = w / 2 + (street ? 5 : kart ? 9 : 34);
  const N = street ? 70 : 130;
  for (let q = 0; q < N; q++) {
    const x = X0 + R() * (X1 - X0), y = Y0 + R() * (Y1 - Y0);
    let dmin = 1e9;
    for (const [a, b] of center) { const d = (a - x) ** 2 + (b - y) ** 2; if (d < dmin) dmin = d; }
    if (Math.sqrt(dmin) < clear) continue;
    if (street) {
      const s = (6 + R() * 10) * (kart ? 0.4 : 1);
      ctx.fillStyle = ['#e8d6b8', '#f1c8a0', '#d9b9a8', '#efe3cf', '#c9d3db'][Math.floor(R() * 5)];
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    } else {
      const s = (kart ? 1.3 : 4) + R() * (kart ? 1.2 : 4);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(x + s * 0.3, y - s * 0.3, s, 0, 7); ctx.fill();
      ctx.fillStyle = ['#2e7d32', '#33691e', '#1b5e20', '#43803a'][Math.floor(R() * 4)];
      ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
    }
  }
  // asphalt
  const wv = Math.max(w, 7 * px); // stays visible when zoomed right out
  offsetPath(ctx, t, j0, j1, 0);
  if (street) { ctx.strokeStyle = '#d0d4d8'; ctx.lineWidth = wv + 3; ctx.stroke(); }
  ctx.strokeStyle = '#3d4147'; ctx.lineWidth = wv; ctx.stroke();
  // kerbs
  for (const r of runs) {
    const lo = Math.max(r.a, j0), hi = Math.min(r.b, j1);
    if (hi - lo < 2) continue;
    for (const side of [r.sg, -r.sg]) {
      const a = side === r.sg ? lo : Math.round((lo + hi) / 2), b = side === r.sg ? hi : hi + Math.round((kart ? 3 : 20) / t.step);
      offsetPath(ctx, t, a, b, side * (w / 2 + kerbW / 2));
      ctx.lineCap = 'butt'; ctx.setLineDash([]);
      ctx.strokeStyle = '#fafafa'; ctx.lineWidth = kerbW; ctx.stroke();
      ctx.setLineDash([kart ? 1.2 : 3, kart ? 1.2 : 3]); ctx.strokeStyle = '#e53935'; ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // edge lines
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(0.25, 1.6 * px);
  if (w > 10 * px) for (const s of [-1, 1]) { offsetPath(ctx, t, j0, j1, s * (w / 2 - 0.35)); ctx.stroke(); }
  if (street) { ctx.strokeStyle = '#b0bec5'; ctx.lineWidth = 0.8; for (const s of [-1, 1]) { offsetPath(ctx, t, j0, j1, s * (w / 2 + 1.2)); ctx.stroke(); } }

  // fade the bits outside the window
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(14,18,32,.32)'; ctx.lineWidth = wv + 2;
  offsetPath(ctx, t, j0, win.i0, 0); ctx.stroke();
  offsetPath(ctx, t, win.i1, j1, 0); ctx.stroke();

  // direction chevrons
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(0.3, 3 * px); ctx.lineCap = 'round';
  for (const f of [0.25, 0.55]) {
    const i = win.i0 + Math.round(win.lead * f), q = at(t, i), sz = w * 0.22;
    ctx.beginPath();
    ctx.moveTo(q.x - q.ty * sz - q.tx * sz, q.y + q.tx * sz - q.ty * sz);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(q.x + q.ty * sz - q.tx * sz, q.y - q.tx * sz - q.ty * sz);
    ctx.stroke();
  }
  // start gate + chequered finish
  gate(ctx, t, win.i0, '#22c55e', px);
  chequer(ctx, t, win.i1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function gate(ctx, t, i, col, px) {
  const a = at(t, i, t.width / 2 + 0.6), b = at(t, i, -t.width / 2 - 0.6);
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, 6 * px); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function chequer(ctx, t, i) {
  const n = 8, sq = t.width / n, q = at(t, i);
  for (let r = 0; r < 2; r++) for (let c = 0; c < n; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
    const u0 = -t.width / 2 + c * sq, f0 = r * sq;
    const x = q.x - q.ty * u0 + q.tx * f0, y = q.y + q.tx * u0 + q.ty * f0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - q.ty * sq, y + q.tx * sq);
    ctx.lineTo(x - q.ty * sq + q.tx * sq, y + q.tx * sq + q.ty * sq);
    ctx.lineTo(x + q.tx * sq, y + q.ty * sq);
    ctx.closePath(); ctx.fill();
  }
}

// A line given as offsets u over i0.. (in world units, drawn with screen-width pen).
export function drawLine(ctx, t, i0, u, view, dpr, o = {}) {
  ctx.setTransform(...view.m.map(v => v * dpr));
  const px = 1 / view.s;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const m = o.upto != null ? Math.min(u.length, o.upto) : u.length;
  if (m < 2) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return; }
  if (o.dash) ctx.setLineDash(o.dash.map(d => d * px));
  if (o.glow) {
    ctx.strokeStyle = o.glow; ctx.lineWidth = (o.width || 6) * px * 2.4;
    ctx.beginPath(); for (let k = 0; k < m; k++) { const q = at(t, i0 + k, u[k]); k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke();
  }
  if (o.colorBy) {
    ctx.lineWidth = (o.width || 6) * px;
    for (let k = 1; k < m; k++) {
      const a = at(t, i0 + k - 1, u[k - 1]), b = at(t, i0 + k, u[k]);
      ctx.strokeStyle = o.colorBy(k); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  } else {
    ctx.strokeStyle = o.color || '#ffeb3b'; ctx.lineWidth = (o.width || 6) * px;
    ctx.beginPath(); for (let k = 0; k < m; k++) { const q = at(t, i0 + k, u[k]); k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Free-hand stroke in world points.
export function drawStroke(ctx, pts, view, dpr) {
  if (pts.length < 2) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const sp = pts.map(p => view.toScreen(p.x, p.y));
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 10;
  ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y + 2) : ctx.moveTo(q.x, q.y + 2))); ctx.stroke();
  ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 6;
  ctx.beginPath(); sp.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
}

// Labelled pin at a track point.
export function drawPin(ctx, t, i, u, view, dpr, label, col) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const q = at(t, i, u), s = view.toScreen(q.x, q.y);
  ctx.fillStyle = col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(s.x, s.y, 9, 0, 7); ctx.fill(); ctx.stroke();
  ctx.font = '800 14px Nunito, system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(16,18,38,.85)';
  const flip = s.x + 14 + tw > ctx.canvas.width / dpr - 6, bx = flip ? s.x - 14 - tw : s.x + 14;
  ctx.beginPath(); ctx.roundRect(bx, s.y - 13, tw, 26, 13); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(label, bx + 8, s.y + 1);
}

// Whole track, fitted to W×H. Returns screen spots of each corner for tapping.
export function drawTrackMap(ctx, t, W, H, dpr, o = {}) {
  const p = prepTrack(t), n = p.n;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, p.X[i]); x1 = Math.max(x1, p.X[i]); y0 = Math.min(y0, p.Y[i]); y1 = Math.max(y1, p.Y[i]); }
  const pad = o.pad ?? 26;
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = W / 2 - s * (x0 + x1) / 2, oy = H / 2 + s * (y0 + y1) / 2;
  const S = (x, y) => ({ x: ox + s * x, y: oy - s * y });
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const path = (a, b) => { ctx.beginPath(); for (let i = a; i <= b; i++) { const k = wrap(i, n), q = S(p.X[k], p.Y[k]); i === a ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y); } };
  const lw = o.lw || 8;
  path(0, n); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = lw + 4; ctx.stroke();
  ctx.strokeStyle = '#2c3140'; ctx.lineWidth = lw; ctx.stroke();
  if (o.highlight) { const c = o.highlight; path(c.a, c.b); ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = lw; ctx.stroke(); }
  // start line
  const st = S(p.X[0], p.Y[0]);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(st.x, st.y, lw * 0.5, 0, 7); ctx.fill();
  const spots = [];
  if (o.numbers) {
    const r = o.r || 15;
    for (const c of t.corners) {
      const mid = c.apex[Math.floor(c.apex.length / 2)], k = wrap(mid, n);
      // push the bubble off the track, to the outside of the corner
      const sg = c.dir === 'left' ? -1 : 1, off = (r * 1.25) / s;
      const q = S(p.X[k] - p.TY[k] * sg * off, p.Y[k] + p.TX[k] * sg * off);
      const st = o.stars ? o.stars(c) : 0;
      ctx.fillStyle = st === 3 ? '#ffd54f' : st ? '#81c784' : '#fff';
      ctx.strokeStyle = 'rgba(16,18,38,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#15172e'; ctx.font = `900 ${Math.round(r * 1.05)}px Nunito, system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(c.n), q.x, q.y + 1);
      spots.push({ c, x: q.x, y: q.y, r });
    }
    ctx.textAlign = 'start';
  }
  return spots;
}
