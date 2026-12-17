// Apex Hunter – the maths: corner windows, turning a drawn line into a racing line,
// speed through the corner, score and tips.

export const CARS = {
  // vTop m/s, grip(v) in m/s² sideways, brake(v), accel(v)
  f1: {
    name: 'F1 car', res: 5, vTop: 92, eye: 0.95, wheelbase: 3.6, steerRatio: 11,
    grip: v => 9.81 * (1.6 + 0.00045 * v * v),
    brake: v => 9.81 * (1.4 + 0.0006 * v * v),
    accel: v => Math.min(11, 900 / Math.max(v, 1)) - 0.00098 * v * v,   // engine (power limited) minus drag
  },
  kart: {
    name: 'Kart', res: 1.5, vTop: 31, eye: 0.72, wheelbase: 1.05, steerRatio: 4,
    grip: () => 9.81 * 2.0,
    brake: () => 9.81 * 1.3,
    accel: v => Math.min(5, 140 / Math.max(v, 1)) - 0.0021 * v * v,
  },
};

const wrap = (i, n) => ((i % n) + n) % n;

// Per-track helpers made once: points, tangents, left normals, curvature.
export function prepTrack(t) {
  if (t._prep) return t._prep;
  const n = t.pts.length;
  const X = new Float64Array(n), Y = new Float64Array(n), TX = new Float64Array(n), TY = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = t.pts[i][0]; Y[i] = t.pts[i][1]; }
  for (let i = 0; i < n; i++) {
    const a = wrap(i - 1, n), b = wrap(i + 1, n);
    let dx = X[b] - X[a], dy = Y[b] - Y[a];
    const l = Math.hypot(dx, dy) || 1;
    TX[i] = dx / l; TY[i] = dy / l;
  }
  const K = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = wrap(i - 2, n), b = wrap(i + 2, n);
    K[i] = curv(X[a], Y[a], X[i], Y[i], X[b], Y[b]);
  }
  // smooth curvature a little
  const KS = new Float64Array(n), w = Math.max(1, Math.round(10 / t.step));
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -w; j <= w; j++) s += K[wrap(i + j, n)]; KS[i] = s / (2 * w + 1); }
  t._prep = { n, X, Y, TX, TY, K: KS };
  return t._prep;
}

export function curv(ax, ay, bx, by, cx, cy) {
  const abx = bx - ax, aby = by - ay, bcx = cx - bx, bcy = cy - by;
  const ab = Math.hypot(abx, aby), bc = Math.hypot(bcx, bcy), ca = Math.hypot(ax - cx, ay - cy);
  const cr = abx * bcy - aby * bcx;
  return (2 * cr) / (ab * bc * ca + 1e-9); // + = turning left
}

// Point on the track at (unwrapped) index i with sideways offset u (+ = left).
export function at(t, i, u = 0) {
  const p = prepTrack(t), k = wrap(Math.floor(i), p.n), k2 = wrap(k + 1, p.n), f = i - Math.floor(i);
  const x = p.X[k] + (p.X[k2] - p.X[k]) * f, y = p.Y[k] + (p.Y[k2] - p.Y[k]) * f;
  const tx = p.TX[k] + (p.TX[k2] - p.TX[k]) * f, ty = p.TY[k] + (p.TY[k2] - p.TY[k]) * f;
  const l = Math.hypot(tx, ty) || 1;
  return { x: x - (ty / l) * u, y: y + (tx / l) * u, tx: tx / l, ty: ty / l };
}
export const idealAt = (t, i) => t.ideal[wrap(Math.round(i), t.pts.length)];
export const kAt = (t, i) => prepTrack(t).K[wrap(Math.round(i), t.pts.length)];

// The bit of track you draw on: a run-up before the corner and some exit after.
export function cornerWindow(t, c) {
  const lead = Math.round((t.car === 'kart' ? 22 : 120) / t.step);
  const out = Math.round((t.car === 'kart' ? 22 : 110) / t.step);
  return { i0: c.a - lead, i1: c.b + out, a: c.a, b: c.b, lead, out };
}

// ---------------------------------------------------------------- drawn line -> offsets
// pts: [{x,y}] in track metres. Returns { u: Float64Array over i0..i1, ok, why }
export function readStroke(t, win, pts) {
  const L = win.i1 - win.i0;
  if (pts.length < 4) return { ok: false, why: 'short' };
  const samples = [];
  // first point: best match over the whole window
  let hint = null;
  for (const q of pts) {
    const r = project(t, win, q, hint);
    if (!r) continue;
    hint = r.s;
    samples.push(r);
  }
  if (samples.length < 4) return { ok: false, why: 'short' };
  // keep it moving forwards
  const S = [], U = [];
  let maxS = -1e9;
  for (const r of samples) {
    if (r.s < maxS - 0.3) continue;
    if (r.s <= maxS) { U[U.length - 1] = (U[U.length - 1] + r.u) / 2; continue; }
    S.push(r.s); U.push(r.u); maxS = r.s;
  }
  const s0 = S[0] - win.i0, s1 = S[S.length - 1] - win.i0;
  const startOK = s0 <= win.lead * 0.55, endOK = s1 >= L - win.out * 0.55;
  if (!startOK && !endOK) return { ok: false, why: 'both' };
  if (!startOK) return { ok: false, why: 'start' };
  if (!endOK) return { ok: false, why: 'end' };
  const u = new Float64Array(L + 1);
  let j = 0;
  for (let k = 0; k <= L; k++) {
    const s = win.i0 + k;
    while (j < S.length - 2 && S[j + 1] < s) j++;
    if (s <= S[0]) u[k] = U[0];
    else if (s >= S[S.length - 1]) u[k] = U[U.length - 1];
    else { const f = (s - S[j]) / (S[j + 1] - S[j] || 1); u[k] = U[j] + (U[j + 1] - U[j]) * Math.min(1, Math.max(0, f)); }
  }
  return { ok: true, u: smoothArr(u, t.car === 'kart' ? 2 : 1.2) };
}

function project(t, win, q, hint) {
  const p = prepTrack(t);
  let lo = win.i0 - 4, hi = win.i1 + 4;
  if (hint != null) { lo = Math.max(lo, Math.floor(hint) - 4); hi = Math.min(hi, Math.floor(hint) + Math.round((t.car === 'kart' ? 10 : 35) / t.step) + 3); }
  let best = null;
  for (let j = lo; j < hi; j++) {
    const a = wrap(j, p.n), b = wrap(j + 1, p.n);
    const ax = p.X[a], ay = p.Y[a], dx = p.X[b] - ax, dy = p.Y[b] - ay;
    const l2 = dx * dx + dy * dy || 1;
    let f = ((q.x - ax) * dx + (q.y - ay) * dy) / l2;
    f = Math.max(0, Math.min(1, f));
    const px = ax + dx * f, py = ay + dy * f;
    const d = Math.hypot(q.x - px, q.y - py);
    if (!best || d < best.d) {
      const l = Math.sqrt(l2), nx = -dy / l, ny = dx / l;
      best = { d, s: j + f, u: (q.x - px) * nx + (q.y - py) * ny };
    }
  }
  if (!best || best.d > t.width * 3) return null;
  return best;
}

export function smoothArr(a, sigma) {
  const r = Math.ceil(sigma * 2.5), w = [];
  let ws = 0;
  for (let j = -r; j <= r; j++) { const v = Math.exp(-(j * j) / (2 * sigma * sigma)); w.push(v); ws += v; }
  const out = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, sw = 0;
    for (let j = -r; j <= r; j++) { const k = i + j; if (k < 0 || k >= a.length) continue; s += a[k] * w[j + r]; sw += w[j + r]; }
    out[i] = s / sw;
  }
  return out;
}

export function idealOffsets(t, win) {
  const L = win.i1 - win.i0, u = new Float64Array(L + 1);
  for (let k = 0; k <= L; k++) u[k] = idealAt(t, win.i0 + k);
  return u;
}

// ---------------------------------------------------------------- speed through the corner
// Returns positions, speeds, times along a line given offsets u over i0..i0+len.
export function drive(t, i0, u, carId = t.car, o = {}) {
  const m = u.length, X = new Float64Array(m), Y = new Float64Array(m);
  for (let k = 0; k < m; k++) { const p = at(t, i0 + k, u[k]); X[k] = p.x; Y[k] = p.y; }
  const r = lineSpeed(X, Y, CARS[carId], t.step, { v0: o.v0 });
  return { X, Y, ...r };
}

// Curvature along a line (same recipe everywhere, so the best line and your line are timed the same way).
// Sizes are in metres (car.res), not points, so the answer doesn't depend on how finely the line is cut up.
export function lineCurv(X, Y, step, closed = false, res = 5) {
  const m = X.length;
  const sig = (1.4 * res) / step, g = Math.max(1, Math.round(res / step));
  const R = Math.ceil(sig * 2.5), w = [];
  for (let j = -R; j <= R; j++) w.push(Math.exp(-(j * j) / (2 * sig * sig)));
  const SX = new Float64Array(m), SY = new Float64Array(m);
  for (let k = 0; k < m; k++) {
    let sx = 0, sy = 0, sw = 0;
    for (let j = -R; j <= R; j++) {
      let q = k + j;
      if (closed) q = wrap(q, m); else if (q < 0 || q >= m) continue;
      sx += X[q] * w[j + R]; sy += Y[q] * w[j + R]; sw += w[j + R];
    }
    SX[k] = sx / sw; SY[k] = sy / sw;
  }
  const K = new Float64Array(m);
  for (let k = 0; k < m; k++) {
    let a = k - g, b = k + g;
    if (closed) { a = wrap(a, m); b = wrap(b, m); } else { a = Math.max(0, a); b = Math.min(m - 1, b); if (a === k || b === k) continue; }
    K[k] = curv(SX[a], SY[a], SX[k], SY[k], SX[b], SY[b]);
  }
  return K;
}

// Quick lap-sim: the fastest the car can go along a line.
// Grip is shared: the harder you corner, the less you can brake or speed up (friction circle).
export function lineSpeed(X, Y, car, step, o = {}) {
  const m = X.length, closed = !!o.closed;
  const ds = new Float64Array(m);
  for (let k = 0; k < m; k++) { const b = k + 1 < m ? k + 1 : closed ? 0 : -1; ds[k] = b < 0 ? 0 : Math.hypot(X[b] - X[k], Y[b] - Y[k]); }
  const K = o.K || lineCurv(X, Y, step, closed, car.res);
  const vmax = new Float64Array(m);
  for (let k = 0; k < m; k++) {
    const kk = Math.max(Math.abs(K[k]), 1e-6);
    let v = car.vTop;
    for (let it = 0; it < 6; it++) v = Math.min(car.vTop, Math.sqrt(car.grip(v) / kk));
    vmax[k] = v;
  }
  const left = (v, k) => { const r = (v * v * Math.abs(K[k])) / car.grip(v); return r >= 1 ? 0 : Math.sqrt(1 - r * r); };
  const v = new Float64Array(m);
  const s0 = closed ? vmax.indexOf(Math.min(...vmax)) : 0;
  const n = closed ? m : m - 1;
  const at = j => (closed ? (s0 + j) % m : j);
  v[at(0)] = closed ? vmax[s0] : Math.min(vmax[0], o.v0 ?? vmax[0]);
  for (let j = 0; j < n; j++) {
    const k = at(j), k2 = at(j + 1);
    if (closed && k2 === s0) break;
    const a = Math.max(0, car.accel(v[k])) * left(v[k], k);
    v[k2] = Math.min(vmax[k2], Math.sqrt(v[k] * v[k] + 2 * a * ds[k]));
  }
  for (let j = n; j > 0; j--) {
    const k2 = at(j), k = at(j - 1);
    if (closed && k2 === s0 && j === n) { /* wrap: v[s0] is the minimum, braking into it */ }
    const vb = Math.sqrt(v[k2] * v[k2] + 2 * car.brake(v[k2]) * left(v[k2], k2) * ds[k]);
    if (vb < v[k]) v[k] = vb;
  }
  const T = new Float64Array(m + (closed ? 1 : 0));
  for (let k = 0; k < (closed ? m : m - 1); k++) T[k + 1] = T[k] + (2 * ds[k]) / (v[k] + v[(k + 1) % m] + 1e-6);
  return { v, T, K, ds, time: T[T.length - 1] };
}

// ---------------------------------------------------------------- score + tips
// Speed all the way round the lap on the best line (made once per track).
export function lapProfile(t) {
  if (t._lap) return t._lap;
  const p = prepTrack(t), n = p.n, X = new Float64Array(n), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { const q = at(t, i, t.ideal[i]); X[i] = q.x; Y[i] = q.y; }
  t._lap = lineSpeed(X, Y, CARS[t.car], t.step, { closed: true });
  return t._lap;
}

// The straight after a corner: where it ends (unwrapped index) and how long it is.
export function nextStraight(t, c) {
  const n = t.pts.length, cs = t.corners, k = cs.indexOf(c);
  let na = cs[(k + 1) % cs.length].a;
  while (na <= c.b) na += n;
  const len = (na - c.b) * t.step;
  return { end: na, len, long: len > (t.car === 'kart' ? 80 : 400) };
}

// The bit of lap we time: from just before the window to the end of the straight after it.
// Your line is blended in from the best line before the window and back to it after,
// so what counts is how fast you get to the end of the straight (exit speed matters!).
export function timedSegment(t, c, win, u) {
  const kart = t.car === 'kart';
  const bIn = Math.round((kart ? 15 : 60) / t.step), bOut = Math.round((kart ? 15 : 60) / t.step);
  const cap = Math.round((kart ? 120 : 600) / t.step);
  const st = nextStraight(t, c);
  const s0 = win.i0 - bIn;
  const s1 = Math.max(win.i1 + bOut + 2, Math.min(st.end, c.b + cap));
  const L = win.i1 - win.i0, out = new Float64Array(s1 - s0 + 1), half = t.width / 2;
  const ease = f => f * f * (3 - 2 * f);
  for (let k = 0; k < out.length; k++) {
    const i = s0 + k, id = idealAt(t, i);
    let v;
    if (i < win.i0) v = id + (u[0] - id) * ease((i - s0) / bIn);
    else if (i <= win.i1) v = u[i - win.i0];
    else v = u[L] + (id - u[L]) * ease(Math.min(1, (i - win.i1) / bOut));
    out[k] = Math.max(-half - 0.3, Math.min(half + 0.3, v));
  }
  const lap = lapProfile(t), v0 = lap.v[((s0 % t.pts.length) + t.pts.length) % t.pts.length];
  return { s0, s1, u: out, v0, straight: st };
}

export function scoreLine(t, c, win, u, hinted = false) {
  const L = win.i1 - win.i0, half = t.width / 2;
  const ideal = idealOffsets(t, win);
  let devSum = 0, wSum = 0, offN = 0, offMax = 0;
  for (let k = 0; k <= L; k++) {
    const i = win.i0 + k, inCorner = i >= c.a && i <= c.b;
    const w = inCorner ? 2 : 1;
    devSum += Math.abs(u[k] - ideal[k]) * w; wSum += w;
    const over = Math.abs(u[k]) - half;
    if (over > 0.3) offN++;
    offMax = Math.max(offMax, over);
  }
  const dev = devSum / wSum / half;              // 0 = perfect
  const acc = Math.exp(-((dev / 0.5) ** 2));
  // time to the end of the next straight, your line vs the best line, same entry speed
  const segMe = timedSegment(t, c, win, u), segBest = timedSegment(t, c, win, ideal);
  const me = drive(t, segMe.s0, segMe.u, t.car, { v0: segMe.v0 });
  const best = drive(t, segBest.s0, segBest.u, t.car, { v0: segBest.v0 });
  const ratio = best.time / me.time;
  const tp = Math.max(0, Math.min(1, (ratio - R0[t.car]) / (1 - R0[t.car])));
  // closeness counts less, and not at all if you found a line that is just as fast
  const same = Math.max(0, Math.min(1, (ratio - 0.99) / 0.01));
  const close = acc + (1 - acc) * same;
  let score = 750 * tp + 250 * close;
  const offFrac = offN / (L + 1);
  if (offMax > 0.3) score = Math.min(score * (1 - Math.min(0.7, offFrac * 3)), 650);
  if (hinted) score *= 0.8;
  score = Math.round(Math.max(0, Math.min(1000, score)));
  const stars = score >= 880 ? 3 : score >= 700 ? 2 : score >= 450 ? 1 : 0;
  // where along the segment: corner end (c.b) and window start
  const kB = c.b - segMe.s0, kW = win.i0 - segMe.s0;
  const split = {
    cornerMe: me.T[kB] - me.T[kW], cornerBest: best.T[kB] - best.T[kW],
    exitMe: me.v[me.v.length - 1], exitBest: best.v[best.v.length - 1],
    len: (segMe.s1 - segMe.s0) * t.step, straight: segMe.straight,
  };
  const res = { score, stars, acc, dev, ratio, me, best, ideal, offMax, offFrac, split, faster: ratio > 1.001 && offMax <= 0.3 };
  res.tips = tips(t, c, win, u, ideal, offMax, score, res);
  res.marks = marks(t, c, win, ideal);
  return res;
}

// Time ratio (best / yours) that scores zero time points. Set so the middle of the road ≈ 0–1 star.
const R0 = { f1: 0.8, kart: 0.8 };

// Turn-in, apex and exit points on the best line (for the hint and the results).
export function marks(t, c, win, ideal) {
  const sgn = c.dir === 'left' ? 1 : -1;
  let ak = 0, av = -1e9;
  for (let i = c.a; i <= c.b; i++) { const v = sgn * ideal[i - win.i0]; if (v > av) { av = v; ak = i; } }
  // turn in: last point before apex where the line is near the outside
  let tk = c.a;
  for (let i = ak; i >= win.i0; i--) { if (-sgn * ideal[i - win.i0] > t.width * 0.25) { tk = i; break; } }
  let ek = c.b;
  for (let i = ak; i <= win.i1; i++) { if (-sgn * ideal[i - win.i0] > t.width * 0.25) { ek = i; break; } }
  return { turnIn: tk, apex: ak, exit: ek, sgn };
}

function tips(t, c, win, u, ideal, offMax, score, res) {
  const out = [];
  const mk = marks(t, c, win, ideal), { sgn } = mk, W = t.width;
  const at = i => u[Math.max(0, Math.min(u.length - 1, i - win.i0))];
  const ia = i => ideal[Math.max(0, Math.min(ideal.length - 1, i - win.i0))];
  if (offMax > 0.3) out.push({ w: 10, t: 'Keep all four wheels on the track! Your line went off the edge.' });
  // apex timing: where is your line closest to the inside?
  let uk = mk.apex, uv = -1e9;
  for (let i = c.a - Math.round((mk.apex - c.a) * 0.5); i <= c.b; i++) { const v = sgn * at(i); if (v > uv) { uv = v; uk = i; } }
  const metres = (uk - mk.apex) * t.step, near = t.car === 'kart' ? 4 : 18;
  const missApex = sgn * ia(mk.apex) - sgn * at(mk.apex);
  if (missApex > W * 0.22) out.push({ w: 6 + missApex, t: 'Get closer to the apex. Clip the kerb on the inside of the corner.' });
  if (metres < -near && uv > W * 0.15) out.push({ w: 5 - metres / near, t: 'You turned in too early, so your apex came too soon. Wait a little longer before you turn.' });
  if (metres > near && uv > W * 0.15) out.push({ w: 4 + metres / near, t: 'Your apex was a bit late. Try turning in a touch sooner.' });
  const wideIn = -sgn * ia(mk.turnIn) - -sgn * at(mk.turnIn);
  if (wideIn > W * 0.22) out.push({ w: 4 + wideIn, t: 'Start wider. Move to the outside of the track before you turn in.' });
  const wideOut = -sgn * ia(mk.exit) - -sgn * at(mk.exit);
  if (wideOut > W * 0.22) out.push({ w: 3 + wideOut, t: 'Use all the track on the exit. Let the car run out wide so you can go flat out sooner.' });
  // exit + the straight after: the big lesson
  if (res) {
    const sp = res.split, lost = res.me.time - res.best.time;
    const cornerGain = sp.cornerBest - sp.cornerMe;          // + = you were quicker in the corner
    const strLoss = lost + cornerGain;                         // time lost after the corner
    const exitLoss = (sp.exitBest - sp.exitMe) * 3.6;
    if (lost > 0.02 && cornerGain > 0.01 && strLoss > 0.03)
      out.push({ w: 9, t: `You were quicker in the corner, but lost ${strLoss.toFixed(2)}s on the straight after it. A slower corner with a better exit wins!` });
    else if (sp.straight.long && strLoss > 0.03 && strLoss > lost * 0.4)
      out.push({ w: 7 + strLoss * 10, t: `Late apex here: the ${Math.round(sp.straight.len / 10) * 10} m straight after this needs a good exit. Turn in later so you can get on the power sooner.` });
    else if (exitLoss > 3 && strLoss > 0.03)
      out.push({ w: 2 + strLoss * 10, t: 'Your exit was slow. Get the car straight sooner so you can go flat out.' });
    else if (score < 700 && !sp.straight.long && lost > 0.1 && sp.straight.len < (t.car === 'kart' ? 25 : 120))
      out.push({ w: 1, t: 'The next corner comes quickly, so set yourself up for it on the exit.' });
  }
  // wiggles
  let flips = 0, flipsI = 0, lastS = 0, lastI = 0;
  const d2 = (arr, k) => arr[k + 1] - 2 * arr[k] + arr[k - 1];
  for (let k = 2; k < u.length - 2; k++) {
    const s = Math.sign(Math.round(d2(u, k) * 40)), si = Math.sign(Math.round(d2(ideal, k) * 40));
    if (s && s !== lastS) { flips++; lastS = s; }
    if (si && si !== lastI) { flipsI++; lastI = si; }
  }
  if (flips > flipsI + 6) out.push({ w: 2, t: 'Smooth it out. One clean curve is faster than lots of little wiggles.' });
  out.sort((a, b) => b.w - a.w);
  const list = out.slice(0, 2).map(o => o.t);
  if (res && res.faster) list.unshift('Wow! Your line was faster than the computer\'s best line!');
  else if (!list.length || score >= 880) list.unshift(score >= 880 ? 'Brilliant line! Outside, inside, outside. That is how the pros do it.' : 'Nice and close to the best line. Keep practising!');
  return list.slice(0, 2);
}

export const kmh = v => Math.round(v * 3.6);
