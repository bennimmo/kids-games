// Bridge Builder – scenery. Sky, river life, cliffs full of fossils.
// Pure drawing: game.js gives us the canvas, a layout (L) and toScreen().
// Everything is placed with a seeded random, so each level always looks the same.

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const hash = str => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const TAU = Math.PI * 2;

const FOSSILS = ['ammonite', 'fishbone', 'bone', 'skull', 'trilobite', 'shell', 'footprint', 'ammonite', 'shell'];
const GEMS = ['#e040fb', '#40c4ff', '#69f0ae', '#ff5252', '#ffd740'];
const FISH = ['#ff7043', '#ffca28', '#4fc3f7', '#f06292', '#9ccc65'];

export function createScenery(level) {
  const R = seeded(hash(level.name));
  const lx = level.left[0], rx = level.right[0];
  const water = level.water;
  const bed = water - 4;           // river bottom (mostly off screen)
  const gap = rx - lx;

  // ---------- things in the soil ----------
  const cliffs = [
    { x0: lx - 16, x1: lx - 0.7, top: level.left[1] },
    { x0: rx + 0.7, x1: rx + 16, top: level.right[1] },
  ];
  const buried = [];   // fossils, gems, treasure
  const pebbles = [];
  const roots = [];
  const worms = [];
  const plants = [];   // on top: grass tufts, flowers, bushes, trees
  const free = (x, y, d) => buried.every(b => Math.hypot(b.x - x, b.y - y) > d);
  let treasure = R() < 0.6;
  cliffs.forEach((c, ci) => {
    const yTop = c.top - 1.1, yBot = water - 1.6;
    // nearest the gap first, so the interesting stuff is on screen
    for (let tries = 0, made = 0; tries < 80 && made < 9; tries++) {
      const near = made < 6;
      const x = near ? (ci === 0 ? c.x1 - R() * 7 : c.x0 + R() * 7) : c.x0 + R() * (c.x1 - c.x0);
      const y = yBot + R() * (yTop - yBot);
      if (!free(x, y, 1.7)) continue;
      let kind;
      if (treasure && made === 3) { kind = 'treasure'; treasure = false; }
      else kind = R() < 0.25 ? 'gem' : FOSSILS[Math.floor(R() * FOSSILS.length)];
      buried.push({ x, y, kind, rot: (R() - 0.5) * 1.4, size: 0.8 + R() * 0.5, color: GEMS[Math.floor(R() * GEMS.length)], tw: R() * 10 });
      made++;
    }
    for (let i = 0; i < 26; i++) {
      pebbles.push({ x: c.x0 + R() * (c.x1 - c.x0), y: yBot - 1 + R() * (c.top - 0.6 - yBot + 1),
        r: 0.06 + R() * 0.14, k: R() * 0.6 + 0.4, light: R() < 0.5 });
    }
    for (let i = 0; i < 7; i++) {
      const x = ci === 0 ? c.x1 - 0.4 - R() * 9 : c.x0 + 0.4 + R() * 9;
      roots.push({ x, top: c.top - 0.35, len: 0.5 + R() * 1.1, bend: (R() - 0.5) * 0.8, seed: R() * 10 });
    }
    worms.push({ x: ci === 0 ? c.x1 - 2.5 - R() * 3 : c.x0 + 2.5 + R() * 3, y: c.top - 0.9 - R() * 0.6, ph: R() * 10 });
    // on the grass (keep the very edge clear: dots live there)
    for (let i = 0; i < 26; i++) {
      const d = 0.6 + R() * 14;
      const x = ci === 0 ? c.x1 + 0.7 - d : c.x0 - 0.7 + d;
      const r = R();
      const kind = d > 3 && r < 0.14 ? 'tree' : d > 2.5 && r < 0.26 ? 'pine' : d > 1.5 && r < 0.4 ? 'bush' : r < 0.7 ? 'flower' : 'tuft';
      plants.push({ x, y: c.top, kind, s: 0.7 + R() * 0.6, color: ['#ff5252', '#ffeb3b', '#e040fb', '#ffffff', '#40c4ff'][Math.floor(R() * 5)], ph: R() * 10 });
    }
  });
  plants.sort((a, b) => ({ tree: 0, pine: 0, bush: 1, tuft: 2, flower: 3 })[a.kind] - ({ tree: 0, pine: 0, bush: 1, tuft: 2, flower: 3 })[b.kind]);

  // ---------- river life ----------
  const fish = Array.from({ length: Math.max(4, Math.round(gap / 2.5)) }, (_, i) => ({
    y: water - 0.5 - R() * 1.6, speed: (0.5 + R() * 0.9) * (R() < 0.5 ? -1 : 1), ph: R() * 100,
    color: FISH[i % FISH.length], size: 0.35 + R() * 0.3,
  }));
  const weeds = Array.from({ length: Math.round(gap * 0.9) }, () => ({
    x: lx + 0.3 + R() * (gap - 0.6), h: 2.4 + R() * 1.4, ph: R() * 10, color: R() < 0.5 ? '#2e7d32' : '#558b2f',
  }));
  const bubbles = Array.from({ length: Math.round(gap * 0.8) }, () => ({ x: lx + R() * gap, sp: 0.4 + R() * 0.6, ph: R() * 10, r: 0.04 + R() * 0.07 }));
  const ducks = gap > 9 ? Array.from({ length: gap > 18 ? 2 : 1 }, (_, i) => ({ ph: R() * 100, sp: 0.25 + R() * 0.2, i })) : [];
  const croc = gap > 7 ? { ph: R() * 100 } : null;
  const sparkles = Array.from({ length: 14 }, () => ({ x: lx + R() * gap, ph: R() * 10 }));
  const birds = Array.from({ length: 3 }, (_, i) => ({ y: 0.12 + R() * 0.16, sp: 30 + R() * 25, ph: R() * 1000, k: 0.7 + R() * 0.5, i }));
  const ripples = [];   // {x, t0, big}
  let lastJump = -10, jump = null;

  // a duck paddles to and fro in the gap
  const duckX = (d, t) => {
    const span = gap - 3;
    const u = ((t * d.sp + d.ph) % (span * 2) + span * 2) % (span * 2);
    return { x: lx + 1.5 + (u < span ? u : span * 2 - u), dir: u < span ? 1 : -1 };
  };

  return {
    ripple(x, big) { ripples.push({ x, t0: null, big }); },

    sky(ctx, V, time) {
      const { W, H, L } = V;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#4f9fe0');
      g.addColorStop(0.5, '#9fd3f2');
      g.addColorStop(1, '#ffe0b5');
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // sun with slow rays
      const sx = W * 0.82, sy = Math.max(Math.min(L.s, 26) * 3, H * 0.2);
      const sr = Math.min(L.s, 26) * 1.5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 0.05);
      ctx.fillStyle = 'rgba(255,245,180,.25)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        ctx.beginPath(); ctx.moveTo(sr * 1.1, -sr * 0.15); ctx.lineTo(sr * 2.3, 0); ctx.lineTo(sr * 1.1, sr * 0.15); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,241,170,.35)';
      ctx.beginPath(); ctx.arc(sx, sy, sr * 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      // mountains: far ones pale, near ones darker, snow on the far tops
      const range = (base, amp, col, seed, step, snow) => {
        const xa = V.toWorld(0, 0)[0] - step, xb = V.toWorld(W, 0)[0] + step;
        const pts = [];
        for (let x = Math.floor(xa / step) * step; x <= xb; x += step) {
          const n = Math.floor(x / step) + seed;
          const r = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
          pts.push([x, base + amp * ((r - Math.floor(r)) * 0.7 + 0.3)]);
        }
        ctx.beginPath();
        ctx.moveTo(-20, H + 20);
        pts.forEach(([x, y]) => { const [a, b] = V.S(x, y); ctx.lineTo(a, b); });
        ctx.lineTo(W + 20, H + 20);
        ctx.fillStyle = col;
        ctx.fill();
        if (!snow) return;
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        for (let i = 1; i < pts.length - 1; i++) {
          const [x, y] = pts[i];
          if (y < pts[i - 1][1] || y < pts[i + 1][1] || y < base + amp * 0.75) continue;
          const [a, b] = V.S(x, y);
          const [la, lb] = V.S(x - step * 0.25, y - (y - pts[i - 1][1]) * 0.25);
          const [ra, rb] = V.S(x + step * 0.25, y - (y - pts[i + 1][1]) * 0.25);
          ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(ra, rb); ctx.lineTo(a, b + (rb - b) * 0.6 + 3); ctx.lineTo(la, lb); ctx.fill();
        }
      };
      range(9, 8, 'rgba(150,170,205,.5)', 3, 3.5, true);
      range(7, 5, 'rgba(112,135,160,.55)', 11, 2.5, false);
      range(5.5, 2.5, 'rgba(96,125,110,.55)', 23, 1.4, false);
      // clouds
      [[5, 1], [17, 1.2], [27, 0.8], [36, 1]].forEach(([cx, k], i) => {
        const rr = Math.min(L.s, 30) * k;
        const px = ((cx / 40 * W + time * 6 * (i + 1) * 0.6) % (W + rr * 6)) - rr * 3;
        const py = H * (0.22 + 0.06 * (i % 3));
        const blob = (dy, col) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px, py + dy, rr, 0, TAU); ctx.arc(px + rr, py - rr * 0.55 + dy, rr * 1.15, 0, TAU);
          ctx.arc(px + rr * 2.1, py + dy, rr * 0.9, 0, TAU); ctx.arc(px + rr * 1.1, py + rr * 0.25 + dy, rr * 0.9, 0, TAU);
          ctx.fill();
        };
        blob(rr * 0.18, 'rgba(160,190,220,.45)');
        blob(0, 'rgba(255,255,255,.85)');
      });
      // birds flap across
      ctx.strokeStyle = '#37474f';
      ctx.lineCap = 'round';
      birds.forEach(b => {
        const x = ((time * b.sp + b.ph) % (W + 200)) - 100;
        const y = H * b.y + Math.sin(time * 0.8 + b.i) * 8;
        const w = 9 * b.k * Math.max(1, Math.min(1.6, L.s / 25));
        const flap = Math.sin(time * 9 + b.i * 2) * w * 0.55;
        ctx.lineWidth = Math.max(1.5, w * 0.22);
        ctx.beginPath();
        ctx.moveTo(x - w, y - flap); ctx.quadraticCurveTo(x - w * 0.4, y - Math.abs(flap) * 0.3 - 2, x, y);
        ctx.quadraticCurveTo(x + w * 0.4, y - Math.abs(flap) * 0.3 - 2, x + w, y - flap);
        ctx.stroke();
      });
    },

    // behind the cliffs: deep water, light rays, weed, fish, bubbles
    waterBack(ctx, V, time) {
      const { W, H, L } = V;
      const [, wy] = V.S(0, water);
      const g = ctx.createLinearGradient(0, wy, 0, Math.max(wy + 10, H));
      g.addColorStop(0, '#2fb4ee');
      g.addColorStop(0.5, '#0a7fc2');
      g.addColorStop(1, '#03487a');
      ctx.fillStyle = g;
      ctx.fillRect(-20, wy, W + 40, H - wy + 20);
      ctx.save();
      ctx.beginPath(); ctx.rect(-20, wy, W + 40, H - wy + 20); ctx.clip();
      // light rays
      for (let i = 0; i < 6; i++) {
        const x = lx + ((i * gap / 5 + time * 0.3) % (gap + 4)) - 2;
        const [a, b] = V.S(x, water);
        const w = L.s * (0.5 + (i % 3) * 0.3);
        ctx.fillStyle = `rgba(255,255,255,${0.06 + 0.04 * Math.sin(time * 1.3 + i)})`;
        ctx.beginPath();
        ctx.moveTo(a, b); ctx.lineTo(a + w, b); ctx.lineTo(a + w * 0.2 - L.s * 1.5, b + L.s * 5); ctx.lineTo(a - w - L.s * 1.5, b + L.s * 5);
        ctx.fill();
      }
      // weed sways
      ctx.lineCap = 'round';
      weeds.forEach(w => {
        const [a, b] = V.S(w.x, bed);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = Math.max(2, L.s * 0.13);
        ctx.beginPath(); ctx.moveTo(a, b);
        const n = 8;
        for (let k = 1; k <= n; k++) {
          const t = k / n;
          const sway = Math.sin(time * 1.4 + w.ph + t * 2.5) * 0.35 * t;
          const [px, py] = V.S(w.x + sway, bed + w.h * t);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      });
      // fish
      fish.forEach(f => {
        const span = gap + 8;
        const u = ((time * f.speed + f.ph) % span + span) % span;
        const x = lx - 4 + u;
        const y = f.y + Math.sin(time * 1.7 + f.ph) * 0.12;
        drawFish(ctx, V, x, y, f.size, f.speed > 0 ? 1 : -1, f.color, time + f.ph);
      });
      // bubbles
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = Math.max(1, L.s * 0.025);
      bubbles.forEach(b => {
        const depth = water - bed;
        const y = bed + ((time * b.sp + b.ph) % depth);
        const x = b.x + Math.sin(time * 3 + b.ph) * 0.1;
        const [a, c] = V.S(x, y);
        ctx.beginPath(); ctx.arc(a, c, Math.max(1.5, b.r * L.s), 0, TAU); ctx.stroke();
      });
      ctx.restore();
    },

    land(ctx, V, time) {
      const { W, L } = V;
      const s = L.s;
      level.rocks.forEach((r, i) => {
        let [x0, y0] = V.S(r.x, r.y + r.h);
        let [x1] = V.S(r.x + r.w, r.y);
        x0 = Math.max(x0, -40); x1 = Math.min(x1, W + 40);
        const y1 = V.H + 40;
        if (x1 <= x0) return;
        if (i >= 2) { drawPillar(ctx, V, r, x0, y0, x1, y1); return; }
        // layers of rock with wavy edges
        const cols = ['#b08d74', '#a07a62', '#c4a07f', '#8f6a55', '#b5906f', '#7f5d4b', '#9c7a63', '#6f5242'];
        ctx.save();
        ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
        ctx.fillStyle = '#6d4c41';
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        const top = r.y + r.h;
        const xa = V.toWorld(x0, 0)[0], xb = V.toWorld(x1, 0)[0];
        for (let k = 0; k < cols.length; k++) {
          const yy = top - 0.4 - k * 1.25;
          ctx.fillStyle = cols[k];
          ctx.beginPath();
          const [sa] = V.S(xa, yy);
          ctx.moveTo(sa - 2, y1);
          for (let x = xa; x <= xb + 0.6; x += 0.6) {
            const [px, py] = V.S(x, yy + Math.sin(x * 0.7 + k * 1.9) * 0.18 + Math.sin(x * 1.9 + k) * 0.06);
            ctx.lineTo(px, py);
          }
          const [sb] = V.S(xb + 0.6, yy);
          ctx.lineTo(sb + 2, y1);
          ctx.fill();
        }
        // pebbles
        pebbles.forEach(p => {
          if (p.x < r.x || p.x > r.x + r.w || p.y > top - 0.5) return;
          const [a, b] = V.S(p.x, p.y);
          ctx.fillStyle = p.light ? 'rgba(255,236,210,.35)' : 'rgba(60,40,30,.3)';
          ctx.beginPath(); ctx.ellipse(a, b, p.r * s, p.r * s * p.k, 0, 0, TAU); ctx.fill();
        });
        // roots hanging into the soil
        ctx.strokeStyle = '#5d4037';
        ctx.lineCap = 'round';
        roots.forEach(rt => {
          if (rt.x < r.x || rt.x > r.x + r.w) return;
          ctx.lineWidth = Math.max(1, s * 0.05);
          const [a, b] = V.S(rt.x, rt.top);
          const [c, d] = V.S(rt.x + rt.bend, rt.top - rt.len);
          const [e, f] = V.S(rt.x - rt.bend * 0.5, rt.top - rt.len * 0.5);
          ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(e, f, c, d); ctx.stroke();
          ctx.lineWidth = Math.max(0.8, s * 0.025);
          const [g1, g2] = V.S(rt.x + rt.bend * 0.6 + 0.25, rt.top - rt.len * 0.8);
          ctx.beginPath(); ctx.moveTo(e, f); ctx.lineTo(g1, g2); ctx.stroke();
        });
        // fossils, gems, treasure
        buried.forEach(b => {
          if (b.x < r.x || b.x > r.x + r.w) return;
          drawBuried(ctx, V, b, time);
        });
        // wiggly worm
        worms.forEach(w => {
          if (w.x < r.x || w.x > r.x + r.w) return;
          const dx = Math.sin(time * 0.4 + w.ph) * 0.8;
          ctx.strokeStyle = '#f48fb1';
          ctx.lineWidth = Math.max(2, s * 0.1);
          ctx.beginPath();
          for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            const [px, py] = V.S(w.x + dx + (t - 0.5) * 0.8, w.y + Math.sin(t * 9 + time * 5 + w.ph) * 0.06);
            k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.stroke();
          const dir = Math.cos(time * 0.4 + w.ph) >= 0 ? 1 : -1;
          const [hx, hy] = V.S(w.x + dx + dir * 0.4, w.y + Math.sin((dir > 0 ? 9 : 0) + time * 5 + w.ph) * 0.06);
          ctx.fillStyle = '#212121';
          ctx.beginPath(); ctx.arc(hx + dir * s * 0.02, hy - s * 0.03, Math.max(1, s * 0.022), 0, TAU); ctx.fill();
        });
        // shade near the cliff edge
        const edgeX = i === 0 ? r.x + r.w : r.x;
        const [ex] = V.S(edgeX, 0);
        const sg = ctx.createLinearGradient(ex, 0, ex + (i === 0 ? -1 : 1) * s * 0.9, 0);
        sg.addColorStop(0, 'rgba(40,25,20,.35)');
        sg.addColorStop(1, 'rgba(40,25,20,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(Math.min(ex, ex + (i === 0 ? -1 : 1) * s * 0.9), y0, s * 0.9, y1 - y0);
        ctx.restore();
        // grass
        ctx.fillStyle = '#7cb342';
        ctx.fillRect(x0, y0 - s * 0.06, x1 - x0, s * 0.36);
        ctx.fillStyle = '#558b2f';
        ctx.fillRect(x0, y0 + s * 0.28, x1 - x0, s * 0.1);
        ctx.fillStyle = '#9ccc65';
        ctx.fillRect(x0, y0 - s * 0.06, x1 - x0, s * 0.07);
      });
      // ledges: metal plates bolted to the rock
      (level.ledges || []).forEach(([x, y]) => {
        const [a, b] = V.S(x, y);
        ctx.fillStyle = '#78909c';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(a - s * 0.4, b - s * 0.4, s * 0.8, s * 0.8, s * 0.12) : ctx.rect(a - s * 0.4, b - s * 0.4, s * 0.8, s * 0.8); ctx.fill();
        ctx.fillStyle = '#cfd8dc';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => { ctx.beginPath(); ctx.arc(a + i * s * 0.25, b + j * s * 0.25, Math.max(1, s * 0.06), 0, TAU); ctx.fill(); });
      });
      // steel towers standing in the river (behind the bridge)
      (level.towers || []).forEach(t => {
        const base = level.rocks.slice(2).find(r => t.x >= r.x && t.x <= r.x + r.w);
        const y0 = base ? base.y + base.h : water - 4;
        const hw = 0.45;
        ctx.strokeStyle = '#607d8b'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, s * 0.14);
        for (const dx of [-hw, hw]) { const [a, b] = V.S(t.x + dx, y0), [c, d] = V.S(t.x + dx * 0.55, t.top); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
        ctx.lineWidth = Math.max(1, s * 0.06);
        for (let y = y0, k = 0; y < t.top - 0.5; y += 1.5, k++) {
          const w0 = hw * (1 - 0.45 * (y - y0) / (t.top - y0)), w1 = hw * (1 - 0.45 * (Math.min(t.top, y + 1.5) - y0) / (t.top - y0));
          const [a, b] = V.S(t.x - w0, y), [c, d] = V.S(t.x + w1, Math.min(t.top, y + 1.5));
          const [e, f] = V.S(t.x + w0, y), [g, h] = V.S(t.x - w1, Math.min(t.top, y + 1.5));
          ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.moveTo(e, f); ctx.lineTo(g, h); ctx.moveTo(a, b); ctx.lineTo(e, f); ctx.stroke();
        }
        const [a, b] = V.S(t.x, t.top);
        ctx.fillStyle = '#546e7a';
        ctx.fillRect(a - s * 0.5, b - s * 0.15, s, s * 0.3);
        ctx.fillStyle = Math.sin(time * 4 + t.x) > 0 ? '#ff1744' : '#7f0000';
        ctx.beginPath(); ctx.arc(a, b - s * 0.35, Math.max(2, s * 0.13), 0, TAU); ctx.fill();
      });
      // plants on top
      plants.forEach(p => drawPlant(ctx, V, p, time));
      // posts for cables
      (level.posts || []).forEach(p => {
        const base = level.rocks.find(r => p.x >= r.x && p.x <= r.x + r.w);
        const [a, b] = V.S(p.x, p.top);
        const [, c] = V.S(p.x, base ? base.y + base.h : 0);
        const w = s * 0.55;
        const g = ctx.createLinearGradient(a - w / 2, 0, a + w / 2, 0);
        g.addColorStop(0, '#9e9e9e'); g.addColorStop(0.5, '#f5f5f5'); g.addColorStop(1, '#8a8a8a');
        ctx.fillStyle = g;
        ctx.fillRect(a - w / 2, b, w, c - b);
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        for (let y = b + s; y < c; y += s * 1.5) ctx.fillRect(a - w / 2, y, w, Math.max(1, s * 0.05));
        ctx.fillStyle = '#757575';
        ctx.fillRect(a - w * 0.95, b - s * 0.25, w * 1.9, s * 0.4);
        // blinking warning light
        ctx.fillStyle = Math.sin(time * 4) > 0 ? '#ff1744' : '#7f0000';
        ctx.beginPath(); ctx.arc(a, b - s * 0.4, Math.max(2, s * 0.13), 0, TAU); ctx.fill();
      });
      // finish flag (checkered)
      const fx = level.flag, fy = level.right[1];
      const [fa, fb] = V.S(fx, fy);
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(2, s * 0.1);
      ctx.beginPath(); ctx.moveTo(fa, fb); ctx.lineTo(fa, fb - s * 3); ctx.stroke();
      const cw = s * 0.3;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
        const wave = Math.sin(time * 4 - i * 0.7) * s * 0.08 * i / 4;
        ctx.fillStyle = (i + j) % 2 ? '#212121' : '#fff';
        ctx.fillRect(fa + i * cw, fb - s * 3 + j * cw + wave, cw + 0.5, cw + 0.5);
      }
    },

    // in front: see-through water, waves, ducks, crocodile, jumping fish, ripples
    waterFront(ctx, V, time) {
      const { W, H, L } = V;
      const s = L.s;
      const [, wy] = V.S(0, water);
      const wave = px => wy + Math.sin(px * 0.03 + time * 2) * s * 0.1 + Math.sin(px * 0.071 - time * 1.3) * s * 0.05;
      // crocodile peeks up now and then
      if (croc) {
        const t = time * 0.12 + croc.ph;
        const up = Math.max(0, Math.sin(t * 2.2));
        if (up > 0.02) {
          const x = lx + 2 + (Math.sin(t) * 0.5 + 0.5) * (gap - 4);
          const [a] = V.S(x, water);
          const b = wave(a) + s * 0.32 * (1 - up);
          const blink = (Math.sin(time * 1.7) > 0.96) ? 0.15 : 1;
          ctx.fillStyle = '#558b2f';
          ctx.beginPath(); ctx.ellipse(a, b, s * 0.75, s * 0.2, 0, Math.PI, TAU); ctx.fill();
          [-0.25, 0.08].forEach(o => {
            ctx.fillStyle = '#689f38';
            ctx.beginPath(); ctx.ellipse(a + o * s, b - s * 0.12, s * 0.15, s * 0.15, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#fff59d';
            ctx.beginPath(); ctx.ellipse(a + o * s, b - s * 0.15, s * 0.09, s * 0.09 * blink, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = '#212121';
            ctx.beginPath(); ctx.ellipse(a + o * s + s * 0.02, b - s * 0.15, s * 0.025, s * 0.07 * blink, 0, 0, TAU); ctx.fill();
          });
          ctx.fillStyle = '#33691e';
          [0.55, 0.65].forEach(o => { ctx.beginPath(); ctx.arc(a + o * s, b - s * 0.06, Math.max(1, s * 0.03), 0, TAU); ctx.fill(); });
        }
      }
      // jumping fish
      if (!jump && time - lastJump > 5 + (Math.sin(time) + 1) * 2) {
        jump = { x: lx + 1.5 + ((time * 7.3) % 1) * (gap - 3), t0: time, dir: Math.sin(time * 3) > 0 ? 1 : -1, color: FISH[Math.floor(time) % FISH.length] };
        ripples.push({ x: jump.x, t0: time });
      }
      if (jump) {
        const t = (time - jump.t0) / 1.1;
        if (t >= 1) { ripples.push({ x: jump.x + jump.dir * 1.6, t0: time }); jump = null; lastJump = time; }
        else {
          const x = jump.x + jump.dir * 1.6 * t, y = water + Math.sin(t * Math.PI) * 1.6;
          drawFish(ctx, V, x, y, 0.45, jump.dir, jump.color, time, Math.cos(t * Math.PI) * -1.1 * jump.dir);
        }
      }
      // the see-through front of the water
      ctx.fillStyle = 'rgba(3,105,170,.42)';
      ctx.beginPath();
      ctx.moveTo(-20, H + 20);
      for (let px = -20; px <= W + 20; px += 10) ctx.lineTo(px, wave(px));
      ctx.lineTo(W + 20, H + 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.lineWidth = Math.max(1.5, s * 0.08);
      ctx.beginPath();
      for (let px = -20; px <= W + 20; px += 10) px === -20 ? ctx.moveTo(px, wave(px)) : ctx.lineTo(px, wave(px));
      ctx.stroke();
      // foam where the river hits the cliffs and pillars
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      const foamAt = x => {
        const [a] = V.S(x, water);
        for (let k = 0; k < 3; k++) {
          const off = Math.sin(time * 3 + k * 2 + x) * s * 0.12;
          ctx.beginPath(); ctx.ellipse(a + (k - 1) * s * 0.18 + off, wave(a) + s * 0.03, s * 0.14, s * 0.06, 0, 0, TAU); ctx.fill();
        }
      };
      foamAt(lx); foamAt(rx);
      level.rocks.slice(2).forEach(r => { foamAt(r.x); foamAt(r.x + r.w); });
      // sparkles
      sparkles.forEach(sp => {
        const a = Math.sin(time * 2.5 + sp.ph);
        if (a < 0.6) return;
        const [px] = V.S(sp.x + Math.sin(time * 0.3 + sp.ph) * 0.5, water);
        const py = wave(px) + s * 0.08;
        const r = (a - 0.6) * s * 0.3;
        ctx.strokeStyle = `rgba(255,255,255,${(a - 0.6) * 2.4})`;
        ctx.lineWidth = Math.max(1, s * 0.03);
        ctx.beginPath(); ctx.moveTo(px - r, py); ctx.lineTo(px + r, py); ctx.moveTo(px, py - r); ctx.lineTo(px, py + r); ctx.stroke();
      });
      // ducks
      ducks.forEach(d => {
        const { x, dir } = duckX(d, time + d.i * 7);
        const [a] = V.S(x, water);
        drawDuck(ctx, a, wave(a), s * 0.55, dir, time + d.i);
      });
      // ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        if (rp.t0 === null) rp.t0 = time;
        const t = time - rp.t0;
        if (t > 1.6) { ripples.splice(i, 1); continue; }
        const [a] = V.S(rp.x, water);
        ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - t / 1.6)})`;
        ctx.lineWidth = Math.max(1.5, s * 0.06);
        for (let k = 0; k < (rp.big ? 3 : 2); k++) {
          const rr = (t * 1.6 + k * 0.4) * s * (rp.big ? 1.4 : 0.8);
          ctx.beginPath(); ctx.ellipse(a, wave(a) + s * 0.05, rr, rr * 0.22, 0, 0, TAU); ctx.stroke();
        }
      }
    },
  };
}

// ---------- little drawings ----------

function drawFish(ctx, V, x, y, size, dir, color, t, tilt = 0) {
  const [a, b] = V.S(x, y);
  const k = size * V.L.s;
  ctx.save();
  ctx.translate(a, b);
  ctx.rotate(tilt);
  ctx.scale(dir * k, k);
  const wag = Math.sin(t * 9) * 0.18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-0.45, 0); ctx.lineTo(-0.85, -0.3 + wag); ctx.lineTo(-0.8, 0.3 + wag); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, 0.55, 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(0.05, 0.1, 0.35, 0.1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0.3, -0.07, 0.09, 0, TAU); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(0.33, -0.07, 0.045, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawDuck(ctx, x, y, k, dir, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2.5) * k * 0.05);
  ctx.scale(dir * k, k);
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath(); ctx.ellipse(0, -0.12, 0.45, 0.24, 0, 0, TAU); ctx.fill();          // body
  ctx.beginPath(); ctx.moveTo(-0.38, -0.2); ctx.lineTo(-0.58, -0.38); ctx.lineTo(-0.3, -0.3); ctx.fill(); // tail
  ctx.beginPath(); ctx.arc(0.3, -0.48, 0.19, 0, TAU); ctx.fill();                     // head
  ctx.fillStyle = '#ffb300';
  ctx.beginPath(); ctx.ellipse(-0.05, -0.16, 0.22, 0.1, -0.2, 0, TAU); ctx.fill();   // wing
  ctx.fillStyle = '#ff7043';
  ctx.beginPath(); ctx.moveTo(0.45, -0.5); ctx.lineTo(0.66, -0.44); ctx.lineTo(0.45, -0.4); ctx.fill(); // beak
  ctx.fillStyle = '#212121';
  ctx.beginPath(); ctx.arc(0.36, -0.53, 0.035, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawPillar(ctx, V, r, x0, y0, x1, y1) {
  const s = V.L.s;
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, '#a8a8a8'); g.addColorStop(0.45, '#e6e6e6'); g.addColorStop(1, '#8f8f8f');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = 'rgba(0,0,0,.1)';
  for (let y = y0 + s * 0.8; y < y1; y += s * 1.2) ctx.fillRect(x0, y, x1 - x0, Math.max(1, s * 0.04));
  // cap
  ctx.fillStyle = '#bdbdbd';
  ctx.fillRect(x0 - s * 0.12, y0, x1 - x0 + s * 0.24, s * 0.22);
  // moss and barnacles at the water line
  const [, wy] = V.S(0, V.water);
  ctx.fillStyle = 'rgba(85,139,47,.75)';
  ctx.fillRect(x0, wy - s * 0.35, x1 - x0, s * 0.45);
  for (let x = x0 + s * 0.1; x < x1 - s * 0.05; x += s * 0.22) {
    const h = (0.15 + 0.2 * Math.abs(Math.sin(x * 0.7))) * s;
    ctx.fillRect(x, wy + s * 0.05, Math.max(1.5, s * 0.07), h);
  }
  ctx.fillStyle = 'rgba(240,240,230,.7)';
  for (let i = 0; i < 6; i++) {
    const x = x0 + (x1 - x0) * ((i * 0.37) % 1);
    ctx.beginPath(); ctx.arc(x, wy + s * (0.6 + (i % 3) * 0.35), Math.max(1.5, s * 0.06), 0, TAU); ctx.fill();
  }
}

function drawPlant(ctx, V, p, time) {
  const s = V.L.s;
  const [a, b] = V.S(p.x, p.y);
  const k = s * p.s;
  if (p.kind === 'tuft') {
    ctx.strokeStyle = '#689f38';
    ctx.lineWidth = Math.max(1, k * 0.05);
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(time * 2 + p.ph + i) * k * 0.05;
      ctx.beginPath(); ctx.moveTo(a + i * k * 0.06, b); ctx.lineTo(a + i * k * 0.12 + sway, b - k * (0.3 - Math.abs(i) * 0.05)); ctx.stroke();
    }
  } else if (p.kind === 'flower') {
    const sway = Math.sin(time * 1.8 + p.ph) * k * 0.05;
    ctx.strokeStyle = '#558b2f';
    ctx.lineWidth = Math.max(1, k * 0.04);
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + sway, b - k * 0.4); ctx.stroke();
    ctx.fillStyle = p.color;
    for (let i = 0; i < 5; i++) {
      const an = i / 5 * TAU + p.ph;
      ctx.beginPath(); ctx.arc(a + sway + Math.cos(an) * k * 0.07, b - k * 0.4 + Math.sin(an) * k * 0.07, k * 0.055, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.arc(a + sway, b - k * 0.4, k * 0.045, 0, TAU); ctx.fill();
  } else if (p.kind === 'bush') {
    ctx.fillStyle = '#558b2f';
    [[-0.3, -0.25, 0.32], [0.25, -0.22, 0.3], [0, -0.42, 0.36]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(a + dx * k, b + dy * k, r * k, 0, TAU); ctx.fill();
    });
    ctx.fillStyle = '#7cb342';
    ctx.beginPath(); ctx.arc(a - 0.05 * k, b - 0.5 * k, 0.2 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e53935';
    [[-0.25, -0.35], [0.2, -0.45], [0.05, -0.2]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(a + dx * k, b + dy * k, 0.05 * k, 0, TAU); ctx.fill(); });
  } else if (p.kind === 'tree') {
    const sway = Math.sin(time * 0.9 + p.ph) * k * 0.04;
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(a - k * 0.1, b - k * 1.2, k * 0.2, k * 1.2);
    ctx.fillStyle = '#43a047';
    [[0, -1.75, 0.6], [-0.45, -1.35, 0.45], [0.45, -1.4, 0.45]].forEach(([dx, dy, r]) => {
      ctx.beginPath(); ctx.arc(a + dx * k + sway, b + dy * k, r * k, 0, TAU); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.arc(a - 0.15 * k + sway, b - 1.95 * k, 0.25 * k, 0, TAU); ctx.fill();
  } else if (p.kind === 'pine') {
    const sway = Math.sin(time * 0.9 + p.ph) * k * 0.04;
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(a - k * 0.08, b - k * 0.5, k * 0.16, k * 0.5);
    ctx.fillStyle = '#2e7d32';
    for (let i = 0; i < 3; i++) {
      const w = (0.55 - i * 0.13) * k, y = b - k * (0.4 + i * 0.55);
      ctx.beginPath(); ctx.moveTo(a - w, y); ctx.lineTo(a + w, y); ctx.lineTo(a + sway, y - k * 0.8); ctx.fill();
    }
  }
}

function drawBuried(ctx, V, f, time) {
  const s = V.L.s;
  const [a, b] = V.S(f.x, f.y);
  ctx.save();
  ctx.translate(a, b);
  ctx.rotate(f.rot);
  const k = s * f.size;
  ctx.scale(k, k);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bone = '#efe3c8', line = '#8d7b66';
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = line;
  ctx.fillStyle = bone;
  // a darker dug-out patch behind everything
  ctx.save();
  ctx.fillStyle = 'rgba(60,40,30,.22)';
  ctx.beginPath(); ctx.ellipse(0, 0, 0.75, 0.5, 0, 0, TAU); ctx.fill();
  ctx.restore();
  switch (f.kind) {
    case 'ammonite': {
      ctx.beginPath(); ctx.arc(0, 0, 0.45, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      for (let t = 0; t < 4 * Math.PI; t += 0.15) {
        const r = 0.03 + t * 0.033;
        const x = Math.cos(t) * r, y = Math.sin(t) * r;
        t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 0.025;
      for (let t = 0.8; t < 4 * Math.PI; t += 0.5) {
        const r = 0.03 + t * 0.033;
        const r2 = Math.min(r + 0.2, 0.43);
        if (r2 - r < 0.04) continue;
        ctx.beginPath(); ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r);
        ctx.lineTo(Math.cos(t) * r2, Math.sin(t) * r2); ctx.stroke();
      }
      break;
    }
    case 'fishbone': {
      ctx.lineWidth = 0.06;
      ctx.strokeStyle = bone;
      ctx.beginPath(); ctx.moveTo(-0.55, 0); ctx.lineTo(0.35, 0); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const x = -0.35 + i * 0.15;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 0.05, -0.15, x - 0.02, -0.28); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 0.05, 0.15, x - 0.02, 0.28); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0.35, -0.18); ctx.lineTo(0.62, 0); ctx.lineTo(0.35, 0.18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.55, 0); ctx.lineTo(-0.72, -0.18); ctx.moveTo(-0.55, 0); ctx.lineTo(-0.72, 0.18); ctx.stroke();
      ctx.fillStyle = line;
      ctx.beginPath(); ctx.arc(0.45, -0.04, 0.035, 0, TAU); ctx.fill();
      break;
    }
    case 'bone': {
      ctx.beginPath();
      ctx.rect(-0.45, -0.07, 0.9, 0.14);
      [[-0.48, -0.1], [-0.48, 0.1], [0.48, -0.1], [0.48, 0.1]].forEach(([x, y]) => { ctx.moveTo(x + 0.11, y); ctx.arc(x, y, 0.11, 0, TAU); });
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'skull': { // a little dinosaur skull
      ctx.beginPath();
      ctx.moveTo(-0.5, -0.05); ctx.quadraticCurveTo(-0.45, -0.38, -0.05, -0.32);
      ctx.quadraticCurveTo(0.35, -0.28, 0.6, -0.1); ctx.lineTo(0.58, 0.05); ctx.lineTo(-0.35, 0.12); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.35, 0.16); ctx.lineTo(0.5, 0.1); ctx.lineTo(0.45, 0.22); ctx.lineTo(-0.25, 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5d4a3a';
      ctx.beginPath(); ctx.ellipse(-0.18, -0.15, 0.09, 0.07, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0.12, -0.12, 0.06, 0.04, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = bone;
      for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.12; ctx.beginPath(); ctx.moveTo(x, 0.1); ctx.lineTo(x + 0.04, 0.2); ctx.lineTo(x + 0.08, 0.1); ctx.fill(); }
      break;
    }
    case 'trilobite': {
      ctx.beginPath(); ctx.ellipse(0, 0, 0.32, 0.45, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 0.03;
      for (let i = -3; i <= 3; i++) { const y = i * 0.1; const w = Math.sqrt(Math.max(0, 1 - (y / 0.45) ** 2)) * 0.32; ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-0.08, -0.4); ctx.lineTo(-0.08, 0.42); ctx.moveTo(0.08, -0.4); ctx.lineTo(0.08, 0.42); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -0.34, 0.24, 0.1, 0, 0, TAU); ctx.stroke();
      break;
    }
    case 'shell': {
      ctx.beginPath(); ctx.moveTo(0, 0.3);
      ctx.arc(0, 0.3, 0.55, Math.PI * 1.2, Math.PI * 1.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 0.03;
      for (let i = 1; i < 6; i++) { const an = Math.PI * (1.2 + i * 0.1); ctx.beginPath(); ctx.moveTo(0, 0.3); ctx.lineTo(Math.cos(an) * 0.55, 0.3 + Math.sin(an) * 0.55); ctx.stroke(); }
      break;
    }
    case 'footprint': { // three-toed dinosaur print, pressed into the rock
      ctx.fillStyle = 'rgba(70,45,35,.55)';
      ctx.beginPath(); ctx.ellipse(0, 0.12, 0.17, 0.2, 0, 0, TAU); ctx.fill();
      [-0.45, 0, 0.45].forEach(an => {
        ctx.save(); ctx.rotate(an);
        ctx.beginPath(); ctx.ellipse(0, -0.25, 0.07, 0.22, 0, 0, TAU); ctx.fill();
        ctx.restore();
      });
      break;
    }
    case 'gem': {
      const tw = Math.max(0, Math.sin(time * 2 + f.tw));
      [[-0.18, 0.1, 0.13, 0.4, -0.3], [0.05, 0.12, 0.16, 0.55, 0], [0.25, 0.1, 0.11, 0.35, 0.35]].forEach(([x, y, w, h, an]) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(an);
        ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -h * 0.75); ctx.lineTo(0, -h); ctx.lineTo(w, -h * 0.75); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.45)';
        ctx.beginPath(); ctx.moveTo(-w, -h * 0.75); ctx.lineTo(0, -h); ctx.lineTo(0, 0); ctx.lineTo(-w, 0); ctx.fill();
        ctx.restore();
      });
      if (tw > 0.85) {
        ctx.strokeStyle = `rgba(255,255,255,${(tw - 0.85) * 6})`; ctx.lineWidth = 0.04;
        ctx.beginPath(); ctx.moveTo(0.05, -0.75); ctx.lineTo(0.05, -0.45); ctx.moveTo(-0.1, -0.6); ctx.lineTo(0.2, -0.6); ctx.stroke();
      }
      break;
    }
    case 'treasure': {
      ctx.rotate(-f.rot * 0.7);
      ctx.scale(1.25, 1.25);
      ctx.lineWidth = 0.05;
      ctx.strokeStyle = '#3e2723';
      ctx.fillStyle = '#8d5524';
      ctx.fillRect(-0.4, -0.15, 0.8, 0.4); ctx.strokeRect(-0.4, -0.15, 0.8, 0.4);
      ctx.fillStyle = '#a86b32';
      ctx.beginPath(); ctx.moveTo(-0.4, -0.15); ctx.quadraticCurveTo(0, -0.45, 0.4, -0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffca28';
      ctx.fillRect(-0.4, -0.13, 0.8, 0.05);
      ctx.fillRect(-0.3, -0.27, 0.06, 0.52); ctx.fillRect(0.24, -0.27, 0.06, 0.52);
      ctx.fillStyle = '#ffe082';
      ctx.fillRect(-0.06, -0.1, 0.12, 0.13);
      ctx.fillStyle = '#3e2723';
      ctx.fillRect(-0.015, -0.06, 0.03, 0.06);
      const tw = Math.max(0, Math.sin(time * 2.4 + f.tw));
      if (tw > 0.8) {
        ctx.strokeStyle = `rgba(255,255,200,${(tw - 0.8) * 5})`; ctx.lineWidth = 0.04;
        ctx.beginPath(); ctx.moveTo(0.3, -0.55); ctx.lineTo(0.3, -0.25); ctx.moveTo(0.15, -0.4); ctx.lineTo(0.45, -0.4); ctx.stroke();
      }
      ctx.fillStyle = '#ffd54f';
      [[-0.55, 0.2], [0.5, 0.25], [0.6, 0.15]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 0.07, 0.04, 0, 0, TAU); ctx.fill(); });
      break;
    }
  }
  ctx.restore();
}

// a ship, drawn at its place on the water. k = how big (far away = small), alpha = see-through
export function drawBoat(ctx, V, level, b, k, alpha, time) {
  const [sx, sy] = V.S(b.x, level.water);
  const s = V.L.s * k;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(sx, sy + Math.sin(time * 2 + b.x) * s * 0.06);
  ctx.rotate(Math.sin(time * 1.3 + b.x) * 0.015);
  ctx.scale(s, -s); // now in metres, y up, waterline at 0
  const w = b.w, h = b.h;
  if (b.kind === 'barge') {
    ctx.fillStyle = '#37474f';
    ctx.beginPath(); ctx.moveTo(-w / 2, 1.2); ctx.lineTo(w / 2, 1.2); ctx.lineTo(w / 2 - 0.6, -1); ctx.lineTo(-w / 2 + 0.6, -1); ctx.fill();
    ctx.fillStyle = '#c62828';
    ctx.fillRect(-w / 2 + 0.2, 0.75, w - 0.4, 0.2);
    // stacked containers
    const cw = w * 0.8, cols = Math.max(2, Math.round(cw / 2.4)), bw = cw / cols, rows = Math.max(1, Math.round((h - 1.2) / 1.1)), bh = (h - 1.2) / rows;
    const paint = ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc', '#ff7043'];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      ctx.fillStyle = paint[(r * 3 + c * 5) % paint.length];
      ctx.fillRect(-cw / 2 + c * bw + 0.04, 1.2 + r * bh + 0.03, bw - 0.08, bh - 0.06);
      ctx.fillStyle = 'rgba(0,0,0,.15)';
      for (let i = 1; i < 5; i++) ctx.fillRect(-cw / 2 + c * bw + bw * i / 5, 1.2 + r * bh + 0.08, 0.04, bh - 0.16);
    }
  } else {
    const sw = w * 0.55;
    ctx.fillStyle = '#6d4c41';
    ctx.beginPath(); ctx.moveTo(-w / 2, 1.2); ctx.lineTo(w / 2, 1.2); ctx.lineTo(w / 2 - 0.9, -1); ctx.lineTo(-w / 2 + 0.5, -1); ctx.fill();
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(-w / 2 + 0.15, 0.8, w - 0.3, 0.14);
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(-0.09, 1.2, 0.18, h - 1.2);
    // two square sails
    const top = h - 0.5, mid = 1.6 + (top - 1.6) * 0.5;
    const puff = Math.sin(time * 1.5 + b.x) * 0.08;
    [[1.6, mid - 0.15], [mid + 0.15, top]].forEach(([y0, y1], i) => {
      const ww = sw * (i ? 0.8 : 1) / 2;
      ctx.fillStyle = i ? '#fff8e1' : '#fffde7';
      ctx.beginPath(); ctx.moveTo(-ww, y0); ctx.quadraticCurveTo(0, y0 - 0.25 - puff, ww, y0); ctx.lineTo(ww, y1); ctx.lineTo(-ww, y1); ctx.fill();
      ctx.fillStyle = '#e53935';
      ctx.fillRect(-ww, y0 + (y1 - y0) * 0.45, ww * 2, (y1 - y0) * 0.14);
    });
    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0.8, h - 0.22 + puff); ctx.lineTo(0, h - 0.45); ctx.fill();
  }
  ctx.restore();
}
