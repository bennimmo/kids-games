// The Edge of the Map: a clay world to explore.
//
// Make an explorer, walk about, read, remember, and find what each ride needs.
// Files: clay.js (the clay look + shapes), explorer.js + draw.js + sketch.js (clay people, and drawing your own),
// land.js (the shape of the land), world.js (places outdoors), zones.js (the mine, sky, sea, moon and Source), more.js (models),
// rides.js (everything you drive or ride), story.js + tale.js (every word, people, scripts), save.js (saved explorers),
// game.js (this: screens, walking, ballooning).
import * as THREE from '../../js/vendor/three.module.min.js';
import { icon } from '../../js/engine/icons.js';
import { sound } from '../../js/engine/sound.js';
import { clayMaterial, box, ball, put, join, clamp, lerp, smooth } from './clay.js';
import { PARTS, TOGGLES, COLORS, BLUE, swatch, randomLook, cleanLook, buildPerson, posePerson, disposePerson, boil } from './explorer.js';
import { buildWorld, TREASURES, treasureModel } from './world.js';
import { ground, slope, canStand, isSea, hotSand, zoneAt, ZONES, BOUNDS, BARN, PEAKS, ROCK } from './land.js';
import { buildZone, TRACK } from './zones.js';
import { makeRides, PUMPS } from './rides.js';
import { PEOPLE, PLACES, SCRIPTS } from './story.js';
import { PAGES, SYMBOLS, RIDES, NEAR, pageCount, feathers } from './tale.js';
import { makeLife } from './life.js';
import { SPECIES, SPOT } from './animals.js';
import { makeActs, FISH, fishGeo } from './acts.js';
import { ITEMS, carrying } from './bag.js';
import { makePals, SAY } from './pals.js';
import { openSketch } from './sketch.js';
import { load, store, fresh, MAX } from './save.js';

const PARAMS = new URLSearchParams(location.search);
const TOUCH = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
const CELL = 10, GX = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), GZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
const WALK = 6.6, BURN = 26, BIG = 50; // seconds of burner in a full tank (small one, bigger one)
const SKYPORT = [150, -150]; // where the top wind takes you

function quality() {
  const small = Math.min(screen.width, screen.height) < 520, lv = PARAMS.get('eq') || (small ? 'low' : TOUCH ? 'mid' : 'high');
  return { low: { dpr: 1.35, shadow: 1024, scatter: 0.7, far: 0.8, aa: false }, mid: { dpr: 1.5, shadow: 1536, scatter: 0.9, far: 1, aa: true }, high: { dpr: 2, shadow: 2048, scatter: 1.1, far: 1.3, aa: true } }[lv];
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

export function mount(stage) {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('./style.css', import.meta.url).href; document.head.appendChild(css);
  stage.innerHTML = '<div class="em"><canvas class="em-c"></canvas><div class="em-hud"></div><div class="em-say"></div><div class="em-ui"></div><div class="em-fade"></div></div>';
  const root = stage.querySelector('.em'), canvas = root.querySelector('canvas'), hud = root.querySelector('.em-hud'), sayEl = root.querySelector('.em-say'), ui = root.querySelector('.em-ui'), fadeEl = root.querySelector('.em-fade');
  const Q = quality();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance' }); }
  catch (e) { ui.innerHTML = '<div class="ui-overlay"><div class="ui-panel"><h2 class="ui-title">No 3D here</h2><p class="ui-sub">This game needs WebGL. Try Chrome, Safari or Edge.</p></div></div>'; return () => css.remove(); }
  let dpr = Math.min(devicePixelRatio || 1, Q.dpr);
  renderer.setPixelRatio(dpr); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const db = load();
  let alive = true, raf = 0, world = null, last = performance.now(), T = 0;
  let mode = 'load';          // load | shelf | maker | play
  let me = null, hero = null; // saved explorer, and their clay body
  const click = (n, f) => n && n.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); f(e); });
  const $ = (s, r = ui) => r.querySelector(s), $$ = (s, r = ui) => [...r.querySelectorAll(s)];

  // ---------------------------------------------------------------- scenes
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.3, 620);
  const SKY = 0x9fdcf5; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 110, 330);
  const hemi = new THREE.HemisphereLight(0xe6f5ff, 0xe0b080, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 170 }); scene.add(sun, sun.target);
  let life = null;

  const room = new THREE.Scene(), rcam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); room.background = new THREE.Color(0x7fd0dc);
  room.add(new THREE.HemisphereLight(0xf0faff, 0xe8b890, 1.5));
  { const d = new THREE.DirectionalLight(0xfff0d8, 2.5); d.position.set(-4, 7, 6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); d.shadow.bias = -0.001; room.add(d);
    const m = clayMaterial({ scale: 0.4 });
    const t = new THREE.Mesh(join(put(box(9, 0.6, 5, 0xe0a35c, { round: 0.2, seg: 10, lump: 0.05 }), 0, -0.6, 0), [0x2f7fe0, 0xf0483e, 0xffd23f, 0x2fbf71, 0xff6fa8].map((c, i) => put(ball(0.4 + (i % 2) * 0.12, 0.34, 0.42, c, { seg: 16, lump: 0.05 }), [-2.6, -1.9, 1.9, 2.6, 2.2][i], 0.25, [-0.9, -1.6, -1.5, -0.7, 0.4][i]))), m); t.receiveShadow = t.castShadow = true; room.add(t);
    const w = new THREE.Mesh(box(26, 16, 0.6, 0x7fd0dc, { seg: 14, lump: 0.12 }), m); w.position.set(0, -5, -5); w.receiveShadow = true; room.add(w); }
  let doll = null, squish = 0, spin = 0;
  function showDoll(look) { if (doll) { room.remove(doll); disposePerson(doll); } doll = look ? buildPerson(look) : null; if (doll) { room.add(doll); squish = 1; } }

  function resize() {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 60 : 48; cam.updateProjectionMatrix();
    rcam.aspect = w / h; frameRoom();
  }
  // the maker's panel covers part of the screen: keep the doll in the middle of what's left
  function frameRoom() {
    if (sk) return sk.frameUp();
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, tall = w < h * 1.05;
    rcam.fov = tall ? 42 : 32;
    if (mode === 'maker') tall ? rcam.setViewOffset(w, h, 0, h * 0.27, w, h) : rcam.setViewOffset(w, h, w * 0.22, 0, w, h); else rcam.clearViewOffset();
    rcam.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- saving
  let dirty = 0;
  function save() {
    if (!me) return;
    if (me.pos && hero && mode === 'play' && !fly && !moving() && canStand(hero.position.x, hero.position.z)) me.pos = [hero.position.x, hero.position.z].map(v => +v.toFixed(1));
    me.at = Date.now();
    const i = db.list.findIndex(e => e.id === me.id); if (i < 0) db.list.push(me); else db.list[i] = me;
    store(db); dirty = 0;
  }
  const touch = () => { dirty = dirty || 0.01; };

  // ---------------------------------------------------------------- music
  const music = new Audio(new URL('../sky-pilot/music/calm.mp3', import.meta.url).href); music.loop = true; music.volume = 0.22;
  const playMusic = () => { if (alive && db.prefs.music && !document.hidden) music.play().catch(() => {}); else music.pause(); };
  root.addEventListener('pointerdown', () => { if (music.paused) playMusic(); });
  document.addEventListener('visibilitychange', onHide);
  function onHide() { if (document.hidden) { music.pause(); held.clear(); burn = false; save(); } else playMusic(); }

  // ---------------------------------------------------------------- shelf
  const thumbs = {};
  function thumb(look) {
    const k = JSON.stringify(look); if (thumbs[k]) return thumbs[k];
    const c = new THREE.PerspectiveCamera(30, 220 / 250, 0.1, 40); c.position.set(0.5, 1.7, 5.2); c.lookAt(0, 1.02, 0);
    const p = buildPerson(look); p.rotation.y = 0.15; room.add(p); if (doll) doll.visible = false;
    renderer.setPixelRatio(1); renderer.setSize(220, 250, false); renderer.render(room, c);
    const o = document.createElement('canvas'); o.width = 220; o.height = 250; o.getContext('2d').drawImage(canvas, 0, 0, 220, 250);
    room.remove(p); disposePerson(p); if (doll) doll.visible = true; resize();
    return (thumbs[k] = o.toDataURL('image/jpeg', 0.85));
  }
  function showShelf(editing = false) {
    mode = 'shelf'; me = null; hud.innerHTML = ''; showDoll(null); resize();
    const list = [...db.list].sort((a, b) => b.at - a.at);
    if (!list.length) {
      showDoll(cleanLook(BLUE));
      ui.innerHTML = `<div class="em-title"><h1>The Edge<br>of the Map</h1><button class="ui-btn primary big em-new">${icon('play')}Make your explorer</button></div>`;
      return click($('.em-new'), () => { sound.pop(); openDraw(null); });
    }
    ui.innerHTML = `<div class="ui-overlay em-shelf"><div class="ui-panel wide"><div class="ui-kicker">The Edge of the Map</div><h1 class="ui-title">Who's exploring?</h1>
      <div class="em-cards">${list.map(e => `<button class="em-card" data-id="${e.id}"><img src="${thumb(e.look)}" alt=""><b>${esc(e.name)}</b><small>${pageCount(e.F)} of 7 pages · ${e.got.length} treasure${e.got.length === 1 ? '' : 's'}</small>${editing ? `<i class="em-del">${icon('trash')}</i>` : ''}</button>`).join('')}
      ${list.length < MAX && !editing ? `<button class="em-card em-add">${icon('plus')}<b>New explorer</b></button>` : ''}</div>
      <div class="ui-row"><button class="ui-btn ghost small em-edit">${editing ? 'Done' : 'Remove someone'}</button></div></div></div>`;
    $$('.em-card[data-id]').forEach(b => click(b, () => {
      const e = db.list.find(q => q.id === b.dataset.id); sound.pop();
      if (!editing) return startPlay(e);
      ask2(`Remove ${e.name} for ever?`, 'Their map and treasures will be gone.', 'Remove', () => { db.list = db.list.filter(q => q !== e); store(db); showShelf(db.list.length > 0); }, () => showShelf(true));
    }));
    click($('.em-add'), () => { sound.pop(); openDraw(null); });
    click($('.em-edit'), () => showShelf(!editing));
  }
  function ask2(title, sub, yes, onYes, onNo) {
    ui.innerHTML = `<div class="ui-overlay"><div class="ui-panel"><h2 class="ui-title">${esc(title)}</h2><p class="ui-sub">${esc(sub)}</p><div class="ui-row"><button class="ui-btn em-no">Keep</button><button class="ui-btn danger em-yes">${yes}</button></div></div></div>`;
    click($('.em-no'), onNo); click($('.em-yes'), onYes);
  }

  // ---------------------------------------------------------------- make your explorer
  let sk = null; // the drawing table, when it's open
  const shut = () => { if (sk) { sk.close(); sk = null; } };
  function backToGame() { shut(); ui.innerHTML = ''; mode = 'play'; frameRoom(); buildHud(); }
  function openDraw(who, draw = null, inGame = mode === 'play') {
    shut(); const E = who || fresh(); mode = 'maker'; hud.innerHTML = ''; showDoll(null); held.clear(); goal = null;
    sk = openSketch({ renderer, canvas, cam: rcam, root, ui, draw: draw || E.look.draw, treasures: E.got.length, nextLabel: inGame ? 'Done' : 'Next', resize,
      back: () => { sound.pop(); if (inGame) backToGame(); else { shut(); showShelf(); } },
      parts: () => { sound.pop(); shut(); const { draw: _, ...L } = E.look; E.look = cleanLook(L); openMaker(E, inGame); },
      done: d => { shut(); if (!inGame) { E.look = cleanLook({ color: d.c, draw: d }); return openMaker(E, false, 'name'); } E.look = cleanLook({ ...E.look, color: d.c, draw: d }); sound.win(); dressHero(); backToGame(); syncTank(); save(); } });
    resize();
  }
  function openMaker(who, back = mode === 'play', start = 'clay') {
    const E = who || fresh(), have = E.got.length, drawn = !!E.look.draw; let L = { ...E.look }, tab = start;
    mode = 'maker'; hud.innerHTML = ''; showDoll(L); frameRoom(); spin = 0.2;
    const TABS = [['clay', 'Clay'], ['body', 'Body'], ['face', 'Face'], ['extras', 'Extras'], ['clothes', 'Clothes'], ['name', 'Name']].filter(t => !drawn || t[0] === 'name');
    ui.innerHTML = `<div class="em-maker"><div class="em-tabs">${TABS.map(t => `<button data-t="${t[0]}">${t[1]}</button>`).join('')}</div><div class="em-opts"></div>
      <div class="em-foot"><button class="ui-btn ghost em-back">${icon('back')}Back</button><button class="ui-btn round em-dice" aria-label="Surprise me">${icon('dice')}</button><button class="ui-btn primary em-next">Next</button></div></div>`;
    const opts = $('.em-opts');
    const change = () => { showDoll(L); sound.squelch(); draw(); };
    const picks = (k, label) => `<div class="ui-label">${label}</div><div class="em-picks">${PARTS[k].map(p => { const lock = (p[2] || 0) > have; return `<button data-k="${k}" data-v="${p[0]}" class="${L[k] === p[0] ? 'on' : ''}" ${lock ? 'disabled' : ''}>${p[1]}${lock ? `<small>${p[2]} treasures</small>` : ''}</button>`; }).join('')}</div>`;
    const tog = (g, label) => `<div class="ui-label">${label}</div><div class="em-picks">${TOGGLES[g].map(p => `<button data-tg="${p[0]}" class="${L[p[0]] ? 'on' : ''}">${p[1]}</button>`).join('')}</div>`;
    const dots = (k, label, none) => `<div class="ui-label">${label}</div><div class="em-dots">${none ? `<button data-c="${k}" data-v="-1" class="none ${L[k] === -1 ? 'on' : ''}" aria-label="None">${icon('close')}</button>` : ''}${COLORS.map((c, i) => `<button data-c="${k}" data-v="${i}" class="${L[k] === i ? 'on' : ''}" style="--c:${swatch(c)}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>`;
    function draw() {
      const top = opts.scrollTop;
      $$('.em-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
      opts.innerHTML = tab === 'clay' ? `<button class="ui-btn em-mine">${ICON.pencil}Draw my own</button>` + dots('color', 'Pick your clay') + dots('swirl', 'Squash in another colour', true)
        : tab === 'body' ? picks('body', 'Shape')
          : tab === 'face' ? picks('eyes', 'Eyes') + picks('mouth', 'Mouth') + picks('nose', 'Nose') + picks('brows', 'Eyebrows')
            : tab === 'extras' ? picks('top', 'On your head') + tog('extras', 'More')
              : tab === 'clothes' ? picks('hat', 'Hat') + tog('gear', 'Gear') + dots('trim', 'Clothes colour')
                : `<div class="ui-label">What is your explorer called?</div><input class="name-input em-name" maxlength="14" placeholder="Type a name" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="Explorer's name"><p class="em-hint">Everyone you meet will use it.</p>`;
      opts.scrollTop = top;
      $('.em-next').innerHTML = tab === 'name' ? (back ? 'Done' : `${icon('play')}Go exploring`) : back ? 'Done' : 'Next';
      const inp = $('.em-name'); if (inp) { inp.value = E.name; const ok = () => { E.name = inp.value.replace(/\s+/g, ' ').trimStart().slice(0, 14); $('.em-next').disabled = !E.name.trim(); }; inp.addEventListener('input', ok); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && E.name.trim()) { inp.blur(); next(); } }); ok(); if (!TOUCH) inp.focus(); } else $('.em-next').disabled = false;
      click($('.em-mine'), () => { sound.pop(); openDraw(E, null, back); });
      $$('[data-k]', opts).forEach(b => click(b, () => { L[b.dataset.k] = b.dataset.v; change(); }));
      $$('[data-tg]', opts).forEach(b => click(b, () => { L[b.dataset.tg] = L[b.dataset.tg] ? 0 : 1; change(); }));
      $$('[data-c]', opts).forEach(b => click(b, () => { L[b.dataset.c] = +b.dataset.v; change(); }));
    }
    const finish = () => { E.name = E.name.trim() || 'Blue'; E.look = cleanLook(L); sound.win(); ui.innerHTML = ''; if (back) { dressHero(); backToGame(); syncTank(); save(); pals.myCard(); } else startPlay(E); };
    const next = () => { if (back || tab === 'name') return finish(); tab = TABS[TABS.findIndex(t => t[0] === tab) + 1][0]; opts.scrollTop = 0; sound.pop(); draw(); };
    $$('.em-tabs button').forEach(b => click(b, () => { tab = b.dataset.t; opts.scrollTop = 0; sound.pop(); draw(); }));
    click($('.em-next'), next); click($('.em-dice'), () => { L = randomLook(have); change(); });
    click($('.em-back'), () => { if (drawn) openDraw(E, null, back); else if (back) backToGame(); else showShelf(); });
    if (drawn) { $('.em-dice').remove(); $('.em-tabs').remove(); }
    draw();
  }

  // ---------------------------------------------------------------- playing
  const view = { yaw: 0, pitch: 0.46, dist: 11, at: new THREE.Vector3(), touched: 0, focus: null };
  let goal = null, back = false, stuck = 0, speed = 0, facing = 0, busy = false, burn = false, fly = null, near = null, cheerT = 0, talker = null, steps = 0, flat = 1, paused = false;
  let rides = null, acts = null, pals = null, peeping = null, zone = null, seated = false, finger = null; // seated = in a cart that has stopped for a moment
  const moving = () => rides && (rides.on || rides.rail || rides.air || seated || (pals && pals.with));
  const tweens = [], tween = (sec, f) => new Promise(ok => tweens.push({ t: 0, sec, f, ok }));
  const held = new Set();
  let balloonHit = null, balloonThing = null, marker = null;

  function dressHero() { const p = hero && hero.position.clone(), r = hero ? hero.rotation.y : 0; if (hero) { scene.remove(hero); disposePerson(hero); } hero = buildPerson(me.look); if (p) hero.position.copy(p); hero.rotation.y = r; scene.add(hero); }
  // which place are we in? null = outdoors
  function setZone(id) {
    if (id && !world.zones[id]) buildZone(id, world, Q);
    zone = id; world.main.visible = !id; for (const k in world.zones) world.zones[k].group.visible = k === id;
    const z = id ? ZONES[id] : { sky: SKY, fog: [110, 340], hemi: [0xe6f5ff, 0xe0b080, 1.5], sun: [0xfff0d6, 2.5] };
    scene.background.set(z.sky); scene.fog.color.set(z.sky); [scene.fog.near, scene.fog.far] = z.fog; hemi.color.set(z.hemi[0]); hemi.groundColor.set(z.hemi[1]); hemi.intensity = z.hemi[2]; sun.color.set(z.sun[0]); sun.intensity = z.sun[1]; if (life) life.zone(id); refresh();
  }
  // show and hide the things that depend on what you've done
  function refresh() {
    if (!me || !world) return; const F = me.F;
    for (const c of world.cond) { const on = !!c.test(F); if (c.o) c.o.visible = on; if (c.col) c.col.r = on ? c.r : -1; }
    for (const t of TREASURES) if (world.treasures[t.id]) world.treasures[t.id].visible = !me.got.includes(t.id);
    const q = world.TRAIN, up = !!F.trainUp, e = up ? q[q.length - 1] : q[0], o = up ? q[q.length - 2] : q[1]; if (!(rides && rides.rail)) { world.train.position.set(e[0], e[1] + 0.1, e[2]); world.train.rotation.set(0, up ? Math.atan2(e[0] - o[0], e[2] - o[2]) : Math.atan2(o[0] - e[0], o[2] - e[2]), 0); }
    const src = world.zones.source; if (src) { src.done = !!F.done; src.setFlow(F.done ? 1 : 0); }
    { const n = carrying(F).length; if (n > (F.bagSeen || 0)) $('.em-bag', hud)?.classList.add('new'); if (n < (F.bagSeen || 0)) F.bagSeen = n; }
    if (!!world.wet !== !!F.done) { world.setWet(!!F.done); mapBase = null; }
  }
  function startPlay(e) {
    if (!world) { waiting = e; ui.innerHTML = loadingHTML(); return; }
    me = e; mode = 'play'; ui.innerHTML = ''; showDoll(null); frameRoom(); hero && scene.remove(hero); hero = null; dressHero(); tweens.length = 0; seated = false; finger = null; mapBase = null;
    let p = me.pos || [2.5, 9.5]; if (!canStand(...p)) p = [2.5, 9.5]; setZone(zoneAt(p[0])); hero.position.set(p[0], ground(...p), p[1]); hero.rotation.y = facing = me.pos ? 0 : 2.6; me.pos = p;
    view.yaw = 0.25; view.dist = 11; view.pitch = 0.46; view.at.copy(hero.position).y += 1.4; goal = null; fly = null; busy = false; paused = false; near = null; talker = null;
    const b = me.balloon || [BARN.x, BARN.z]; placeBalloon(b[0], b[1]); flat = me.F.fixed ? 1 : 0; world.balloon.userData.setFull(flat);
    acts.reset(); buttons(null); life.start(); rides.stop(); rides.reset(); syncTank(); buildHud(); look(); save(); playMusic(); pals.close(); if (me.F.journal) pals.open();
    if (!me.F.journal) run('intro'); else toast(`Welcome back, ${me.name}!`);
  }
  function placeBalloon(x, z) {
    world.balloon.position.set(x, ground(x, z), z); world.balloon.rotation.set(0, 0, 0); Object.assign(balloonThing, { x, z, y: ground(x, z) }); Object.assign(balloonHit, { x, z });
    me.balloon = [+x.toFixed(1), +z.toFixed(1)];
  }
  function syncTank() { // lying by the barn, or carried
    const m = world.tank, has = !!me.F.tank;
    if (has) { const [x, y, z, s] = hero.userData.tank || [0.55, 0.35, -0.35, 0.8]; hero.userData.bodyG.add(m); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.set(0, 0, -0.15); }
    else { scene.add(m); m.position.set(BARN.x + 3, ground(BARN.x + 3, BARN.z + 2.4), BARN.z + 2.4); m.scale.setScalar(1.25); m.rotation.set(0, 0, 0); }
  }

  // --- what's round you
  const seenAt = (i, j) => me.seen[j * GX + i] === '1';
  function look() {
    if (me.seen.length !== GX * GZ) me.seen = '0'.repeat(GX * GZ);
    const p = hero.position, up = fly || (rides.air && rides.air), R = up ? 34 + up.y * 0.5 : rides.on ? 27 : 21; let s = null;
    if (!zone) for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (!seenAt(i, j) && Math.hypot(BOUNDS.x0 + (i + 0.5) * CELL - p.x, BOUNDS.z0 + (j + 0.5) * CELL - p.z) < R) { s = s || me.seen.split(''); s[j * GX + i] = '1'; }
    if (s) { me.seen = s.join(''); touch(); }
    if (!fly && !rides.rail) for (const q of PLACES) if (!me.F['at-' + q.id] && Math.hypot(q.x - p.x, q.z - p.z) < q.r) { me.F['at-' + q.id] = 1; touch(); if (me.F.journal && q.id !== 'town') { toast(`You found **${q.name}**!`); sound.win(); } }
  }

  // --- hud
  function buildHud() {
    hud.innerHTML = `<button class="ui-hud-btn em-bag" aria-label="My bag">${ICON.bag}</button><div class="em-right"><button class="ui-hud-btn em-map" aria-label="Map">${ICON.map}</button><button class="ui-hud-btn em-book" aria-label="Journal">${ICON.book}</button><button class="ui-hud-btn em-pause" aria-label="Pause">${icon('pause')}</button><div class="em-compass"><i>N</i><svg viewBox="0 0 40 40"><path d="M20 5l6 15h-12z" fill="#ff5a4a"/><path d="M20 35l6-15h-12z" fill="#fff"/></svg></div></div>
      <div class="em-toast"></div><div class="em-act"></div>
      <div class="em-fly"><div class="em-gas"><span>Gas</span><div><i></i></div></div><div class="em-drift"></div><button class="em-burn">${ICON.flame}<b>Hold to go up</b></button><button class="ui-btn small em-pip">Call Pip</button></div>
      <div class="em-ride"><div class="em-gas em-petrol"><span>Petrol</span><div><i></i></div></div><button class="ui-btn big em-jump">Jump!</button><button class="ui-btn big em-back2">Go back</button><button class="ui-btn primary big em-hop">Hop off</button></div>
      <button class="ui-btn big em-glide">Glide</button><button class="ui-hud-btn em-chat" aria-label="Talk to others">${ICON.chat}<i></i></button><button class="ui-btn primary big em-in"></button>`; click($('.em-chat', hud), () => !busy && openTalk()); click($('.em-in', hud), () => pals.hopIn(pals.S.lift)); pals.count();
    click($('.em-map', hud), () => !busy && !rides.air && openMap()); click($('.em-book', hud), () => !busy && !rides.air && openBook());
    click($('.em-bag', hud), () => !busy && !rides.air && openBag()); click($('.em-hop', hud), () => !busy && (pals.with ? pals.hopOff() : rides.hop())); click($('.em-jump', hud), () => rides.jump()); click($('.em-glide', hud), () => { if (!busy && !fly && !moving() && rides.ready()) { setNear(null); goal = null; rides.glide(); } }); click($('.em-pause', hud), openPause);
    click($('.em-pip', hud), () => callPip());
    const b = $('.em-burn', hud), on = e => { e.preventDefault(); e.stopPropagation(); burn = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ } }, off = () => { burn = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault());
    { const k = $('.em-back2', hud), off = () => { back = false; k.classList.remove('on'); }; k.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); back = true; k.classList.add('on'); k.classList.remove('hint'); try { k.setPointerCapture(e.pointerId); } catch (x) { /* */ } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) k.addEventListener(n, off); k.addEventListener('contextmenu', e => e.preventDefault()); }
    near = null; hud.classList.toggle('flying', !!fly); rideHud(rides.air ? 'glider' : rides.on);
  }
  function rideHud(id) { hud.classList.toggle('riding', !!id); hud.classList.toggle('drive', !!id && id !== 'rail' && id !== 'glider'); back = false; { const k = $('.em-back2', hud); k.hidden = !['car', 'bike', 'boat', 'whale', 'subdeep'].includes(id); k.classList.remove('on', 'hint'); } $('.em-jump', hud).hidden = id !== 'whale'; $('.em-petrol', hud).hidden = id !== 'car'; if (id) { setNear(null); goal = null; $('.em-glide', hud).classList.remove('on'); } }
  let toastT = 0;
  function toast(s, long) { const t = $('.em-toast', hud); if (!t) return; t.innerHTML = rich(s); t.classList.add('on'); toastT = long ? 6 : 3.2; }
  function labelOf(t) { if (typeof t.label === 'function') return t.label(me.F); if (t.id !== 'balloon') return t.label; return zone ? 'Get in the balloon' : me.F.tank === 'full' ? 'Fill the balloon' : me.F.fixed && me.fuel > 0.3 ? 'Climb in' : 'Look at the balloon'; }
  const gone = t => !!t.off || (!!t.if && !t.if(me.F));
  // while you're busy with something: a row of buttons (null = tidy up)
  let btns = null;
  function buttons(list, f, cls = '') { const a = $('.em-act', hud); near = null; btns = list && f; if (!a) return; a.className = 'em-act' + (list ? ' many ' + cls : ''); a.innerHTML = list ? list.map((l, i) => `<button class="ui-btn big ${i ? '' : 'primary'}">${esc(l)}</button>`).join('') : ''; if (list) [...a.children].forEach((b, i) => { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!b.disabled) f(i); }); b.addEventListener('click', e => { e.stopPropagation(); if (!e.detail) f(i); }); }); }
  function setNear(t) {
    const lab = t && labelOf(t); if (near === t && (!t || t._lab === lab)) return; near = t; const a = $('.em-act', hud); if (!a) return;
    if (!t) { a.innerHTML = ''; return; } t._lab = lab;
    a.innerHTML = `<button class="ui-btn primary big">${esc(lab)}</button>`; click(a.firstChild, () => use(t));
  }
  function use(t) { if (busy || fly || paused || moving()) return; goal = null; pals.unfollow(); pals.menu(null); held.clear(); sound.pop(); face(t.x, t.z); run(t.id, t); }
  const face = (x, z) => { facing = Math.atan2(x - hero.position.x, z - hero.position.z); };

  // --- scripts
  let answer = null; // current dialog's key handler
  const G = {
    get F() { return me.F; }, get name() { return me.name; }, get fuel() { return me.fuel; },
    async say(who, ...lines) { for (const l of lines) await speak(who, l); },
    ask: (who, line, options) => speak(who, line, options),
    remember(id, text) { if (me.todo.some(t => t.id === id)) return; me.todo.push({ id, text }); touch(); $('.em-book', hud)?.classList.add('new'); },
    done(id) { const t = me.todo.find(q => q.id === id); if (t) t.done = 1; },
    fx: k => ({ get: sound.pop, win: sound.win, bang: () => { sound.tone(90, 0.4, 'sawtooth', 0.3, 40); sound.noise(0.5, 700, 0.5); shake = 0.6; }, sink: sound.squelch, dig: sound.squelch }[k] || sound.pop)(),
    cheer() { cheerT = 1.8; },
    dig(id) { const t = world.things.find(q => q.id === id); face(t.x, t.z); },
    openMuseum, openMaker: () => { later = () => (me.look.draw ? openDraw(me) : openMaker(me)); },
    showPage: n => new Promise(ok => showPage(n, ok)),
    get zone() { return zone; }, get got() { return me.got.length; }, get all() { return TREASURES.length; },
    get raining() { return life.raining; }, get night() { return life.night > 0.5; }, card, order, refresh, todo: id => me.todo.some(t => t.id === id && !t.done),
    near(id, d) { const r = rides.R[id]; return Math.hypot(r.x - hero.position.x, r.z - hero.position.z) < d; },
    garage() { me.F.pumpAt = hero.position.x < -100 ? 'sands' : 'town'; rides.puff('snow', hero.position.x, hero.position.y + 1.5, hero.position.z, 6); },
    treasure: id => gain(TREASURES.find(t => t.id === id)),
    ride(id) { later = () => board(id); },
    // a squash of clay: go tall, flat, or roll up
    async shape(k) {
      sound.squelch(); const to = { tall: [0.62, 2.1, 0.62], flat: [1.75, 0.14, 1.75], ball: [1.15, 0.6, 1.15] }[k], r0 = hero.rotation.y;
      await tween(k === 'ball' ? 2.2 : 1.9, u => { const m = smooth(0, 0.25, u) * smooth(1, 0.78, u), w = 1 + Math.sin(u * 40) * 0.05 * m; hero.scale.set(lerp(1, to[0] * w, m), lerp(1, to[1] / w, m), lerp(1, to[2] * w, m)); if (k === 'ball') hero.rotation.y = r0 + u * 25; }); hero.scale.set(1, 1, 1); hero.rotation.y = facing = r0; sound.pop();
    },
    async go(id, x, z, { say } = {}) { await dim(1); seated = false; setZone(id); arriveAt((id ? ZONES[id].x : 0) + x, z); await dim(0); if (say) toast(say); },
    async zip(dir) { { const [a, b] = world.zipY, q = dir > 0 ? [-258.5, a - 2.6, 8] : [-279.5, b - 2.6, 8]; await acts.hop(q, { arc: 0.8 }); } const [a, b] = world.zipY, A = [-258.5, a, 8], B = [-279.5, b, 8], m = [-269, Math.min(a, b) - 0.5, 8]; sound.whoosh(); await rides.ride(null, dir > 0 ? [A, m, B] : [B, m, A], { speed: 11, v0: 3, seat: [0, -2.6, 0], swing: 1, hang: 1, cam: [10, 0.3], side: 0.9 }); await getOut(dir > 0 ? -281.5 : -256, 8.6); },
    async cart(k) {
      if (k === 0) { await pals.aboard('cart', world.cart); const c = world.cart.position; await acts.hop([c.x, c.y + 0.9, c.z], { ry: 0.5 }); acts.pose = { sit: 1 }; await acts.squash(world.cart); acts.pose = null; await dim(1); setZone('mine'); } const x = ZONES.mine.x, z = world.zones.mine, pts = TRACK[k].map(p => [p[0] + x, p[1] + 0.05, p[2]]); seated = true;
      hero.position.set(...pts[0]); if (k === 0) { view.at.copy(hero.position); view.yaw = -2; dim(0); } await rides.ride(z.cart, pts, { speed: 13, v0: 4, acc: 1, roll: 1, ox: x, seat: [0, 1, 0], cam: [9, 0.42], jig: 0.04, clack: 1, side: 0.25 });
    },
    async arrive() { seated = false; pals.S.board = null; await getOut(ZONES.mine.x + 6, 10); sound.bump(); G.cheer(); },
    async train(dir) { await pals.aboard('train', world.train); { const t = world.train, r = t.rotation.y; await acts.hop([t.position.x - Math.sin(r) * 1.7, t.position.y + 0.95, t.position.z - Math.cos(r) * 1.7], { ry: r, arc: 1.8 }); await acts.squash(t, 0.06); }
      const q = world.TRAIN.map(p => [p[0], p[1] + 0.1, p[2]]), pts = dir > 0 ? q : [...q].reverse(); me.F.trainUp = dir > 0 ? 0 : 1; refresh(); sound.tone(520, 0.5, 'triangle', 0.2, 500); sound.tone(660, 0.5, 'triangle', 0.2, 640); setTimeout(() => alive && sound.tone(520, 0.9, 'triangle', 0.2, 500), 620);
      await rides.ride(world.train, pts, { speed: 13, acc: 0.7, seat: [0, 0.95, -1.7], cam: [15, 0.34], side: 0.75, smoke: 1, clack: 1, dark: dir > 0 ? [0.24, 0.42] : [0.58, 0.76] }); me.F.trainUp = dir > 0 ? 1 : 0; refresh(); if (dir > 0) await getOut(101.5, -109); else await getOut(58.4, -34);
    },
    async launch(dir) {
      const a = world.rocket, up = { up: 1, hide: 1, fire: 1, speed: 46, acc: 0.42, stop: false, cam: [17, 0.12] }; if (!world.zones.moon) buildZone('moon', world, Q); const b = world.zones.moon.rocket, bx = ZONES.moon.x, by = ground(bx - 6, 22) + 0.35, ay = ground(91, -127) + 0.35, down = { ...up, speed: 26, v0: 20, acc: 1.2, stop: true, spin: 1.2, cam: [17, 0.3] };
      setNear(null); { const q = dir > 0 ? [91, ay + 2.4, -126] : [bx - 6, by + 2.4, 23]; await acts.hop(q, { arc: 1.6 }); hero.visible = false; sound.bump(); await acts.squash(dir > 0 ? a : b, 0.06); await pals.aboard('rocket', dir > 0 ? a : b); } for (const n of ['3', '2', '1']) { toast(`**${n}**`); sound.tok(); await tween(0.75, () => {}); } sound.noise(3.5, 500, 0.4); shake = 1.2;
      if (dir > 0) { await rides.ride(a, [[91, ay, -127], [91, ay + 40, -127], [91, ay + 95, -127]], up); await dim(1); b.position.y = by + 60; pals.boardOn(b); a.position.set(91, ay, -127); setZone('moon'); dim(0); await rides.ride(b, [[bx - 6, by + 60, 22], [bx - 6, by + 25, 22], [bx - 6, by, 22]], { ...down, ox: bx }); b.position.set(-6, by, 22); hero.position.set(bx - 6, by + 2.4, 23); await getOut(bx + 1, 18); }
      else { await rides.ride(b, [[bx - 6, by, 22], [bx - 6, by + 30, 22], [bx - 6, by + 70, 22]], { ...up, ox: bx }); await dim(1); a.position.y = ay + 60; pals.boardOn(a); b.position.set(-6, by, 22); setZone(null); dim(0); await rides.ride(a, [[91, ay + 60, -127], [91, ay + 25, -127], [91, ay, -127]], down); a.position.set(91, ay, -127); hero.position.set(91, ay + 2.4, -126); await getOut(97, -123); }
    },
    async dive(dir) {
      const [x, z] = world.subAt, r = rides.R.subdeep, ox = ZONES.sunken.x, y = () => ground(ox + 5, 33) + 2.4, o = { hide: 1, speed: 9, cam: [14, 0.34] }; if (!world.zones.sunken) buildZone('sunken', world, Q);
      if (dir > 0) { await acts.hop([x, 1.7, z], { arc: 1.8 }); hero.visible = false; sound.bump(); await pals.aboard('sub', world.sub); await acts.squash(world.sub, 0.08); sound.splash(); await rides.ride(world.sub, [[x, 0.1, z], [x - 8, 0.1, z], [x - 15, -1.6, z], [x - 21, -6, z]], { ...o, stop: false }); await dim(1); pals.boardOn(r.obj); world.sub.position.set(x, 0.1, z); world.sub.rotation.set(0, -Math.PI / 2, 0); setZone('sunken'); dim(0); await rides.ride(r.obj, [[ox + 14, 24, 62], [ox + 10, 13, 50], [ox + 5, y(), 33]], o); rides.park(r, ox + 5, 33, Math.PI); hero.position.set(ox + 5, y() + 1.4, 33); await getOut(ox + 1, 30); }
      else { await acts.hop([r.x, r.y + 1.4, r.z], { arc: 1.6 }); hero.visible = false; sound.bump(); await pals.aboard('sub', r.obj); await rides.ride(r.obj, [[r.x, r.y, r.z], [r.x + Math.sin(r.ry) * 9, r.y + 4, r.z + Math.cos(r.ry) * 9], [r.x + Math.sin(r.ry) * 16, r.y + 16, r.z + Math.cos(r.ry) * 16]], { ...o, stop: false }); await dim(1); pals.S.board = null; rides.park(r, ox + 5, 33, Math.PI); setZone(null); arriveAt(x + 6, 70); await dim(0); }
    },
    async flyDown() { // from the Sky Islands (or the Source) back to the big world
      if (zone !== 'sky') { await home(); return; }
      if (me.F.tank === 'full') { me.F.tank = 'empty'; me.fuel = 1; } me.fuel = Math.max(me.fuel, 0.4); await dim(1); setZone(null); placeBalloon(14, 30); world.balloon.position.y = 60; later = () => { takeOff(); fly.y = 58; fly.t = 2; fly.vy = 0; view.at.set(14, 60, 30); dim(0); toast('Down through the clouds. Steer with the **winds**.', true); };
    },
    async open() { const z = world.zones.sunken, y = z.slab.position.y; shake = 1; sound.noise(1.4, 300, 0.4); view.focus = { x: ZONES.sunken.x, y: y + 3, z: -40, d: 16 }; await tween(2.4, u => { z.slab.position.y = y - u * 6.4; shake = Math.max(shake, 0.15); }); view.focus = null; refresh(); },
    async push() {
      const z = world.zones.source, ox = ZONES.source.x, w = world.people.wren_; hero.position.set(ox - 1.4, ground(ox - 1.4, -28.4), -28.4); w.position.set(1.4, ground(ox + 1.4, -28.4), -28.4); facing = Math.PI; w.userData.home = Math.PI; w.userData.busy = 1; view.focus = { x: ox, y: hero.position.y + 3.4, z: -30, d: 17 }; view.yaw = 0.35; cheerT = 9;
      const y = z.slab.position.y; await tween(3.6, u => { z.slab.position.y = y - u * u * 9.4; shake = 0.3; if (Math.random() < 0.2) sound.noise(0.2, 200, 0.3); }); w.userData.busy = 0;
      view.focus = { x: ox, y: hero.position.y + 5, z: -38, d: 30 }; sound.noise(6, 700, 0.35); await tween(6, u => { z.setFlow(u); shake = Math.max(shake, 0.12); }); sound.win(); view.focus = null; cheerT = 6;
    },
    async finale() {
      me.F.opened = 1; refresh(); world.zones.source.setFlow(1);
      await G.say('wren_', '**WATER!** Look at it! It is going **everywhere**!', 'You are soaked. I am soaked. I have **never** been so happy.');
      await G.say(null, 'A small black balloon comes down out of the mist. Somebody very shy climbs out.'); await G.say('moth3', 'Um. **Hello.** I said I would come.'); await G.say('wren_', 'So you are my scary shadow? You are **tiny**!', 'Thank you for my compass. Do you like sandwiches?'); await G.say('moth3', '**Yes.**');
      await G.say('wren_', `Come on, both of you. Let's go **home**.`); await dim(1); me.F.done = 1; G.done('pages'); G.done('north'); setZone(null); placeBalloon(BARN.x, BARN.z); me.fuel = 1; arriveAt(5, 8.6); view.yaw = 0.7; view.focus = { x: 0, y: 5, z: 0, d: 17 }; save(); await dim(0); G.cheer(); sound.win();
      await G.say(null, 'The rivers are running. The grass is turning **green**.', 'And in the middle of Kettle Town, for the first time in a year...', 'The kettle **boils**.'); await G.say('marla', `Three cheers for **${me.name}**! The greatest explorer in the world!`); await G.say('wren2', 'Second greatest.', 'All right. **Joint** first.'); view.focus = null; G.cheer(); sound.cheer();
      await new Promise(ok => theEnd(ok));
    },
    async fillBalloon() {
      me.F.tank = 'empty'; const first = !me.F.fixed;
      sound.whoosh(); if (first) { view.focus = { x: BARN.x - 1, y: 4, z: BARN.z, d: 17 }; await new Promise(ok => { filling = ok; }); view.focus = null; }
      me.F.fixed = 1; me.fuel = 1; G.done('balloon'); G.done('bigtank'); sound.win(); G.cheer(); syncTank(); save();
      if (first) { await G.say(null, 'The balloon swells, and wobbles, and stands up **tall**.'); await card('New ride', 'Hot air balloon', 'It is yours for good. A full tank lasts for one good trip. Fill it again at any gold bubbles.', 'Brilliant!'); await G.say('juno', 'It works! It WORKS!', '**Low** wind goes to the coast. **High** wind goes to the peaks. Pip told me.'); }
      const i = await G.ask(null, 'Ready to take off?', ['Yes!', 'Not yet']); if (i === 0) G.takeOff();
    },
    takeOff() { later = async () => { const m = me; busy = true; const b = world.balloon.position; await acts.hop([b.x, b.y + 0.1, b.z], { arc: 2 }); await acts.squash(world.balloon, 0.04); await pals.aboard('balloon', world.balloon); if (!alive || me !== m) return; busy = false; pals.S.board = null; takeOff(); }; },
  };
  let later = null, filling = null, shake = 0;
  async function run(id, t) {
    const s = t && t.act && acts.can(t.act) ? () => acts.run(t) : SCRIPTS[id] || (t && t.lines ? q => q.say(null, ...t.lines) : id === 'rest' ? rest : id === 'bounce' ? () => bounce(t) : null); if (!s || busy) return; busy = true; setNear(null); talker = t && t.person ? world.people[t.person] : null; const m = me;
    try { await s(G); } finally { if (alive && m === me) { busy = false; pals.S.board = null; if (me.F.journal) pals.open(); buttons(null); talker = null; view.focus = null; sayEl.innerHTML = ''; answer = null; syncTank(); refresh(); save(); const f = later; later = null; if (f) f(); } }
  }
  // climb in, and climb out again
  async function board(id) { const m = me, [x, y, z, ry] = rides.seatOf(id); busy = true; await acts.hop([x, y, z], { ry, arc: id === 'whale' ? 3 : id === 'boat' ? 2 : 1.1 }); if (!alive || me !== m) return; if (id === 'subdeep') hero.visible = false; else acts.pose = { sit: 1 }; sound.bump(); acts.squash(rides.R[id].obj, id === 'whale' ? 0.05 : 0.14); await tween(0.3, () => {}); if (!alive || me !== m) return; acts.pose = null; busy = false; rides.start(id); }
  async function getOut(x, z) { const p = rides.spot(x, z, 0, 9) || [x, z]; await acts.hop([p[0], ground(...p), p[1]]); sound.bump(); arriveAt(...p); }
  async function leap(q) { const m = me, was = busy; busy = true; await acts.hop([q[0], ground(...q), q[1]]); if (!alive || me !== m) return; busy = was; sound.bump(); landed(); }
  const landed = () => { facing = hero.rotation.y; speed = 0; look(); save(); };
  // sit down for a bit: you can wait for the sun or the stars
  async function rest() {
    const c = life.clock, n = life.night > 0.5, i = await G.ask(null, n ? 'You sit down. The stars are out.' : c > 0.5 ? 'You sit down. The sun is going down.' : 'You sit down. The sun is warm.', [n ? 'Wait for the **morning**' : 'Wait for the **night**', c > 0.45 && c < 0.6 ? 'Wait for the **morning**' : 'Wait for the **sunset**', 'Get up']);
    if (i === 2) return; await dim(1); const day = n ? 0 : 1; life.setClock(i === 0 ? [0.03, 0.72][day] : c > 0.45 && c < 0.6 ? 0.03 : 0.555); await dim(0);
    await speak(null, i === 0 ? (n ? 'You yawn. A bird sings. It is **morning**!' : 'You blink, and it is **dark**. Different animals come out at night.') : life.clock < 0.1 ? 'You yawn. A bird sings. It is **morning**!' : 'The whole sky turns **orange**.');
  }
  let lift = 0; // bouncing up in the air
  async function bounce(t) {
    { const x0 = hero.position.x, z0 = hero.position.z; await tween(0.35, u => { hero.position.x = lerp(x0, t.x, u); hero.position.z = lerp(z0, t.z, u); lift = Math.sin(u * 1.57) * 1.9; }); }
    for (const h of zone === 'moon' ? [6, 9, 12] : [2.6, 4.2, 6]) { sound.tone(180 + h * 30, 0.25, 'sine', 0.2, 420 + h * 50); await tween(0.55 + h * 0.07, u => { lift = 1.4 + 4 * u * (1 - u) * h; }); } cheerT = 1.2;
    const p = rides.spot(t.x, t.z, 2.1, 6) || [t.x, t.z], x1 = hero.position.x, z1 = hero.position.z; await tween(0.4, u => { hero.position.x = lerp(x1, p[0], u); hero.position.z = lerp(z1, p[1], u); lift = 1.4 * (1 - u) + Math.sin(u * 3.14) * 1.2; }); lift = 0; sound.bump();
  }
  // the spotter's page: animals you have been close to
  function spotted(id) {
    if (!me.F.journal || busy || acts?.on || fly || (me.animals ||= []).includes(id)) return; me.animals.push(id); const n = me.animals.length; sound.tone(880, 0.12, 'triangle', 0.14, 1320); toast(`You spotted a new animal! **${SPECIES[id].name}**`); touch(); $('.em-book', hud)?.classList.add('new');
    if (n === SPOT.length) { busy = true; card('Every animal!', 'You are a master spotter', `You found all **${n}** kinds of animal. Even the shy ones.`, 'Wow!').then(() => { busy = false; save(); }); }
  }
  const dim = on => { fadeEl.classList.toggle('on', !!on); return new Promise(r => setTimeout(r, on ? 480 : 60)); };
  function arriveAt(x, z) { const p = rides.spot(x, z, 0, 9) || [x, z]; hero.position.set(p[0], ground(...p), p[1]); hero.rotation.set(0, hero.rotation.y, 0); hero.visible = true; facing = hero.rotation.y; view.at.copy(hero.position).y += 1.4; view.dist = 11; view.pitch = 0.46; view.pull = 1; me.pos = p; look(); }
  function speak(who, line, options) {
    return new Promise(ok => {
      const p = PEOPLE[who], name = p ? p.name : who === 'wren' ? 'Captain Wren wrote' : '';
      if (me.F.journal || who) { const k = name || ''; if (!me.log.some(l => l.t === line)) { me.log.push({ w: k, t: line }); if (me.log.length > 160) me.log.shift(); } }
      const at = performance.now(), wren = who === 'wren';
      sayEl.innerHTML = `<div class="em-box${wren ? ' note' : ''}">${name ? `<div class="em-who" style="--c:${swatch(p ? p.col : 0xc98a4b)}">${esc(name)}</div>` : ''}<p>${rich(line)}</p>${options ? `<div class="em-ans">${options.map((o, i) => `<button data-i="${i}">${rich(o)}</button>`).join('')}</div>` : `<button class="em-more" aria-label="Next">${icon('next')}</button>`}</div>`;
      talking = p ? 1.1 : 0; if (p) { sound.tone(260 + (p.x * 7 % 160 + 160) % 160, 0.07, 'triangle', 0.12); setTimeout(() => alive && sound.tone(300 + (p.z * 5 % 140 + 140) % 140, 0.08, 'triangle', 0.1), 90); }
      const end = v => { if (performance.now() - at < 220) return; answer = null; sound.pop(); sayEl.innerHTML = ''; ok(v); };
      if (options) { $$('.em-ans button', sayEl).forEach(b => click(b, () => end(+b.dataset.i))); answer = k => { const i = +k - 1; if (i >= 0 && i < options.length) end(i); }; }
      else { click($('.em-box', sayEl), () => end()); answer = k => { if (k === ' ' || k === 'Enter' || k === 'e') end(); }; }
    });
  }
  let talking = 0;

  // --- cards, pages, museum, journal, map, pause
  function card(kicker, title, text, btn) {
    return new Promise(ok => { sayEl.innerHTML = ''; ui.innerHTML = `<div class="ui-overlay"><div class="ui-panel"><div class="ui-kicker">${esc(kicker)}</div><h2 class="ui-title">${esc(title)}</h2><p class="em-read">${rich(text)}</p><button class="ui-btn primary big">${esc(btn)}</button></div></div>`; click($('.ui-btn'), () => { sound.pop(); ui.innerHTML = ''; ok(); }); });
  }
// put things in order: tap them one by one. Gives back their numbers, or null for "later"
  function order(title, items, n = items.length, again = false, signs = false) {
    return new Promise(ok => {
      const pick = [], face = i => (signs ? `<svg viewBox="0 0 60 60">${SYMBOLS[items[i].sign]}</svg>` : `<span>${esc(items[i])}</span>`); setNear(null);
      ui.innerHTML = `<div class="ui-overlay em-low"><div class="ui-panel wide em-order${signs ? ' signs' : ''}"><h2 class="ui-title">${esc(title)}</h2><div class="em-slots"></div><div class="em-tiles"></div><div class="ui-row"><button class="ui-btn ghost em-later">${signs ? 'Read my pages' : 'Later'}</button><button class="ui-btn primary big em-try">Try it</button></div></div></div>`;
      const draw = () => {
        $('.em-slots').innerHTML = Array.from({ length: n }, (_, i) => `<button data-s="${i}" class="${pick[i] === undefined ? '' : 'full'}">${pick[i] === undefined ? i + 1 : face(pick[i])}</button>`).join('');
        $('.em-tiles').innerHTML = items.map((_, i) => `<button data-i="${i}" ${!again && pick.includes(i) ? 'disabled' : ''}>${face(i)}</button>`).join(''); $('.em-try').disabled = pick.length < n;
        $$('.em-tiles button').forEach(b => click(b, () => { if (pick.length >= n) return; const i = +b.dataset.i; pick.push(i); if (again) sound.tone([262, 392, 587][i], 0.7, 'triangle', 0.3); else sound.tok(); draw(); }));
        $$('.em-slots button').forEach(b => click(b, () => { if (pick[+b.dataset.s] === undefined) return; pick.splice(+b.dataset.s, 1); sound.pop(); draw(); }));
      };
      const end = v => { ui.innerHTML = ''; sound.pop(); ok(v); }; draw(); click($('.em-later'), () => { if (signs) later = () => openBook('pages'); end(null); }); click($('.em-try'), () => end(pick));
    });
  }
  const pageHTML = n => `<div class="em-page"><h2>${PAGES[n].title}</h2>${PAGES[n].lines.map(l => `<p>${rich(l)}</p>`).join('')}<div class="em-sym"><svg viewBox="0 0 60 60">${SYMBOLS[n]}</svg><span>A strange sign. What could it be for?</span></div></div>`;
  function showPage(n, ok) { ui.innerHTML = `<div class="ui-overlay"><div class="em-pagebox">${pageHTML(n)}<button class="ui-btn primary big">Keep it safe</button></div></div>`; click($('.ui-btn'), () => { sound.pop(); ui.innerHTML = ''; ok(); }); }
  function theEnd(ok) {
    const r = RIDES.filter(q => q[3](me.F)).length;
    ui.innerHTML = `<div class="ui-overlay em-end"><div class="ui-panel wide"><div class="ui-kicker">The Edge of the Map</div><h1 class="ui-title">The End</h1><img src="${thumb(me.look)}" alt=""><p class="em-read"><b>${esc(me.name)}</b> went past the edge of the map and brought the water back.</p><div class="em-stats"><div><b>7</b>pages</div><div><b>${r}</b>of 12 rides</div><div><b>${me.got.length}</b>of ${TREASURES.length} treasures</div></div><p class="ui-sub">The world is still yours. Captain Wren is home, by the barn.</p><button class="ui-btn primary big">Keep exploring</button></div></div>`;
    click($('.ui-btn'), () => { sound.pop(); ui.innerHTML = ''; ok(); });
  }
  const close = () => { ui.innerHTML = ''; paused = false; last = performance.now(); };
  function panel(html, cls = '') { paused = true; back = false; held.clear(); burn = false; goal = null; ui.innerHTML = `<div class="ui-overlay"><div class="ui-panel wide ${cls}"><button class="ui-btn round small em-x" aria-label="Close">${icon('close')}</button>${html}</div></div>`; click($('.em-x'), () => { sound.pop(); close(); }); }
  function openMuseum() { later = () => panel(`<div class="ui-kicker">Kettle Town Museum</div><h2 class="ui-title">${me.got.length} of ${TREASURES.length} treasures</h2><div class="em-mus">${TREASURES.map(t => { const g = me.got.includes(t.id); return `<div class="${g ? 'got' : ''}" style="--c:${swatch(t.c)}"><i>${g ? icon('star') : '?'}</i><b>${g ? esc(t.name) : 'Empty shelf'}</b><small>${g ? esc(t.say) : `Somewhere near ${esc(NEAR[t.at])}`}</small></div>`; }).join('')}</div>`); }
  function openBook(tab = 'todo', pg = 0) {
    $('.em-book', hud)?.classList.remove('new');
    const T3 = [['todo', 'Remember'], ['pages', 'Pages'], ['rides', 'Rides'], ['wild', 'Animals'], ['log', 'Heard']], have = [1, 2, 3, 4, 5, 6, 7].filter(i => me.F['page' + i]); if (!have.includes(pg)) pg = have[have.length - 1] || 0;
    const body = tab === 'todo' ? (me.todo.length ? `<ul class="em-todo">${[...me.todo].reverse().map(t => `<li class="${t.done ? 'done' : ''}">${t.done ? icon('check') : '<i></i>'}<span>${esc(t.text)}</span></li>`).join('')}</ul>` : '<p class="em-read">Nothing yet.</p>')
      : tab === 'log' ? `<div class="em-log">${[...me.log].reverse().map(l => `<p>${l.w ? `<small>${esc(l.w)}</small>` : ''}${rich(l.t)}</p>`).join('') || '<p>Nobody has told you anything yet.</p>'}</div>`
        : tab === 'wild' ? `<p class="em-read">You have spotted <b>${(me.animals || []).length}</b> of ${SPOT.length}.</p><div class="em-rides em-wild">${[...SPOT].sort((a, b) => (me.animals || []).includes(b) - (me.animals || []).includes(a)).map(k => { const ok = (me.animals || []).includes(k), s = SPECIES[k]; return `<div class="${ok ? 'got' : ''}"><i>${ok ? icon('check') : '?'}</i><b>${ok ? esc(s.name) : '???'}</b><small>${ok ? esc(s.fact) : 'Look in ' + esc(s.in)}</small></div>`; }).join('')}</div>`
        : tab === 'rides' ? `<div class="em-rides">${RIDES.map(([id, name, need, ok, seen]) => `<div class="${ok(me.F) ? 'got' : ''}"><i>${ok(me.F) ? icon('check') : '?'}</i><b>${ok(me.F) || seen(me.F) ? name : '???'}</b><small>${ok(me.F) ? 'Yours for good' : seen(me.F) ? (id === 'glider' ? `Needs 5 feathers. You have ${feathers(me.F)}.` : 'Needs something') : 'Not found yet'}</small></div>`).join('')}</div>`
          : `<div class="em-pgs">${[1, 2, 3, 4, 5, 6, 7].map(i => `<button data-p="${i}" class="${i === pg ? 'on' : ''}" ${have.includes(i) ? '' : 'disabled'} aria-label="Page ${i}">${have.includes(i) ? `<svg viewBox="0 0 60 60">${SYMBOLS[i]}</svg>` : '?'}</button>`).join('')}</div>${pg ? pageHTML(pg) : '<p class="em-read">All 7 pages are missing. Where could they be?</p>'}`;
    panel(`<div class="ui-kicker">Captain Wren's journal</div><div class="ui-seg em-seg">${T3.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="em-scroll">${body}</div>`, 'em-bookp');
    $$('.em-seg button').forEach(b => click(b, () => { sound.pop(); openBook(b.dataset.t); })); $$('.em-pgs button').forEach(b => click(b, () => { sound.pop(); openBook('pages', +b.dataset.p); }));
  }
  // --- the bag. Every picture is the real clay thing
  const pics = {}; let pscene = null, pcam = null;
  function clayPic(k, geo, turn = 0.5, out = 150) {
    if (!pics[k]) {
      if (!pscene) { pscene = new THREE.Scene(); pscene.background = new THREE.Color(0x3d4460); pscene.add(new THREE.HemisphereLight(0xf0faff, 0xe8b890, 1.7)); const d = new THREE.DirectionalLight(0xfff0d8, 2.4); d.position.set(-3, 5, 5); pscene.add(d); pcam = new THREE.PerspectiveCamera(26, 1, 0.1, 40); }
      const g = geo(), m = new THREE.Mesh(g, world.small); g.computeBoundingSphere(); const b = g.boundingSphere, h = new THREE.Group(); m.position.copy(b.center).multiplyScalar(-1); h.add(m); h.rotation.set(0.28, turn, 0); pscene.add(h); const D = b.radius * 4.6 + 0.3; pcam.position.set(0, 0, D); pcam.lookAt(0, 0, 0);
      renderer.setPixelRatio(1); renderer.setSize(out, out, false); renderer.render(pscene, pcam); const o = document.createElement('canvas'); o.width = o.height = out; o.getContext('2d').drawImage(canvas, 0, 0, out, out); pics[k] = o.toDataURL('image/jpeg', 0.85); pscene.remove(h); g.dispose(); picked = 1;
    } return pics[k];
  }
  let picked = 0;
  function openBag(tab = 'things') {
    const F = me.F, v = q => (typeof q === 'function' ? q(F) : q), T2 = [['things', 'Things'], ['treasure', 'Treasures'], ['fish', 'Catches']], cell = (pic, name, sub, cls = '', n = 0) => `<div class="${cls}">${pic ? `<img src="${pic}" alt="">` : '<i>?</i>'}${n > 1 ? `<em>x${n}</em>` : ''}<b>${esc(name)}</b><small>${rich(sub)}</small></div>`;
    $('.em-bag', hud)?.classList.remove('new'); F.bagSeen = carrying(F).length; let body = '';
    if (tab === 'things') {
      const now = carrying(F), used = ITEMS.filter(i => i.has(F) && i.used && i.used(F)), item = i => cell(clayPic('i-' + i.id, i.geo, i.turn), v(i.name), `${i.what ? v(i.what) : ''}`, '', i.n ? i.n(F) : 0), pg = pageCount(F), sh = [[1, 'Ball'], [F.tall, 'Tall'], [F.flat, 'Flat']].filter((q, k) => (k ? q[0] : F.ball)).map(q => q[1]);
      const use = now.filter(i => !i.keep), keep = now.filter(i => i.keep), bar = (n, k) => `<div class="em-tankrow"><span>${n}</span><div><i style="width:${Math.round(clamp(k, 0, 1) * 100)}%"></i></div></div>`;
      body = (use.length ? `<h3>To use</h3><div class="em-bagg">${use.map(item).join('')}</div>` : `<p class="em-read">${now.length || used.length ? 'You have nothing left to use. Time to go **exploring**!'.replace(/\*\*(.+?)\*\*/, '<b>$1</b>') : 'Your bag is empty. Not for long!'}</p>`)
        + (F.fixed || F.car_ok ? `<h3>Fuel</h3>${F.fixed ? bar('Balloon gas', me.fuel) : ''}${F.car_ok ? bar('Car petrol', F.petrolLeft ?? 1) : ''}` : '')
        + (keep.length || pg || sh.length ? `<h3>Always with you</h3><div class="em-bagg">${pg ? `<div class="em-pgcell"><svg viewBox="0 0 60 60">${SYMBOLS[pg ? [1, 2, 3, 4, 5, 6, 7].find(i => F['page' + i]) : 1]}</svg><b>Journal pages</b><small>${pg} of 7</small></div>` : ''}${keep.map(item).join('')}${sh.length ? `<div><i>${icon('star')}</i><b>Clay shapes</b><small>${sh.join(', ')}</small></div>` : ''}</div>` : '')
        + (used.length ? `<h3>Used</h3><div class="em-bagg">${used.map(i => cell(clayPic('i-' + i.id, i.geo, i.turn), v(i.name), i.done, 'used')).join('')}</div>` : '');
    } else if (tab === 'treasure') body = `<p class="em-read">You have <b>${me.got.length}</b> of ${TREASURES.length} treasures.</p><div class="em-bagg">${TREASURES.filter(t => me.got.includes(t.id)).map(t => cell(clayPic('t-' + t.id, () => treasureModel(t)), t.name, t.say)).join('')}</div>`;
    else { const got = me.fish || [], all = Object.keys(FISH); body = `<p class="em-read">You have caught <b>${got.length}</b> of ${all.length}. Look for a fishing rod.</p><div class="em-bagg">${all.map(k => (got.includes(k) ? cell(clayPic('f-' + k, () => fishGeo(k), 1.1), FISH[k].name, FISH[k].say) : cell('', '???', FISH[k].in === 'any' ? 'It could be **anywhere**' : 'Near ' + { bog: 'Bubble Bog', rock: 'Lookout Rock', peaks: 'a hole in the ice' }[FISH[k].in], 'none'))).join('')}</div>`; }
    if (picked) { picked = 0; resize(); }
    panel(`<div class="ui-kicker">${esc(me.name)}'s bag</div><div class="ui-seg em-seg">${T2.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="em-scroll">${body}</div>`, 'em-bookp em-bagp'); $$('.em-seg button').forEach(b => click(b, () => { sound.pop(); openBag(b.dataset.t); }));
  }
  function openPause() {
    if (busy) return;
    panel(`<div class="ui-kicker">${esc(me.name)}</div><h2 class="ui-title">Paused</h2><p class="ui-sub">Your game saves by itself.</p><div class="em-col"><button class="ui-btn primary big a">${icon('play')}Keep exploring</button><button class="ui-btn b">Call Pip to tow me home</button><button class="ui-btn c">${db.prefs.music ? 'Music: on' : 'Music: off'}</button><button class="ui-btn o">${me.solo ? 'Play with others: off' : 'Play with others: on'}</button>${pals.hidden() ? '<button class="ui-btn u">Show hidden explorers</button>' : ''}<button class="ui-btn d">Change explorer</button></div><p class="em-hint">${TOUCH ? 'Tap to walk. Drag to look round. Pinch to zoom.' : 'Click to walk, or use the arrow keys. Drag to look round. Space to talk.'}</p>`);
    click($('.a'), () => { sound.pop(); close(); }); click($('.b'), () => { close(); callPip(); });
    click($('.c'), e => { db.prefs.music = !db.prefs.music; store(db); playMusic(); e.target.textContent = db.prefs.music ? 'Music: on' : 'Music: off'; });
    click($('.o'), e => { me.solo = me.solo ? 0 : 1; touch(); sound.pop(); if (me.solo) pals.close(); else pals.open(); e.target.textContent = me.solo ? 'Play with others: off' : 'Play with others: on'; }); if ($('.u')) click($('.u'), e => { pals.unhide(); sound.pop(); e.target.remove(); });
    click($('.d'), () => { pals.close(); if (fly) { setZone(null); land(BARN.x, BARN.z, true); } if (rides.on && !rides.hop(false, true)) { rides.stop(); rides.reset(true); arriveAt(BARN.x, BARN.z + 4); } rides.stop(); setZone(zoneAt(hero.position.x)); save(); paused = false; showShelf(); });
  }

let mapBase = null;
  function openMap() {
    panel(`<h2 class="ui-title em-mt">My map</h2><div class="em-mapw"><canvas class="em-mapc"></canvas></div>${[...pals.dots.keys()].some(u => pals.isPal(u)) ? '<div class="em-visit"></div>' : ''}<p class="em-hint">${zone ? `You are in **${ZONES[zone].name}**.`.replace(/\*\*(.+?)\*\*/, '<b>$1</b>') : 'Tap the map to plant a flag. Tap a flag to pick it up.'}</p>`, 'em-mapp');
    { const w = $('.em-visit'); if (w) for (const u of pals.dots.keys()) if (pals.isPal(u)) { const b = document.createElement('button'); b.className = 'ui-btn small'; b.textContent = `Go to ${pals.nameOf(u)}`; click(b, () => visit(u)); w.append(b); } }
    // the map grows as you explore: only show the part you have seen
    let i0 = 99, i1 = 0, j0 = 99, j1 = 0; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (seenAt(i, j)) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    i0 = Math.max(0, i0 - 2); j0 = Math.max(0, j0 - 2); i1 = Math.min(GX, i1 + 3); j1 = Math.min(GZ, j1 + 3); if (i1 <= i0) { i0 = 30; i1 = 40; j0 = 18; j1 = 26; }
    const c = $('.em-mapc'), x = c.getContext('2d'), w0 = (i1 - i0) * CELL, h0 = (j1 - j0) * CELL, availW = Math.min(root.clientWidth - 80, 1100), availH = root.clientHeight * (root.clientHeight < 480 ? 0.66 : 0.62), px1 = Math.max(Math.min(availW / w0, availH / h0), Math.min(1.35, availH / h0)), PR = Math.min(2, devicePixelRatio || 1), sx = Math.min(px1, 6) * PR;
    const ox = BOUNDS.x0 + i0 * CELL, oz = BOUNDS.z0 + j0 * CELL, W = c.width = Math.round(w0 * sx), HH = c.height = Math.round(h0 * sx), X = a => (a - ox) * sx, Z = a => (a - oz) * sx, U = PR; c.style.width = W / PR + 'px'; c.style.height = HH / PR + 'px';
    if (!mapBase) {
      const { NX, NZ, landColors: K, heights: H } = world; mapBase = document.createElement('canvas'); mapBase.width = NX; mapBase.height = NZ;
      const q = mapBase.getContext('2d'), im = q.createImageData(NX, NZ), s = v => 255 * Math.pow(clamp(v, 0, 1), 1 / 2.2);
      for (let i = 0; i < NX * NZ; i++) { const sea = H[i] < 0.1, shade = i > NX ? clamp((H[i] - H[i - NX - 1]) * 14, -46, 46) : 0, edge = sea && H[i] > -1.2; im.data.set(sea ? (edge ? [150, 214, 226, 255] : [104, 188, 216, 255]) : [s(K[i * 3]) + shade, s(K[i * 3 + 1]) + shade, s(K[i * 3 + 2]) + shade, 255], i * 4); }
      q.putImageData(im, 0, 0);
    }
    const dot = (a, b, col, r) => { x.fillStyle = col; x.strokeStyle = '#fff'; x.lineWidth = 2.5 * U; x.beginPath(); x.arc(X(a), Z(b), r * U, 0, 7); x.fill(); x.stroke(); };
    const draw = () => {
      const o = document.createElement('canvas'); o.width = W; o.height = HH; const g = o.getContext('2d'), m = document.createElement('canvas'); m.width = GX; m.height = GZ; const mg = m.getContext('2d'), full = [X(BOUNDS.x0), Z(BOUNDS.z0), GX * CELL * sx, GZ * CELL * sx];
      mg.fillStyle = '#000'; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (seenAt(i, j)) mg.fillRect(i, j, 1, 1);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m, ...full); g.globalCompositeOperation = 'source-in'; g.drawImage(mapBase, ...full);
      x.fillStyle = '#f3e2bd'; x.fillRect(0, 0, W, HH); x.strokeStyle = 'rgba(150,110,60,.14)'; x.lineWidth = U; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(W * i / 6, 0); x.lineTo(W * i / 6, HH); x.moveTo(0, HH * i / 6); x.lineTo(W, HH * i / 6); x.stroke(); }
      x.drawImage(o, 0, 0);
      const F = me.F; for (const [id, col, ok] of [['car', '#f0483e', F.car], ['bike', '#2fbf71', F.bike], ['boat', '#2f7fe0', F.boat]]) if (ok) dot(rides.R[id].x, rides.R[id].z, col, 5);
      if (F.sawBalloon && !zoneAt(world.balloon.position.x)) dot(world.balloon.position.x, world.balloon.position.z, '#ff9a2b', 7);
      x.textAlign = 'center'; x.lineJoin = 'round'; x.font = `800 ${15 * U}px Nunito, sans-serif`; const put = [];
      for (const p of PLACES) { if (!F['at-' + p.id] || (p.x > 1000 && p.mx === undefined)) continue; const t = p.name.replace(/^the /, ''), w = x.measureText(t).width / 2 + 5 * U, px = clamp(X(p.mx ?? p.x), w, W - w); let pz = clamp(Z(p.mz ?? p.z) - 12 * U, 18 * U, HH - 6 * U); for (let k = 0; k < 8 && put.some(q => Math.abs(q[0] - px) < q[2] + w && Math.abs(q[1] - pz) < 17 * U); k++) pz += 9 * U; put.push([px, pz, w]); x.lineWidth = 4 * U; x.strokeStyle = '#fff8e6'; x.strokeText(t, px, pz); x.fillStyle = p.mx !== undefined ? '#5a3fa0' : '#4a3020'; x.fillText(t, px, pz); }
      for (const [a, b] of me.flags) { const px = X(a), pz = Z(b), u = U * 0.6; x.lineWidth = 5 * u; x.strokeStyle = '#5a3a26'; x.beginPath(); x.moveTo(px, pz); x.lineTo(px, pz - 40 * u); x.stroke(); x.fillStyle = '#f0483e'; x.beginPath(); x.moveTo(px + 2 * u, pz - 42 * u); x.lineTo(px + 32 * u, pz - 31 * u); x.lineTo(px + 2 * u, pz - 20 * u); x.fill(); }
      for (const [u, d] of pals.dots) if (!d.zone) { const f = pals.isPal(u); dot(d.x, d.z, swatch(COLORS[d.c]), f ? 8 : 5); if (f) { x.lineWidth = 4 * U; x.strokeStyle = '#fff'; x.fillStyle = '#c2410c'; const t = pals.nameOf(u); x.strokeText(t, X(d.x), Z(d.z) + 24 * U); x.fillText(t, X(d.x), Z(d.z) + 24 * U); } }
      const q = zone && PLACES.find(p => p.id === 'z' + zone), p = zone ? { x: q.mx ?? -112, z: q.mz ?? -34 } : hero.position, h = fly || zone ? 0 : hero.rotation.y, u = U * 0.62; x.save(); x.translate(X(p.x), Z(p.z)); x.rotate(Math.PI - h); x.fillStyle = swatch(COLORS[me.look.color]); x.strokeStyle = '#fff'; x.lineWidth = 6 * u; x.beginPath(); x.moveTo(0, -22 * u); x.lineTo(15 * u, 15 * u); x.lineTo(0, 7 * u); x.lineTo(-15 * u, 15 * u); x.closePath(); x.stroke(); x.fill(); x.restore();
    };
    draw(); const wrap = $('.em-mapw'); wrap.scrollLeft = (X(zone ? 0 : hero.position.x) / PR) - wrap.clientWidth / 2;
    c.addEventListener('click', e => {
      const b = c.getBoundingClientRect(), a = (e.clientX - b.left) / b.width * W, d = (e.clientY - b.top) / b.height * HH;
      const i = me.flags.findIndex(f => Math.hypot(X(f[0]) + 5 * U - a, Z(f[1]) - 13 * U - d) < 20 * U);
      if (i >= 0) me.flags.splice(i, 1); else if (me.flags.length < 12) me.flags.push([Math.round(a / sx + ox), Math.round(d / sx + oz)]);
      sound.tok(); touch(); draw();
    });
  }

  // --- playing with others
  // what everyone else needs to draw you: bits (sit, cheer, hold on, hidden), colour, and the ride you drive
  const KIND = { car: 'car', bike: 'bike', sledge: 'sledge', boat: 'boat', whale: 'whale', subdeep: 'sub' };
  function myState() {
    const c = me.look.draw ? me.look.draw.c : me.look.color, a = acts.pose || {}, B = pals.S.board, r = rides.rail; if (fly) return { kind: 'balloon', o: world.balloon, f: 0, c }; if (B) return { kind: B.kind, o: (r && r.obj) || B.o, f: 0, c };
    if (rides.on) return { kind: KIND[rides.on], o: rides.R[rides.on].obj, f: 0, c }; if (rides.air) return { kind: 'glider', o: rides.glider, f: 0, c };
    return { kind: null, o: null, c, f: (a.sit ? 1 : 0) | (a.cheer || cheerT > 0 ? 2 : 0) | (a.hold || r ? 4 : 0) | (hero.visible ? 0 : 8) };
  }
  function openTalk() {
    const n = pals.size; panel(`<div class="ui-kicker">Say something</div><div class="em-says">${SAY.map((q, i) => `<button data-i="${i}">${esc(q[0])}</button>`).join('')}</div><p class="em-hint">${n ? `<b>${n}</b> other explorer${n === 1 ? ' is' : 's are'} out there. Look for coloured dots on your map.` : 'Nobody else is out there just now.'}</p>`, 'em-talkp'); $$('.em-says button').forEach(b => click(b, () => { close(); pals.say(+b.dataset.i); }));
  }
  // Pip can take you to a saved friend, if you have been to that place before
  async function visit(u) {
    const d = pals.dots.get(u), name = pals.nameOf(u); if (!d || busy || moving() || fly || acts.on) { close(); toast('Hop off first.'); return; } close();
    if (d.zone && !me.F['at-z' + d.zone]) { busy = true; await speak('pip', `${name} is in a place you have not found yet: **${ZONES[d.zone].name}**. Find the way, or hop in with somebody!`); busy = false; sayEl.innerHTML = ''; return; }
    busy = true; await speak('pip', `Going to see **${name}**? Grab the rope!`); await dim(1); const p = pals.all.get(u)?.cur || d; setZone(zoneAt(p.x)); arriveAt(p.x, p.z); await dim(0); busy = false; save();
  }

  // --- balloon
  function takeOff() {
    const b = world.balloon.position; goal = null; fly = { x: b.x, y: b.y, z: b.z, vx: 0, vy: 2.2, vz: 0, t: 0, top: b.y, from: b.y }; balloonHit.x = 9999; setNear(null); hud.classList.add('flying'); view.dist = 19; view.pitch = 0.36; sound.whoosh();
    if (!me.F.flown) toast('**Hold** the button to go up. **Let go** to sink.', true);
  }
  function stepFly(dt) {
    const f = fly; f.t += dt; const auto = f.t < 1.6, b = (burn || held.has(' ') || held.has('ArrowUp') || held.has('w')) && me.fuel > 0;
    if (b) { me.fuel = Math.max(0, me.fuel - dt / (me.F.bigtank ? BIG : BURN)); touch(); if (!me.fuel) toast('The gas has run out. You are drifting down.', true); }
    f.vy += ((b ? 5.2 : auto ? 2.4 : -2.3) - f.vy) * Math.min(1, dt * 1.15); if (f.y > (me.F.bigtank ? 84 : 66) && f.vy > 0) f.vy *= 1 - dt * 6;
    const g = Math.max(ground(f.x, f.z), 0), hi = smooth(26, 31, f.y), lo = smooth(8, 11, f.y);
    let wx = (1 - hi) * lerp(1, 7.2, lo), wz = -hi * 7.6;
    if (f.x > 50 && f.x < ROCK.x + 8) wz += (1 - hi) * lo * clamp((ROCK.z - f.z) * 0.12, -2, 2);
    if (f.z < -50) wx += hi * clamp((PEAKS.x - f.x) * 0.12, -2, 2);
    if (f.x > 45) { const far = hi * clamp((f.x - 45) / 30, 0, 1); wx -= far * 8; wz *= 1 - far * 0.45; } // from the coast or the rock, high wind still curls round to the peaks
    if (me.F.bigtank) { // the top wind goes to the Sky Islands
      const top = smooth(66, 71, f.y), dx = SKYPORT[0] - f.x, dz = SKYPORT[1] - f.z, l = Math.hypot(dx, dz) || 1; wx = lerp(wx, dx / l * 10, top); wz = lerp(wz, dz / l * 10, top);
      if (top > 0.4 && !f.told) { f.told = 1; toast('The **top wind** has got you! Stay up here.', true); } if (top > 0.2 && l < 27) return skyward();
    }
    // calm air over the two landing spots when you let go
    const calm = !b && f.y - g < 14 && (Math.hypot(f.x - ROCK.x, f.z - ROCK.z) < 15 || Math.hypot(f.x - PEAKS.x, f.z - PEAKS.z) < 36) ? 0.16 : 1; wx *= calm; wz *= calm;
    if (f.y - g < 1.2 && !b) { wx *= 0.3; wz *= 0.3; }
    f.vx += (wx - f.vx) * Math.min(1, dt * 1.1); f.vz += (wz - f.vz) * Math.min(1, dt * 1.1);
    f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; f.top = Math.max(f.top, f.y);
    const g2 = Math.max(ground(f.x, f.z), 0);
    if (f.y < g2) { f.y = g2; if (f.vy < 0) f.vy = 0; }
    const k = Math.floor(T * 12) / 12, B = world.balloon; B.position.set(f.x, f.y, f.z); B.rotation.set(Math.sin(k * 0.9) * 0.02 + f.vz * 0.008, 0, Math.sin(k * 1.1) * 0.02 - f.vx * 0.008);
    B.userData.flame.visible = b; B.userData.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1); if (b && Math.random() < dt * 9) sound.noise(0.16, 500, 0.12);
    hero.position.set(f.x, f.y + 0.1, f.z); hero.rotation.y = lerpA(hero.rotation.y, Math.atan2(f.vx, f.vz), dt * 2);
    const gas = $('.em-gas i', hud); if (gas) { gas.style.width = me.fuel * 100 + '%'; gas.classList.toggle('low', me.fuel < 0.25); }
    const dr = $('.em-drift', hud), txt = Math.hypot(f.vx, f.vz) < 2.2 ? 'Calm air' : me.F.bigtank && f.y > 69 ? 'Top wind' : Math.abs(f.vx) > Math.abs(f.vz) ? (f.vx > 0 ? 'Drifting east' : 'Drifting west') : f.vz < 0 ? 'Drifting north' : 'Drifting south'; if (dr && dr.textContent !== txt) dr.textContent = txt;
    if (f.x > BOUNDS.x1 - 6 || f.x < BOUNDS.x0 + 6 || f.z < BOUNDS.z0 + 6 || f.z > BOUNDS.z1 - 6) {
      const n = pageCount(me.F); if (f.z < BOUNDS.z0 + 6 && n === 7 && me.F.compass) return northward();
      return rescue(n === 7 && f.z < 0 ? 'Stop! You will get **lost** out here! You need something that shows the way. Did somebody have a **compass**?' : 'Whoa there! That is the **edge of the map**. It is not safe out here. Not yet.');
    }
    if (f.t > 3 && !b && f.y <= g2 + 0.05) {
      if (isSea(f.x, f.z)) return rescue('Splash! Lucky I was passing. Hold on, I will tow you home.');
      if (slope(f.x, f.z) < 0.7 && !world.colliders.some(c => c !== balloonHit && Math.hypot(c.x - f.x, c.z - f.z) < c.r + 0.9)) return land(f.x, f.z);
      const e = 1, dx = ground(f.x + e, f.z) - ground(f.x - e, f.z), dz = ground(f.x, f.z + e) - ground(f.x, f.z - e), l = Math.hypot(dx, dz) || 1; f.x -= dx / l * dt * 3 + (l < 0.2 ? dt * 2 : 0); f.z -= dz / l * dt * 3; // slide to somewhere flat
    }
  }
  const lerpA = (a, b, t) => { const d = ((b - a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; return a + d * Math.min(1, t); };
  function land(x, z, quiet) {
    placeBalloon(x, z); const by = ground(x, z); world.balloon.userData.flame.visible = false; fly = null; burn = false; hud.classList.remove('flying'); view.dist = 11; view.pitch = 0.46;
    let px = x, pz = z + 2.6; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 2.6 + i * 0.12, q = x + Math.sin(a) * r, w = z + Math.cos(a) * r; if (canStand(q, w) && !world.colliders.some(c => Math.hypot(c.x - q, c.z - w) < c.r + 0.4)) { px = q; pz = w; break; } }
    me.F.flown = 1; if (quiet) { hero.position.set(px, ground(px, pz), pz); face(x, z); facing += Math.PI; look(); save(); } else { hero.position.set(x, by + 0.1, z); face(px, pz); hero.rotation.y = facing; leap([px, pz]); }
    if (!quiet) { sound.bump(); const p = PLACES.find(q => Math.hypot(q.x - x, q.z - z) < q.r); if (!p) toast('Safe landing! Out you hop.'); }
  }
  async function skyward() {
    busy = true; fly.stop = 1; await dim(1); setZone('sky'); const x = ZONES.sky.x; fly = null; burn = false; hud.classList.remove('flying'); world.balloon.userData.flame.visible = false; placeBalloon(x - 4, 30); me.F.flown = 1; arriveAt(x - 1, 27); hero.rotation.y = facing = Math.PI; view.yaw = 0.3; await dim(0); busy = false; save();
  }
  async function northward() {
    busy = true; fly.stop = 1; await dim(1); await speak(null, 'You fly past the **edge of the map**.'); await speak(null, me.F.done ? 'The compass knows the way.' : 'There is only white mist. The compass starts to **glow**.'); if (!me.F.done) await speak(null, 'North. North. And then, far below... a **light**.');
    setZone('source'); const x = ZONES.source.x; fly = null; burn = false; hud.classList.remove('flying'); world.balloon.userData.flame.visible = false; placeBalloon(x + 3, 36); arriveAt(x, 31); hero.rotation.y = facing = Math.PI; view.yaw = 0.2; await dim(0); busy = false; talker = null; save();
  }
  async function rescue(line) { const f = fly; if (!f || busy) return; f.stop = 1; busy = true; await speak('pip', line); await home(); }
  async function callPip() { if (busy || paused || rides.air) return; if (pals.with) pals.leave(); busy = true; if (fly) fly.stop = 1; setNear(null); await speak('pip', zone ? 'You called? How did you get in **here**? Never mind. Grab the rope.' : me.F.fixed ? "You called? Grab the rope. I'll tow you and the balloon home." : "You called? Hop on. I'll take you home."); await home(); }
  async function home() {
    await dim(1); if (!alive || !me) return; rides.stop(); if (pals.with) pals.leave(); pals.S.board = null; seated = false; me.F.trainUp = 0; me.F.pumpAt = 'town'; for (const id in rides.R) { const r = rides.R[id]; if (id !== 'car' || me.F.car_ok) rides.park(r, ...r.D.home(me.F)); } setZone(null); rideHud(null);
    if (me.F.fixed) land(BARN.x, BARN.z, true); else hero.position.set(2.5, ground(2.5, 9.5), 9.5);
    view.at.copy(hero.position).y += 1.4; busy = false; talker = null; goal = null; fadeEl.classList.remove('on'); save();
  }

  // no petrol left: Pip tows you and the car to the nearest pump
  async function noPetrol() {
    if (busy) return; busy = true; sound.tone(90, 0.5, 'sawtooth', 0.1, 40); await speak(null, 'Cough... cough... **putt**. The needle is on **E**.'); await speak('pip', 'Run out? Happens to everyone. Hold on, I will tow you to the **pump**.'); await dim(1); if (!alive || !me) return;
    const k = me.F.pumpAt = hero.position.x < -130 ? 'sands' : 'town'; rides.stop(); rides.park(rides.R.car, ...PUMPS[k]); rideHud(null); if (k === 'town') arriveAt(47, 6.5); else arriveAt(-211, 18); await dim(0); busy = false; save();
  }

  // --- walking
  const cool = (x, z) => !hotSand(x, z) || pals.car(x, z) || Math.hypot(rides.R.car.x - x, rides.R.car.z - z) < 13; // hot sand: stay by the car
  let ouch = 0; const free = (x, z) => { if (!canStand(x, z)) return false; if (zone || cool(x, z) || !cool(hero.position.x, hero.position.z)) return true; if (T > ouch) { ouch = T + 5; toast(me.F.car_ok ? '**Ow! Hot sand!** Stay close to the car.' : '**Ow! Hot, hot, hot!** You can\'t walk on this. You need some **wheels**.'); sound.squelch(); } return false; };
  function stepWalk(dt) {
    const p = hero.position; let dx = 0, dz = 0;
    if (!busy) {
      const kx = (held.has('ArrowRight') || held.has('d') ? 1 : 0) - (held.has('ArrowLeft') || held.has('a') ? 1 : 0), kz = (held.has('ArrowDown') || held.has('s') ? 1 : 0) - (held.has('ArrowUp') || held.has('w') ? 1 : 0);
      if (kx || kz) { goal = null; pals.unfollow(); const l = Math.hypot(kx, kz), c = Math.cos(view.yaw), s = Math.sin(view.yaw); dx = (kx * c + kz * s) / l; dz = (-kx * s + kz * c) / l; if (T - view.touched > 1.2) view.yaw -= kx * dt * 0.7; }
      else if (goal) {
        if (goal.thing) { goal.x = goal.thing.x; goal.z = goal.thing.z; }
        dx = goal.x - p.x; dz = goal.z - p.z; const d = Math.hypot(dx, dz), stop = goal.thing ? Math.max(1.6, goal.thing.r * 0.72) : 0.25;
        if (d < stop) { const t = goal.thing; goal = null; dx = dz = 0; if (t && !gone(t)) use(t); } else { dx /= d; dz /= d; }
      }
    }
    const want = dx || dz ? 1 : 0; speed += (want - speed) * Math.min(1, dt * 9);
    if (want) {
      facing = Math.atan2(dx, dz); const v = WALK * speed * dt, ox = p.x, oz = p.z; let moved = false;
      for (const a of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), s = Math.sin(a), nx = p.x + (dx * c - dz * s) * v, nz = p.z + (dx * s + dz * c) * v; if (free(nx, nz) || (!free(p.x, p.z) && ground(nx, nz) > ground(p.x, p.z) - 0.5)) { p.x = nx; p.z = nz; moved = true; break; } }
      for (let n = 0; n < 2; n++) for (const c of world.colliders) { const ex = p.x - c.x, ez = p.z - c.z, d = Math.hypot(ex, ez), R = c.r + 0.42; if (d < R && d > 0.001) { // push out, and slip round the side
        const nx = c.x + ex / d * R, nz = c.z + ez / d * R, side = (dx * -ez + dz * ex) >= 0 ? 1 : -1; const tx = nx + -ez / d * side * v * 0.5, tz = nz + ex / d * side * v * 0.5; if (free(tx, tz)) { p.x = tx; p.z = tz; } else if (free(nx, nz)) { p.x = nx; p.z = nz; } } }
      const got = Math.hypot(p.x - ox, p.z - oz); if (goal) { const d = Math.hypot(goal.x - p.x, goal.z - p.z); if (d > (goal.best ?? 1e9) - 0.02) stuck += dt; else { stuck = 0; goal.best = d; } if (stuck > 0.9) { goal = null; stuck = 0; } }
      steps += got; if (steps > 1.5) { steps = 0; sound.tone(150 + Math.random() * 40, 0.05, 'sine', 0.05, 90); } if (got) touch(); void moved;
    }
    p.y = lerp(p.y, ground(p.x, p.z) + lift + (zone === 'moon' || acts.boing > 0 ? Math.abs(Math.sin(T * 3.4)) * (acts.boing > 0 ? 1.9 : 1.1) * speed : 0), Math.min(1, dt * (lift ? 60 : 14))); hero.rotation.y = lerpA(hero.rotation.y, facing, dt * 11);
    // follow round behind, gently
    if (want && goal && T - view.touched > 2.5) { const back = facing + Math.PI, d = ((back - view.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; if (Math.abs(d) < 2.4) view.yaw += d * dt * 0.55; }
    if (busy) return;
    for (const t of TREASURES) if (!t.hidden && !me.got.includes(t.id) && Math.hypot(t.x - p.x, t.z - p.z) < 1.5) { found(t); return; }
    if (!zone) for (const f of world.feathers) if (!me.F['feather' + f.n] && Math.hypot(f.x - p.x, f.z - p.z) < 1.5) { feather(f); return; }
    $('.em-glide', hud)?.classList.toggle('on', !!rides.ready());
    let best = null, bd = 1e9; for (const t of world.things) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < t.r && d / Math.min(t.r, 5) < bd && !gone(t)) { bd = d / Math.min(t.r, 5); best = t; } } setNear(best);
  }
async function found(t) { busy = true; goal = null; setNear(null); await gain(t); busy = false; save(); }
  async function gain(t) {
    if (me.got.includes(t.id)) return; me.got.push(t.id); if (world.treasures[t.id]) world.treasures[t.id].visible = false; sound.win(); cheerT = 1.6; save();
    await speak(null, `You found **${t.name}**! That is ${me.got.length} of ${TREASURES.length} treasures.`); await speak(null, t.say);
    const h = PARTS.hat.find(q => q[2] === me.got.length); if (h) await card('New hat', h[1], 'Try it on at the **clay table** in Kettle Town.', 'Nice!');
    if (me.got.length === TREASURES.length) await card('Every single one!', 'You found all the treasures', `The museum is **full**. Nobody has ever done that before. Not even Captain Wren.`, 'Wow!');
  }
  async function feather(f) {
    busy = true; goal = null; me.F['feather' + f.n] = 1; sound.win(); cheerT = 1.2; refresh(); setNear(null); const n = feathers(me.F); await speak(null, `A big orange **feather**! You have ${n} of 5.`); if (n === 1 && !me.F.glider) await speak(null, 'It is as long as your arm. What could you do with **five** of these?'); if (n === 5) { await speak(null, me.F.glider ? 'That is all 5. The **glider** needs these!' : 'That is all 5. There is something with **wings**, near the windmill.'); }
    busy = false; save();
  }

  // ---------------------------------------------------------------- fingers, mouse, keys
  const ptr = new Map(); let drag = null, pinch = 0;
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  canvas.addEventListener('pointerdown', e => { if (sk) { if (skP !== null) return; skP = e.pointerId; try { canvas.setPointerCapture(skP); } catch (x) { /* */ } return sk.down(e); } ptr.set(e.pointerId, e); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } if (mode === 'play' && (rides?.on || rides?.air) && !finger) setFinger(e); if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; else { drag = null; pinch = 0; } });
  canvas.addEventListener('pointermove', e => {
    if (sk) { if (e.pointerId === skP) for (const q of (e.getCoalescedEvents ? e.getCoalescedEvents() : [])) sk.move(q); if (e.pointerId === skP) sk.move(e); return; }
    const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ptr.set(e.pointerId, e); if (finger && finger.id === e.pointerId) { setFinger(e); return; } if (rides && moving() && !pals.with) return;
    if (mode === 'maker' || mode === 'shelf') { spin += dx * 0.012; return; }
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) view.dist = clamp(view.dist * pinch / d, 6, 26); pinch = d; return; }
    if (drag) { drag.far += Math.hypot(dx, dy); if (drag.far > 9) { view.yaw -= dx * 0.0065; view.pitch = clamp(view.pitch + dy * 0.004, 0.12, 1.2); view.touched = T; } }
  });
  let skP = null;
  function setFinger(e) { const b = canvas.getBoundingClientRect(); finger = { id: e.pointerId, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }; }
  const up = e => { if (finger && finger.id === e.pointerId) finger = null; if (e.pointerId === skP) { skP = null; if (sk) return sk.up(e.type === 'pointercancel'); } const had = ptr.delete(e.pointerId); pinch = 0; if (had && drag && drag.far <= 9 && performance.now() - drag.t < 600 && e.type === 'pointerup' && mode === 'play') tapAt(e.clientX, e.clientY); if (!ptr.size) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + e.deltaY * 0.001), 6, 26); }, { passive: false });
  function tapAt(cx, cy) {
    if (busy && !sayEl.innerHTML) return; if (busy) { answer && answer('Enter'); return; } if (paused) return;
    const b = canvas.getBoundingClientRect(), W = b.width, H = b.height, sx = cx - b.left, sy = cy - b.top; { const q = pals.hit(sx, sy, W, H); if (q) { sound.pop(); pals.menu(q); return; } } pals.menu(null); if (fly || moving()) return; pals.unfollow();
    let hit = null, hd = 58; for (const t of world.things) { if (gone(t)) continue; v3.set(t.x, t.y + 1.2, t.z); if (v3.distanceTo(cam.position) > 60) continue; v3.project(cam); if (v3.z > 1) continue; const d = Math.hypot((v3.x + 1) / 2 * W - sx, (1 - v3.y) / 2 * H - sy); if (d < Math.min(hd, t.prop ? 34 : 58)) { hd = d; hit = t; } }
    v2.set(sx / W * 2 - 1, 1 - sy / H * 2); ray.setFromCamera(v2, cam); const q = ray.intersectObjects(zone ? world.zones[zone].floors : world.land.children, false)[0];
    if (!hit && !q) return; stuck = 0; goal = hit ? { x: hit.x, z: hit.z, thing: hit } : { x: q.point.x, z: q.point.z };
    marker.position.set(goal.x, ground(goal.x, goal.z) + 0.12, goal.z); marker.userData.t = 1; sound.tok();
  }
  const onKey = e => {
    if (mode !== 'play' || e.target.tagName === 'INPUT') return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.type === 'keyup') { held.delete(k); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    if (ui.innerHTML) { if (e.key === 'Escape' && $('.em-x')) close(); return; }
    if (answer) { answer(k); return; }
    if (btns) { const i = k === ' ' ? 0 : k === 'Enter' || k === 'e' ? $('.em-act', hud).children.length - 1 : +k - 1; if (i >= 0 && i < $('.em-act', hud).children.length) btns(i); return; }
    if (busy) return; if (k === 'b') return openBag(); if (k === 't' && pals.on) return openTalk(); if (k === 'r' && pals.S.lift) return pals.hopIn(pals.S.lift); if (pals.with && (k === 'e' || k === 'Enter')) return pals.hopOff();
    if (k === 'Escape' || k === 'p') return openPause(); if (k === 'm') return openMap(); if (k === 'j') return openBook();
    if (!fly && !moving() && (k === ' ' || k === 'Enter' || k === 'e')) { if (near) use(near); return; }
    if (rides.on) { if (k === ' ') { rides.jump(); return; } if (k === 'e' || k === 'Enter') { rides.hop(); return; } }
    held.add(k);
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey); const blur = () => { held.clear(); back = false; burn = false; finger = null; }; addEventListener('blur', blur);
  const ro = new ResizeObserver(resize); ro.observe(root);

  // ---------------------------------------------------------------- loop
  const camTo = new THREE.Vector3(), slow = { n: 0, t: 0, lv: 0 };
  function frame(now) {
    raf = requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(raw, 0.05); last = now; T += dt;
    boil.value.setScalar(Math.floor(T * 5) * 0.137 % 1); // the prints shimmer, like each frame was touched by hand
    if (mode === 'play' && world && me) {
      if (!paused) tick(dt); renderer.render(scene, cam);
      // too slow? make it lighter
      if (raw < 0.3 && !PARAMS.has('eq')) { slow.n++; slow.t += raw; if (slow.n >= 100) { const a = slow.t / slow.n; slow.n = slow.t = 0; if (a > 0.03 && slow.lv < 3) { slow.lv++; if (slow.lv === 1) dpr = Math.min(dpr, 1); if (slow.lv === 2) { sun.castShadow = false; } if (slow.lv === 3) dpr = 0.75; resize(); } } }
    } else if (sk) { sk.frame(dt); renderer.render(sk.scene, rcam); } else {
      squish = Math.max(0, squish - dt * 2.6); if (doll) { const s = Math.sin(squish * 9) * squish * 0.22; doll.scale.set(1 + s, 1 - s, 1 + s); doll.rotation.y = lerpA(doll.rotation.y, 0.25 + spin, dt * 8); posePerson(doll, T); doll.position.x = mode === 'shelf' && rcam.aspect > 1.05 ? 1.15 : 0; }
      const tl = rcam.aspect < 1.05; rcam.up.set(0, 1, 0); rcam.position.set(0, 2.1, tl ? 7.6 : 6.6); rcam.lookAt(0, mode === 'shelf' && tl ? 1.7 : 1.05, 0); renderer.render(room, rcam);
    }
  }
  function tick(dt) {
    world.eye = hero.position; life.tick(dt); const place = zone ? world.zones[zone].group : world.main; for (const f of place.userData.live || []) f(T, dt); if (!zone || zone === 'sunken') rides.idle(T);
    for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t = Math.min(1, w.t + dt / w.sec); w.f(w.t); if (w.t >= 1) { tweens.splice(i, 1); w.ok(); } }
    pals.tick(dt); const was = moving(); if (fly && !fly.stop) stepFly(dt); if (!fly && !(was && busy && !rides.rail)) rides.step(dt); acts.step(dt); if (!fly && !was && !moving() && !acts.on) stepWalk(dt); if (fly && !fly.stop && was) rides.stop();
    if (rides.on === 'car') { const g = $('.em-petrol i', hud); if (g) { g.style.width = me.F.petrolLeft * 100 + '%'; g.classList.toggle('low', me.F.petrolLeft < 0.25); } }
    cheerT = Math.max(0, cheerT - dt); talking = Math.max(0, talking - dt); shake = Math.max(0, shake - dt);
    const mood = pals.pose(); if (acts.pose || acts.on) posePerson(hero, T, acts.pose || {}); else if (!fly && !was) posePerson(hero, T, { speed, cheer: mood === 'cheer' ? 1 : Math.min(1, cheerT * 2), talk: mood === 'wave' ? 1 : 0 }); else posePerson(hero, T, { sit: (rides.on && rides.on !== 'subdeep') || (pals.with && pals.S.sit) ? 1 : 0, talk: mood === 'wave' ? 1 : 0, cheer: mood === 'cheer' || rides.air || rides.rail?.o.hang ? 1 : 0 });
    for (const id in world.people) { const g = world.people[id], u = g.userData, wx = g.position.x + (u.ox || 0), d = Math.hypot(wx - hero.position.x, g.position.z - hero.position.z); if (d > 90) { if (d > 1000) continue; if (g.visible && !u.far) { u.far = 1; g.visible = false; } continue; } if (u.far) { u.far = 0; g.visible = !PEOPLE[id].if || !!PEOPLE[id].if(me.F); } if (!g.visible || d > 55) continue; u.wait = d < 3.2 || g === talker; const gait = u.wait ? 0 : u.go || 0; if (d > 9) u.hi = 0; else if (d < 6.5 && !u.hi && !u.busy) { u.hi = 1; u.wave = T + 1.5; } const to = u.busy || gait ? u.home : d < 7 && !fly ? Math.atan2(hero.position.x - wx, hero.position.z - g.position.z) : u.home; g.rotation.y = lerpA(g.rotation.y, to, dt * 4); posePerson(g, T, { speed: gait, cheer: u.busy ? 1 : 0, off: PEOPLE[id].x, talk: (g === talker && talking > 0) || u.wave > T ? 1 : 0 }); }
    if (filling) { flat = Math.min(1, flat + dt / 2.6); world.balloon.userData.setFull(flat); if (flat >= 1) { const f = filling; filling = null; f(); } }
    if (marker.userData.t > 0) { marker.userData.t -= dt * 1.4; const s = Math.max(0.01, marker.userData.t); marker.visible = true; marker.scale.set(1.5 - s * 0.6, 1, 1.5 - s * 0.6); marker.material.opacity = Math.min(1, s * 1.6); } else marker.visible = false;
    // camera
    const p = hero.position, F = view.focus; let dist = view.dist;
    if (F) { camTo.set(F.x, F.y, F.z); dist = F.d; } else if (talker) { v3.copy(talker.position).x += talker.userData.ox || 0; camTo.lerpVectors(p, v3, 0.5); camTo.y += 1.1; dist = Math.min(dist, 7.5); } else { camTo.copy(p); camTo.y += fly ? 3.6 : rides.rail?.o.hide ? 2.6 : 1.5; }
    view.at.lerp(camTo, 1 - Math.exp(-dt * (was ? 11 : fly ? 6 : 7))); view.now = lerp(view.now ?? dist, dist, Math.min(1, dt * 3));
    // in a cave, come closer instead of going through the wall
    let pull = 1; if (zone && zone !== 'sky') for (; pull > 0.4; pull -= 0.1) { const q = Math.cos(view.pitch) * view.now * pull; if (ground(view.at.x + Math.sin(view.yaw) * q, view.at.z + Math.cos(view.yaw) * q) + 0.8 < view.at.y + Math.sin(view.pitch) * view.now * pull) break; } view.pull = lerp(view.pull ?? 1, pull, Math.min(1, dt * 6));
    const L = view.now * view.pull, cp = Math.cos(view.pitch) * L; cam.position.set(view.at.x + Math.sin(view.yaw) * cp, view.at.y + Math.sin(view.pitch) * L, view.at.z + Math.cos(view.yaw) * cp);
    cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 1.1, 0.8); if (shake) { cam.position.x += Math.sin(T * 70) * shake * 0.25; cam.position.y += Math.cos(T * 83) * shake * 0.25; }
    cam.lookAt(view.at); if (peeping && peeping.at) { cam.position.set(...peeping.from); cam.position.x += Math.sin(T * 0.4) * 2; cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 2); cam.lookAt(...peeping.at); } const portrait = cam.aspect < 1; if (busy && portrait) cam.rotateX(-0.12);
    const n = $('.em-compass svg', hud); if (n) n.style.transform = `rotate(${view.yaw}rad)`;
    const tx = 72 / Q.shadow; sun.target.position.set(Math.round(view.at.x / tx) * tx, view.at.y, Math.round(view.at.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(life.dir, 80);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('.em-toast', hud)?.classList.remove('on'); }
    seenT -= dt; if (seenT < 0) { seenT = 0.4; look(); } if (dirty) { dirty += dt; if (dirty > 4) save(); }
  }
  let seenT = 0, waiting = null;

  // ---------------------------------------------------------------- start
  const loadingHTML = () => '<div class="ui-overlay"><div class="ui-panel"><div class="ui-kicker">The Edge of the Map</div><h1 class="ui-title">Squashing the clay</h1><div class="em-bar"><i></i></div></div></div>';
  resize(); showShelf(); raf = requestAnimationFrame(frame);
  (async () => {
    try {
      await new Promise(r => setTimeout(r, 60));
      const w = await buildWorld(scene, Q, f => { const b = $('.em-bar i'); if (b) b.style.width = f * 100 + '%'; }); if (!alive) return;
      balloonHit = { x: BARN.x, z: BARN.z, r: 1.35 }; w.colliders.push(balloonHit); balloonThing = { id: 'balloon', x: BARN.x, z: BARN.z, y: 3, r: 3.8, label: 'Balloon' }; w.things.push(balloonThing);
      marker = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 8, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true })); marker.userData.t = 0; scene.add(marker);
      world = w;
      rides = makeRides({ scene, world, view, held, get back() { return back; }, stuck: () => { $('.em-back2', hud)?.classList.add('hint'); toast('Stuck? Hold **Go back**.'); }, get me() { return me; }, get F() { return me.F; }, get hero() { return hero; }, get T() { return T; }, get finger() { return finger; }, toast, touch, shake: v => { shake = Math.max(shake, v); }, fade: on => fadeEl.classList.toggle('on', on), hud: id => rideHud(id), landed, leap, empty: noPetrol, lost: async line => { if (busy) return; busy = true; await speak('pip', line); await home(); } });
      pals = makePals({ scene, cam, world, rides, view, sound, toast, tween, touch, refresh, root, hud, low: Q.shadow <= 1024, dim, setZone, leap, puff: rides.puff, rideHud, cheer: () => G.cheer(), pages: () => me.F.done || (pageCount(me.F) === 7), goTo: (x, z) => { if (x === null) { goal = null; return; } goal = { x, z }; stuck = 0; }, bring: async (x, z) => { busy = true; await dim(1); setZone(zoneAt(x)); arriveAt(x, z); await dim(0); busy = false; save(); }, lost: async line => { if (busy) return; busy = true; await speak('pip', line); await home(); }, mine: myState, moving: () => !!(fly || moving() || acts.on), get me() { return me; }, get hero() { return hero; }, get zone() { return zone; }, get T() { return T; }, get busy() { return busy; } });
      acts = makeActs({ scene, get pals() { return pals; }, world, rides, view, sound, tween, toast, touch, buttons, rest, look, dim, puff: rides.puff, say: (...a) => G.say(...a), ask: (...a) => G.ask(...a), shake: v => { shake = Math.max(shake, v); }, cheer: () => G.cheer(), peep: v => { peeping = v; root.classList.toggle('peep', !!v); if (v) view.peepT = 0; }, get me() { return me; }, get F() { return me.F; }, get hero() { return hero; }, get T() { return T; }, get zone() { return zone; }, get busy() { return busy; } });
      life = makeLife({ shared: () => pals.clock(), scene, cam, world, Q, sun, hemi, sound, toast, view, spotted, people: PEOPLE, puff: rides.puff, get me() { return me; }, get F() { return me.F; }, get hero() { return hero; }, get zone() { return zone; }, get T() { return T; }, get riding() { return !!rides.on; }, get high() { return !!(fly || rides.air || rides.rail); }, get wants() { return goal && goal.thing; }, get dimmed() { return fadeEl.classList.contains('on'); } });
      if (waiting) { const e = waiting; waiting = null; startPlay(e); }
    } catch (e) { console.error(e); ui.innerHTML = '<div class="ui-overlay"><div class="ui-panel"><h2 class="ui-title">Something went wrong</h2><p class="ui-sub">Go back to the menu and try again.</p></div></div>'; }
  })();
  if (PARAMS.has('eotm')) window.__eotm = { THREE, scene, cam, rcam, view, renderer, get me() { return me; }, get sk() { return sk; }, get hero() { return hero; }, get world() { return world; }, get fly() { return fly; }, get busy() { return busy; }, get goal() { return goal; }, get near() { return near && near.id; }, get rides() { return rides; }, get zone() { return zone; }, get life() { return life; }, get acts() { return acts; }, get pals() { return pals; }, openTalk, openBag, setZone, refresh, G, hotSand, moving, setBurn: v => { burn = v; }, go: (x, z) => { goal = { x, z }; stuck = 0; }, tp: (x, z) => { const q = zoneAt(x); if (q !== zone) setZone(q); hero.position.set(x, ground(x, z), z); view.at.copy(hero.position); }, tick, startPlay, ground, canStand };

  return () => {
    save(); shut(); pals?.dispose(); alive = false; cancelAnimationFrame(raf); ro.disconnect(); music.pause(); music.src = '';
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', onHide);
    for (const s of [scene, room]) s.traverse(o => { if (o.geometry) o.geometry.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); css.remove();
  };
}
const ICON = {
  chat: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 5.500h16a1.500 1.500 0 0 1 1.500 1.500v8.500A1.500 1.500 0 0 1 20 17h-8l-5 4v-4H4a1.500 1.500 0 0 1-1.500-1.500V7A1.500 1.500 0 0 1 4 5.500z"/><path d="M8 11.300h.01M12 11.300h.01M16 11.300h.01"/></svg>',
  bag: '<svg class="ic" viewBox="0 0 24 24"><path d="M5 10.500a7 7 0 0 1 14 0V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 4.200V3.500A1.500 1.500 0 0 1 10.500 2h3A1.500 1.500 0 0 1 15 3.500v.7M8 21v-5.500h8V21M9 10.500h6"/></svg>',
  pencil: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20l1.500-5L16 4.500l3.500 3.500L9 18.500z"/></svg>',
  map: '<svg class="ic" viewBox="0 0 24 24"><path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.5-.5 6.5-.2 8.5 1.5 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20"/></svg>',
  flame: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3c.8 3.600 5.500 5.600 5.500 11a5.500 5.500 0 0 1-11 0c0-2.300 1.200-3.600 2.200-4.800.4 1.600 1.200 2.300 1.900 2.600C10.200 8.600 10.500 5.500 12 3z"/></svg>',
};
