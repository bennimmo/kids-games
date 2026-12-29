// The Edge of the Map: a clay world to explore.
//
// Make an explorer, walk about, read, remember, and find what each ride needs.
// Files: clay.js (the clay look + shapes), explorer.js (clay people), world.js (land, places, models),
// story.js (every word, people, scripts), save.js (saved explorers), game.js (this: screens, walking, flying).
import * as THREE from '../../js/vendor/three.module.min.js';
import { icon } from '../../js/engine/icons.js';
import { sound } from '../../js/engine/sound.js';
import { clayMaterial, box, ball, put, join, clamp, lerp, smooth } from './clay.js';
import { PARTS, TOGGLES, COLORS, BLUE, swatch, randomLook, cleanLook, buildPerson, posePerson, disposePerson, boil } from './explorer.js';
import { buildWorld, ground, slope, canStand, isSea, BOUNDS, BARN, PEAKS, ROCK, TREASURES } from './world.js';
import { PEOPLE, PLACES, SCRIPTS, PAGE_ONE } from './story.js';
import { openSketch } from './sketch.js';
import { load, store, fresh, MAX } from './save.js';

const PARAMS = new URLSearchParams(location.search);
const TOUCH = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
const CELL = 10, GX = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), GZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
const WALK = 6.6, BURN = 26; // seconds of burner in a full tank

function quality() {
  const small = Math.min(screen.width, screen.height) < 520, lv = PARAMS.get('eq') || (small ? 'low' : TOUCH ? 'mid' : 'high');
  return { low: { dpr: 1.35, shadow: 1024, scatter: 0.7, aa: false }, mid: { dpr: 1.5, shadow: 1536, scatter: 0.9, aa: true }, high: { dpr: 2, shadow: 2048, scatter: 1.1, aa: true } }[lv];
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
  scene.add(new THREE.HemisphereLight(0xe6f5ff, 0xe0b080, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 170 }); scene.add(sun, sun.target);
  const SUN = new THREE.Vector3(-0.55, 0.85, 0.5).normalize();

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
    if (me.pos && hero && mode === 'play' && !fly) me.pos = [hero.position.x, hero.position.z].map(v => +v.toFixed(1));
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
      <div class="em-cards">${list.map(e => `<button class="em-card" data-id="${e.id}"><img src="${thumb(e.look)}" alt=""><b>${esc(e.name)}</b><small>${e.F.page1 ? 1 : 0} of 7 pages · ${e.got.length} treasure${e.got.length === 1 ? '' : 's'}</small>${editing ? `<i class="em-del">${icon('trash')}</i>` : ''}</button>`).join('')}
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
    const finish = () => { E.name = E.name.trim() || 'Blue'; E.look = cleanLook(L); sound.win(); ui.innerHTML = ''; if (back) { dressHero(); backToGame(); syncTank(); save(); } else startPlay(E); };
    const next = () => { if (back || tab === 'name') return finish(); tab = TABS[TABS.findIndex(t => t[0] === tab) + 1][0]; opts.scrollTop = 0; sound.pop(); draw(); };
    $$('.em-tabs button').forEach(b => click(b, () => { tab = b.dataset.t; opts.scrollTop = 0; sound.pop(); draw(); }));
    click($('.em-next'), next); click($('.em-dice'), () => { L = randomLook(have); change(); });
    click($('.em-back'), () => { if (drawn) openDraw(E, null, back); else if (back) backToGame(); else showShelf(); });
    if (drawn) { $('.em-dice').remove(); $('.em-tabs').remove(); }
    draw();
  }

  // ---------------------------------------------------------------- playing
  const view = { yaw: 0, pitch: 0.46, dist: 11, at: new THREE.Vector3(), touched: 0, focus: null };
  let goal = null, stuck = 0, speed = 0, facing = 0, busy = false, burn = false, fly = null, near = null, cheerT = 0, talker = null, steps = 0, flat = 1, paused = false;
  const held = new Set();
  let balloonHit = null, balloonThing = null, marker = null;

  function dressHero() { const p = hero && hero.position.clone(), r = hero ? hero.rotation.y : 0; if (hero) { scene.remove(hero); disposePerson(hero); } hero = buildPerson(me.look); if (p) hero.position.copy(p); hero.rotation.y = r; scene.add(hero); }
  const hold = new THREE.Group(); // the tank on your back
  function startPlay(e) {
    if (!world) { waiting = e; ui.innerHTML = loadingHTML(); return; }
    me = e; mode = 'play'; ui.innerHTML = ''; showDoll(null); frameRoom(); hero && scene.remove(hero); hero = null; dressHero();
    const p = me.pos || [2.5, 9.5]; hero.position.set(p[0], ground(...p), p[1]); hero.rotation.y = facing = me.pos ? 0 : 2.6; me.pos = p;
    view.yaw = 0.25; view.dist = 11; view.pitch = 0.46; view.at.copy(hero.position).y += 1.4; goal = null; fly = null; busy = false; paused = false; near = null; talker = null;
    for (const t of TREASURES) world.treasures[t.id].visible = !me.got.includes(t.id);
    const b = me.balloon || [BARN.x, BARN.z]; placeBalloon(b[0], b[1]); flat = me.F.fixed ? 1 : 0; world.balloon.userData.setFull(flat);
    syncTank(); buildHud(); look(); save(); playMusic();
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
    const p = hero.position, R = fly ? 34 + fly.y * 0.5 : 21; let s = null;
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (!seenAt(i, j) && Math.hypot(BOUNDS.x0 + (i + 0.5) * CELL - p.x, BOUNDS.z0 + (j + 0.5) * CELL - p.z) < R) { s = s || me.seen.split(''); s[j * GX + i] = '1'; }
    if (s) { me.seen = s.join(''); touch(); }
    if (!fly) for (const q of PLACES) if (!me.F['at-' + q.id] && Math.hypot(q.x - p.x, q.z - p.z) < q.r) { me.F['at-' + q.id] = 1; touch(); if (me.F.journal && q.id !== 'town') { toast(`You found ${q.name}!`); sound.win(); } }
  }

  // --- hud
  function buildHud() {
    hud.innerHTML = `<div class="em-right"><button class="ui-hud-btn em-map" aria-label="Map">${ICON.map}</button><button class="ui-hud-btn em-book" aria-label="Journal">${ICON.book}</button><button class="ui-hud-btn em-pause" aria-label="Pause">${icon('pause')}</button><div class="em-compass"><i>N</i><svg viewBox="0 0 40 40"><path d="M20 5l6 15h-12z" fill="#ff5a4a"/><path d="M20 35l6-15h-12z" fill="#fff"/></svg></div></div>
      <div class="em-toast"></div><div class="em-act"></div>
      <div class="em-fly"><div class="em-gas"><span>Gas</span><div><i></i></div></div><div class="em-drift"></div><button class="em-burn">${ICON.flame}<b>Hold to go up</b></button><button class="ui-btn small em-pip">Call Pip</button></div>`;
    click($('.em-map', hud), () => !busy && openMap()); click($('.em-book', hud), () => !busy && openBook()); click($('.em-pause', hud), openPause);
    click($('.em-pip', hud), () => callPip());
    const b = $('.em-burn', hud), on = e => { e.preventDefault(); e.stopPropagation(); burn = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ } }, off = () => { burn = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault());
    near = null; hud.classList.toggle('flying', !!fly);
  }
  let toastT = 0;
  function toast(s, long) { const t = $('.em-toast', hud); if (!t) return; t.innerHTML = rich(s); t.classList.add('on'); toastT = long ? 6 : 3.2; }
  function labelOf(t) { if (t.id !== 'balloon') return t.label; return me.F.tank === 'full' ? 'Fill the balloon' : me.F.fixed && me.fuel > 0.3 ? 'Climb in' : 'Look at the balloon'; }
  const gone = t => (t.id === 'tank' && me.F.tank) || (t.id === 'tank' && !me.F.sawBalloon) || (t.id.startsWith('dig-') && me.F.page1);
  function setNear(t) {
    const lab = t && labelOf(t); if (near === t && (!t || t._lab === lab)) return; near = t; const a = $('.em-act', hud); if (!a) return;
    if (!t) { a.innerHTML = ''; return; } t._lab = lab;
    a.innerHTML = `<button class="ui-btn primary big">${esc(lab)}</button>`; click(a.firstChild, () => use(t));
  }
  function use(t) { if (busy || fly || paused) return; goal = null; held.clear(); sound.pop(); face(t.x, t.z); run(t.id, t); }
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
    showPage: p => new Promise(ok => showPage(p, ok)),
    theEnd: () => card('To be continued', 'You found page 1 of 7!', `More places, more rides and more pages are on the way. There is still plenty to find here. You have ${me.got.length} of ${TREASURES.length} treasures.`, 'Keep exploring'),
    async fillBalloon() {
      me.F.tank = 'empty'; const first = !me.F.fixed;
      sound.whoosh(); if (first) { view.focus = { x: BARN.x - 1, y: 4, z: BARN.z, d: 17 }; await new Promise(ok => { filling = ok; }); view.focus = null; }
      me.F.fixed = 1; me.fuel = 1; G.done('balloon'); sound.win(); G.cheer(); syncTank(); save();
      if (first) { await G.say(null, 'The balloon swells, and wobbles, and stands up **tall**.'); await card('New ride', 'Hot air balloon', 'It is yours for good. A full tank lasts for one good trip. Fill it again at any gold bubbles.', 'Brilliant!'); await G.say('juno', 'It works! It WORKS!', '**Low** wind goes to the coast. **High** wind goes to the peaks. Pip told me.'); }
      const i = await G.ask(null, 'Ready to take off?', ['Yes!', 'Not yet']); if (i === 0) G.takeOff();
    },
    takeOff() { later = takeOff; },
  };
  let later = null, filling = null, shake = 0;
  async function run(id, t) {
    const s = SCRIPTS[id]; if (!s || busy) return; busy = true; setNear(null); talker = t && t.person ? world.people[t.person] : null; const m = me;
    try { await s(G); } finally { if (alive && m === me) { busy = false; talker = null; view.focus = null; sayEl.innerHTML = ''; answer = null; syncTank(); save(); const f = later; later = null; if (f) f(); } }
  }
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
  const pageHTML = p => `<div class="em-page"><h2>${p.title}</h2>${p.lines.map(l => `<p>${rich(l)}</p>`).join('')}<div class="em-sym"><svg viewBox="0 0 60 60"><path d="M8 40c10-14 18-14 22 0s12 14 22 0" /><circle cx="30" cy="17" r="8"/><path d="M30 3v3M44 17h3M13 17h3"/></svg><span>A strange symbol. What could it mean?</span></div></div>`;
  function showPage(p, ok) { ui.innerHTML = `<div class="ui-overlay"><div class="em-pagebox">${pageHTML(p)}<button class="ui-btn primary big">Keep it safe</button></div></div>`; click($('.ui-btn'), () => { sound.pop(); ui.innerHTML = ''; ok(); }); }
  const close = () => { ui.innerHTML = ''; paused = false; last = performance.now(); };
  function panel(html, cls = '') { paused = true; held.clear(); burn = false; goal = null; ui.innerHTML = `<div class="ui-overlay"><div class="ui-panel wide ${cls}"><button class="ui-btn round small em-x" aria-label="Close">${icon('close')}</button>${html}</div></div>`; click($('.em-x'), () => { sound.pop(); close(); }); }
  function openMuseum() { later = () => panel(`<div class="ui-kicker">Kettle Town Museum</div><h2 class="ui-title">${me.got.length} of ${TREASURES.length} treasures</h2><div class="em-mus">${TREASURES.map(t => { const g = me.got.includes(t.id); return `<div class="${g ? 'got' : ''}" style="--c:${swatch(t.c)}"><i>${g ? icon('star') : '?'}</i><b>${g ? esc(t.name) : 'Empty shelf'}</b><small>${g ? esc(t.say) : `Somewhere near ${esc(({ town: 'Kettle Town', barn: 'the red barn', bog: 'Bubble Bog', wood: 'Deep Wood', coast: 'Wreck Coast', rock: 'Lookout Rock', peaks: 'Snowy Peaks' })[t.at])}`}</small></div>`; }).join('')}</div>`); }
  function openBook(tab = 'todo') {
    $('.em-book', hud)?.classList.remove('new');
    const T3 = [['todo', 'Remember'], ['log', 'What I heard'], ['pages', 'Pages']];
    const body = tab === 'todo' ? (me.todo.length ? `<ul class="em-todo">${[...me.todo].reverse().map(t => `<li class="${t.done ? 'done' : ''}">${t.done ? icon('check') : '<i></i>'}<span>${esc(t.text)}</span></li>`).join('')}</ul>` : '<p class="em-read">Nothing yet.</p>')
      : tab === 'log' ? `<div class="em-log">${[...me.log].reverse().map(l => `<p>${l.w ? `<small>${esc(l.w)}</small>` : ''}${rich(l.t)}</p>`).join('') || '<p>Nobody has told you anything yet.</p>'}</div>`
        : me.F.page1 ? pageHTML(PAGE_ONE) + '<p class="ui-sub">6 pages to go.</p>' : '<p class="em-read">All 7 pages are missing. Where could they be?</p>';
    panel(`<div class="ui-kicker">Captain Wren's journal</div><div class="ui-seg em-seg">${T3.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="em-scroll">${body}</div>`, 'em-bookp');
    $$('.em-seg button').forEach(b => click(b, () => { sound.pop(); openBook(b.dataset.t); }));
  }
  function openPause() {
    if (busy) return;
    panel(`<div class="ui-kicker">${esc(me.name)}</div><h2 class="ui-title">Paused</h2><p class="ui-sub">Your game saves by itself.</p><div class="em-col"><button class="ui-btn primary big a">${icon('play')}Keep exploring</button><button class="ui-btn b">Call Pip to tow me home</button><button class="ui-btn c">${db.prefs.music ? 'Music: on' : 'Music: off'}</button><button class="ui-btn d">Change explorer</button></div><p class="em-hint">${TOUCH ? 'Tap to walk. Drag to look round. Pinch to zoom.' : 'Click to walk, or use the arrow keys. Drag to look round. Space to talk.'}</p>`);
    click($('.a'), () => { sound.pop(); close(); }); click($('.b'), () => { close(); callPip(); });
    click($('.c'), e => { db.prefs.music = !db.prefs.music; store(db); playMusic(); e.target.textContent = db.prefs.music ? 'Music: on' : 'Music: off'; });
    click($('.d'), () => { if (fly) land(BARN.x, BARN.z, true); save(); paused = false; showShelf(); });
  }

  let mapBase = null;
  function openMap() {
    panel(`<h2 class="ui-title em-mt">My map</h2><canvas class="em-mapc" width="${GX * 20}" height="${GZ * 20}"></canvas><p class="em-hint">Tap the map to plant a flag. Tap a flag to pick it up.</p>`, 'em-mapp');
    const c = $('.em-mapc'), x = c.getContext('2d'), W = c.width, HH = c.height, sx = W / (BOUNDS.x1 - BOUNDS.x0), X = a => (a - BOUNDS.x0) * sx, Z = a => (a - BOUNDS.z0) * sx;
    if (!mapBase) {
      const { NX, NZ, landColors: K, heights: H } = world; mapBase = document.createElement('canvas'); mapBase.width = NX; mapBase.height = NZ;
      const q = mapBase.getContext('2d'), im = q.createImageData(NX, NZ), s = v => 255 * Math.pow(clamp(v, 0, 1), 1 / 2.2);
      for (let i = 0; i < NX * NZ; i++) { const sea = H[i] < 0.1, shade = i > NX ? clamp((H[i] - H[i - NX - 1]) * 14, -46, 46) : 0, edge = sea && H[i] > -1.2; im.data.set(sea ? (edge ? [150, 214, 226, 255] : [104, 188, 216, 255]) : [s(K[i * 3]) + shade, s(K[i * 3 + 1]) + shade, s(K[i * 3 + 2]) + shade, 255], i * 4); }
      q.putImageData(im, 0, 0);
    }
    const draw = () => {
      const o = document.createElement('canvas'); o.width = W; o.height = HH; const g = o.getContext('2d'), m = document.createElement('canvas'); m.width = GX; m.height = GZ; const mg = m.getContext('2d');
      mg.fillStyle = '#000'; for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) if (seenAt(i, j)) mg.fillRect(i, j, 1, 1);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, W, HH); g.globalCompositeOperation = 'source-in'; g.drawImage(mapBase, 0, 0, W, HH);
      x.fillStyle = '#f3e2bd'; x.fillRect(0, 0, W, HH); x.strokeStyle = 'rgba(150,110,60,.14)'; x.lineWidth = 2; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(W * i / 6, 0); x.lineTo(W * i / 6, HH); x.moveTo(0, HH * i / 6); x.lineTo(W, HH * i / 6); x.stroke(); }
      x.drawImage(o, 0, 0);
      x.textAlign = 'center'; x.lineJoin = 'round'; x.font = '800 30px Nunito, sans-serif';
      for (const p of PLACES) if (me.F['at-' + p.id]) { const px = clamp(X(p.x), 100, W - 100), pz = Z(p.z) - 24; x.lineWidth = 8; x.strokeStyle = '#fff8e6'; x.strokeText(p.name, px, pz); x.fillStyle = '#4a3020'; x.fillText(p.name, px, pz); }
      for (const [a, b] of me.flags) { const px = X(a), pz = Z(b); x.lineWidth = 5; x.strokeStyle = '#5a3a26'; x.beginPath(); x.moveTo(px, pz); x.lineTo(px, pz - 40); x.stroke(); x.fillStyle = '#f0483e'; x.beginPath(); x.moveTo(px + 2, pz - 42); x.lineTo(px + 32, pz - 31); x.lineTo(px + 2, pz - 20); x.fill(); }
      if (me.F.sawBalloon) { const b = world.balloon.position, px = X(b.x), pz = Z(b.z); x.fillStyle = '#ff9a2b'; x.strokeStyle = '#fff'; x.lineWidth = 4; x.beginPath(); x.arc(px, pz - 14, 13, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#7a4b2e'; x.fillRect(px - 5, pz + 3, 10, 8); }
      const p = hero.position, h = fly ? 0 : hero.rotation.y; x.save(); x.translate(X(p.x), Z(p.z)); x.rotate(Math.PI - h); x.fillStyle = swatch(COLORS[me.look.color]); x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -22); x.lineTo(15, 15); x.lineTo(0, 7); x.lineTo(-15, 15); x.closePath(); x.stroke(); x.fill(); x.restore();
    };
    draw();
    c.addEventListener('pointerdown', e => {
      const b = c.getBoundingClientRect(), a = (e.clientX - b.left) / b.width * W, d = (e.clientY - b.top) / b.height * HH;
      const i = me.flags.findIndex(f => Math.hypot(X(f[0]) + 8 - a, Z(f[1]) - 22 - d) < 34);
      if (i >= 0) me.flags.splice(i, 1); else if (me.flags.length < 12) me.flags.push([Math.round(a / sx + BOUNDS.x0), Math.round(d / sx + BOUNDS.z0)]);
      sound.tok(); touch(); draw();
    });
  }

  // --- balloon
  function takeOff() {
    const b = world.balloon.position; goal = null; fly = { x: b.x, y: b.y, z: b.z, vx: 0, vy: 2.2, vz: 0, t: 0, top: b.y, from: b.y }; balloonHit.x = 9999; setNear(null); hud.classList.add('flying'); view.dist = 19; view.pitch = 0.36; sound.whoosh();
    if (!me.F.flown) toast('**Hold** the button to go up. **Let go** to sink.', true);
  }
  function stepFly(dt) {
    const f = fly; f.t += dt; const auto = f.t < 1.6, b = (burn || held.has(' ') || held.has('ArrowUp') || held.has('w')) && me.fuel > 0;
    if (b) { me.fuel = Math.max(0, me.fuel - dt / BURN); touch(); if (!me.fuel) toast('The gas has run out. You are drifting down.', true); }
    f.vy += ((b ? 5.2 : auto ? 2.4 : -2.3) - f.vy) * Math.min(1, dt * 1.15); if (f.y > 66 && f.vy > 0) f.vy *= 1 - dt * 6;
    const g = Math.max(ground(f.x, f.z), 0), hi = smooth(26, 31, f.y), lo = smooth(8, 11, f.y);
    let wx = (1 - hi) * lerp(1, 7.2, lo), wz = -hi * 7.6;
    if (f.x > 50 && f.x < ROCK.x + 8) wz += (1 - hi) * lo * clamp((ROCK.z - f.z) * 0.12, -2, 2);
    if (f.z < -50) wx += hi * clamp((PEAKS.x - f.x) * 0.12, -2, 2);
    if (f.x > 45) { const far = hi * clamp((f.x - 45) / 30, 0, 1); wx -= far * 8; wz *= 1 - far * 0.45; } // from the coast or the rock, high wind still curls round to the peaks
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
    const dr = $('.em-drift', hud), txt = Math.hypot(f.vx, f.vz) < 2.2 ? 'Calm air' : Math.abs(f.vx) > Math.abs(f.vz) ? (f.vx > 0 ? 'Drifting east' : 'Drifting west') : f.vz < 0 ? 'Drifting north' : 'Drifting south'; if (dr && dr.textContent !== txt) dr.textContent = txt;
    if (f.x > BOUNDS.x1 - 6 || f.x < BOUNDS.x0 + 6 || f.z < BOUNDS.z0 + 6 || f.z > BOUNDS.z1 - 6) return rescue('Whoa there! That is the **edge of the map**. It is not safe out here. Not yet.');
    if (f.t > 3 && !b && f.y <= g2 + 0.05) {
      if (isSea(f.x, f.z)) return rescue('Splash! Lucky I was passing. Hold on, I will tow you home.');
      if (slope(f.x, f.z) < 0.7 && !world.colliders.some(c => c !== balloonHit && Math.hypot(c.x - f.x, c.z - f.z) < c.r + 0.9)) return land(f.x, f.z);
      const e = 1, dx = ground(f.x + e, f.z) - ground(f.x - e, f.z), dz = ground(f.x, f.z + e) - ground(f.x, f.z - e), l = Math.hypot(dx, dz) || 1; f.x -= dx / l * dt * 3 + (l < 0.2 ? dt * 2 : 0); f.z -= dz / l * dt * 3; // slide to somewhere flat
    }
  }
  const lerpA = (a, b, t) => { const d = ((b - a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; return a + d * Math.min(1, t); };
  function land(x, z, quiet) {
    placeBalloon(x, z); world.balloon.userData.flame.visible = false; fly = null; burn = false; hud.classList.remove('flying'); view.dist = 11; view.pitch = 0.46;
    let px = x, pz = z + 2.6; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 2.6 + i * 0.12, q = x + Math.sin(a) * r, w = z + Math.cos(a) * r; if (canStand(q, w) && !world.colliders.some(c => Math.hypot(c.x - q, c.z - w) < c.r + 0.4)) { px = q; pz = w; break; } }
    hero.position.set(px, ground(px, pz), pz); face(x, z); facing += Math.PI; me.F.flown = 1; look(); save();
    if (!quiet) { sound.bump(); const p = PLACES.find(q => Math.hypot(q.x - x, q.z - z) < q.r); if (!p) toast('Safe landing! Out you hop.'); }
  }
  async function rescue(line) { const f = fly; if (!f || busy) return; f.stop = 1; busy = true; await speak('pip', line); await home(); }
  async function callPip() { if (busy || paused) return; busy = true; if (fly) fly.stop = 1; setNear(null); await speak('pip', me.F.fixed ? "You called? Grab the rope. I'll tow you and the balloon home." : "You called? Hop on. I'll take you home."); await home(); }
  async function home() {
    fadeEl.classList.add('on'); await new Promise(r => setTimeout(r, 500)); if (!alive || !me) return;
    if (me.F.fixed) land(BARN.x, BARN.z, true); else hero.position.set(2.5, ground(2.5, 9.5), 9.5);
    view.at.copy(hero.position).y += 1.4; busy = false; talker = null; goal = null; fadeEl.classList.remove('on'); save();
  }

  // --- walking
  const free = (x, z) => canStand(x, z);
  function stepWalk(dt) {
    const p = hero.position; let dx = 0, dz = 0;
    if (!busy) {
      const kx = (held.has('ArrowRight') || held.has('d') ? 1 : 0) - (held.has('ArrowLeft') || held.has('a') ? 1 : 0), kz = (held.has('ArrowDown') || held.has('s') ? 1 : 0) - (held.has('ArrowUp') || held.has('w') ? 1 : 0);
      if (kx || kz) { goal = null; const l = Math.hypot(kx, kz), c = Math.cos(view.yaw), s = Math.sin(view.yaw); dx = (kx * c + kz * s) / l; dz = (-kx * s + kz * c) / l; if (T - view.touched > 1.2) view.yaw -= kx * dt * 0.7; }
      else if (goal) {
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
    p.y = lerp(p.y, ground(p.x, p.z), Math.min(1, dt * 14)); hero.rotation.y = lerpA(hero.rotation.y, facing, dt * 11);
    // follow round behind, gently
    if (want && goal && T - view.touched > 2.5) { const back = facing + Math.PI, d = ((back - view.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; if (Math.abs(d) < 2.4) view.yaw += d * dt * 0.55; }
    if (busy) return;
    for (const t of TREASURES) if (!me.got.includes(t.id) && Math.hypot(t.x - p.x, t.z - p.z) < 1.5) { found(t); return; }
    let best = null, bd = 1e9; for (const t of world.things) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < t.r && d / t.r < bd && !gone(t)) { bd = d / t.r; best = t; } } setNear(best);
  }
  async function found(t) {
    busy = true; goal = null; me.got.push(t.id); world.treasures[t.id].visible = false; sound.win(); cheerT = 1.6; save(); setNear(null);
    await speak(null, `You found **${t.name}**! That is ${me.got.length} of ${TREASURES.length} treasures.`); await speak(null, t.say);
    const h = PARTS.hat.find(q => q[2] === me.got.length); if (h) await card('New hat', h[1], 'Try it on at the **clay table** in Kettle Town.', 'Nice!');
    busy = false; save();
  }

  // ---------------------------------------------------------------- fingers, mouse, keys
  const ptr = new Map(); let drag = null, pinch = 0;
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  canvas.addEventListener('pointerdown', e => { if (sk) { if (skP !== null) return; skP = e.pointerId; try { canvas.setPointerCapture(skP); } catch (x) { /* */ } return sk.down(e); } ptr.set(e.pointerId, e); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } if (ptr.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; else { drag = null; pinch = 0; } });
  canvas.addEventListener('pointermove', e => {
    if (sk) { if (e.pointerId === skP) for (const q of (e.getCoalescedEvents ? e.getCoalescedEvents() : [])) sk.move(q); if (e.pointerId === skP) sk.move(e); return; }
    const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ptr.set(e.pointerId, e);
    if (mode === 'maker' || mode === 'shelf') { spin += dx * 0.012; return; }
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) view.dist = clamp(view.dist * pinch / d, 6, 26); pinch = d; return; }
    if (drag) { drag.far += Math.hypot(dx, dy); if (drag.far > 9) { view.yaw -= dx * 0.0065; view.pitch = clamp(view.pitch + dy * 0.004, 0.12, 1.2); view.touched = T; } }
  });
  let skP = null;
  const up = e => { if (e.pointerId === skP) { skP = null; if (sk) return sk.up(e.type === 'pointercancel'); } const had = ptr.delete(e.pointerId); pinch = 0; if (had && drag && drag.far <= 9 && performance.now() - drag.t < 600 && e.type === 'pointerup' && mode === 'play') tapAt(e.clientX, e.clientY); if (!ptr.size) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.dist = clamp(view.dist * (1 + e.deltaY * 0.001), 6, 26); }, { passive: false });
  function tapAt(cx, cy) {
    if (busy && !sayEl.innerHTML) return; if (busy) { answer && answer('Enter'); return; } if (fly || paused) return;
    const b = canvas.getBoundingClientRect(), W = b.width, H = b.height, sx = cx - b.left, sy = cy - b.top;
    let hit = null, hd = 58; for (const t of world.things) { if (gone(t)) continue; v3.set(t.x, t.y + 1.2, t.z); if (v3.distanceTo(cam.position) > 60) continue; v3.project(cam); if (v3.z > 1) continue; const d = Math.hypot((v3.x + 1) / 2 * W - sx, (1 - v3.y) / 2 * H - sy); if (d < hd) { hd = d; hit = t; } }
    v2.set(sx / W * 2 - 1, 1 - sy / H * 2); ray.setFromCamera(v2, cam); const q = ray.intersectObjects(world.land.children, false)[0];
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
    if (busy) return;
    if (k === 'Escape' || k === 'p') return openPause(); if (k === 'm') return openMap(); if (k === 'j') return openBook();
    if (!fly && (k === ' ' || k === 'Enter' || k === 'e')) { if (near) use(near); return; }
    held.add(k);
  };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey); const blur = () => { held.clear(); burn = false; }; addEventListener('blur', blur);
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
    for (const f of world.live) f(T, dt);
    if (fly && !fly.stop) stepFly(dt); if (!fly) stepWalk(dt);
    cheerT = Math.max(0, cheerT - dt); talking = Math.max(0, talking - dt); shake = Math.max(0, shake - dt);
    if (!fly) posePerson(hero, T, { speed, cheer: Math.min(1, cheerT * 2) }); else posePerson(hero, T, { cheer: 0 });
    for (const id in world.people) { const g = world.people[id], d = g.position.distanceTo(hero.position); if (d > 60) continue; const to = d < 7 && !fly ? Math.atan2(hero.position.x - g.position.x, hero.position.z - g.position.z) : g.userData.home; g.rotation.y = lerpA(g.rotation.y, to, dt * 4); posePerson(g, T, { off: g.position.x, talk: g === talker && talking > 0 ? 1 : 0 }); }
    if (filling) { flat = Math.min(1, flat + dt / 2.6); world.balloon.userData.setFull(flat); if (flat >= 1) { const f = filling; filling = null; f(); } }
    if (marker.userData.t > 0) { marker.userData.t -= dt * 1.4; const s = Math.max(0.01, marker.userData.t); marker.visible = true; marker.scale.set(1.5 - s * 0.6, 1, 1.5 - s * 0.6); marker.material.opacity = Math.min(1, s * 1.6); } else marker.visible = false;
    // camera
    const p = hero.position, F = view.focus; let dist = view.dist;
    if (F) { camTo.set(F.x, F.y, F.z); dist = F.d; } else if (talker) { camTo.lerpVectors(p, talker.position, 0.5); camTo.y += 1.1; dist = Math.min(dist, 7.5); } else { camTo.copy(p); camTo.y += fly ? 3.6 : 1.5; }
    view.at.lerp(camTo, 1 - Math.exp(-dt * (fly ? 6 : 7))); view.now = lerp(view.now ?? dist, dist, Math.min(1, dt * 3));
    const cp = Math.cos(view.pitch) * view.now; cam.position.set(view.at.x + Math.sin(view.yaw) * cp, view.at.y + Math.sin(view.pitch) * view.now, view.at.z + Math.cos(view.yaw) * cp);
    cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z) + 1.1, 0.8); if (shake) { cam.position.x += Math.sin(T * 70) * shake * 0.25; cam.position.y += Math.cos(T * 83) * shake * 0.25; }
    cam.lookAt(view.at); const portrait = cam.aspect < 1; if (busy && portrait) cam.rotateX(-0.12);
    const n = $('.em-compass svg', hud); if (n) n.style.transform = `rotate(${view.yaw}rad)`;
    const tx = 72 / Q.shadow, s = fly ? 1 : 1; sun.target.position.set(Math.round(view.at.x / tx) * tx * s, view.at.y, Math.round(view.at.z / tx) * tx); sun.position.copy(sun.target.position).addScaledVector(SUN, 80);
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
      world = w; if (waiting) { const e = waiting; waiting = null; startPlay(e); }
    } catch (e) { console.error(e); ui.innerHTML = '<div class="ui-overlay"><div class="ui-panel"><h2 class="ui-title">Something went wrong</h2><p class="ui-sub">Go back to the menu and try again.</p></div></div>'; }
  })();
  if (PARAMS.has('eotm')) window.__eotm = { THREE, scene, cam, rcam, view, renderer, get me() { return me; }, get sk() { return sk; }, get hero() { return hero; }, get world() { return world; }, get fly() { return fly; }, get busy() { return busy; }, get goal() { return goal; }, get near() { return near && near.id; }, setBurn: v => { burn = v; }, go: (x, z) => { goal = { x, z }; stuck = 0; }, tp: (x, z) => { hero.position.set(x, ground(x, z), z); view.at.copy(hero.position); }, tick, startPlay, ground, canStand };

  return () => {
    save(); shut(); alive = false; cancelAnimationFrame(raf); ro.disconnect(); music.pause(); music.src = '';
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', onHide);
    for (const s of [scene, room]) s.traverse(o => { if (o.geometry) o.geometry.dispose(); }); renderer.dispose(); renderer.forceContextLoss(); css.remove();
  };
}
const ICON = {
  pencil: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 20l1.500-5L16 4.500l3.500 3.500L9 18.500z"/></svg>',
  map: '<svg class="ic" viewBox="0 0 24 24"><path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
  book: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 6.5C10 4.8 7 4.5 3.5 5v13.5c3.5-.5 6.5-.2 8.5 1.5 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20"/></svg>',
  flame: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3c.8 3.600 5.500 5.600 5.500 11a5.500 5.500 0 0 1-11 0c0-2.300 1.200-3.600 2.200-4.800.4 1.600 1.200 2.300 1.900 2.600C10.200 8.600 10.500 5.500 12 3z"/></svg>',
};
