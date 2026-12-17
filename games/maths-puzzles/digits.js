// Reads one hand-drawn digit (0-9) from finger strokes.
// A tiny neural net trained on MNIST (handwritten digits), weights in digits.json (int8).
// The strokes are drawn the MNIST way first: fitted into 20x20, centred by "weight" in 28x28.

let netP = null;
export function loadDigits() {
  if (!netP) {
    netP = fetch(new URL('./digits.json', import.meta.url)).then(r => r.json()).then(j => {
      const L = {};
      for (const l of j.layers) {
        const bin = atob(l.q), q = new Int8Array(bin.length);
        for (let i = 0; i < bin.length; i++) q[i] = (bin.charCodeAt(i) << 24) >> 24;
        const f = new Float32Array(q.length);
        for (let i = 0; i < q.length; i++) f[i] = q[i] * l.s;
        L[l.n] = { w: f, shape: l.shape };
      }
      return L;
    });
    netP.catch(() => { netP = null; });
  }
  return netP;
}

// strokes: [[[x, y], ...], ...] in any units. Returns a 28x28 Float32Array (0..1), or null if too small.
export function strokesToImage(strokes, minSize = 6) {
  const pts = strokes.flat();
  if (!pts.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const size = Math.max(x1 - x0, y1 - y0);
  if (size < minSize) return null;
  const S = 4, N = 28 * S;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  const k = 20 * S / size, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const X = x => N / 2 + (x - cx) * k, Y = y => N / 2 + (y - cy) * k;
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineWidth = 2.6 * S; g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) {
    if (s.length === 1) { g.beginPath(); g.arc(X(s[0][0]), Y(s[0][1]), 1.3 * S, 0, 7); g.fill(); continue; }
    g.beginPath();
    s.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(y)));
    g.stroke();
  }
  const d = g.getImageData(0, 0, N, N).data;
  const img = new Float32Array(784);
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
    let sum = 0;
    for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) sum += d[((y * S + yy) * N + x * S + xx) * 4];
    img[y * 28 + x] = sum / (S * S * 255);
  }
  // centre of mass to the middle
  let m = 0, mx = 0, my = 0;
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const v = img[y * 28 + x]; m += v; mx += v * x; my += v * y; }
  const dx = Math.round(13.5 - mx / m), dy = Math.round(13.5 - my / m);
  const out = new Float32Array(784);
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
    const sx = x - dx, sy = y - dy;
    if (sx >= 0 && sx < 28 && sy >= 0 && sy < 28) out[y * 28 + x] = img[sy * 28 + sx];
  }
  return out;
}

// 3x3 conv (padding 1) + relu + 2x2 max pool (floor)
function convBlock(inp, C, H, W, wt, bias, O) {
  const conv = new Float32Array(O * H * W);
  for (let o = 0; o < O; o++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = bias[o];
      for (let c = 0; c < C; c++) {
        const wb = ((o * C + c) * 3) * 3, ib = c * H * W;
        for (let ky = 0; ky < 3; ky++) {
          const yy = y + ky - 1;
          if (yy < 0 || yy >= H) continue;
          for (let kx = 0; kx < 3; kx++) {
            const xx = x + kx - 1;
            if (xx < 0 || xx >= W) continue;
            s += inp[ib + yy * W + xx] * wt[wb + ky * 3 + kx];
          }
        }
      }
      conv[(o * H + y) * W + x] = s > 0 ? s : 0;
    }
  }
  const h = H >> 1, w = W >> 1, out = new Float32Array(O * h * w);
  for (let o = 0; o < O; o++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const b = o * H * W + 2 * y * W + 2 * x;
    out[(o * h + y) * w + x] = Math.max(conv[b], conv[b + 1], conv[b + W], conv[b + W + 1]);
  }
  return out;
}
function dense(inp, wt, bias, O, relu) {
  const I = inp.length, out = new Float32Array(O);
  for (let o = 0; o < O; o++) {
    let s = bias[o];
    for (let i = 0; i < I; i++) s += inp[i] * wt[o * I + i];
    out[o] = relu && s < 0 ? 0 : s;
  }
  return out;
}

// -> [{ d: digit, p: probability }, ...] best first
export function classify(net, img) {
  let x = convBlock(img, 1, 28, 28, net['c1.weight'].w, net['c1.bias'].w, net['c1.bias'].w.length);
  x = convBlock(x, 16, 14, 14, net['c2.weight'].w, net['c2.bias'].w, net['c2.bias'].w.length);
  x = convBlock(x, 32, 7, 7, net['c3.weight'].w, net['c3.bias'].w, net['c3.bias'].w.length);
  x = dense(x, net['f1.weight'].w, net['f1.bias'].w, net['f1.bias'].w.length, true);
  x = dense(x, net['f2.weight'].w, net['f2.bias'].w, 10, false);
  const mx = Math.max(...x);
  const e = Array.from(x, v => Math.exp(v - mx)), tot = e.reduce((a, b) => a + b, 0);
  return e.map((v, d) => ({ d, p: v / tot })).sort((a, b) => b.p - a.p);
}
