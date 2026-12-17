// Apex Hunter – the maths: corner windows, turning a drawn line into a racing line,
// speed through the corner, score and tips.

const G = 9.81, RHO = 1.2;

// Car models. Units: kg, W, N, m/s, m².
//  mu / muB: tyre grip turning / braking.  trac: share of weight on the driven wheels.
//  Fmax: most push the motor can give.  ClA: downforce, CdA: drag.  crr: rolling drag.
//  scrub: extra drag while turning (a kart's solid back axle makes its tyres scrub).
export const CARS = {
  f1: {
    id: 'f1', name: 'F1 car', icon: '🏎️', blurb: '800 kg · 1000 hp · huge downforce',
    m: 800, P: 750e3, Fmax: 20000, trac: 0.55, mu: 1.75, muB: 1.6, ClA: 3.2, CdA: 1.3, crr: 0.012, scrub: 0, vTop: 95,
    res: 5, eye: 0.95, wheelbase: 3.6, steerRatio: 11, gears: true,
  },
  kart: {
    // Rotax E10 Mini (electric): 48 V motor, 10,000 rpm max, run at 7.5 kW (the FIA-approved power),
    // 110 km/h on 17/75 gearing. Kart with two batteries ≈ 76 kg + 40 kg driver = 116 kg.
    // Rear brake only. Grip is set so Shenington's best lap comes out at the real 54.0 s.
    id: 'kart', name: 'E-kart', icon: '⚡', blurb: 'Rotax E10 Mini · 7.5 kW · 116 kg with driver',
    m: 116, P: 7500, Fmax: 750, trac: 0.58, mu: 1.41, muB: 0.97, ClA: 0, CdA: 0.45, crr: 0.02, scrub: 0.05, vTop: 30.6,
    cgH: 0.25, track: 1.0, loadSens: 0.1, kJack: 0.12, axleCx: 15,
    res: 1.5, eye: 0.72, wheelbase: 1.05, steerRatio: 4, gears: false,
  },
};

// Kart extras (only used when car.cgH is set):
//  cgH / track: centre-of-mass height and rear track (m) -> weight moves to the outside tyres.
//  loadSens: a tyre with more weight on it grips a bit less per kg, so weight shift costs grip.
//  kJack: steering lifts the inside back wheel (caster "jacking"); at curvature kJack it is fully up.
//  axleCx: how hard the solid back axle fights the turn while the inside back wheel is still down.
function kartExtras(car, aLat, k, g1) {
  const x = (aLat * car.cgH) / (g1 * car.track);              // load moved / load on the axle
  const latF = Math.max(0.6, 1 - car.loadSens * 4 * x * x);   // grip left after weight shift
  const inner = Math.max(0, 1 - 2 * x - Math.abs(k) / car.kJack); // inside back wheel load (1 = normal, 0 = lifted)
  let bind = 0, slip = 0;
  if (inner > 0 && car.axleCx) {
    slip = (car.track * Math.abs(k)) / 2;                     // each back wheel must slip this much
    bind = Math.min(car.axleCx * slip, car.mu) * inner * g1 * car.trac / 2; // m/s² per kg of the binding force
  }
  return { latF, inner, drag: 2 * bind * slip, under: (bind * car.track) / car.wheelbase };
}

// What the car can do at speed v on a bend (curvature k) with slope sl (rise/run) and
// vertical curve kv (+ = dip that squashes the car down, − = crest that makes it light).
// Returns m/s²: lat = most sideways grip, fwd = speed-up, brk = slow-down (both after cornering).
export function carLimits(car, v, k = 0, sl = 0, kv = 0) {
  const cos = 1 / Math.sqrt(1 + sl * sl), sin = sl * cos, v2 = v * v;
  const N = Math.max(0.05 * G, G * cos + v2 * kv) * car.m + 0.5 * RHO * car.ClA * v2;   // newtons on the tyres
  const aLat = v2 * Math.abs(k);
  let lat = (car.mu * N) / car.m, drag = (0.5 * RHO * car.CdA * v2 + car.crr * N) / car.m + car.scrub * aLat, inner = 1;
  if (car.cgH) { const e = kartExtras(car, aLat, k, N / car.m); lat = lat * e.latF - e.under; drag += e.drag; inner = e.inner; }
  const r = Math.min(1, aLat / Math.max(lat, 1e-6)), circ = Math.sqrt(1 - r * r);
  // grip left over after cornering limits only the tyres; the motor's own limit is separate
  let fwd = Math.min(car.Fmax, car.P / Math.max(v, 1), car.trac * car.mu * N * circ) / car.m - drag - G * sin;
  if (v >= car.vTop) fwd = Math.min(fwd, 0);
  const brk = Math.max(0.5, (car.muB * N / car.m) * circ + drag + G * sin);
  return { lat, fwd, brk, inner };
}

// Fastest you can take a bend with curvature k (also on hills).
export function cornerSpeed(car, k, sl = 0, kv = 0) {
  const cos = 1 / Math.sqrt(1 + sl * sl);
  const den = Math.abs(k) - car.mu * kv - (car.mu * RHO * car.ClA) / (2 * car.m);
  if (den <= 1e-9) return car.vTop;
  let v = Math.min(car.vTop, Math.sqrt((car.mu * G * cos) / den));
  if (car.cgH && Math.abs(k) > 1e-6) {
    // weight shift / axle: grip depends on how hard you corner, so settle it in a few steps
    for (let it = 0; it < 6; it++) {
      const v2 = v * v, g1 = Math.max(0.05 * G, G * cos + v2 * kv), e = kartExtras(car, v2 * Math.abs(k), k, g1);
      const a = Math.max(0.5, car.mu * g1 * e.latF - e.under);
      v = Math.min(car.vTop, 0.5 * v + 0.5 * Math.sqrt(a / Math.abs(k)));
    }
  }
  return v;
}

const wrap = (i, n) => ((i % n) + n) % n;
const isKT = t => (t.kind || t.car) === 'kart';   // a kart track (small and tight)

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
  // hills: slope and vertical curve along the track (from t.z, heights in metres)
  const SL = new Float64Array(n), KV = new Float64Array(n);
  if (t.z) {
    const h = Math.max(1, Math.round(10 / t.step));   // measure over ±10 m so small bumps in the map don't count
    for (let i = 0; i < n; i++) {
      const za = t.z[wrap(i - h, n)], zb = t.z[wrap(i + h, n)], z0 = t.z[i];
      SL[i] = (zb - za) / (2 * h * t.step);
      KV[i] = (za - 2 * z0 + zb) / ((h * t.step) ** 2);
    }
    const kw = Math.max(1, Math.round(12 / t.step)), tmp = Float64Array.from(KV);
    for (let i = 0; i < n; i++) { let s2 = 0; for (let j = -kw; j <= kw; j++) s2 += tmp[wrap(i + j, n)]; KV[i] = s2 / (2 * kw + 1); }
  }
  t._prep = { n, X, Y, TX, TY, K: KS, SL, KV };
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
// The same track set up for one car: its best line and lap time.
export function withCar(t, car) {
  const b = t._base || t;
  prepTrack(b);
  b._cars = b._cars || {};
  if (!b._cars[car]) {
    const c = { ...b, car, ideal: (b.ideals && b.ideals[car]) || b.ideal, lap: (b.laps && b.laps[car]) || b.lap, _base: b };
    delete c._cars; delete c._lap;
    b._cars[car] = c;
  }
  return b._cars[car];
}

export const idealAt = (t, i) => t.ideal[wrap(Math.round(i), t.pts.length)];
export const kAt = (t, i) => prepTrack(t).K[wrap(Math.round(i), t.pts.length)];

// The bit of track you draw on: a run-up before the corner and some exit after.
export function cornerWindow(t, c) {
  const kt = (t.kind || t.car) === 'kart';
  const lead = Math.max(4, Math.round((t.car === 'kart' ? (kt ? 22 : 45) : kt ? 50 : 120) / t.step));
  const out = Math.max(4, Math.round((t.car === 'kart' ? (kt ? 22 : 45) : kt ? 45 : 110) / t.step));
  return { i0: c.a - lead, i1: c.b + out, a: c.a, b: c.b, lead, out };
}

// ---------------------------------------------------------------- drawn line -> offsets
// pts: [{x,y}] in track metres. Returns { u: Float64Array over i0..i1, ok, why }
// The line is drawn in bits: lift your finger, move the map, carry on.
// Each new bit takes over from where it starts (so you can redo a part).
// The line always starts at u0: the model's best line at the green gate.
// Returns the joined-up line so far, and whether it is finished.
export function readStrokes(t, win, strokes, u0) {
  const L = win.i1 - win.i0;
  let S = [win.i0], U = [u0];
  for (const pts of strokes) {
    const a = [], b = [];
    let hint = null, maxS = -1e9;
    for (const q of pts) {
      const r = project(t, win, q, hint);
      if (!r) continue;
      hint = r.s;
      if (r.s < maxS - 0.3) continue;
      if (r.s <= maxS) { b[b.length - 1] = (b[b.length - 1] + r.u) / 2; continue; }
      a.push(r.s); b.push(r.u); maxS = r.s;
    }
    while (a.length && a[0] <= win.i0 + 0.5) { a.shift(); b.shift(); }
    if (a.length < 2) continue;
    let k = 1; while (k < S.length && S[k] < a[0]) k++;
    S = S.slice(0, k).concat(a); U = U.slice(0, k).concat(b);
  }
  const drawn = S.length > 2;
  const s1 = S[S.length - 1] - win.i0;
  const u = new Float64Array(L + 1);
  let j = 0;
  for (let k = 0; k <= L; k++) {
    const s = win.i0 + k;
    while (j < S.length - 2 && S[j + 1] < s) j++;
    if (s >= S[S.length - 1]) u[k] = U[U.length - 1];
    else { const f = (s - S[j]) / (S[j + 1] - S[j] || 1); u[k] = U[j] + (U[j + 1] - U[j]) * Math.min(1, Math.max(0, f)); }
  }
  const out = smoothArr(u, isKT(t) ? 2 : 1.2);
  const d = u0 - out[0];
  for (let k = 0; k < Math.min(12, out.length); k++) out[k] += d * (1 - k / 12);
  const upto = Math.max(0, Math.min(L + 1, Math.round(s1) + 1));
  if (!drawn) return { ok: false, why: 'short', u: out, upto: 0 };
  if (S[1] - win.i0 > win.lead * 0.9) return { ok: false, why: 'start', u: out, upto };
  if (s1 < L - win.out * 0.55) return { ok: false, why: 'end', u: out, upto };
  return { ok: true, u: out, upto: L + 1 };
}

function project(t, win, q, hint) {
  const p = prepTrack(t);
  let lo = win.i0 - 4, hi = win.i1 + 4;
  if (hint != null) { lo = Math.max(lo, Math.floor(hint) - 4); hi = Math.min(hi, Math.floor(hint) + Math.round((isKT(t) ? 10 : 35) / t.step) + 3); }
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
  const pr = prepTrack(t), sl = new Float64Array(m), kv = new Float64Array(m);
  for (let k = 0; k < m; k++) { const p = at(t, i0 + k, u[k]); X[k] = p.x; Y[k] = p.y; const q = wrap(i0 + k, pr.n); sl[k] = pr.SL[q]; kv[k] = pr.KV[q]; }
  const r = lineSpeed(X, Y, CARS[carId], t.step, { v0: o.v0, sl, kv });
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
  const SL = o.sl || new Float64Array(m), KV = o.kv || new Float64Array(m);
  const vmax = new Float64Array(m);
  for (let k = 0; k < m; k++) vmax[k] = cornerSpeed(car, K[k], SL[k], KV[k]);
  const v = new Float64Array(m);
  let s0 = 0;
  if (closed) for (let k = 1; k < m; k++) if (vmax[k] < vmax[s0]) s0 = k;
  const n = closed ? m : m - 1;
  const at = j => (closed ? (s0 + j) % m : j);
  v[at(0)] = closed ? vmax[s0] : Math.min(vmax[0], o.v0 ?? vmax[0]);
  for (let j = 0; j < n; j++) {
    const k = at(j), k2 = at(j + 1);
    if (closed && k2 === s0) break;
    const a = carLimits(car, v[k], K[k], SL[k], KV[k]).fwd;
    v[k2] = Math.min(vmax[k2], Math.sqrt(Math.max(1, v[k] * v[k] + 2 * a * ds[k])));
  }
  for (let j = n; j > 0; j--) {
    const k2 = at(j), k = at(j - 1);
    const vb = Math.sqrt(v[k2] * v[k2] + 2 * carLimits(car, v[k2], K[k2], SL[k2], KV[k2]).brk * ds[k]);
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
  t._lap = lineSpeed(X, Y, CARS[t.car], t.step, { closed: true, sl: p.SL, kv: p.KV });
  return t._lap;
}

// The straight after a corner: where it ends (unwrapped index) and how long it is.
export function nextStraight(t, c) {
  const n = t.pts.length, cs = t.corners, k = cs.indexOf(c);
  let na = cs[(k + 1) % cs.length].a;
  while (na <= c.b) na += n;
  const len = (na - c.b) * t.step;
  return { end: na, len, long: len > (isKT(t) ? 80 : t.car === 'kart' ? 200 : 400) };
}

// The bit of lap we time: from just before the window to the end of the straight after it.
// Your line is blended in from the best line before the window and back to it after,
// so what counts is how fast you get to the end of the straight (exit speed matters!).
export function timedSegment(t, c, win, u) {
  const kart = isKT(t);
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
  const metres = (uk - mk.apex) * t.step, near = isKT(t) ? 4 : 18;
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
    else if (score < 700 && !sp.straight.long && lost > 0.1 && sp.straight.len < (isKT(t) ? 25 : 120))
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
