// The Edge of the Map: things you ride.
//  - ones you drive (car, bike, boat, whale, sledge, submarine): hold a finger where you want to go, or use the arrow keys
//  - the glider: the same, but falling slowly
//  - ones on a rail (zip wire, mine cart, train, rocket): sit back and look
// X is what the game lends us: me, hero, view, held, toast...
import * as THREE from '../../js/vendor/three.module.min.js';
import { sound } from '../../js/engine/sound.js';
import { clamp, lerp } from './clay.js';
import { BOUNDS, ZONES, ISLES, ground, slope, canStand, isSea, canyonX, inSands, zoneAt, dist } from './land.js';
import * as M from './more.js';

const FAR = ISLES.find(i => i.id === 'far');
export const PUMPS = { town: [52.5, 9.6, -1.571], sands: [-206.5, 13.5, -1.571] };
// kind: land, sea or deep. home: where it waits (F = your flags)
const DEF = {
  car: { kind: 'land', v: 17, turn: 1.9, seat: [0, 0.72, -0.42], cam: [11, 0.42], r: 1.5, fuel: 1, home: F => (F.car_ok ? PUMPS[F.pumpAt] || PUMPS.town : [-101, 21, 0.7]), label: F => (F.car_ok ? 'Drive the car' : 'Look at the car'), near: 4.4, build: m => [new THREE.Mesh(M.carBody(), m)] },
  bike: { kind: 'land', v: 12.5, turn: 2.6, seat: [0, 0.62, -0.32], cam: [9.5, 0.4], r: 0.7, home: () => [-9.4, -11.6, 0.9], label: F => (F.bike_ok ? 'Ride the bike' : 'Look at the bike'), near: 3.2, build: m => [new THREE.Mesh(M.bikeBody(), m)] },
  sledge: { kind: 'snow', v: 25, turn: 1.7, seat: [0, 0.16, -0.15], cam: [9.5, 0.44], r: 0.8, home: () => [4, -108, 0], label: F => (F.sledge_ok ? 'Ride the sledge' : 'Look at the sledge'), near: 3.4, build: m => [new THREE.Mesh(M.sledgeBody(), m)] },
  boat: { kind: 'sea', v: 14, turn: 1.3, seat: [0, 1.15, -1.1], cam: [16, 0.38], r: 2.4, home: () => [115, 34, 1.571], label: F => (F.boat_ok ? 'Sail the boat' : 'Look at the boat'), near: 9, build: (m, X) => { const s = new THREE.Mesh(M.boatSail(), m); X.world.cond.push({ o: s, test: F => F.boat_ok }); return [new THREE.Mesh(M.boatHull(), m), s]; } },
  whale: { kind: 'sea', v: 17, turn: 1.2, seat: [0, 2.3, 0.6], cam: [19, 0.36], r: 3, jump: 1, home: () => [128, 52, 0.25], label: () => 'Climb on the whale', near: 20, build: m => [new THREE.Mesh(M.whaleBody(), m)], if: F => F.whale_ok },
  subdeep: { kind: 'deep', v: 11, turn: 1.8, seat: [0, 0, 0], hide: 1, cam: [13, 0.4], r: 1.8, id: 'sub-deep', home: () => [ZONES.sunken.x + 5, 33, Math.PI], label: () => 'Submarine', near: 5, zone: 'sunken', build: m => [new THREE.Mesh(M.subBody(), m)] },
};


export function makeRides(X) {
  const { scene, world } = X, R = {}; let on = null, rail = null;
  for (const id in DEF) {
    const D = DEF[id], obj = new THREE.Group(); obj.rotation.order = 'YXZ'; for (const m of D.build(world.mat, X)) { m.castShadow = m.receiveShadow = true; obj.add(m); } scene.add(obj);
    const col = { x: 0, z: 0, r: D.r }, thing = { id: D.id || id, x: 0, z: 0, y: 0, r: D.near, label: D.label, if: D.if, vehicle: 1 }; world.colliders.push(col); world.things.push(thing);
    if (D.if) world.cond.push({ o: obj, test: D.if, col, r: D.r });
    R[id] = { id, D, obj, col, thing, x: 0, z: 0, ry: 0, y: 0, v: 0, vy: 0 };
  }
  const glider = new THREE.Mesh(M.gliderBody(), world.mat); glider.castShadow = true; glider.visible = false; glider.rotation.order = 'YXZ'; scene.add(glider);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.26, roughness: 0.05 })); helmet.visible = false; scene.add(helmet);
  // splashes and dust
  const bits = [], bg = new THREE.SphereGeometry(0.22, 7, 5), bm = {}; for (const [k, c] of [['sea', 0xf2fcff], ['land', 0xf2ddb4], ['snow', 0xffffff], ['fire', 0xffb04a]]) bm[k] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(bg, bm.sea); m.visible = false; scene.add(m); bits.push({ m, t: 0 }); }
  function puff(kind, x, y, z, n = 1, up = 2, wide = 1.5) { for (const b of bits) if (b.t <= 0 && n-- > 0) { b.t = 0.7 + Math.random() * 0.3; b.m.visible = true; b.m.material = bm[kind]; b.m.position.set(x, y, z); b.v = [(Math.random() - 0.5) * wide * 2, up * (0.6 + Math.random() * 0.7), (Math.random() - 0.5) * wide * 2]; } else if (n <= 0) break; }
  function stepBits(dt) { for (const b of bits) if (b.t > 0) { b.t -= dt; b.v[1] -= 6 * dt; b.m.position.x += b.v[0] * dt; b.m.position.y += b.v[1] * dt; b.m.position.z += b.v[2] * dt; b.m.scale.setScalar(Math.max(0.01, b.t * 1.5)); if (b.t <= 0) b.m.visible = false; } }

  const level = (r, x = r.x, z = r.z) => (r.D.kind === 'sea' ? (r.id === 'whale' ? -1.15 : -0.12) : ground(x, z) + (r.D.kind === 'deep' ? 2.4 : 0));
  function pose(r, pitch = 0, roll = 0, lift = 0) { r.obj.position.set(r.x, r.y + lift, r.z); r.obj.rotation.set(pitch, r.ry, roll); }
  function park(r, x, z, ry) { Object.assign(r, { x, z, ry, v: 0, vy: 0, air: 0 }); r.y = level(r); if (r.id === 'boat' && !isSea(x, z)) r.y = Math.max(ground(x, z), 0) - 0.12; Object.assign(r.col, { x, z }); Object.assign(r.thing, { x, z, y: r.y }); let p = 0; if (r.D.kind === 'land' || r.D.kind === 'snow') { const c = Math.cos(ry), s = Math.sin(ry); p = -Math.atan((ground(x + s, z + c) - ground(x - s, z - c)) / 2); } pose(r, p); if (X.me) X.me.rides[r.id] = [x, z, ry].map(v => +v.toFixed(2)); }
  // put every ride where this explorer left it
  function reset(all) { for (const id in R) { const r = R[id], s = !all && X.me.rides[id]; park(r, ...(Array.isArray(s) && s.length === 3 && s.every(Number.isFinite) ? s : r.D.home(X.F))); } on = null; rail = null; glider.visible = false; X.hero.visible = true; }

  // ---------------------------------------------------------------- driving
  function sit(r, lift = 0) { const h = X.hero, [a, b, c] = r.D.seat, s = Math.sin(r.ry), q = Math.cos(r.ry); h.position.set(r.x + a * q + c * s, r.y + b + lift, r.z - a * s + c * q); h.rotation.set(0, r.ry, 0); }
  function start(id) {
    const r = R[id]; if (!r) return; on = r; r.col.r = -1; r.jam = r.t = r.slow = r.vy = r.v = r.air = 0; X.hero.visible = !r.D.hide;
    if (r.D.kind === 'sea' && ground(r.x, r.z) > -0.9) { let best = null; for (let d = 1; d < 24 && !best; d++) for (let a = 0; a < 24; a++) { const x = r.x + Math.sin(a * 0.262) * d, z = r.z + Math.cos(a * 0.262) * d; if (ground(x, z) < -1.2) { best = [x, z, a * 0.262]; break; } } if (best) { r.x = best[0]; r.z = best[1]; r.ry = best[2]; } }
    X.view.yaw = r.ry + Math.PI; X.view.pitch = r.D.cam[1]; X.view.dist = r.D.cam[0]; X.hud(r.id); sit(r); sound.whoosh();
    if (!X.F['drove_' + id]) { X.F['drove_' + id] = 1; X.toast('**Hold** where you want to go. ' + (id === 'boat' || id === 'whale' ? 'Get close to land to hop off.' : ''), true); }
  }
  // what your finger or the keys say: go -1..1, steer -1..1
  function read() {
    const h = X.held, f = X.finger; let go = (h.has('ArrowUp') || h.has('w') ? 1 : 0) - (h.has('ArrowDown') || h.has('s') ? 1 : 0), st = (h.has('ArrowRight') || h.has('d') ? 1 : 0) - (h.has('ArrowLeft') || h.has('a') ? 1 : 0);
    if (f) { st = clamp((f.x - 0.5) * 3.2, -1, 1); if (Math.abs(st) < 0.12) st = 0; go = f.y > 0.84 ? -1 : 1; } if (X.back) go = -1; return [go, st];
  }
  function fits(r, x, z) {
    const D = r.D; if (zoneAt(x) !== (D.zone || null)) return 'edge';
    if (!D.zone && (x < BOUNDS.x0 + 10 || x > BOUNDS.x1 - 10 || z < BOUNDS.z0 + 10 || z > BOUNDS.z1 - 10)) return 'edge';
    const g = ground(x, z);
    if (D.kind === 'sea') { if (g > -0.75) return 'shore'; if (r.id === 'boat' && dist(x, z, FAR) < 62) return 'waves'; }
    else if (D.kind === 'deep') { if (Math.hypot(x - ZONES[D.zone].x, z) > 70 || g > 9) return 'edge'; }
    else { if (g < 0.3) return 'water'; if (inSands(x, z) && Math.abs(x - canyonX(z)) < 10.5) return 'canyon'; const st = Math.hypot(x - r.x, z - r.z); if (!r.air && g - ground(r.x, r.z) > st * 1.15 + 0.02) return 'steep'; }
    for (const c of world.colliders) if (c !== r.col && c.r > 0) { const d = Math.hypot(c.x - x, c.z - z), m = c.r + D.r * 0.72; if (d < m && d < Math.hypot(c.x - r.x, c.z - r.z)) return 'bonk'; }
    return '';
  }
  const SAY = { waves: 'The waves are too **big** out here for a small boat.', canyon: 'Whoa! A **canyon**! The car can\'t jump that.', edge: 'There is nothing out that way.' };
  let said = 0;
  function step(dt) {
    const r = on, D = r.D; let [go, st] = read(); r.t += dt; said -= dt;
    if (D.fuel) { if (go && !X.F.petrolLeft) go = 0; if (go) { X.F.petrolLeft = Math.max(0, X.F.petrolLeft - dt / 80); if (!X.F.petrolLeft) return X.empty(); } }
    if (D.kind === 'snow') {
      const s = Math.sin(r.ry), c = Math.cos(r.ry), down = (ground(r.x - s, r.z - c) - ground(r.x + s, r.z + c)) / 2, snow = ground(r.x, r.z) > 24; r.v += (clamp(down, -1, 1.2) * 13 + (r.t < 2.5 || snow ? 5 : 0) - r.v * (snow ? 0.24 : 0.42)) * dt; r.v = clamp(r.v, 0, D.v);
      r.slow = r.v < 1.6 && r.t > 3 ? r.slow + dt : 0; if (r.slow > 0.7) { X.toast('**Wheeee!** What a ride! The sledge will be back at the top next time.'); return hop(true); }
    } else r.v += ((go < 0 ? -0.35 : go) * D.v - r.v) * Math.min(1, dt * (go ? (D.kind === 'sea' ? 0.9 : 1.5) : D.kind === 'sea' ? 0.7 : 1.7));
    r.st = lerp(r.st || 0, st, Math.min(1, dt * 7)); r.ry -= r.st * D.turn * dt * clamp(Math.abs(r.v) / 4, D.kind === 'deep' ? 0.4 : 0, 1) * (r.v < -0.2 ? -1 : 1);
    // move, or slide round what's in the way
    const len = r.v * dt; let why = '';
    if (Math.abs(len) > 1e-4) { let ok = false; for (const a of [0, 0.5, -0.5, 1, -1]) { const x = r.x + Math.sin(r.ry + a) * len, z = r.z + Math.cos(r.ry + a) * len, w = fits(r, x, z); if (!w) { r.x = x; r.z = z; ok = true; if (a) { r.ry += a * dt * 3; r.v *= 1 - dt * 1.5; } break; } why = why || w; }
      if (!ok) { if (Math.abs(r.v) > 5) { sound.bump(); X.shake(0.25); puff(D.kind === 'sea' ? 'sea' : 'land', r.x + Math.sin(r.ry) * 1.6, r.y + 0.6, r.z + Math.cos(r.ry) * 1.6, 5); } r.v *= -0.3; } if (ok || go <= 0) r.jam = 0; else if ((r.jam = (r.jam || 0) + dt) > 0.5) { r.jam = -5; X.stuck(); } }
    if (SAY[why] && said < 0) { said = 5; X.toast(SAY[why]); }
    // up and down
    let pitch = 0, roll = -r.st * 0.05 * clamp(r.v / 8, -1, 1), lift = 0; const s = Math.sin(r.ry), c = Math.cos(r.ry), k = Math.floor(X.T * 12) / 12;
    if (D.kind === 'sea') {
      if (r.jump > 0) { r.jump -= dt; const u = 1 - Math.max(0, r.jump) / 1.5; lift = Math.sin(u * Math.PI) * 6.5; pitch = -Math.cos(u * Math.PI) * 0.75; if (r.jump <= 0) { sound.splash(); puff('sea', r.x, 0.3, r.z, 18, 6, 4); X.shake(0.3); } }
      r.y = level(r) + Math.sin(k * 1.7) * 0.13; pitch += Math.sin(k * 1.3) * 0.03 - r.v * 0.003; roll += Math.sin(k * 1.1) * 0.04 + r.st * 0.09; if (r.v > 4 && Math.random() < dt * 12) puff('sea', r.x + s * D.r, 0.2, r.z + c * D.r, 1, 1.6, 2);
    } else if (D.kind === 'deep') { r.y = lerp(r.y, level(r), Math.min(1, dt * 2.5)); lift = Math.sin(k * 1.5) * 0.12; roll = r.st * -0.1; }
    else {
      const g = ground(r.x, r.z), up = (g - r.y) / Math.max(dt, 0.001);
      if (r.air) { r.vy -= 22 * dt; r.y += r.vy * dt; if (r.y <= g) { r.y = g; r.air = 0; if (r.vy < -6) { sound.bump(); X.shake(Math.min(0.35, -r.vy * 0.02)); puff(D.kind === 'snow' ? 'snow' : 'land', r.x, g + 0.2, r.z, 6); } r.vy = 0; } }
      else if (up < r.vy - 16 * dt - 3.2 && r.y - g > 0.02) { r.air = 1; r.vy = Math.min(r.vy, 7) * 0.9; r.y += r.vy * dt; if (r.y < g) r.y = g; } else { r.y = g; r.vy = clamp(up, -14, 9); }
      const L = 1.1; pitch = r.air ? clamp(-r.vy * 0.03, -0.3, 0.45) : -Math.atan((ground(r.x + s * L, r.z + c * L) - ground(r.x - s * L, r.z - c * L)) / (2 * L)); roll += Math.atan((ground(r.x + c * 0.8, r.z - s * 0.8) - ground(r.x - c * 0.8, r.z + s * 0.8)) / 1.6); if (r.id === 'bike') roll += r.st * 0.22 * clamp(r.v / 8, 0, 1);
      if (Math.abs(r.v) > 5 && !r.air && Math.random() < dt * 9) puff(D.kind === 'snow' && ground(r.x, r.z) > 24 ? 'snow' : 'land', r.x - s * 1.5, r.y + 0.2, r.z - c * 1.5, 1, 1.4, 0.8);
    }
    r.p = lerp(r.p || 0, pitch, Math.min(1, dt * 9)); r.q = lerp(r.q || 0, roll, Math.min(1, dt * 9)); pose(r, r.p, r.q, lift); sit(r, lift);
    if (D.fuel && go && (r.put = (r.put || 0) - dt) < 0) { r.put = 0.16; sound.tone(62 + Math.abs(r.v) * 4, 0.12, 'sawtooth', 0.035, 50); }
    turnCam(r.ry + Math.PI, dt, 2.6); X.touch();
  }
  function turnCam(to, dt, k) { const v = X.view, d = ((to - v.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; v.yaw += d * Math.min(1, dt * k); }
  // a place to put your feet
  function spot(x, z, r0, r1) { for (let d = r0; d <= r1; d += 0.6) for (let i = 0; i < 20; i++) { const a = i * 0.314 * 1.0 + d, q = x + Math.sin(a) * d, w = z + Math.cos(a) * d; if (canStand(q, w) && slope(q, w) < 0.9 && !world.colliders.some(c => c.r > 0 && Math.hypot(c.x - q, c.z - w) < c.r + 0.45)) return [q, w]; } return null; }
  function hop(force, quick) {
    const r = on; if (!r) return false; if (r.jump > 0) return false; const sea = r.D.kind === 'sea', p = spot(r.x, r.z, r.D.r + 0.9, sea ? 13 : 9);
    if (!p) { if (!force) X.toast(sea ? 'Get closer to **land** first.' : 'There is no room to hop off here.'); if (!force) return false; }
    on = null; r.col.r = r.D.r; X.hero.visible = true; X.hero.rotation.set(0, r.ry, 0); if (r.D.hide) X.hero.position.set(r.x, r.y + 1.6, r.z); park(r, r.x, r.z, r.ry); if (r.id === 'sledge') park(r, ...r.D.home()); const q = p || [r.x, r.z]; X.view.dist = 11; X.view.pitch = 0.46; X.hud(null); if (quick || !X.leap) { X.hero.position.set(q[0], ground(...q), q[1]); X.landed(); } else X.leap(q); return true;
  }

  // ---------------------------------------------------------------- gliding
  let air = null;
  function glide() { const h = X.hero; air = { x: h.position.x, z: h.position.z, y: h.position.y + 1.2, ry: h.rotation.y, v: 9, vy: 3.2, st: 0, t: 0 }; glider.visible = true; X.view.dist = 14; X.view.pitch = 0.42; X.hud('glider'); sound.whoosh(); if (!X.F.glided) { X.F.glided = 1; X.toast('**Hold** left or right to turn.', true); } }
  function stepGlide(dt) {
    const a = air, [go, st] = read(); a.t += dt; a.st = lerp(a.st, st, Math.min(1, dt * 4)); a.ry -= a.st * 1.15 * dt; a.v += ((go < 0 ? 9 : 14) - a.v) * dt; a.vy += ((go < 0 ? -1.4 : -2.3) - a.vy) * dt * 1.4;
    let nx = a.x + Math.sin(a.ry) * a.v * dt, nz = a.z + Math.cos(a.ry) * a.v * dt; if (nx < BOUNDS.x0 + 12 || nx > BOUNDS.x1 - 12 || nz < BOUNDS.z0 + 12 || nz > BOUNDS.z1 - 12) { a.ry += dt * 2.2; nx = clamp(nx, BOUNDS.x0 + 12, BOUNDS.x1 - 12); nz = clamp(nz, BOUNDS.z0 + 12, BOUNDS.z1 - 12); }
    a.x = nx; a.z = nz; a.y += a.vy * dt; const g = Math.max(ground(a.x, a.z), 0);
    const k = Math.floor(X.T * 12) / 12, h = X.hero; h.position.set(a.x, a.y, a.z); h.rotation.set(0.25, a.ry, 0); glider.position.set(a.x, a.y - 0.1, a.z); glider.rotation.set(0.1 + Math.sin(k * 2) * 0.03, a.ry, a.st * 0.4); turnCam(a.ry + Math.PI, dt, 2); X.touch();
    if (a.t > 0.8 && a.y <= g + 0.1) {
      const wet = isSea(a.x, a.z), p = spot(a.x, a.z, 0, wet ? 34 : 14); air = null; glider.visible = false; h.rotation.set(0, a.ry, 0); X.hud(null); X.view.dist = 11; X.view.pitch = 0.46;
      if (!p) { h.position.y = 0; return X.lost('Splash! I saw that. Nice dive. Grab the rope!'); }
      h.position.set(p[0], ground(...p), p[1]); sound.bump(); if (wet) { puff('sea', a.x, 0.2, a.z, 16, 5, 3); X.toast('**Splash!** You swim to the nearest beach. Your socks are wet.'); } else { puff('land', a.x, g + 0.2, a.z, 8); X.toast('A perfect landing. Well, nearly.'); } X.landed();
    }
  }

  // ---------------------------------------------------------------- on rails
  // obj goes along pts. o: speed, seat, hide, up (don't turn), side (camera swing), cam, dark [from, to]
  function ride(obj, pts, o = {}) {
    return new Promise(ok => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'); rail = { c, L: c.getLength(), s: 0, v: o.v0 ?? 1, obj, o, ok }; if (obj) obj.rotation.order = 'YXZ'; X.hero.visible = !o.hide; X.view.dist = (o.cam || [12, 0.36])[0]; X.view.pitch = (o.cam || [12, 0.36])[1]; X.hud('rail'); });
  }
  const P = new THREE.Vector3(), Tn = new THREE.Vector3();
  function stepRail(dt) {
    const q = rail, o = q.o, V = o.speed || 12; q.c.getTangentAt(clamp(q.s / q.L, 0, 1), Tn); const left = q.L - q.s;
    const want = o.stop === false ? V : Math.min(V, 1.5 + left * 1.4); q.v += (want - q.v) * Math.min(1, dt * (o.acc || 1.4)); if (o.roll) q.v = clamp(q.v - Tn.y * dt * 9, 5, V * 1.6); q.s = Math.min(q.L, q.s + q.v * dt);
    const u = q.s / q.L; q.c.getPointAt(u, P); q.c.getTangentAt(u, Tn); const ry = o.up ? (o.ry || 0) : Math.atan2(Tn.x, Tn.z), pt = o.up ? 0 : -Math.asin(clamp(Tn.y, -1, 1)), k = Math.floor(X.T * 12) / 12, jig = o.jig ? Math.abs(Math.sin(k * 14)) * o.jig : 0;
    if (q.obj) { q.obj.position.set(P.x - (o.ox || 0), P.y + jig, P.z); q.obj.rotation.set(pt, ry, o.up ? Math.sin(k * 20) * 0.01 : 0); }
    const [a, b, c] = o.seat || [0, 0, 0], s = Math.sin(ry), w = Math.cos(ry), h = X.hero; h.position.set(P.x + a * w + c * s, P.y + b + jig - (o.up ? 0 : Math.sin(pt) * c), P.z - a * s + c * w); h.rotation.set(0, ry, o.swing ? Math.sin(k * 5) * 0.12 : 0);
    if (!o.up || o.spin) turnCam(ry + Math.PI + (o.side || 0) + (o.spin || 0) * u, dt, 2.4); if (o.dark) X.fade(u > o.dark[0] && u < o.dark[1]);
    if (o.fire && Math.random() < dt * 40) puff('fire', P.x, P.y, P.z, 1, -3, 1.2); if (o.smoke && Math.random() < dt * 7) puff('snow', P.x + s * 1.9, P.y + 3.2, P.z + w * 1.9, 1, 3, 0.4);
    if (o.clack && (q.k = (q.k || 0) + q.v * dt) > 2.4) { q.k = 0; sound.tone(120, 0.04, 'square', 0.03, 80); }
    X.touch(); if (u >= 1) { rail = null; h.rotation.set(0, ry, 0); h.visible = true; X.view.dist = 11; X.view.pitch = 0.46; X.hud(null); q.ok(); }
  }

  function step1(dt) {
    stepBits(dt); if (rail) stepRail(dt); else if (air) stepGlide(dt); else if (on) step(dt);
    const deep = zoneAt(X.hero.position.x) === 'sunken' && X.hero.visible; helmet.visible = deep; if (deep) { const H = (X.hero.userData.height || 1.9); helmet.scale.setScalar(H * 0.45); helmet.position.set(X.hero.position.x, X.hero.position.y + H * 0.72, X.hero.position.z); }
  }
  // out at sea: the whale and boat bob while they wait
  function idle(t) { const k = Math.floor(t * 12) / 12; for (const id of ['boat', 'whale']) { const r = R[id]; if (r !== on && (id === 'whale' || isSea(r.x, r.z))) { r.y = level(r); pose(r, Math.sin(k * 1.2) * 0.03, Math.sin(k) * 0.04, Math.sin(k * 1.5) * 0.12); } } if (on !== R.subdeep) pose(R.subdeep, 0, 0, Math.sin(k * 1.4) * 0.15); }
  return { seatOf(id) { const r = R[id], [a, b, c] = r.D.seat, s = Math.sin(r.ry), q = Math.cos(r.ry); return [r.x + a * q + c * s, r.y + b + (r.D.hide ? 1.4 : 0), r.z - a * s + c * q, r.ry]; }, R, start, hop, reset, park, step: step1, idle, glide, ride, spot, puff, glider, get on() { return on && on.id; }, get rail() { return rail; }, get air() { return air; }, jump() { if (on && on.D.jump && !(on.jump > 0) && on.v > 2) { on.jump = 1.5; sound.whoosh(); } else if (on) X.toast('Get up some **speed** first.'); }, stop() { on = null; rail = null; air = null; glider.visible = false; for (const id in R) R[id].col.r = R[id].D.if && !R[id].D.if(X.F) ? -1 : R[id].D.r; X.hero.visible = true; X.hero.rotation.set(0, X.hero.rotation.y, 0); }, ready: () => X.F.glider_ok && !zoneAt(X.hero.position.x) && X.hero.position.y > 15.5 };
}
