// Apex Hunter – drive the corner from the cockpit (three.js).
import * as THREE from '../../js/vendor/three.module.min.js';
import { prepTrack, at, drive as runLine, CARS, carLimits, lapProfile, kmh, idealAt, smoothArr } from './line.js';
import { audioCtx } from '../../js/engine/sound.js';

const wrap = (i, n) => ((i % n) + n) % n;
const lerp = (a, b, f) => a + (b - a) * f;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Make the full path the car drives: a run-up, your line through the window, then the exit.
function fullLine(t, win, u) {
  const kart = t.car === 'kart';
  const pre = Math.round((kart ? 45 : 260) / t.step), post = Math.round((kart ? 35 : 180) / t.step);
  const L = u.length, out = new Float64Array(pre + L + post);
  for (let k = 0; k < pre; k++) { const f = k / pre; out[k] = lerp(idealAt(t, win.i0 - pre + k), u[0], f * f); }
  for (let k = 0; k < L; k++) out[pre + k] = u[k];
  for (let k = 0; k < post; k++) { const f = Math.min(1, k / post); out[pre + L + k] = lerp(u[L - 1], idealAt(t, win.i1 + k), f); }
  return { i0: win.i0 - pre, u: smoothArr(out, 1), pre };
}

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; }
  tx.anisotropy = 4;
  return tx;
}

export function createDrive(host, t, win, lines, opts = {}) {
  const car = CARS[t.car], kart = t.car === 'kart', ktrack = (t.kind || t.car) === 'kart', street = t.id === 'monaco';
  const p = prepTrack(t), n = p.n, W = t.width;
  const root = document.createElement('div');
  root.className = 'ah-drive';
  host.appendChild(root);
  const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.appendChild(renderer.domElement);
  const hud = document.createElement('canvas');
  hud.className = 'ah-cockpit';
  root.appendChild(hud);
  const hg = hud.getContext('2d');

  const scene = new THREE.Scene();
  const skyTop = new THREE.Color('#3f86d9'), horizon = new THREE.Color(street ? '#d9e6f2' : '#cfe6f7');
  scene.background = canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f74c8'); gr.addColorStop(0.55, '#8ec2ee'); gr.addColorStop(1, '#' + horizon.getHexString());
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, false);
  scene.fog = new THREE.Fog(horizon, ktrack ? 120 : 380, ktrack ? 420 : 1500);
  const cam = new THREE.PerspectiveCamera(kart ? 74 : 68, 1, 0.2, 3000);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a6b2a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff3dd, 1.6); sun.position.set(300, 500, 200); scene.add(sun);
  void skyTop;

  // world: x = track x, z = -track y
  const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
  // hills: height of the track (metres) relative to the middle of the corner
  const zMid = t.z ? t.z[wrap(Math.round((win.i0 + win.i1) / 2), n)] : 0;
  const zAt = i => { if (!t.z) return 0; const a = Math.floor(i), f = i - a; return lerp(t.z[wrap(a, n)], t.z[wrap(a + 1, n)], f) - zMid; };
  // ground height anywhere: follow the nearest bit of track, sinking a little further away
  const zPts = [];
  for (let i = 0; i < n; i += 3) zPts.push([p.X[i], p.Y[i], t.z ? t.z[i] - zMid : 0]);
  // (near the track it stays under the lowest bit of road close by, so it never covers the road)
  const RG = ktrack ? 30 : 90;
  const groundAt = (x, y) => {
    let d = 1e18, h = 0, lo = 1e9;
    for (const [a, b, z] of zPts) { const q = (a - x) ** 2 + (b - y) ** 2; if (q < d) { d = q; h = z; } if (q < RG * RG && z < lo) lo = z; }
    return Math.min(h, lo) - 0.7 - Math.min(6, Math.sqrt(d) * 0.01);
  };
  const ext = Math.round((ktrack ? 160 : 700) / t.step);
  const j0 = win.i0 - ext, j1 = win.i1 + ext;

  // corner mask (for gravel, kerbs and walls)
  const thr = ktrack ? 1 / 30 : 1 / 180;
  const mask = new Float64Array(j1 - j0 + 1), side = new Float64Array(j1 - j0 + 1);
  for (let i = j0; i <= j1; i++) { const k = p.K[wrap(i, n)]; mask[i - j0] = Math.abs(k) > thr ? 1 : 0; side[i - j0] = Math.sign(k); }
  const g = Math.round((ktrack ? 5 : 40) / t.step);
  const maskW = new Float64Array(mask.length), sideW = new Float64Array(mask.length);
  for (let k = 0; k < mask.length; k++) { let m = 0, s = 0; for (let j = -g; j <= g; j++) { const q = k + j; if (q < 0 || q >= mask.length) continue; if (mask[q] > m) { m = mask[q]; s = side[q]; } } maskW[k] = m; sideW[k] = s; }
  const maskS = smoothArr(maskW, Math.max(1, g / 3));
  const M = i => maskS[clamp(i - j0, 0, maskS.length - 1)];
  const SG = i => sideW[clamp(i - j0, 0, sideW.length - 1)] || 1;

  const disposables = [];
  const keep = o => { disposables.push(o); return o; };

  // ribbon between two offset functions
  function ribbon(a, b, uA, uB, h, mat, vRep = 1, hB = null, uS = 1, sub = 1) {
    const pos = [], uv = [], idx = [];
    let dist = 0, prev = null, c = 0;
    for (let j = 0; j <= (b - a) * sub; j++) {
      const i = a + j / sub;
      const A = at(t, i, uA(i)), B = at(t, i, uB(i));
      if (prev) dist += Math.hypot(A.x - prev.x, A.y - prev.y);
      prev = A;
      const zz = zAt(i);
      pos.push(A.x, h + zz, -A.y, B.x, (hB == null ? h : hB) + zz, -B.y);
      uv.push(0, dist / vRep, uS, dist / vRep);
      const q = c * 2; c++;
      if (q) idx.push(q - 2, q - 1, q, q - 1, q + 1, q);
    }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    return mesh;
  }
  function wall(a, b, uF, hgt, mat, vRep) {
    const pos = [], uv = [], idx = [];
    let dist = 0, prev = null;
    for (let i = a; i <= b; i++) {
      const A = at(t, i, uF(i));
      if (prev) dist += Math.hypot(A.x - prev.x, A.y - prev.y);
      prev = A;
      const zz = zAt(i);
      pos.push(A.x, zz - 1.5, -A.y, A.x, zz + hgt, -A.y);
      uv.push(dist / vRep, 0, dist / vRep, 1);
      const q = (i - a) * 2;
      if (i > a) idx.push(q - 2, q, q - 1, q - 1, q, q + 1);
    }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, mat));
  }

  // textures
  const asphalt = keep(canvasTex(256, 256, (g2, w, h) => {
    g2.fillStyle = '#4a4e55'; g2.fillRect(0, 0, w, h);
    const R = rnd(7);
    for (let i = 0; i < 9000; i++) { const v = 55 + R() * 50; g2.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g2.fillRect(R() * w, R() * h, 1.5, 1.5); }
    g2.fillStyle = 'rgba(20,20,24,.35)';   // rubber line down the middle-ish
    g2.fillRect(w * 0.3, 0, w * 0.4, h);
  }));
  const grassT = keep(canvasTex(256, 256, (g2, w, h) => {
    g2.fillStyle = street ? '#9a958b' : '#4f9a3a'; g2.fillRect(0, 0, w, h);
    const R = rnd(3);
    for (let i = 0; i < 7000; i++) { g2.fillStyle = street ? `rgba(${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},${R() > .5 ? 255 : 0},.06)` : `rgba(${30 + R() * 60},${110 + R() * 70},${20 + R() * 40},.55)`; g2.fillRect(R() * w, R() * h, 2, 3); }
  }));
  grassT.repeat.set(220, 220);
  const gravelT = keep(canvasTex(128, 128, (g2, w, h) => {
    g2.fillStyle = '#d6c08a'; g2.fillRect(0, 0, w, h);
    const R = rnd(5);
    for (let i = 0; i < 3000; i++) { g2.fillStyle = `rgba(${120 + R() * 80},${100 + R() * 70},${60 + R() * 50},.6)`; g2.fillRect(R() * w, R() * h, 1.5, 1.5); }
  }));
  const kerbT = keep(canvasTex(16, 64, (g2, w, h) => { g2.fillStyle = '#f4f4f4'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#e53935'; g2.fillRect(0, 0, w, h / 2); }));
  const wallT = keep(canvasTex(128, 32, (g2, w, h) => {
    if (ktrack) { for (let i = 0; i < 8; i++) { g2.fillStyle = i % 2 ? '#f5f5f5' : '#1c1c1c'; g2.fillRect(i * 16, 0, 16, h); } g2.fillStyle = 'rgba(0,0,0,.25)'; g2.fillRect(0, h * 0.5, w, 2); }
    else if (street) { g2.fillStyle = '#c62828'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#fafafa'; g2.fillRect(0, h * 0.45, w, h * 0.55); g2.fillStyle = '#90a4ae'; g2.fillRect(0, h * 0.75, w, 3); }
    else { g2.fillStyle = '#1565c0'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#fff'; g2.font = 'bold 15px sans-serif'; g2.fillText('APEX HUNTER', 10, 22); }
  }));

  const mat = (o) => keep(new THREE.MeshLambertMaterial(o));
  // ground
  {
    // ground that goes up and down with the hills
    const c0 = at(t, (win.i0 + win.i1) / 2), half = ktrack ? 600 : 2200, N = ktrack ? 90 : 110;
    const geo = keep(new THREE.PlaneGeometry(half * 2, half * 2, N, N));
    geo.rotateX(-Math.PI / 2);
    const pa = geo.attributes.position;
    for (let q = 0; q < pa.count; q++) {
      const x = pa.getX(q) + c0.x, y = -(pa.getZ(q) - c0.y);
      pa.setXYZ(q, x, groundAt(x, y), -y);
    }
    geo.computeVertexNormals();
    const uvs = geo.attributes.uv; for (let q = 0; q < uvs.count; q++) uvs.setXY(q, uvs.getX(q) * half / 20, uvs.getY(q) * half / 20);
    const gT = grassT.clone(); gT.needsUpdate = true; gT.repeat.set(1, 1); keep(gT);
    scene.add(new THREE.Mesh(geo, mat({ map: gT })));
  }

  const kerbW = ktrack ? 0.9 : 1.4, gravel = ktrack ? 4 : 18;
  const edge = W / 2;
  // grass verge next to the track (finely made, so it never pokes through the road)
  {
    const vT = grassT.clone(); vT.needsUpdate = true; vT.repeat.set(1, 1); keep(vT);
    const vMat = mat({ map: vT });
    const vw = ktrack ? 4 : 12;   // narrow: the hilly ground below does the rest (a wide strip could cover a lower bit of track)
    ribbon(j0, j1, () => edge + vw, () => edge - 1, -0.05, vMat, 12, null, vw / 12);
    ribbon(j0, j1, () => -edge + 1, () => -edge - vw, -0.05, vMat, 12, null, vw / 12);
  }
  // gravel on the outside of corners
  if (!street) {
    const gMat = mat({ map: gravelT });
    gravelT.repeat.set(1, 1);
    ribbon(j0, j1, i => -SG(i) * (edge + kerbW), i => -SG(i) * (edge + kerbW + gravel * M(i)), -0.025, gMat, 8, null, gravel / 8);
  }
  // road
  ribbon(j0, j1, () => edge + 0.05, () => -edge - 0.05, 0, mat({ map: asphalt }), W);
  // white edge lines
  const lineMat = mat({ color: 0xf2f2f2 });
  ribbon(j0, j1, () => edge - 0.15, () => edge - 0.5, 0.012, lineMat, 10);
  ribbon(j0, j1, () => -edge + 0.5, () => -edge + 0.15, 0.012, lineMat, 10);
  // kerbs: both sides where the corner is
  {
    const kMat = mat({ map: kerbT });
    kerbT.repeat.set(1, 1);
    let a = null;
    for (let i = j0; i <= j1 + 1; i++) {
      const on = i <= j1 && M(i) > 0.35;
      if (on && a == null) a = i;
      if (!on && a != null) {
        if (i - 1 - a > 1) {
          ribbon(a, i - 1, () => edge + kerbW, () => edge, 0.03, kMat, ktrack ? 2.4 : 6, 0.03);
          ribbon(a, i - 1, () => -edge, () => -edge - kerbW, 0.03, kMat, ktrack ? 2.4 : 6, 0.03);
        }
        a = null;
      }
    }
  }
  // walls / barriers
  const wallD = i => (street ? 1.5 : ktrack ? 4.5 + M(i) * 3 : 16 + M(i) * gravel);
  const wMat = mat({ map: wallT, side: THREE.DoubleSide });
  wall(j0, j1, i => edge + kerbW + (SG(i) < 0 ? wallD(i) : (street ? 1.5 : ktrack ? 4.5 : 16)), ktrack ? 0.7 : 1.1, wMat, ktrack ? 4 : 12);
  wall(j0, j1, i => -(edge + kerbW + (SG(i) > 0 ? wallD(i) : (street ? 1.5 : ktrack ? 4.5 : 16))), ktrack ? 0.7 : 1.1, wMat, ktrack ? 4 : 12);

  // painted lines (yours and the best one)
  const lineGroup = new THREE.Group(); scene.add(lineGroup);
  const paint = (L, col) => {
    const m2 = keep(new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthWrite: false }));
    // finer than the track points, following a smooth curve, so the paint has no corners
    const g = j => L.u[clamp(j, 0, L.u.length - 1)];
    const uf = i => { const k = i - L.i0, a = Math.floor(k), f = k - a;
      return g(a) + 0.5 * f * (g(a + 1) - g(a - 1) + f * (2 * g(a - 1) - 5 * g(a) + 4 * g(a + 1) - g(a + 2) + f * (3 * (g(a) - g(a + 1)) + g(a + 2) - g(a - 1)))); };
    const mesh = ribbon(L.i0, L.i0 + L.u.length - 1, i => uf(i) + 0.22, i => uf(i) - 0.22, 0.02, m2, 10, null, 1, kart ? 2 : 4);
    scene.remove(mesh); lineGroup.add(mesh);
  };

  // trees (or buildings at Monaco), grandstands, brake boards
  const R = rnd(win.i0 * 31 + t.id.length);
  const cs = [];
  for (let i = j0; i <= j1; i += 3) { const k = wrap(i, n); cs.push([p.X[k], p.Y[k]]); }
  let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
  for (const [x, y] of cs) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
  const spread = ktrack ? 60 : 260;
  bx0 -= spread; bx1 += spread; by0 -= spread; by1 += spread;
  const near = (x, y) => { let d = 1e18; for (const [a, b] of cs) { const q = (a - x) ** 2 + (b - y) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
  const dummy = new THREE.Object3D();
  if (street) {
    const N = 260, geo = keep(new THREE.BoxGeometry(1, 1, 1)), m2 = mat({ color: 0xffffff });
    const inst = new THREE.InstancedMesh(geo, m2, N);
    const cols = ['#f3e5c8', '#f6cfa8', '#e9d3c3', '#fff3e0', '#d7e3ec', '#f8e1d4', '#e8c9a0'];
    let q = 0;
    for (let tries = 0; tries < 4000 && q < N; tries++) {
      const x = bx0 + R() * (bx1 - bx0), y = by0 + R() * (by1 - by0), d = near(x, y);
      if (d < edge + 7) continue;
      const sx = 10 + R() * 18, sz = 10 + R() * 18, sy = 8 + R() * (d < 60 ? 30 : 18);
      dummy.position.set(x, groundAt(x, y) + sy / 2, -y); dummy.scale.set(sx, sy, sz); dummy.rotation.y = R() * 3; dummy.updateMatrix();
      inst.setMatrixAt(q, dummy.matrix); inst.setColorAt(q, new THREE.Color(cols[Math.floor(R() * cols.length)])); q++;
    }
    inst.count = q; scene.add(inst);
  } else {
    const N = ktrack ? 160 : 420;
    const trunk = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.25, 0.35, 1, 6)), mat({ color: 0x6d4c41 }), N);
    const crown = new THREE.InstancedMesh(keep(new THREE.ConeGeometry(1, 1, 7)), mat({ color: 0xffffff }), N);
    let q = 0;
    for (let tries = 0; tries < 6000 && q < N; tries++) {
      const x = bx0 + R() * (bx1 - bx0), y = by0 + R() * (by1 - by0), d = near(x, y);
      if (d < edge + (ktrack ? 10 : 45)) continue;
      const h = (ktrack ? 5 : 9) + R() * (ktrack ? 5 : 10), r = h * (0.28 + R() * 0.12);
      const gz = groundAt(x, y);
      dummy.position.set(x, gz + h * 0.2, -y); dummy.scale.set(1, h * 0.4, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); trunk.setMatrixAt(q, dummy.matrix);
      dummy.position.set(x, gz + h * 0.62, -y); dummy.scale.set(r, h * 0.8, r); dummy.updateMatrix(); crown.setMatrixAt(q, dummy.matrix);
      crown.setColorAt(q, new THREE.Color().setHSL(0.27 + R() * 0.08, 0.5, 0.22 + R() * 0.12));
      q++;
    }
    trunk.count = crown.count = q; scene.add(trunk, crown);
  }
  // grandstands on the outside of the corner
  {
    const crowd = keep(canvasTex(128, 64, (g2, w, h) => {
      g2.fillStyle = '#37474f'; g2.fillRect(0, 0, w, h);
      const R2 = rnd(11);
      for (let y = 4; y < h; y += 6) for (let x = 2; x < w; x += 4) { g2.fillStyle = `hsl(${R2() * 360},70%,${45 + R2() * 30}%)`; g2.fillRect(x, y, 3, 3); }
    }));
    crowd.repeat.set(4, 2);
    const standMat = mat({ map: crowd });
    const roofMat = mat({ color: 0xeceff1 });
    const spots = [win.a + Math.round((win.b - win.a) * 0.5), win.i0 - Math.round((ktrack ? 10 : 60) / t.step)];
    for (const i of spots) {
      const sg = -SG(i) || 1, dd = edge + kerbW + (street ? 4 : ktrack ? 9 : 30 + gravel * M(i));
      const q = at(t, i, sg * dd);
      const len = ktrack ? 14 : 50, dep = ktrack ? 5 : 14, hgt = ktrack ? 4 : 12;
      const geo = keep(new THREE.BoxGeometry(len, hgt, dep));
      const st = new THREE.Mesh(geo, standMat);
      const ang = Math.atan2(q.ty, q.tx);
      st.position.set(q.x - q.ty * sg * dep / 2, zAt(i) + hgt / 2, -(q.y + q.tx * sg * dep / 2));
      st.rotation.y = ang;
      scene.add(st);
      const roof = new THREE.Mesh(keep(new THREE.BoxGeometry(len + 2, 0.5, dep + 3)), roofMat);
      roof.position.copy(st.position); roof.position.y = zAt(i) + hgt + 3; roof.rotation.y = ang;
      scene.add(roof);
    }
  }

  // ---------------------------------------------------------------- the run
  const runs = {};
  for (const key of Object.keys(lines)) {
    const L = fullLine(t, win, lines[key]);
    const lp = lapProfile(t), d = runLine(t, L.i0, L.u, t.car, { v0: lp.v[wrap(L.i0, n)] });
    runs[key] = { ...L, ...d, key };
    camPath(runs[key]);
  }
  // braking boards: before the first big slow-down on the best line
  if (!kart && runs.best) {
    const b = runs.best;
    let k = 0, vmax = 0;
    for (let q = 0; q < b.v.length - 1; q++) { vmax = Math.max(vmax, b.v[q]); if (b.v[q + 1] < b.v[q] - 0.3 && vmax - b.v[q] < 1) { k = q; break; } }
    if (k > 0) {
      const boardMat = n2 => mat({ map: keep(canvasTex(64, 64, (g2, w, h) => { g2.fillStyle = '#fff'; g2.fillRect(0, 0, w, h); g2.strokeStyle = '#111'; g2.lineWidth = 4; g2.strokeRect(2, 2, w - 4, h - 4); g2.fillStyle = '#111'; g2.font = '900 28px sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(String(n2), w / 2, h / 2 + 2); }, false)) });
      let dist = 0;
      const marks = [150, 100, 50];
      let mi = 0;
      for (let q = k; q > 0 && mi < marks.length; q--) {
        dist += b.ds[q - 1];
        if (dist >= marks[mi]) {
          const i = b.i0 + q, sg = SG(b.i0 + k) || 1;
          const pt = at(t, i, sg * (edge + kerbW + 3));
          const board = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.6, 1.6)), boardMat(marks[mi]));
          board.position.set(pt.x, zAt(i) + 1.6, -pt.y);
          board.rotation.y = Math.atan2(-pt.tx, pt.ty);
          board.material.side = THREE.DoubleSide;
          scene.add(board);
          mi++;
        }
      }
    }
  }
  if (lines.you) paint(runs.you, 0xffeb3b);
  if (lines.best) paint(runs.best, 0x40e0ff);

  // ---------------------------------------------------------------- sound
  let snd = null;
  function startSound() {
    if (opts.muted && opts.muted()) return;
    const ac = audioCtx(); if (!ac) return;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), gN = ac.createGain();
    const electric = car.id === 'kart';
    o1.type = electric ? 'triangle' : 'sawtooth'; o2.type = electric ? 'sine' : 'square';
    f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
    gN.gain.value = 0.0001;
    o1.connect(f); o2.connect(f); f.connect(gN).connect(ac.destination);
    o1.start(); o2.start();
    snd = { ac, o1, o2, f, g: gN };
    gN.gain.exponentialRampToValueAtTime(0.06, ac.currentTime + 0.3);
  }
  function stopSound() {
    if (!snd) return;
    const { ac, o1, o2, g: gN } = snd; snd = null;
    try { gN.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.25); o1.stop(ac.currentTime + 0.3); o2.stop(ac.currentTime + 0.3); } catch (e) { /* ok */ }
  }
  const GEARS = kart ? [car.vTop * 1.05] : [22, 33, 43, 52, 61, 70, 80, 95];
  function gearOf(v) { for (let i = 0; i < GEARS.length; i++) if (v < GEARS[i]) return i + 1; return GEARS.length; }
  function rpmOf(v) {
    const gI = gearOf(v) - 1, lo = gI ? GEARS[gI - 1] * 0.82 : 0, hi = GEARS[gI];
    return kart ? 3000 + (v / car.vTop) * 11000 : 6500 + clamp((v - lo) / (hi - lo), 0, 1) * 5500;
  }

  // ---------------------------------------------------------------- loop
  let run = null, time = 0, raf = 0, lastT = 0, slow = 1, done = false, shownMarks = new Set(), banner = null;
  const S = { speed: 0, gear: 1, steer: 0, thr: 0, brk: 0, lat: 0 };
  function size() {
    const w = root.clientWidth, h = root.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // keep a wide enough view on tall phone screens
    const base = kart ? 74 : 68, hMin = kart ? 88 : 84;
    const need = (2 * Math.atan(Math.tan((hMin * Math.PI) / 360) / cam.aspect) * 180) / Math.PI;
    cam.fov = Math.min(105, Math.max(base, need));
    cam.updateProjectionMatrix();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    hud.width = w * dpr; hud.height = h * dpr;
    hg.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ro = new ResizeObserver(size); ro.observe(root); size();

  // A smoothed copy of the line for the camera, so the view glides instead of
  // turning a little at every point of the line (5 m apart for F1, 1.5 m for karts).
  function camPath(r) {
    const m = r.X.length;
    r.CX = smoothArr(r.X, Math.max(1, 4 / t.step)); r.CY = smoothArr(r.Y, Math.max(1, 4 / t.step));
    const z = new Float64Array(m); for (let k = 0; k < m; k++) z[k] = zAt(r.i0 + k);
    r.CZ = smoothArr(z, Math.max(1.5, 12 / t.step));
    r.D = new Float64Array(m);
    for (let k = 1; k < m; k++) r.D[k] = r.D[k - 1] + Math.hypot(r.CX[k] - r.CX[k - 1], r.CY[k] - r.CY[k - 1]);
  }
  // point on the camera path at distance d (metres from the start)
  function camAt(r, d) {
    const D = r.D; let lo = 0, hi = D.length - 1;
    if (d >= D[hi]) { const a = hi - 1, e = (d - D[hi]) / (D[hi] - D[a] || 1); return { x: r.CX[hi] + (r.CX[hi] - r.CX[a]) * e, y: r.CY[hi] + (r.CY[hi] - r.CY[a]) * e, z: r.CZ[hi] }; }
    while (hi - lo > 1) { const m2 = (lo + hi) >> 1; if (D[m2] <= d) lo = m2; else hi = m2; }
    const f = (d - D[lo]) / (D[hi] - D[lo] || 1);
    return { x: lerp(r.CX[lo], r.CX[hi], f), y: lerp(r.CY[lo], r.CY[hi], f), z: lerp(r.CZ[lo], r.CZ[hi], f) };
  }
  let look = null;

  function sample(r, tm) {
    const T = r.T;
    let lo = 0, hi = T.length - 1;
    if (tm >= T[hi]) return { k: hi - 1, f: 1 };
    while (hi - lo > 1) { const m2 = (lo + hi) >> 1; if (T[m2] <= tm) lo = m2; else hi = m2; }
    return { k: lo, f: (tm - T[lo]) / (T[hi] - T[lo] || 1) };
  }
  function pos(r, k, f) { const a = Math.min(k + 1, r.X.length - 1); return { x: lerp(r.X[k], r.X[a], f), y: lerp(r.Y[k], r.Y[a], f) }; }

  function play(key) {
    run = runs[key]; time = 0; look = null; done = false; shownMarks = new Set(); banner = null;
    stopSound(); startSound();
    lastT = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (run && !done) {
      time += dt * slow;
      const { k, f } = sample(run, time);
      const v = lerp(run.v[k], run.v[Math.min(k + 1, run.v.length - 1)], f);
      // camera on the smoothed path; look ahead a set distance, sliding smoothly
      const dP = lerp(run.D[k], run.D[Math.min(k + 1, run.D.length - 1)], f);
      const P = camAt(run, dP), At = camAt(run, dP + Math.max(4, v * 0.3) + 3);
      const ease = 1 - Math.exp(-dt * 10);
      look = look ? { x: lerp(look.x, At.x, ease), y: lerp(look.y, At.y, ease), z: lerp(look.z, At.z, ease) } : At;
      const A = look;
      const kap = lerp(run.K[k] || 0, run.K[Math.min(k + 1, run.K.length - 1)] || 0, f);
      S.lat = lerp(S.lat, v * v * kap, 0.15);
      const accel = (run.v[Math.min(k + 1, run.v.length - 1)] - run.v[k]) / Math.max(1e-3, run.T[Math.min(k + 1, run.T.length - 1)] - run.T[k]);
      S.thr = lerp(S.thr, accel > 0.5 ? 1 : accel > -0.5 ? 0.4 : 0, 0.25);
      S.brk = lerp(S.brk, accel < -2 ? clamp(-accel / carLimits(car, v).brk, 0, 1) : 0, 0.3);
      S.speed = v; S.gear = gearOf(v);
      S.steer = lerp(S.steer, clamp(Math.atan(car.wheelbase * kap) * car.steerRatio, -2.6, 2.6), 0.25);
      // gentle buzz from the road, not random jitter every frame
      const shake = (v / car.vTop) * (kart ? 0.012 : 0.008), ph = time * (kart ? 23 : 17);
      cam.position.set(P.x + Math.sin(ph * 1.3) * Math.sin(ph * 0.37) * shake, P.z + car.eye + Math.sin(ph) * Math.sin(ph * 0.61) * shake, -P.y);
      cam.lookAt(A.x, A.z + car.eye * 0.82 - S.brk * 0.15, -A.y);
      cam.rotateZ(clamp(-S.lat / 9.81 * 0.02, -0.08, 0.08));
      // teaching marks
      if (opts.marks) {
        const i = run.i0 + k;
        for (const [name, mi] of [['TURN IN', opts.marks.turnIn], ['APEX', opts.marks.apex], ['EXIT', opts.marks.exit]]) {
          if (!shownMarks.has(name) && i >= mi - 1) { shownMarks.add(name); banner = { text: name, t: now }; }
        }
      }
      if (snd) {
        const rpm = rpmOf(v), fr = car.id === 'kart' ? 160 + (v / car.vTop) * 1500 : rpm / 60 * 1.5;   // e-kart: electric whine
        snd.o1.frequency.setTargetAtTime(fr, snd.ac.currentTime, 0.03);
        snd.o2.frequency.setTargetAtTime(fr * 0.5, snd.ac.currentTime, 0.03);
        snd.f.frequency.setTargetAtTime(600 + S.thr * 1600, snd.ac.currentTime, 0.05);
      }
      if (time >= run.T[run.T.length - 1]) {
        done = true; stopSound();
        const w0 = run.pre, w1 = run.pre + (win.i1 - win.i0);
        let vmin = 1e9, vtop = 0;
        for (let q = w0; q <= w1; q++) { vmin = Math.min(vmin, run.v[q]); vtop = Math.max(vtop, run.v[q]); }
        opts.onEnd && opts.onEnd({ key: run.key, time: run.T[w1] - run.T[w0], vmin: kmh(vmin), vtop: kmh(vtop) });
      }
    }
    if (topView > 20) { cam.position.y += topView; cam.lookAt(cam.position.x, 0, cam.position.z - 1); } else if (topView) { cam.position.y += topView; }
    renderer.render(scene, cam);
    drawCockpit(now);
    if (!destroyed) raf = requestAnimationFrame(frame);
  }
  let destroyed = false, topView = 0;

  // ---------------------------------------------------------------- cockpit overlay
  function drawCockpit(now) {
    const w = root.clientWidth, h = root.clientHeight;
    hg.clearRect(0, 0, w, h);
    const u = Math.max(Math.min(w, h * 1.5) / 1000, Math.min(w / 700, h / 1000)); // scale unit
    const cx = w / 2;
    const col = opts.color || (kart ? '#ff7043' : '#e53935');
    if (!kart) {
      // front tyres
      for (const s of [-1, 1]) {
        hg.save(); hg.translate(cx + s * w * 0.36, h * 0.96); hg.rotate(S.steer * 0.04 * s * 0 + S.steer * 0.05);
        hg.fillStyle = '#151515'; hg.beginPath(); hg.roundRect(-110 * u, -150 * u, 220 * u, 300 * u, 50 * u); hg.fill();
        hg.fillStyle = '#2a2a2a'; for (let k = -2; k <= 2; k++) hg.fillRect(-110 * u, (k * 40 - 8) * u, 220 * u, 6 * u);
        hg.restore();
      }
      // body sides
      hg.fillStyle = '#1b1d22';
      hg.beginPath(); hg.moveTo(0, h); hg.lineTo(0, h - 180 * u); hg.quadraticCurveTo(w * 0.18, h - 150 * u, cx - 170 * u, h - 90 * u); hg.lineTo(cx - 140 * u, h); hg.fill();
      hg.beginPath(); hg.moveTo(w, h); hg.lineTo(w, h - 180 * u); hg.quadraticCurveTo(w * 0.82, h - 150 * u, cx + 170 * u, h - 90 * u); hg.lineTo(cx + 140 * u, h); hg.fill();
      hg.fillStyle = col;
      hg.beginPath(); hg.moveTo(0, h - 150 * u); hg.quadraticCurveTo(w * 0.17, h - 125 * u, cx - 172 * u, h - 75 * u); hg.lineTo(cx - 168 * u, h - 60 * u); hg.quadraticCurveTo(w * 0.17, h - 105 * u, 0, h - 128 * u); hg.fill();
      hg.beginPath(); hg.moveTo(w, h - 150 * u); hg.quadraticCurveTo(w * 0.83, h - 125 * u, cx + 172 * u, h - 75 * u); hg.lineTo(cx + 168 * u, h - 60 * u); hg.quadraticCurveTo(w * 0.83, h - 105 * u, w, h - 128 * u); hg.fill();
      // halo
      hg.strokeStyle = '#121418'; hg.lineCap = 'round';
      hg.lineWidth = 34 * u;
      hg.beginPath(); hg.moveTo(cx, h * 0.75); hg.lineTo(cx, h * 0.12 + 10 * u); hg.stroke();
      hg.lineWidth = 46 * u;
      hg.beginPath(); hg.ellipse(cx, h * 0.12 + 260 * u, w * 0.55, 260 * u, 0, Math.PI * 1.08, Math.PI * 1.92); hg.stroke();
      // mirrors
      for (const s of [-1, 1]) {
        const mx = cx + s * w * 0.34, my = h * 0.66;
        hg.fillStyle = '#111'; hg.beginPath(); hg.roundRect(mx - 70 * u, my - 26 * u, 140 * u, 52 * u, 14 * u); hg.fill();
        const gr = hg.createLinearGradient(0, my - 20 * u, 0, my + 20 * u); gr.addColorStop(0, '#9cc7ef'); gr.addColorStop(0.55, '#d9ecfb'); gr.addColorStop(0.56, '#4c5258'); gr.addColorStop(1, '#3b6e2c');
        hg.fillStyle = gr; hg.beginPath(); hg.roundRect(mx - 62 * u, my - 19 * u, 124 * u, 38 * u, 10 * u); hg.fill();
      }
    } else {
      // kart: nose fairing + front tyres
      for (const s of [-1, 1]) {
        hg.fillStyle = '#151515'; hg.beginPath(); hg.roundRect(cx + s * w * 0.33 - 90 * u, h - 120 * u, 180 * u, 240 * u, 40 * u); hg.fill();
      }
      hg.fillStyle = col;
      hg.beginPath(); hg.moveTo(cx - w * 0.28, h); hg.quadraticCurveTo(cx, h - 260 * u, cx + w * 0.28, h); hg.fill();
      hg.fillStyle = 'rgba(255,255,255,.85)'; hg.font = `900 ${46 * u}px Nunito, sans-serif`; hg.textAlign = 'center';
      hg.fillText(String(opts.number || 7), cx, h - 70 * u);
    }
    // steering wheel
    hg.save();
    hg.translate(cx, h + (kart ? 60 : 40) * u);
    hg.rotate(S.steer);
    if (kart) {
      hg.lineWidth = 34 * u; hg.strokeStyle = '#1d1f24';
      hg.beginPath(); hg.arc(0, 0, 230 * u, 0, Math.PI * 2); hg.stroke();
      hg.lineWidth = 26 * u;
      for (const a of [-0.35, Math.PI + 0.35, Math.PI / 2]) { hg.beginPath(); hg.moveTo(0, 0); hg.lineTo(Math.cos(a) * 230 * u, Math.sin(a) * 230 * u); hg.stroke(); }
      hg.fillStyle = '#2a2d33'; hg.beginPath(); hg.arc(0, 0, 60 * u, 0, 7); hg.fill();
      gloves(hg, u, 230, Math.PI);
    } else {
      hg.fillStyle = '#1d1f24';
      hg.beginPath(); hg.roundRect(-260 * u, -210 * u, 520 * u, 230 * u, 60 * u); hg.fill();
      hg.fillStyle = '#2a2d33';
      hg.beginPath(); hg.roundRect(-300 * u, -190 * u, 90 * u, 230 * u, 40 * u); hg.fill();
      hg.beginPath(); hg.roundRect(210 * u, -190 * u, 90 * u, 230 * u, 40 * u); hg.fill();
      // rev lights
      const rpm = rpmOf(S.speed), lit = Math.round(clamp((rpm - 7000) / 5000, 0, 1) * 12);
      for (let k = 0; k < 12; k++) { hg.fillStyle = k < lit ? (k < 4 ? '#22c55e' : k < 8 ? '#ef4444' : '#3b82f6') : '#333'; hg.beginPath(); hg.arc((-165 + k * 30) * u, -180 * u, 9 * u, 0, 7); hg.fill(); }
      // screen
      hg.fillStyle = '#0b0d10'; hg.beginPath(); hg.roundRect(-150 * u, -155 * u, 300 * u, 120 * u, 14 * u); hg.fill();
      hg.fillStyle = '#fff'; hg.textAlign = 'center'; hg.textBaseline = 'middle';
      hg.font = `900 ${76 * u}px Nunito, sans-serif`; hg.fillText(String(S.gear), -70 * u, -92 * u);
      hg.font = `900 ${48 * u}px Nunito, sans-serif`; hg.fillText(String(kmh(S.speed)), 55 * u, -100 * u);
      hg.font = `700 ${20 * u}px Nunito, sans-serif`; hg.fillStyle = '#9aa'; hg.fillText('KM/H', 55 * u, -58 * u);
      // buttons
      for (const [x, y, c] of [[-200, -120, '#f59e0b'], [200, -120, '#22c55e'], [-200, -60, '#3b82f6'], [200, -60, '#ef4444']]) { hg.fillStyle = c; hg.beginPath(); hg.arc(x * u, y * u, 16 * u, 0, 7); hg.fill(); }
      gloves(hg, u, 255, 0);
    }
    hg.restore();

    // HUD: speed + pedals
    const panelW = 150;
    hg.fillStyle = 'rgba(16,18,38,.62)'; hg.beginPath(); hg.roundRect(w - panelW - 14, 14, panelW, 86, 18); hg.fill();
    hg.fillStyle = '#fff'; hg.textAlign = 'right'; hg.textBaseline = 'alphabetic';
    hg.font = '900 40px Nunito, sans-serif'; hg.fillText(String(kmh(S.speed)), w - 62, 64);
    hg.font = '800 14px Nunito, sans-serif'; hg.fillStyle = '#c7cbe8'; hg.fillText('km/h', w - 24, 64);
    hg.textAlign = 'left'; hg.fillText(run ? (Math.max(0, time - (run.T[run.pre] || 0))).toFixed(2) + 's' : '', w - panelW + 2, 88);
    // pedals bar (left)
    const bx = 16, by = h * 0.32, bh = h * 0.3;
    for (const [i, v, c, lbl] of [[0, S.thr, '#22c55e', 'GO'], [1, S.brk, '#ef4444', 'BRAKE']]) {
      const x = bx + i * 34;
      hg.fillStyle = 'rgba(16,18,38,.6)'; hg.beginPath(); hg.roundRect(x, by, 26, bh, 10); hg.fill();
      hg.fillStyle = c; hg.beginPath(); hg.roundRect(x + 3, by + 3 + (bh - 6) * (1 - v), 20, (bh - 6) * v, 8); hg.fill();
      hg.save(); hg.translate(x + 13, by + bh + 10); hg.rotate(-Math.PI / 2); hg.fillStyle = '#fff'; hg.font = '900 11px Nunito, sans-serif'; hg.textAlign = 'right'; hg.textBaseline = 'middle'; hg.fillText(lbl, 0, 0); hg.restore();
    }
    // banner
    if (banner) {
      const age = (now - banner.t) / 1000;
      if (age > 1.3) banner = null;
      else {
        const a = age < 0.15 ? age / 0.15 : age > 1 ? (1.3 - age) / 0.3 : 1;
        hg.globalAlpha = a; hg.textAlign = 'center'; hg.textBaseline = 'middle';
        hg.font = '900 34px Nunito, sans-serif';
        const tw = hg.measureText(banner.text).width + 44;
        hg.fillStyle = banner.text === 'APEX' ? '#ffeb3b' : '#40e0ff';
        hg.beginPath(); hg.roundRect(cx - tw / 2, h * 0.2 - 26, tw, 52, 26); hg.fill();
        hg.fillStyle = '#15172e'; hg.fillText(banner.text, cx, h * 0.2 + 2);
        hg.globalAlpha = 1;
      }
    }
  }
  function gloves(g2, u, r, a) {
    for (const s of [-1, 1]) {
      const x = s * r * u, y = 0;
      g2.fillStyle = '#263238'; g2.beginPath(); g2.ellipse(x, y - 20 * u, 46 * u, 64 * u, 0, 0, 7); g2.fill();
      g2.fillStyle = '#f5f5f5'; g2.fillRect(x - 40 * u, y + 20 * u, 80 * u, 14 * u);
    }
    void a;
  }

  return {
    play,
    setSlow(v) { slow = v; },
    showLines(on) { lineGroup.visible = on; },
    runs,
    debug: () => ({ cam: cam.position.toArray(), time }),
    top(h) { topView = h; },
    destroy() {
      destroyed = true; stopSound(); cancelAnimationFrame(raf); ro.disconnect();
      for (const d of disposables) d.dispose && d.dispose();
      scene.traverse(o => { if (o.isInstancedMesh) o.dispose(); });
      renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
      root.remove();
    },
  };
}
