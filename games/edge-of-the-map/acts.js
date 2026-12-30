// The Edge of the Map: things you really do. Slide, swing, spin, climb, nap, fish, bang a drum, get fired out of a cannon.
// Every action moves your explorer through the real thing. Points are measured from the middle of the thing: [across, up, along].
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, coil, put, join, clamp, lerp, smooth } from './clay.js';
import { ground, isSea, ZONES } from './land.js';
import { sheepBody } from './more.js';

const PI = Math.PI;
// what you can pull out of the water. where: bog, rock, peaks, town, or any
export const FISH = {
  mudskip: { name: 'Mud Skipper', in: 'bog', c: 0x8d7a4a, say: 'It winks at you with one eye. Then the other.' }, greenie: { name: 'Bog Guppy', in: 'bog', c: 0x58c04c, say: 'Very green. Very pleased about it.' }, wellyfish: { name: 'A Welly', in: 'bog', c: 0xffd23f, say: 'Not a fish. A **boot**. But it fits nobody.' },
  flat: { name: 'Pancake Fish', in: 'rock', c: 0xe8b06a, say: 'Flat on both sides. Do not add syrup.' }, sword: { name: 'Butter Knife Fish', in: 'rock', c: 0xa9b4c4, say: 'Like a swordfish, but **much** smaller.' }, stripe: { name: 'Pyjama Fish', in: 'rock', c: 0x2f7fe0, say: 'It is always dressed for bed.' },
  ice: { name: 'Ice Lolly Fish', in: 'peaks', c: 0x9fe0f8, say: 'It is so cold that it hums.' }, scarf: { name: 'Woolly Trout', in: 'peaks', c: 0xf0483e, say: 'It has grown its own **jumper**.' }, umbrella: { name: 'A Tiny Umbrella', in: 'peaks', c: 0xa45be0, say: 'So **that** is what the fish down there was holding.' },
  sock: { name: 'A Wet Sock', in: 'any', c: 0xfff2dc, say: 'There is always a sock.' }, gold: { name: 'The Golden Goldfish', in: 'any', c: 0xffc928, rare: 1, say: 'One in a hundred! It grants you **no** wishes, but it is nice to be asked.' }, note: { name: 'A Note', in: 'any', c: 0xfff6e0, rare: 1, say: 'It is from a fish. "Please stop."' },
};

export function makeActs(X) { // X: hero, me, T, zone, world, rides, life, view, scene, tween, say, ask, card, toast, sound, puff, shake, buttons, rest, touch, dim, arrive, look
  const { sound, world: W } = X, A = { pose: null, on: 0, size: 1 }; let cur = null, sizeT = 0, dizzy = 0;
  const at = (t, x, y, z) => { const c = Math.cos(t.ry || 0), s = Math.sin(t.ry || 0); return [t.x + x * c + z * s, t.y + y, t.z - x * s + z * c]; };
  const set = (p, ry, rx = 0, rz = 0) => { const h = X.hero; h.rotation.order = 'YXZ'; h.position.set(...p); h.rotation.set(rx, ry ?? h.rotation.y, rz); };
  const loop = f => new Promise(ok => { cur = { f, ok, t: 0 }; });
  const wait = s => X.tween(s, () => {});
  // jump from here to there
  async function hop(to, { sec, arc, ry, quiet } = {}) {
    const h = X.hero, a = h.position.clone(), r0 = h.rotation.y, x0 = h.rotation.x, z0 = h.rotation.z, d = Math.hypot(to[0] - a.x, to[2] - a.z), H = arc ?? Math.min(3, 0.7 + d * 0.16), dr = ry === undefined ? 0 : ((ry - r0 + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
    A.on++; h.visible = true; if (!quiet) sound.tone(260, 0.16, 'sine', 0.12, 520);
    await X.tween(sec ?? Math.min(1.1, 0.34 + d * 0.05), u => { h.position.set(lerp(a.x, to[0], u), lerp(a.y, to[1], u) + 4 * u * (1 - u) * H, lerp(a.z, to[2], u)); h.rotation.set(x0 * (1 - u), r0 + dr * u, z0 * (1 - u)); }); A.on--;
  }
  const stool = (t, R) => { const h = X.hero.position; return X.rides.spot(t.x, t.z, R, R + 7) || [h.x, h.z]; };
  async function off(t, R = 1.6) { A.pose = null; const p = stool(t, R); await hop([p[0], ground(...p), p[1]]); sound.bump(); X.puff('land', p[0], ground(...p) + 0.2, p[1], 4); }
  const press = (...list) => new Promise(ok => X.buttons(list, i => { X.buttons(null); ok(i); }));
  const squash = async (o, k = 0.16) => { if (!o) return; const s = o.scale.clone(); await X.tween(0.4, u => { const q = Math.sin(u * 9) * (1 - u) * k; o.scale.set(s.x * (1 + q * 0.5), s.y * (1 - q), s.z * (1 + q * 0.5)); }); o.scale.copy(s); };
  const best = (k, v) => { const b = X.me.best ||= {}, old = b[k] || 0; if (v > old) b[k] = v; X.touch(); return v > old ? old ? ' That is a new **record**!' : '' : ` Your best is **${old}**.`; };
  // through the air, a long way
  async function flyTo(x, z, { sec = 3, up = 20, splash } = {}) {
    const h = X.hero, a = h.position.clone(), wet = splash || isSea(x, z), y1 = wet && isSea(x, z) ? 0 : ground(x, z), ry = Math.atan2(x - a.x, z - a.z); A.pose = { cheer: 1 }; sound.whoosh(); X.view.yaw = ry + PI; const d0 = X.view.dist; X.view.dist = Math.max(d0, 14);
    await X.tween(sec, u => { set([lerp(a.x, x, u), lerp(a.y, y1, u) + 4 * u * (1 - u) * up, lerp(a.z, z, u)], ry, u * 1.4); }); A.pose = null; X.view.dist = d0; X.shake(0.4); set([x, y1, z], ry);
    if (wet) { sound.splash(); X.puff('sea', x, y1 + 0.3, z, 18, 6, 4); } else { sound.bump(); X.puff('land', x, y1 + 0.2, z, 10); }
    const p = X.rides.spot(x, z, 0, 34) || [2.5, 9.5]; if (Math.hypot(p[0] - x, p[1] - z) > 0.7) await hop([p[0], ground(...p), p[1]]); X.look(); return wet;
  }
  A.flyTo = flyTo;

  // ---------------------------------------------------------------- sitting and lying
  async function sit(t, seat, then, R = 1.4) { await hop(at(t, ...seat), { ry: t.ry || 0 }); A.pose = { sit: 1 }; sound.squelch(); squash(X.hero, 0.1); await then(); await off(t, R); }
  // lying along x (hammock) or along z (bed)
  async function lie(t, p, how, then, R = 1.7) { await hop(at(t, ...p)); const z = how === 'z'; A.pose = {}; set(at(t, ...p), (t.ry || 0) + (z ? 0 : PI / 2), -PI / 2); sound.squelch(); await then(); X.hero.rotation.x = 0; await off(t, R); }
  // rock about in something that isn't going anywhere
  const rock = (t, seat, words, sfx) => sit(t, seat, async () => {
    let v = 0.25, ph = 0, go = 1; const p = at(t, ...seat); X.buttons(words, i => { if (i) go = 0; else { v = Math.min(1, v + 0.35); sfx ? sfx() : sound.squelch(); } });
    await loop(dt => { ph += dt * 5; v = Math.max(0.06, v - dt * 0.25); set([p[0], p[1] + Math.abs(Math.sin(ph)) * v * 0.25, p[2]], t.ry, 0, Math.sin(ph) * v * 0.3); return !go; }); X.buttons(null);
  }, 1.9);

  async function peep(t) { // look through a telescope: three far away places
    const p = at(t, 0, 0, -1.2); await hop([p[0], ground(p[0], p[2]), p[2]], { ry: t.ry }); const sp = [['The top of the red **barn**', 40, -20], ['**Lookout Rock**, out at sea', 162, -12], ['The **Snowy Peaks**', 8, -135], ['Smoke from a hut in **Bubble Bog**', -14, 80], ['The masts of an old **wreck**', 112, -6], ['Something **gold**, far out in the desert', -298, 8]].sort(() => Math.random() - 0.5).slice(0, 3);
    X.peep({ on: 1 }); const e = X.hero.position; for (const [s, x, z] of X.zone ? [] : sp) { const y = Math.max(0, ground(x, z)) + 4, d = Math.hypot(x - e.x, z - e.z) || 1, k = Math.max(0, d - 46) / d; X.peep({ from: [e.x + (x - e.x) * k, y + 9, e.z + (z - e.z) * k], at: [x, y, z] }); await X.say(null, s + '.'); }
    if (X.zone) { X.peep({ from: [e.x, e.y + 2, e.z], at: [e.x + 30, e.y + 26, e.z - 60] }); await X.say(null, X.zone === 'moon' ? 'You can see your **whole world**. It fits inside the glass.' : 'Everything is very **big** and very **blurry**.'); } X.peep(null);
  }

  // ---------------------------------------------------------------- fishing
  let rod = null, floaty = null;
  async function fish(t, where) {
    const h = X.hero, w = t.water || at(t, 2.1, 0.3, 0), side = at(t, 0, 0, 1.5); await hop([side[0], ground(side[0], side[2]), side[2]], { ry: Math.atan2(w[0] - side[0], w[2] - side[2]) });
    if (!floaty) { floaty = new THREE.Mesh(join(ball(0.16, 0.16, 0.16, 0xf0483e, { seg: 9 }), put(ball(0.13, 0.13, 0.13, 0xfff6e0, { seg: 9 }), 0, 0.12, 0)), W.mat); rod = new THREE.Mesh(coil([[0, 0, 0], [0, 1.2, 0.8], [0, 1.9, 1.9]], 0.05, 0x8a5a3c, { r1: 0.02, seg: 5 }), W.mat); }
    X.scene.add(floaty); rod.position.set(0.5, 0.7, 0.3); h.add(rod); floaty.visible = true; const y0 = Math.max(0, w[1]) + 0.05, got = X.me.fish ||= [];
    for (let go = true; go;) {
      sound.whoosh(); const from = [h.position.x, h.position.y + 2, h.position.z]; await X.tween(0.6, u => floaty.position.set(lerp(from[0], w[0], u), lerp(from[1], y0, u) + 4 * u * (1 - u) * 1.4, lerp(from[2], w[2], u))); sound.tok(); X.puff('sea', w[0], y0, w[2], 3, 1.4, 0.5);
      const when = 1.6 + Math.random() * 3.2; let hit = null, bell = 0; X.buttons(['Pull!', 'Stop fishing'], i => { hit = i ? 'stop' : bell ? 'yes' : 'early'; });
      await loop((dt, s) => { if (s > when && !bell) { bell = 1; sound.tone(880, 0.1, 'square', 0.12); sound.tone(1175, 0.16, 'square', 0.12); X.toast('**Something is pulling!**'); } floaty.position.y = y0 + (bell ? -0.18 + Math.sin(s * 30) * 0.1 : Math.sin(s * 3) * 0.05); if (bell && Math.random() < dt * 14) X.puff('sea', w[0], y0, w[2], 1, 1.4, 0.5); if (s > when + 3.2) hit ||= 'late'; return hit; });
      X.buttons(null); if (hit === 'stop') break; if (hit === 'early') { await X.say(null, ['Too soon! The fish **giggles**.', 'Nothing yet. Wait for the **float** to go under.'][Math.floor(Math.random() * 2)]); continue; } if (hit === 'late') { await X.say(null, 'It got away. It waved.'); continue; }
      const pick = Object.keys(FISH).filter(k => (FISH[k].in === where || FISH[k].in === 'any') && (!FISH[k].rare || Math.random() < 0.22)), fresh = pick.filter(k => !got.includes(k)), k = (fresh.length && Math.random() < 0.75 ? fresh : pick)[Math.floor(Math.random() * (fresh.length || pick.length))] || pick[0], f = FISH[k], isNew = !got.includes(k); if (isNew) got.push(k); X.touch();
      floaty.visible = false; const m = new THREE.Mesh(fishGeo(k), W.mat); X.scene.add(m); A.pose = { cheer: 1 }; sound.splash(); X.puff('sea', w[0], y0, w[2], 8, 4, 1.4); await X.tween(0.8, u => { m.position.set(lerp(w[0], h.position.x, u), lerp(y0, h.position.y + 2.6, u) + 4 * u * (1 - u) * 1.6, lerp(w[2], h.position.z, u)); m.rotation.y = u * 9; }); if (isNew) sound.win(); else sound.pop();
      await X.say(null, `You caught **${f.name.replace(/^(A|The) /, m0 => m0.toLowerCase())}**!${isNew ? ` That is ${got.length} of ${Object.keys(FISH).length} catches.` : ' Another one!'}`, f.say); A.pose = null; sound.splash(); X.scene.remove(m); m.geometry.dispose(); floaty.visible = true; go = (await X.ask(null, 'You pop it back in the water. Have another go?', ['Yes!', 'Not now'])) === 0;
    }
    h.remove(rod); X.scene.remove(floaty);
  }

  // ---------------------------------------------------------------- music
  const NOTES = { drum: [['Boom', () => { sound.tone(95, 0.4, 'sine', 0.5, 45); sound.noise(0.1, 300, 0.2); }], ['Tap', () => sound.tone(220, 0.12, 'triangle', 0.3, 120)], ['Rattle', () => { for (let i = 0; i < 6; i++) setTimeout(() => sound.noise(0.05, 1800, 0.16), i * 55); }]],
    chimes: [523, 587, 659, 784, 880].map((f, i) => [['Red', 'Orange', 'Yellow', 'Green', 'Blue'][i], () => { sound.tone(f, 1.2, 'triangle', 0.22); sound.tone(f * 2.01, 0.8, 'sine', 0.07); }]) };
  async function music(t, k) {
    const p = at(t, 0, 0, -1.2), q = X.rides.spot(p[0], p[2], 0, 3) || [X.hero.position.x, X.hero.position.z]; await hop([q[0], ground(...q), q[1]], { ry: Math.atan2(t.x - q[0], t.z - q[1]) }); let n = 0, go = 1, bump = 0; const N = NOTES[k], y = X.hero.position.y, who = Object.entries(W.people).filter(([, g]) => g.visible && Math.hypot(g.position.x + (g.userData.ox || 0) - t.x, g.position.z - t.z) < 16);
    X.buttons([...N.map(v => v[0]), 'Stop'], i => { if (i === N.length) { go = 0; return; } N[i][1](); n++; bump = 0.25; if (n > 3) for (const [, g] of who) g.userData.wave = X.T + 1.4; }, k);
    await loop(dt => { bump = Math.max(0, bump - dt); A.pose = { cheer: bump > 0.08 ? 1 : 0 }; X.hero.position.y = y + Math.sin(bump / 0.25 * PI) * 0.3; return !go; }); X.buttons(null); A.pose = null; X.hero.position.y = y; if (n > 7) { sound.cheer?.(); X.toast(who.length ? '**Everybody** is clapping!' : 'A bird claps. Well done, bird.'); }
  }

  // ---------------------------------------------------------------- one for each thing
  const DO = {
    async slide(t) {
      await hop(at(t, 0, 0, -2.75), { ry: t.ry }); A.on++; for (let i = 0; i < 5; i++) { const a = at(t, 0, i * 0.5, -2.7 + i * 0.17), b = at(t, 0, i * 0.5 + 0.5, -2.53 + i * 0.17); sound.tone(200 + i * 40, 0.05, 'sine', 0.08); await X.tween(0.2, u => set([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], t.ry, 0, Math.sin(u * PI) * (i % 2 ? 0.12 : -0.12))); }
      set(at(t, 0, 2.55, -1.6), t.ry); A.pose = { sit: 1 }; await wait(0.35); sound.whoosh(); A.pose = { sit: 1, cheer: 1 }; const P = [[2.55, -1.6], [1.8, -0.6], [0.7, 0.8], [0.42, 1.9]]; await X.tween(0.95, u => { const e = u * u * 2.99, i = Math.min(2, Math.floor(e)), f = e - i; set(at(t, 0, lerp(P[i][0], P[i + 1][0], f), lerp(P[i][1], P[i + 1][1], f)), t.ry, i < 2 ? 0.35 : 0.1); });
      const p = at(t, 0, 0, 3.6); await hop([p[0], ground(p[0], p[2]), p[2]], { sec: 0.35, arc: 0.4, quiet: 1 }); A.on--; await off(t, 3.4); X.cheer();
    },
    async helter(t) { // up the inside, and round and round the outside
      const n = X.F.helter = (X.F.helter || 0) + 1; await hop(at(t, 0, 0.1, 2.4), { ry: (t.ry || 0) + PI }); A.on++; X.view.dist = 17; await X.tween(0.3, u => set(at(t, 0, 0.1, 2.4 - u * 1.4), (t.ry || 0) + PI)); X.hero.visible = false; for (let i = 0; i < 7; i++) { sound.tone(180 + i * 45, 0.06, 'sine', 0.1); await wait(0.13); } X.hero.visible = true;
      const run = u => { const a = u * HELTER.turns * 2 * PI; return [at(t, Math.sin(a) * HELTER.R, HELTER.y0 + (HELTER.y1 - HELTER.y0) * u + 0.3, Math.cos(a) * HELTER.R), (t.ry || 0) + a + PI / 2]; };
      { const [p, r] = run(0); await hop(p, { ry: r, sec: 0.4 }); } A.pose = { sit: 1, cheer: 1 }; sound.whoosh(); let s = 0, v = 0.12; await loop(dt => { v = Math.min(0.5, v + dt * 0.22); s = Math.min(1, s + v * dt); const [p, r] = run(s); set(p, r, 0, 0.18); if (Math.random() < dt * 8) sound.noise(0.08, 900, 0.05); return s >= 1; });
      const a = HELTER.turns * 2 * PI, p = at(t, Math.sin(a) * HELTER.R + Math.cos(a) * 3, 0, Math.cos(a) * HELTER.R - Math.sin(a) * 3), q = X.rides.spot(p[0], p[2], 0, 6) || stool(t, 3.4); A.pose = { cheer: 1 }; await hop([q[0], ground(...q), q[1]], { sec: 0.5, arc: 0.7, quiet: 1 }); A.on--; A.pose = null; sound.bump(); X.shake(0.25); X.puff('land', q[0], ground(...q) + 0.2, q[1], 8); X.view.dist = 11; if (n > 1) X.toast(`That is **${n}** times down the helter-skelter.`); else X.toast('**Wheeeee!** Round and round and... **bump**.');
    },
    async swing(t) {
      const L = 1.92, q = t.parts?.[0]; await hop(at(t, 0, 0.55, 0), { ry: t.ry }); A.pose = { sit: 1 }; let amp = 0.28, ph = 0, jump = 0, a = 0; X.buttons(['Higher!', 'Jump off!'], i => { if (i) jump = 1; else { amp = Math.min(1.2, amp + 0.19); sound.whoosh(); } });
      await loop(dt => { ph += dt * 2.35; amp = Math.max(0.2, amp - dt * 0.03); a = Math.sin(ph) * amp; if (q) q.rotation.x = -a; const p = at(t, 0, 2.55 - L * Math.cos(a) - 0.1, L * Math.sin(a)); A.pose = { sit: 1, cheer: amp > 0.9 && Math.cos(ph) > 0 ? 0.6 : 0 }; set(p, t.ry, -a); return jump && Math.cos(ph) > 0.4 && a > amp * 0.55; });
      X.buttons(null); const far = 2 + amp * 7, to = at(t, 0, 0, far), p = X.rides.spot(to[0], to[2], 0, 6) || stool(t, 2), d = Math.max(1, Math.round(Math.hypot(p[0] - t.x, p[1] - t.z))); A.pose = { cheer: 1 }; hop([p[0], ground(...p), p[1]], { sec: 0.5 + amp * 0.5, arc: 0.6 + amp * 2 }).then(() => {}); await X.tween(0.5 + amp * 0.5, u => { if (q) q.rotation.x = -a * Math.cos(u * 9) * (1 - u * 0.7); }); if (q) q.rotation.x = 0; A.pose = null; sound.bump(); X.puff('land', p[0], ground(...p) + 0.2, p[1], 6); X.toast(`You jumped **${d}** steps!${best('swing', d)}`);
    },
    async seesaw(t) {
      const q = t.parts?.[0], tilt = v => { if (q) q.rotation.z = v; }, end = v => at(t, Math.cos(v) * 1.35, 0.72 + Math.sin(v) * 1.35, 0), pl = X.pals, there = s => pl && pl.at(at(t, s * 1.35, 0.7, 0), 1.1);
      // two people: up and down together (the same clock keeps both of you in time)
      const both = async side => { const spot = (s, v) => at(t, Math.cos(v) * 1.35 * s, 0.72 + Math.sin(v) * 1.35 * s, 0); let out = 0, was = 0; X.buttons(['Wheeee!', 'Hop off'], i => { if (i) out = 1; else { sound.whoosh(); A.pose = { cheer: 1 }; X.tween(0.8, () => {}).then(() => { if (!out && A.pose) A.pose = { sit: 1 }; }); } }); X.toast('You go **up**. They go **down**!');
        await loop(() => { const v = Math.sin(pl.now() / 1000 * 2.4) * 0.26, o = there(-side), dn = Math.sign(v); tilt(v); set(spot(side, v), (t.ry || 0) - PI / 2 * side); if (o) pl.pin(o, spot(-side, v)); if (dn !== was) { was = dn; sound.tone(dn > 0 ? 300 : 380, 0.12, 'sine', 0.1, 340); } return out || !o; }); X.buttons(null); tilt(0); if (!out) X.toast('They hopped off. **Bump!**'); await off(t, 2.4); };
      if (there(1)) { await hop(at(t, -1.35, 0.72, 0), { ry: (t.ry || 0) + PI / 2 }); A.pose = { sit: 1 }; return both(-1); }
      await hop(end(0.17), { ry: (t.ry || 0) - PI / 2 }); A.pose = { sit: 1 }; sound.squelch(); await X.tween(0.3, u => { const v = lerp(0.17, -0.17, u); tilt(v); set(end(v), (t.ry || 0) - PI / 2); }); sound.bump(); await X.say(null, 'You sit on one end. Nothing happens.'); if (there(-1)) return both(1);
      if (pl && pl.on && pl.near(60)) { const i = await X.ask(null, 'It needs somebody on the **other** end.', ['Wait for somebody', 'Just sit here']); if (i === 0) { let out = 0; X.buttons(['Stop waiting'], () => { out = 1; }); await loop(() => out || there(-1)); X.buttons(null); if (there(-1)) return both(1); } }
      const s = new THREE.Mesh(sheepBody(), W.mat); s.castShadow = true; X.scene.add(s); const o = at(t, -1.35, 0.9, 0); s.rotation.y = (t.ry || 0) + PI / 2; await X.tween(0.75, u => s.position.set(o[0], lerp(o[1] + 16, o[1] + 0.2, u * u), o[2])); sound.bump(); X.shake(0.4); sound.tone(300, 0.5, 'sawtooth', 0.12, 220); tilt(0.17); s.position.y -= 0.45; A.pose = { cheer: 1 };
      const h = X.hero, y = h.position.y; await X.tween(1.7, u => { h.position.y = y + 4 * u * (1 - u) * 8; h.rotation.y += 0.12; }); await off(t, 2.4); X.toast('A **sheep**! Nobody knows where it came from.'); X.tween(2.4, u => { const e = at(t, -1.35 - u * 6, 0, 0); s.position.set(e[0], ground(e[0], e[2]) + Math.abs(Math.sin(u * 20)) * 0.4, e[2]); s.rotation.y = (t.ry || 0) - PI / 2; s.scale.setScalar(u > 0.85 ? Math.max(0.01, (1 - u) / 0.15) : 1); }).then(() => { X.scene.remove(s); s.geometry.dispose(); });
    },
    async merry(t) {
      const q = t.parts?.[0]; let v = 0.6, a = Math.atan2(X.hero.position.x - t.x, X.hero.position.z - t.z), go = 1; const R = 1.15; await hop([t.x + Math.sin(a) * R, t.y + 0.5, t.z + Math.cos(a) * R], { ry: a + PI }); A.pose = { sit: 1 }; X.buttons(['Faster!', 'Hop off'], i => { if (i) go = 0; else { v += 1.1; sound.whoosh(); } });
      await loop(dt => { v = Math.max(0.4, v - dt * 0.25); a += v * dt; if (q) q.rotation.y += v * dt; A.pose = { sit: 1, cheer: v > 4 ? 1 : 0 }; set([t.x + Math.sin(a) * R, t.y + 0.5, t.z + Math.cos(a) * R], a + PI, clamp(v * 0.05, 0, 0.5)); return !go || v > 7.6; }); X.buttons(null); const fast = v; X.tween(3, u => { if (q) q.rotation.y += fast * (1 - u) / 60; });
      if (fast > 7.6) { A.pose = { cheer: 1 }; const x = t.x + Math.sin(a) * 9, z = t.z + Math.cos(a) * 9, p = X.rides.spot(x, z, 0, 7) || stool(t, 2.6); await hop([p[0], ground(...p), p[1]], { sec: 1, arc: 3.4 }); sound.bump(); X.puff('land', p[0], ground(...p) + 0.2, p[1], 9); X.toast('**Too fast!** Off you go!'); } else await off(t, 2.5);
      A.pose = null; dizzy = Math.min(5, fast * 0.8);
    },
    async hammock(t) {
      const q = t.parts?.[0]; await hop(at(t, 0.85, 0.95, 0)); A.pose = {}; let v = 0.12, ph = 0, out = 0; X.buttons(['Swing', 'Have a nap', 'Get up'], i => { if (!i) { v += 0.24; sound.squelch(); } else out = i; });
      const place = a => { if (q) q.rotation.x = a; const s = Math.sin(a), c = Math.cos(a), p = at(t, 0.85, 1.9 - 0.98 * c, -0.98 * s); set(p, (t.ry || 0) + PI / 2, -PI / 2); }; await loop(dt => { ph += dt * 2.6; v = Math.max(0.08, v - dt * 0.03); place(Math.sin(ph) * v); return out || v > 1; }); X.buttons(null);
      if (v > 1) { sound.whoosh(); const p = at(t, 0, 0, 1.7); A.pose = { cheer: 1 }; await X.tween(0.5, u => set([lerp(X.hero.position.x, p[0], u), lerp(X.hero.position.y, ground(p[0], p[2]) + 0.4, u), lerp(X.hero.position.z, p[2], u)], (t.ry || 0) + PI / 2, -PI / 2 - u * PI)); sound.bump(); X.shake(0.3); X.toast('**Flump.** You fell out.'); dizzy = 1.5; } else if (out === 1) await X.rest(); if (q) q.rotation.x = 0; X.hero.rotation.x = 0; await off(t, 1.8);
    },
    bed: t => lie(t, [0, 0.8, 0.9], 'z', async () => { await X.say(null, ...(t.lines || ['A nice soft bed.'])); await X.rest(); }),
    lounger: t => lie(t, [0, 0.6, 0.8], 'z', X.rest), deckchair: t => sit(t, [0, 0.42, 0.05], X.rest), bench: t => sit(t, [0, 0.42, 0.06], X.rest), stump: t => sit(t, [0, 0.52, 0], X.rest),
    async sofa(t) { await sit(t, [0, 0.5, 0], async () => { const p = at(t, 0, 0.5, 0); await X.say(null, 'You sink in.'); await X.tween(1.6, u => set([p[0], p[1] - u * 0.75, p[2]], t.ry)); await X.say(null, 'And in. And **in**.'); }, 2); X.toast('It takes a while to climb out.'); },
    async campfire(t) {
      const a = Math.atan2(X.hero.position.x - t.x, X.hero.position.z - t.z), p = [t.x + Math.sin(a) * 1.9, 0, t.z + Math.cos(a) * 1.9]; p[1] = ground(p[0], p[2]) - 0.12; await hop(p, { ry: a + PI }); A.pose = { sit: 1 }; const i = await X.ask(null, 'You sit down by the fire. It crackles.', ['Toast a marshmallow', 'Just sit here', 'Get up']); if (i === 1) await X.rest(); if (i === 0) await toast(t, a);
      A.pose = null; X.hero.position.y = ground(p[0], p[2]);
    },
    async cannon(t) {
      const seat = at(t, 0, 2, 1.1), far = X.world.pondAt, C = t.x > 60 ? [['Kettle Town', far[0], far[1], 1], ['Bubble Bog', -3, 118, 1], ['Straight up']] : [['Wreck Coast', 99, 46], ['Deep Wood', -92, 22], ['Straight up']];
      const i = await X.ask(null, 'A sign says "**One** person only. Wear a **smile**." Where to?', [...C.map(c => c[0]), 'No, thank you!']); if (i === C.length) return; await hop(seat, { arc: 1.6 }); await X.tween(0.4, u => { X.hero.position.y = seat[1] - u * 1.5; X.hero.scale.setScalar(1 - u * 0.6); }); X.hero.visible = false; X.hero.scale.setScalar(1);
      for (const n of ['3', '2', '1']) { X.toast(`**${n}**`); sound.tok(); await wait(0.6); } X.toast('**BOOM!**'); X.hero.visible = true; X.shake(1); sound.tone(80, 0.5, 'sawtooth', 0.4, 30); sound.noise(0.7, 500, 0.6); const m = at(t, 0, 2.8, 2); X.puff('snow', ...m, 14, 4, 2.4); X.hero.position.set(...m);
      const [, x, z, wet] = C[i], c = X.me.best ||= {}; c.cannon = (c.cannon || 0) + 1; if (x === undefined) { const p = at(t, 0, 0, 5), q = X.rides.spot(p[0], p[2], 0, 8) || stool(t, 3); await flyTo(q[0], q[1], { sec: 4.2, up: 46 }); X.toast('What goes up... **ouch**.'); } else { const d = Math.hypot(x - t.x, z - t.z); await flyTo(x, z, { sec: 1.8 + d / 42, up: 14 + d * 0.22, splash: wet }); X.toast(wet ? '**SPLASH!** A perfect landing. The ducks give you ten out of ten.' : '**Flump!** You leave an explorer-shaped dent.'); }
    },
    async kite(t) {
      const p = at(t, 0, 0, 0.9); await hop([p[0], ground(p[0], p[2]), p[2]]); A.pose = { hold: 1, cheer: 1 }; await X.say(null, 'You grab the string. The wind **grabs** you back!'); const y = X.hero.position.y; sound.whoosh();
      await X.tween(6, u => { const a = u * 6.28, k = smooth(0, 0.25, u) * smooth(1, 0.75, u); set([p[0] + Math.sin(a) * 5 * k, y + k * 6, p[2] + (1 - Math.cos(a)) * 3 * k], a + PI / 2, 0, Math.sin(u * 30) * 0.12 * k); }); A.pose = null; sound.bump(); await off(t, 1.2); X.toast('Down again. The kite looks pleased with itself.');
    },
    rowboat: t => rock(t, [0, 0.72, -0.3], ['Rock it', 'Climb out']).then(() => t.lines && X.say(null, ...t.lines)), canoe: t => rock(t, [0, 0.6, 0], ['Paddle', 'Climb out'], () => { sound.splash(); }).then(() => X.toast('You paddle very hard. The grass does not **move**.')),
    oldcart: t => rock(t, [0, 0.7, 0], ['Rock it', 'Climb out'], () => sound.tone(120, 0.05, 'square', 0.06, 80)).then(() => t.lines && X.say(null, ...t.lines)), buggy: t => rock(t, [0.35, 0.8, -0.2], ['Press the button', 'Climb out'], () => { sound.tone(440, 0.12, 'square', 0.08); sound.tone(180, 0.3, 'sawtooth', 0.05, 60); }).then(() => X.say(null, ...t.lines)),
    async chest(t) { const q = t.parts?.[0]; await X.tween(0.5, u => { if (q) q.rotation.x = -u * 1.5; }); sound.tone(160, 0.4, 'sawtooth', 0.05, 90); X.puff('sea', t.x, t.y + 1, t.z, 16, 6, 2); await X.say(null, ...t.lines); await X.tween(0.25, u => { if (q) q.rotation.x = -(1 - u) * 1.5; }); sound.bump(); },
    async orrery(t) { const q = t.parts?.[0]; sound.whoosh(); X.tween(9, u => { if (q) q.rotation.y += (1 - u) * (1 - u) * 0.16; }); await wait(1.4); await X.say(null, ...t.lines); },
    smallscope: peep, drum: t => music(t, 'drum'), chimes: t => music(t, 'chimes'),
    fishing: t => fish(t, t.z > 60 ? 'bog' : 'rock'), icehole: t => { t.water ||= at(t, 0.5, 0.25, 0.2); return fish(t, 'peaks'); },
    async cauldron(t) {
      sound.tone(200, 0.4, 'sine', 0.1, 90); await X.say(null, 'It smells of socks and **mint**. Something in it winks at you.'); const i = await X.ask(null, 'Have a tiny sip?', ['Yes. I am very brave', 'No. I am very clever']); if (i) return X.say(null, 'The pot looks a bit **sad**.'); sound.squelch(); X.puff('land', X.hero.position.x, X.hero.position.y + 1.4, X.hero.position.z, 10, 3, 2);
      const k = A.sip = ((A.sip ?? -1) + 1) % 3; A.size = [2.1, 0.42, 1][k]; if (k === 2) { A.boing = 40; await X.say(null, 'Hic! Your feet feel very **bouncy**.'); } else { sizeT = 45; await X.say(null, k ? 'Oh! Everything got very **big**. Or did you get very **small**?' : 'Your boots go tight. You are **enormous**!'); }
    },
    async snowball(t) {
      const T0 = [...W.things.filter(q => /uppy|icebear/.test(q.id)), ...Object.entries(W.people).filter(([, g]) => g.visible).map(([id, g]) => ({ x: g.position.x + (g.userData.ox || 0), z: g.position.z, g }))].filter(q => Math.hypot(q.x - t.x, q.z - t.z) < 26); let go = 1, n = 0; const h = X.hero;
      while (go) { const i = await press('Throw!', 'Stop'); if (i) break; const e = T0[Math.floor(Math.random() * T0.length)] || { x: t.x + Math.random() * 16 - 8, z: t.z + Math.random() * 16 - 8 }, m = new THREE.Mesh(ball(0.24, 0.24, 0.24, 0xffffff, { seg: 9 }), W.mat); X.scene.add(m); h.rotation.y = Math.atan2(e.x - h.position.x, e.z - h.position.z); A.pose = { cheer: 1 }; sound.whoosh(); const a = h.position, y = ground(e.x, e.z) + 1.3, d = Math.hypot(e.x - a.x, e.z - a.z); await X.tween(0.3 + d * 0.03, u => m.position.set(lerp(a.x, e.x, u), lerp(a.y + 1.6, y, u) + 4 * u * (1 - u) * d * 0.12, lerp(a.z, e.z, u))); A.pose = null; X.scene.remove(m); sound.squelch(); X.puff('snow', e.x, y, e.z, 9, 2.4, 1.6); if (e.g) e.g.userData.wave = X.T + 1.5; n++; X.toast(e.g ? ['**Splat!** They wave back.', '**Splat!** Right on the hat.', '**Splat!** Good shot!'][n % 3] : '**Splat!**'); }
    },
    async angel(t) { // lie down in the snow and wave
      const p = [t.x, t.y + 0.15, t.z]; await hop(p); A.on++; X.view.pitch = 1; for (let i = 0; i < 1; i++) await X.tween(2.6, u => { A.pose = { cheer: 0.5 + Math.sin(u * 25) * 0.5 }; set(p, t.ry, -PI / 2); }); X.puff('snow', ...p, 10, 2, 2.4); X.hero.rotation.x = 0; X.view.pitch = 0.46; A.on--; A.pose = null; await off(t, 1.7); X.toast('A perfect snow **angel**. With boots.');
    },
    async hand(t) { const p = at(t, 0, 0, 1.3); await hop([p[0], ground(p[0], p[2]), p[2]], { ry: (t.ry || 0) + PI }); A.pose = { cheer: 1 }; const y = X.hero.position.y; await X.tween(0.5, u => { X.hero.position.y = y + 4 * u * (1 - u) * 2; if (u > 0.45 && !t.hit) { t.hit = 1; sound.tone(900, 0.08, 'square', 0.2); sound.noise(0.12, 2500, 0.3); X.puff('land', t.x, t.y + 2.4, t.z, 10); X.shake(0.3); } }); t.hit = 0; A.pose = null; await X.say(null, '**SMACK!** A perfect high five.', 'The hand has waited a **thousand years** for that.'); },
    async munch(t) { A.pose = { cheer: 0.3 }; for (let i = 0; i < 3; i++) { sound.noise(0.1, 1400, 0.2); squash(X.hero, 0.08); await wait(0.28); } A.pose = null; await X.say(null, ...t.lines); },
    async tower(t) { // the treehouse and the lighthouse: up you go
      const [foot, top, look] = t.climb; await hop(at(t, ...foot), { ry: (t.ry || 0) + PI }); A.on++;
      if (t.inside) { X.hero.visible = false; for (let i = 0; i < 8; i++) { sound.tone(160 + i * 40, 0.06, 'sine', 0.1); await wait(0.14); } set(at(t, ...top), t.ry || 0); X.hero.visible = true; } else { const a = at(t, ...foot), b = at(t, ...top); let k = 0; await X.tween(2.2, u => { set([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], (t.ry || 0) + PI, 0, Math.sin(u * 28) * 0.09); if (u * 9 > k) { k++; sound.tone(170 + k * 30, 0.05, 'sine', 0.09); } }); }
      await hop(at(t, ...look), { ry: t.ry || 0 }); A.on--; const d0 = X.view.dist; X.view.dist = 20; X.view.pitch = 0.3; A.on++; A.pose = { cheer: 0 }; X.toast(t.say); const i = await press(t.jump, 'Climb down'); A.on--; X.view.dist = d0; X.view.pitch = 0.46;
      if (i) { A.on++; if (t.inside) { X.hero.visible = false; await wait(0.8); X.hero.visible = true; set(at(t, ...foot), t.ry || 0); } else { const a = at(t, ...top), b = at(t, ...foot); await X.tween(1.1, u => set([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], (t.ry || 0) + PI)); } A.on--; await off(t, 3); } else { const [x, z, up, sec] = t.leap; const wet = await flyTo(x, z, { up, sec }); X.toast(wet ? '**SPLASH!** Your socks will never be dry again.' : '**Flump!** What a jump!'); }
    },
  };
  // a marshmallow on a stick: eat it at the right moment
  async function toast(t, a) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.1, 4, 10), mat), s = new THREE.Mesh(coil([[Math.sin(a) * 1.5, 0.75, Math.cos(a) * 1.5], [Math.sin(a) * 0.2, 1.05, Math.cos(a) * 0.2]], 0.03, 0x8a5a3c, { seg: 5 }), W.mat); m.position.set(t.x + Math.sin(a) * 0.2, t.y + 1.1, t.z + Math.cos(a) * 0.2); s.position.set(t.x, t.y, t.z); X.scene.add(m, s);
    const C = [[0, 0xffffff], [2.6, 0xffe0a0], [4.6, 0xe0963c], [6.6, 0x8a4f2c], [8.4, 0x2a2024]].map(([k, c]) => [k, new THREE.Color(c)]); let eat = 0, time = 0; X.buttons(['Eat it!'], () => { eat = 1; }); X.toast('Watch the **colour**. Eat it when it is **golden**.');
    await loop((dt, k) => { time = k; let i = 0; while (i < 3 && k > C[i + 1][0]) i++; mat.color.lerpColors(C[i][1], C[i + 1][1], clamp((k - C[i][0]) / (C[i + 1][0] - C[i][0]), 0, 1)); m.rotation.y = k * 2; if (k > 8.4 && Math.random() < dt * 10) X.puff('fire', m.position.x, m.position.y, m.position.z, 1, 2, 0.3); return eat || k > 12; }); X.buttons(null); X.scene.remove(m, s); mat.dispose(); m.geometry.dispose(); s.geometry.dispose(); sound.squelch();
    await X.say(null, time < 2.4 ? 'Cold and squashy. It is not a **toasted** marshmallow. It is just a marshmallow.' : time < 4 ? 'Warm and soft. A **little** bit longer next time?' : time < 5.8 ? '**Golden**, gooey, perfect! The best marshmallow ever made.' : time < 8 ? 'Crunchy outside. Hot inside. Not **bad**.' : 'It is on **fire**. You eat it anyway. It tastes of bonfire.'); if (time >= 4 && time < 5.8) { sound.win(); X.cheer(); }
  }

  A.can = k => !!DO[k];
  A.hop = hop; A.squash = squash; A.at = at;
  A.run = async t => { A.on++; try { await DO[t.act](t); } finally { A.on = 0; A.pose = null; cur = null; X.buttons(null); X.peep(null); const h = X.hero; if (h) { h.visible = true; h.rotation.set(0, h.rotation.y, 0); if (A.size === 1) h.scale.setScalar(1); } } };
  A.reset = () => { A.on = 0; A.pose = null; cur = null; sizeT = dizzy = 0; A.boing = 0; A.size = 1; };
  A.step = dt => {
    if (cur) { cur.t += dt; const c = cur; if (c.f(dt, c.t)) { if (cur === c) cur = null; c.ok(); } }
    const h = X.hero; if (!h) return; if (sizeT > 0) { sizeT -= dt; if (sizeT <= 0) { A.size = 1; X.toast('**Pop!** Back to your own size.'); sound.pop(); } } if (!X.busy && !A.on && Math.abs(h.scale.x - A.size) > 0.004) h.scale.setScalar(lerp(h.scale.x, A.size, Math.min(1, dt * 4)));
    if (A.boing > 0) A.boing -= dt; if (dizzy > 0 && !A.on) { dizzy -= dt; h.rotation.z = Math.sin(X.T * 7) * 0.22 * Math.min(1, dizzy); if (dizzy <= 0) h.rotation.z = 0; }
  };
  return A;
}
export const HELTER = { R: 1.95, y0: 6, y1: 0.35, turns: 2.6 };
export function fishGeo(k) {
  const f = FISH[k], c = f.c; if (k === 'wellyfish') return join(put(ball(0.2, 0.42, 0.2, c, { seg: 10 }), 0, 0.3, 0), put(ball(0.2, 0.15, 0.34, c, { seg: 10 }), 0, 0, 0.14)); if (k === 'sock') return join(put(ball(0.16, 0.4, 0.14, c, { seg: 10 }), 0, 0.3, 0), put(ball(0.16, 0.14, 0.32, 0xf0483e, { seg: 10 }), 0, 0, 0.14)); if (k === 'umbrella') return join(put(ball(0.45, 0.22, 0.45, c, { seg: 12 }), 0, 0.5, 0), coil([[0, 0.5, 0], [0, -0.2, 0], [0.1, -0.3, 0]], 0.035, 0x8a5a3c, { seg: 5 })); if (k === 'note') return join(ball(0.32, 0.42, 0.05, c, { seg: 10 }), [0.12, 0, -0.12].map(y => coil([[-0.16, y, 0.06], [0.16, y, 0.06]], 0.02, 0x37324a, { seg: 4 })));
  const L = k === 'sword' ? 0.62 : 0.46, h = k === 'flat' ? 0.12 : k === 'sword' ? 0.14 : 0.27;
  return join(ball(0.16, h, L, c, { seg: 14, paint: (x, y, z) => (['stripe', 'scarf'].includes(k) && Math.floor((z + 2) * 7) % 2 ? 0xfff6e0 : c) }), put(ball(0.06, h * 0.9, 0.18, c, { seg: 8 }), 0, 0, -L - 0.08), [-1, 1].map(s => [put(ball(0.05, 0.08, 0.08, 0xfff6e0, { seg: 8 }), s * 0.13, h * 0.35, L * 0.6), put(ball(0.03, 0.04, 0.04, 0x222230, { seg: 6 }), s * 0.17, h * 0.35, L * 0.64)]), k === 'sword' ? put(ball(0.03, 0.05, 0.3, c, { seg: 6 }), 0, 0, L + 0.2) : []);
}
