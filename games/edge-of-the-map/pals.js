// The Edge of the Map: everyone else who is playing. Seeing them, riding with them, following them, and ready-made phrases.
// Strangers are always a clay explorer we make up here, with a made-up name. Only saved friends show their own name and drawing.
import * as THREE from '../../js/vendor/three.module.min.js';
import { clamp, lerp } from './clay.js';
import { COLORS, PARTS, BLUE, swatch, cleanLook, buildPerson, posePerson, disposePerson } from './explorer.js';
import { ground, zoneAt, ZONES, isSea, PEAKS } from './land.js';
import { buildBalloon } from './world.js';
import { openLine, cellOf, cellsNear, ZONE_IDS } from './online.js';
import * as M from './more.js';

const PI = Math.PI, HIDE = 'eotm-hide', LATE = 70000;
const ADJ = 'Brave Happy Speedy Sunny Clever Jolly Lucky Bouncy Sparkly Mighty Sleepy Cosmic Fuzzy Golden Merry Nimble Plucky Quiet Rusty Snowy Stormy Tiny Wobbly Zippy Bold Breezy Cheeky Dizzy Fearless Giggly Hungry Minty Mossy Peppery Silver Curious'.split(' ');
const ANI = 'Badger Otter Fox Owl Puffin Turtle Hedgehog Penguin Rabbit Squirrel Dolphin Panda Tiger Koala Lizard Moose Newt Parrot Robin Seal Toad Walrus Yak Zebra Beaver Camel Duck Falcon Gecko Hippo Llama Mole Octopus Raccoon Sloth Wombat'.split(' ');
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h ^ (h >>> 15)) >>> 1) || 1; };
export const madeUp = uid => { const h = hash(uid); return `${ADJ[h % ADJ.length]} ${ANI[Math.floor(h / 97) % ANI.length]}`; };
function madeLook(uid, color) { const h = hash(uid + '!'), pick = (k, n) => { const a = PARTS[k].filter(p => !p[2]); return a[Math.floor(h / n) % a.length][0]; }; return cleanLook({ ...BLUE, body: pick('body', 3), eyes: pick('eyes', 11), mouth: pick('mouth', 37), top: pick('top', 101), color, trim: (color + 3 + h % 7) % 12, pack: h >> 5 & 1, scarf: h >> 6 & 1 }); }
// [words, what your body does, shows a light in the sky]
export const SAY = [['Hi!', 'wave'], ['Follow me!', 'wave'], ['Come and look at this!', 'cheer', 1], ['Hop in!', 'wave'], ['Wait for me!', 'wave'], ['Thank you!', 'cheer'], ['Wow!', 'cheer'], ['Ha ha ha!', 'cheer'], ['Yes!', 'cheer'], ['No, thank you.', ''], ['Which way?', ''], ['I need petrol!', '', 1], ['Good idea!', 'cheer'], ['Race you!', 'cheer'], ['Look up!', 'wave'], ['Bye!', 'wave']];

// what you can ride. at: where the driver sits. more: seats for friends. hide: you are inside. cam: how far back to look from
const K = {
  car: { say: 'car', at: [0, 0.72, -0.42], more: [[0.5, 1.5, -1.45], [-0.5, 1.5, -1.45], [0, 1.42, 1.05]], cam: [12.5, 0.42] }, bike: { say: 'bike', at: [0, 0.62, -0.32], more: [[0, 0.95, -1.0]], cam: [10, 0.4] }, sledge: { say: 'sledge', at: [0, 0.16, -0.15], more: [[0, 0.3, -1.0]], cam: [10, 0.44] },
  boat: { say: 'boat', at: [0, 1.15, -1.1], more: [[0, 1.25, 1.7], [0.8, 1.2, -2.0], [-0.8, 1.2, -2.0]], cam: [16, 0.38] }, whale: { say: 'whale', at: [0, 2.3, 0.6], more: [[0, 2.4, -0.7], [0, 2.1, 1.9], [0, 2.0, -2.0]], cam: [19, 0.36] }, sub: { say: 'submarine', at: [0, 0, 0], more: [[0, 0, 0], [0, 0, 0]], hide: 1, cam: [14, 0.36] },
  glider: { at: [0, 0.1, 0], more: [] }, balloon: { say: 'balloon', at: [0, 0.1, 0], more: [[0.62, 0.1, 0.35], [-0.62, 0.1, 0.35]], stand: 1, cam: [19, 0.36] }, cart: { say: 'mine cart', at: [0, 1, 0], more: [[0, 1.05, -1.1]], cam: [9.5, 0.42] }, train: { say: 'train', at: [0, 0.95, -1.7], more: [[0, 2.6, 0.2], [0.55, 1.1, -2.5], [-0.55, 1.1, -2.5]], cam: [15, 0.34] }, rocket: { say: 'rocket', at: [0, 3, 0], more: [[0, 3, 0], [0, 3, 0], [0, 3, 0]], hide: 1, cam: [17, 0.25] },
}, KINDS = [null, ...Object.keys(K)];

// X: scene, cam, world, rides, view, sound, toast, me, hero, zone, T, busy, moving, low, root, hud, mine(), goTo, leap, arrive, dim, setZone, home, land, puff, rideHud
export function makePals(X) {
  const { scene, sound } = X, all = new Map(), dots = new Map(), S = { with: null, follow: null, board: null, on: false }; let link = null, opening = 0, cards = {}, off = 0, want = false;
  let hide = []; try { hide = JSON.parse(localStorage.getItem(HIDE)) || []; } catch (e) { /* */ } if (!Array.isArray(hide)) hide = [];
  const tags = document.createElement('div'); tags.className = 'em-tags'; X.root.insertBefore(tags, X.hud);
  const geos = {}, mat = X.world.mat, v = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), my = { emo: 0, n: Math.floor(Math.random() * 90) + 1, until: 0 };
  const now = () => (link ? link.now() : Date.now()), wrap = d => ((d + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  const beam = c => { const m = new THREE.Mesh(geos.beam ||= new THREE.CylinderGeometry(0.5, 0.9, 60, 10, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, fog: false })); scene.add(m); return m; };

  // ---------------------------------------------------------------- hearing about them
  // t (tenths of a second), x, y, z, ry, rx, rz, bits, ride, with, phrase, phrase count, colour, size
  function parse(s) {
    const a = s.split(',').map(Number); if (a.length !== 14 || !a.every(Number.isFinite)) return null; const [t, x, y, z, ry, rx, rz, f, k, w, e, n, c, size] = a;
    if (Math.abs(x) > 11000 || Math.abs(z) > 400 || Math.abs(y) > 260) return null; return { t: t / 10, x, y, z, ry, rx, rz, f: f | 0, k: K[KINDS[k]] ? KINDS[k] : null, w: w | 0, e: SAY[e] ? e : 0, n: n | 0, c: COLORS[c] === undefined ? 0 : c, size: clamp(size / 10, 0.3, 2.5) || 1 };
  }
  function seen(uid, s, at) {
    if (now() - at > LATE) return; const q = parse(s); if (!q) return; let p = all.get(uid); const T = performance.now() / 1000;
    if (!p) { p = { uid, id: hash(uid), buf: [], gap: 0.5, cur: null, body: null, ghost: null, kind: null, tag: null, n: q.n, sayT: 0, v: 0, lag: T - q.t }; all.set(uid, p); }
    p.at = T; p.goneAt = 0; const b = p.buf, l = b[b.length - 1]; if (l && q.t <= l.t && l.t - q.t < 500) return; if (l && l.t - q.t >= 500) { b.length = 0; p.lag = T - q.t; }
    p.lag = Math.min(T - q.t, p.lag + 0.02); if (T - q.t - p.lag > 3) p.lag = T - q.t;
    if (l) { const g = q.t - l.t; if (g > 1.3) b.push({ ...l, t: q.t - 0.34 }); else p.gap = lerp(p.gap, g, 0.3); } b.push(q); if (b.length > 12) b.shift();
    if (q.n !== p.n) { p.n = q.n; p.phrase = q.e; p.sayT = 5; if (!hide.includes(uid) && near(p) < 60) { sound.tone(520, 0.09, 'triangle', 0.12, 700); } if (SAY[q.e][2]) p.beamT = 22; }
    const L = cards[uid] ? 'f' + cards[uid].l : 's' + q.c; if (L !== p.lookKey) { p.lookKey = L; p.stale = 1; }
  }
  function gone(uid) { const p = all.get(uid); if (p) p.goneAt = performance.now() / 1000 + 1.2; }
  function strip(p) { if (p.body) { scene.remove(p.body); disposePerson(p.body); p.body = null; } if (p.ghost) { scene.remove(p.ghost); p.ghost = null; } p.kind = null; if (p.tag) { p.tag.remove(); p.tag = null; } if (p.beam) { scene.remove(p.beam); p.beam.material.dispose(); p.beam = null; } }
  function forget(uid) { const p = all.get(uid); if (!p) return; strip(p); all.delete(uid); if (S.follow === uid) unfollow(); }
  const nameOf = uid => cards[uid]?.name || madeUp(uid), isPal = uid => !!cards[uid];
  function friends(l) { cards = {}; for (const u in l) { let look = null; try { look = cleanLook(JSON.parse(l[u].l)); } catch (e) { /* */ } const name = l[u].n.replace(/[^\p{L}\p{N} '-]/gu, '').trim().slice(0, 14); if (look && name) cards[u] = { name, look, l: l[u].l }; } for (const p of all.values()) { const k = cards[p.uid] ? 'f' + cards[p.uid].l : 's' + (p.cur?.c ?? 0); if (k !== p.lookKey) { p.lookKey = k; p.stale = 1; } if (p.tag) { p.tag.remove(); p.tag = null; } } }

  async function open() {
    want = true; if (link || opening || X.me.solo || performance.now() < (S.wait || 0)) return; const me = ++off; opening = 1;
    try { const l = await openLine({ seen, gone, here(u, s, t) { const a = s.split(',').map(Number); if (a.length === 4 && a.every(Number.isFinite) && now() - t < 12e5) { dots.set(u, { x: a[0], z: a[1], zone: ZONE_IDS[a[2]] || null, c: COLORS[a[3]] === undefined ? 0 : a[3] }); count(); } }, left(u) { dots.delete(u); count(); }, friends, lost: () => close(true) }); if (me !== off || !want) l.close(); else { link = l; S.on = true; my.id = hash(l.uid); myCard(); my.sent = ''; my.hx = null; count(); } } catch (e) { S.wait = performance.now() + 55000; } opening = 0; // no internet or not allowed yet: play alone, try again later
  }
  function close(keep) { if (!keep) want = false; off++; if (S.with) leave(); link?.close(); link = null; S.on = false; for (const u of [...all.keys()]) forget(u); dots.clear(); cards = {}; unfollow(); count(); menu(null); }
  const myCard = () => link?.card(X.me.name, X.me.look);
  function count() { const b = X.hud.querySelector('.em-chat'); if (b) { b.classList.toggle('on', S.on); b.querySelector('i').textContent = dots.size || ''; } }

  // ---------------------------------------------------------------- telling them about you
  const f1 = n => +n.toFixed(1), f2 = n => +n.toFixed(2);
  function tell() {
    const pn = performance.now() / 1000, dt = Math.min(5, pn - (my.pn || pn)); my.pn = pn;
    my.t = (my.t || 0) + dt; my.lt = (my.lt || 0) - dt; const h = X.hero, m = X.mine(), p = m.o ? m.o.getWorldPosition(v) : h.position, r = m.o || h;
    if (my.lt < 0) { my.lt = 1; link.listen(cellsNear(h.position.x, h.position.z)); }
    const e = [f1(p.x), f1(p.y), f1(p.z), f2(wrap(r.rotation.y)), f2(r.rotation.x), f2(r.rotation.z), m.f, Math.max(0, KINDS.indexOf(m.kind)), S.with ? S.with.id : 0, my.emo, my.n, m.c, Math.round(h.scale.y * 10)].join(), T = Math.round(performance.now() / 100) % 1e7;
    let c = 0; for (const q of all.values()) if (near(q) < 75) c++; const loud = my.n !== my.nSent || (S.with ? S.with.id : 0) !== my.wSent || cellOf(p.x, p.z) !== my.cell, gap = !c ? 4 : c <= 4 ? 0.3 : c <= 8 ? 0.5 : 0.8;
    if ((e !== my.sent && (my.t > gap || (loud && my.t > 0.1))) || my.t > 25) { my.t = 0; my.sent = e; my.nSent = my.n; my.cell = cellOf(p.x, p.z); my.wSent = S.with ? S.with.id : 0; link.send(T + ',' + e, p.x, p.z); }
    my.ht = (my.ht || 0) - dt; if (my.ht < 0) { const q = h.position, z = zoneAt(q.x); if (my.hx === null || my.ht < -300 || z !== my.hz || Math.hypot(q.x - my.hx, q.z - my.hy) > 18) { my.ht = 8; my.hx = q.x; my.hy = q.z; my.hz = z; link.here([Math.round(q.x), Math.round(q.z), Math.max(0, ZONE_IDS.indexOf(z || '')), m.c].join()); } }
  }
  const near = p => { const c = p.cur, h = X.hero.position; return c ? Math.hypot(c.x - h.x, c.z - h.z) : 1e9; };

  // ---------------------------------------------------------------- where they are now
  function sample(p) {
    const b = p.buf, t = performance.now() / 1000 - p.lag - clamp(p.gap * 1.35, 0.38, 1.3); while (b.length > 2 && b[1].t < t) b.shift(); const a = b[0], c = b[1]; if (!a) return;
    if (!c || t <= a.t) { p.cur = { ...(c && t > c.t ? c : a) }; p.v = lerp(p.v, 0, 0.2); return; }
    const u = clamp((t - a.t) / Math.max(0.01, c.t - a.t), 0, 1), d = Math.hypot(c.x - a.x, c.z - a.z), jump = d > 40 || (a.k !== c.k && d > 12), w = jump ? (u < 1 ? 0 : 1) : u, q = u >= 0.5 ? c : a, L = (k) => lerp(a[k], c[k], w), A = k => a[k] + wrap(c[k] - a[k]) * w;
    p.cur = { ...q, x: L('x'), y: L('y'), z: L('z'), ry: A('ry'), rx: A('rx'), rz: A('rz'), size: L('size') }; if (jump && u < 1) Object.assign(p.cur, { k: a.k, w: a.w, f: a.f }); p.v = lerp(p.v, u >= 1 || jump ? 0 : d / Math.max(0.1, c.t - a.t), 0.2);
  }
  function ghostOf(k) {
    if (k === 'balloon') { const b = buildBalloon(); b.userData.setFull(1); if (b.userData.flame) b.userData.flame.visible = false; b.rotation.order = 'YXZ'; return b; }
    const list = geos[k] ||= { car: () => [M.carBody()], bike: () => [M.bikeBody()], sledge: () => [M.sledgeBody()], boat: () => [M.boatHull(), M.boatSail()], whale: () => [M.whaleBody()], sub: () => [M.subBody()], glider: () => [M.gliderBody()], cart: () => [M.cartBody(), M.cartWheel()], train: () => [M.trainBody()], rocket: () => [M.rocketBody()] }[k]();
    const g = new THREE.Group(); g.rotation.order = 'YXZ'; for (const o of list) { const m = new THREE.Mesh(o, mat); m.castShadow = true; g.add(m); } return g;
  }
  const seatAt = (c, s) => { v.set(...s).applyEuler(eu.set(c.rx, c.ry, c.rz, 'YXZ')); return [c.x + v.x, c.y + v.y, c.z + v.z]; };
  // who rides with this driver, in order (me too)
  const riders = id => { const l = []; for (const p of all.values()) if (p.cur && p.cur.w === id && !p.goneAt) l.push(p.uid); if (S.with && S.with.id === id && link) l.push(link.uid); return l.sort(); };
  const byId = id => { for (const p of all.values()) if (p.id === id) return p; return null; };
  function mineNow() { const m = X.mine(); if (!m.kind) return null; const o = m.o, p = o.getWorldPosition(new THREE.Vector3()); return { x: p.x, y: p.y, z: p.z, ry: o.rotation.y, rx: o.rotation.x, rz: o.rotation.z, k: m.kind }; }

  function show(p, dt, mineC) {
    let c = p.cur, seat = null, k = c.k && K[c.k];
    if (p.stale || !p.body) { p.stale = 0; if (p.body) { scene.remove(p.body); disposePerson(p.body); } p.body = buildPerson(cards[p.uid]?.look || madeLook(p.uid, c.c)); p.body.rotation.order = 'YXZ'; scene.add(p.body); }
    if (c.w) { const d = c.w === my.id ? mineC : byId(c.w)?.cur, q = d && K[d.k]; if (q && q.more.length) { const i = clamp(riders(c.w).indexOf(p.uid), 0, q.more.length - 1); seat = { d, q, p: seatAt(d, q.more[i]) }; } }
    if (p.kind !== c.k) { if (p.ghost) { scene.remove(p.ghost); p.ghost = null; } p.kind = c.k; if (k) { p.ghost = ghostOf(c.k); scene.add(p.ghost); } }
    const b = p.body; let hidden = c.f & 8, sit = c.f & 1, y = c.ry, pos;
    if (seat) { pos = seat.p; y = seat.d.ry; hidden = seat.q.hide; sit = !seat.q.stand; b.rotation.set(0, y, 0); }
    else if (k) { p.ghost.position.set(c.x, c.y, c.z); p.ghost.rotation.set(c.rx, c.ry, c.rz); pos = seatAt(c, k.at); hidden = k.hide; sit = c.k !== 'glider' && !k.stand; b.rotation.set(c.k === 'glider' ? 0.25 : 0, y, 0); }
    else { pos = [c.x, c.y, c.z]; b.rotation.set(c.rx, c.ry, c.rz); }
    if (p.pin && p.pin.t > X.T) pos = p.pin.p;
    b.position.set(...pos); b.visible = !hidden; b.scale.setScalar(c.size); p.pos = pos; p.tall = ((b.userData.height || 1.9) * c.size) + (hidden ? 1.2 : 0);
    p.sayT = Math.max(0, p.sayT - dt); if (p.sayT && !SAY[p.phrase]) p.sayT = 0; const mv = p.sayT > 0 ? SAY[p.phrase][1] : '';
    posePerson(b, X.T, { speed: k || seat || sit ? 0 : clamp(p.v / 6.6, 0, 1), sit: sit ? 1 : 0, hold: !!(c.f & 4), cheer: c.f & 2 || mv === 'cheer' || c.k === 'glider' ? 1 : 0, talk: mv === 'wave' ? 1 : 0, off: p.id % 9 });
    light(p, dt, pos, COLORS[c.c]);
    // your own one is parked in the same spot? Only show theirs
    const r = p.ghost && X.rides.R[c.k === 'sub' ? 'subdeep' : c.k]; if (r && r.obj.visible && X.rides.on !== r.id && Math.hypot(r.x - c.x, r.z - c.z) < 3.4) { r.obj.visible = false; tucked.push(r.obj); }
  }
  function light(p, dt, pos, c) { p.beamT = Math.max(0, (p.beamT || 0) - dt); if (p.beamT && !p.beam) p.beam = beam(c); if (p.beam) { if (!p.beamT) { scene.remove(p.beam); p.beam.material.dispose(); p.beam = null; } else { p.beam.position.set(...pos); p.beam.material.opacity = Math.min(0.24, p.beamT * 0.2) * (0.8 + Math.sin(X.T * 4) * 0.2); } } }
  const tucked = [], placed = [];
  function label(p, pos, tall, name, phrase, pal, far) {
    v.set(pos[0], pos[1] + tall + 0.35, pos[2]); const d = v.distanceTo(X.cam.position); v.project(X.cam); const W = X.root.clientWidth, H = X.root.clientHeight; if (v.z > 1 || d > far || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.15) { if (p.tag) p.tag.style.display = 'none'; return; }
    if (!p.tag) { p.tag = document.createElement('div'); p.tag.className = 'em-tag' + (pal ? ' pal' : ''); p.tag.append(document.createElement('q'), document.createElement('b')); p.tag.lastChild.textContent = name; if (!name) p.tag.lastChild.remove(); tags.append(p.tag); }
    const t = p.tag, q = t.firstChild; t.style.display = ''; if (q.textContent !== phrase) { q.textContent = phrase; q.classList.toggle('on', !!phrase); } const x = (v.x + 1) / 2 * W, h = phrase ? 62 : 26; let y = (1 - v.y) / 2 * H; if (name) { for (const a of placed) if (Math.abs(a[0] - x) < 112 && y > a[1] - a[2] && y - h < a[1]) y = a[1] - a[2] - 2; placed.push([x, y, h]); }
    t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }

  // ---------------------------------------------------------------- hopping in with somebody
  const free = p => { const k = p.cur && K[p.cur.k]; return k && k.more.length && !p.goneAt ? k.more.length - riders(p.id).length : 0; };
  function lift() { // somebody close by with a spare seat
    if (S.with || X.busy || X.moving() || !link) return null; let best = null, bd = 9; const h = X.hero.position; for (const p of all.values()) { if (hide.includes(p.uid) || !p.cur || free(p) < 1) continue; const c = p.cur, d = Math.hypot(c.x - h.x, c.z - h.z) - (c.k === 'boat' || c.k === 'whale' ? 5 : 0); if (d < bd && Math.abs(c.y - h.y) < 6) { bd = d; best = p; } } return best;
  }
  async function hopIn(p) {
    if (!p || !p.cur || S.with || X.busy || X.moving() || free(p) < 1) return; menu(null); unfollow(); const k = K[p.cur.k], h = X.hero, a = h.position.clone(); S.with = { uid: p.uid, id: p.id, k: p.cur.k, u: 0, a, r: h.rotation.y }; sound.tone(260, 0.16, 'sine', 0.12, 520); X.rideHud('pal'); X.view.dist = k.cam[0]; X.view.pitch = k.cam[1]; X.toast(`You hop in with **${nameOf(p.uid)}**!`);
    if (!X.me.F.rodeWith) X.me.F.rodeWith = 1; X.touch();
  }
  function leave() { S.with = null; const h = X.hero; h.visible = true; h.rotation.set(0, h.rotation.y, 0); X.rideHud(null); X.view.dist = 11; X.view.pitch = 0.46; }
  function hopOff() {
    const w = S.with; if (!w || X.busy || w.u < 1) return; const h = X.hero.position, g = Math.max(0, ground(h.x, h.z)); if (h.y - g > 5.5) return X.toast('You are too **high** to hop off here.');
    const sea = !X.zone && isSea(h.x, h.z), q = X.rides.spot(h.x, h.z, 1.8, sea ? 14 : 9); if (!q) return X.toast(sea ? 'Get closer to **land** first.' : 'There is no room to hop off here.'); leave(); X.leap(q);
  }
  // the ride is over: get out where they got out
  async function rideOver(p) {
    const w = S.with, name = nameOf(w.uid), h = X.hero.position; if (X.busy) return; const c = p && p.cur, z = c ? zoneAt(c.x) : X.zone, far = c && (z !== X.zone || Math.hypot(c.x - h.x, c.z - h.z) > 20); leave();
    if (far) { if (z === 'source' && !X.pages()) return X.lost(`${name} went past the **edge of the map**! You need all 7 pages to go there. Hold on, I will take you home.`); await X.bring(c.x, c.z); X.toast(`Out you hop, with **${name}**.`); return; }
    const q = X.rides.spot(h.x, h.z, 1.6, 26); if (!q || h.y - ground(...q) > 26) return X.lost('Need a tow? Grab the rope!'); X.toast(c ? `**${name}** hopped out. Out you get!` : `**${name}** had to go. Out you hop!`); X.leap(q);
  }
  let warp = 0;
  function rideAlong(dt) {
    const w = S.with, p = all.get(w.uid), h = X.hero; if (warp) return; if (!p || p.goneAt || hide.includes(w.uid) || !p.cur) return rideOver(null); const c = p.cur, k = K[c.k]; if (!k || !k.more.length) { w.end = (w.end || 0) + dt; if (w.end > 0.25) rideOver(p); return; } w.end = 0; const l = riders(p.id), i = l.indexOf(link.uid);
    if (i >= k.more.length) { X.toast('It is **full**! Out you hop.'); return rideOver(p); }
    if (c.k !== w.k) { w.k = c.k; X.view.dist = k.cam[0]; X.view.pitch = k.cam[1]; }
    if (zoneAt(c.x) !== X.zone) { warp = 1; X.dim(1).then(() => { warp = 0; if (S.with !== w) return X.dim(0); const q = p.cur; X.setZone(zoneAt(q.x)); h.position.set(q.x, q.y, q.z); X.view.at.copy(h.position); link?.listen(cellsNear(q.x, q.z)); X.dim(0); }); return; }
    const to = seatAt(c, k.more[Math.max(0, i)]); w.u = Math.min(1, w.u + dt / 0.55); const u = w.u; if (u < 1) h.position.set(lerp(w.a.x, to[0], u), lerp(w.a.y, to[1], u) + 4 * u * (1 - u) * 1.4, lerp(w.a.z, to[2], u)); else { if (!w.in) { w.in = 1; sound.bump(); } h.position.set(...to); } h.rotation.set(0, u < 1 ? w.r + wrap(c.ry - w.r) * u : c.ry, 0); h.visible = !(k.hide && u >= 1); S.sit = u >= 1 && !k.stand;
    if (X.T - X.view.touched > 2.5) X.view.yaw += wrap(c.ry + PI - X.view.yaw) * Math.min(1, dt * 2.4); X.touch();
  }
  // before a train, rocket, balloon...: give everyone near a moment to climb in
  async function aboard(kind, o) { if (!link) return; S.board = { kind, o }; let c = 0; for (const p of all.values()) if (!hide.includes(p.uid) && !p.goneAt && near(p) < 16) c++; if (c) { X.toast('**All aboard!** Waiting for the others...', true); await X.tween(5, () => {}); } }

  // ---------------------------------------------------------------- following, phrases, the little menu
  function follow(uid) { S.follow = uid; S.ft = 0; menu(null); X.toast(`You follow **${nameOf(uid)}**. Tap anywhere to stop.`); }
  function unfollow() { S.follow = null; }
  function stepFollow(dt) { const p = all.get(S.follow); if (!p || p.goneAt || !p.cur || zoneAt(p.cur.x) !== X.zone) { X.toast('They went **somewhere else**. Look on your map.'); return unfollow(); } if (X.moving() || X.busy) return; S.ft -= dt; if (S.ft > 0) return; S.ft = 0.25; const d = near(p); X.goTo(d > 3 ? p.pos?.[0] ?? p.cur.x : null, p.pos?.[2] ?? p.cur.z); }
  function say(i) { my.emo = i; my.n = my.n % 9999 + 1; my.until = X.T + 5; if (SAY[i][2]) my.beamT = 22; sound.tone(520, 0.09, 'triangle', 0.14, 700); }
  let box = null;
  function menu(p) {
    box?.remove(); box = null; S.menu = null; if (!p) return; S.menu = p.uid; box = document.createElement('div'); box.className = 'em-pal'; const n = document.createElement('b'); n.textContent = nameOf(p.uid); box.append(n); const row = document.createElement('div'); box.append(row);
    const add = (t, f, c = '') => { const b = document.createElement('button'); b.className = 'ui-btn ' + c; b.textContent = t; b.addEventListener('click', e => { e.stopPropagation(); sound.pop(); f(); }); row.append(b); };
    if (free(p) > 0 && near(p) < 14 && !S.with && !X.moving()) add('Hop in', () => hopIn(p), 'primary'); add('Wave', () => { say(0); menu(null); }); if (!X.moving()) add('Follow', () => follow(p.uid)); add('Hide them', () => { hide = [...hide.filter(u => u !== p.uid), p.uid].slice(-80); try { localStorage.setItem(HIDE, JSON.stringify(hide)); } catch (e) { /* */ } if (S.follow === p.uid) unfollow(); strip(p); menu(null); X.toast('You will not see them any more. You can undo this in **Pause**.', true); }); add('Close', () => menu(null)); X.hud.append(box);
  }
  function hit(x, y, W, H) { let b = null, bd = 52; for (const p of all.values()) { if (!p.body || !p.body.visible || !p.pos) continue; v.set(p.pos[0], p.pos[1] + 1, p.pos[2]); if (v.distanceTo(X.cam.position) > 55) continue; v.project(X.cam); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * W - x, (1 - v.y) / 2 * H - y); if (d < bd) { bd = d; b = p; } } return b; }

  // ---------------------------------------------------------------- the two hand stones: only two people can wake them
  const pads = X.world.pads || []; let hum = 0, rest = 0;
  function stones(dt) {
    rest -= dt; if (!pads.length || X.zone || rest > 0) return; const on = (a, q) => Math.hypot(a[0] - q[0], a[1] - q[1]) < 1.35, h = X.hero.position, i = pads.findIndex(q => on([h.x, h.z], q)), o = i >= 0 && [...all.values()].find(p => p.body && p.pos && !p.cur.k && on([p.pos[0], p.pos[2]], pads[1 - i]));
    if (!o || X.busy) { hum = 0; return; } if (!hum) sound.tone(130, 2.2, 'sine', 0.2, 390); hum += dt; if (hum < 2.2) return; hum = 0; rest = 20; const x = (pads[0][0] + pads[1][0]) / 2, z = (pads[0][1] + pads[1][1]) / 2, g = ground(x, z), F = X.me.F;
    for (let n = 0; n < 9; n++) X.tween(0.3 + n * 0.45, () => {}).then(() => { sound.tone(400 + n * 70, 0.3, 'triangle', 0.16, 900); X.puff(['fire', 'snow', 'sea'][n % 3], x + Math.sin(n * 2.1) * 3, g + 6 + n % 3 * 2, z + Math.cos(n * 2.1) * 3, 5, 3, 3); }); sound.win(); X.cheer(); X.toast(F.duo ? 'The stones **sing** for you two again.' : `The stones **wake up**! You and **${nameOf(o.uid)}** did it. A warm little stone drops into your bag.`, true); F.duo = (F.duo || 0) + 1; X.refresh();
  }

  function tick(dt) {
    if (X.me.solo && link) close(); if (!link) { S.retry = (S.retry || 0) + dt; if (want && !X.me.solo && !opening && S.retry > 60 * (S.tries = S.tries || 1)) { S.retry = 0; S.tries = Math.min(10, S.tries + 1); open(); } return; }
    const T = performance.now() / 1000, list = []; for (const p of all.values()) { if ((p.goneAt && T > p.goneAt) || T - p.at > LATE / 1000) { forget(p.uid); continue; } sample(p); if (p.cur) list.push(p); }
    placed.length = 0; while (tucked.length) tucked.pop().visible = true;
    if (S.with && !X.busy) rideAlong(dt); const mineC = mineNow(); list.sort((a, b) => near(a) - near(b)); let n = 0, made = 0; const max = X.low ? 8 : 14;
    list.sort((a, b) => (b.cur.k ? 1 : 0) * 0 + (S.with?.uid === b.uid ? 1 : 0) - (S.with?.uid === a.uid ? 1 : 0));
    for (const p of list) { const ok = zoneAt(p.cur.x) === X.zone && near(p) < 95 && n < max && !hide.includes(p.uid); if (!ok) { if (p.body) strip(p); continue; } if ((!p.body || p.stale) && made++) continue; n++; show(p, dt, mineC); label(p, p.pos, p.tall, nameOf(p.uid), p.sayT > 0 ? SAY[p.phrase][0] : '', isPal(p.uid), isPal(p.uid) ? 90 : 42); }
    { const h = X.hero.position; label(my, [h.x, h.y, h.z], X.hero.userData.height || 1.9, '', my.until > X.T ? SAY[my.emo][0] : '', false, 60); light(my, dt, [h.x, h.y, h.z], COLORS[X.mine().c]); }
    if (S.follow) stepFollow(dt); if (S.menu && (!all.has(S.menu) || X.busy)) menu(null); stones(dt); S.near = n;
    // the hop in button
    const l = lift(), b = X.hud.querySelector('.em-in'); if (b) { const t = l && !box ? `Hop in with ${nameOf(l.uid)}` : ''; if (b.textContent !== t) b.textContent = t; b.classList.toggle('on', !!t); S.lift = l; }
    tell();
  }
  return {
    S, open, close, tick, say, menu, hit, hopIn, hopOff, leave, follow, unfollow, aboard, boardOn(o) { if (S.board) S.board.o = o; }, myCard, count, hash, nameOf, isPal, dots, all, seen, gone, friends, near: r => { let c = 0; for (const p of all.values()) if (!hide.includes(p.uid) && near(p) < r && zoneAt(p.cur.x) === X.zone) c++; return c; }, get on() { return S.on; }, now, get with() { return S.with; }, pose: () => (my.until > X.T ? SAY[my.emo][1] : ''), get size() { return dots.size; },
    clock: () => (link ? link.now() / 1000 : null), hidden: () => hide.length, unhide() { hide = []; try { localStorage.removeItem(HIDE); } catch (e) { /* */ } },
    // somebody sitting about here?
    at(q, r) { for (const p of all.values()) if (p.body && p.pos && !p.goneAt && (p.cur.f & 1) && Math.hypot((p.pin?.t > X.T ? p.pin.p[0] : p.cur.x) - q[0], (p.pin?.t > X.T ? p.pin.p[2] : p.cur.z) - q[2]) < r) return p; return null; }, pin(p, q) { p.pin = { p: q, t: X.T + 0.15 }; },
    // is another player's car next to you? (hot sand)
    car(x, z) { for (const p of all.values()) if (p.cur && p.cur.k === 'car' && Math.hypot(p.cur.x - x, p.cur.z - z) < 13) return true; return false; },
    dispose() { close(); tags.remove(); for (const k in geos) for (const g of [geos[k]].flat()) g.dispose(); },
  };
}
