// Bridge Builder – build a bridge across the gap, then watch the cars, vans and
// trucks try to drive over it. Drag from a dot to make a beam. Tap a beam to take it away.
// Road is what they drive on. Wood, steel and cables hold the road up.
// Press Test: beams go green → yellow → red as they strain, and snap if pushed too far.
import { createCanvas } from '../../js/engine/canvas.js';
import { startLoop } from '../../js/engine/loop.js';
import { sound } from '../../js/engine/sound.js';
import { icon } from '../../js/engine/icons.js';
import { LEVELS } from './levels.js';
import { createSim, STEP, MATERIALS, VEHICLES, beamLen, beamCost, keyOf } from './sim.js';

const WORLD_W = 40, WORLD_H = 22;
const STARS_KEY = 'bridge-builder:stars';
const DESIGN_KEY = 'bridge-builder:designs';
const HUD_H = 84;
const MAT_KEYS = ['road', 'wood', 'steel', 'cable'];

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
}
function save(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ok */ }
}

export function mount(stage) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./style.css', import.meta.url).href;
  document.head.appendChild(css);

  const view = createCanvas(stage);
  const { canvas, ctx } = view;
  const ui = document.createElement('div');
  ui.className = 'bb';
  stage.appendChild(ui);

  let stars = load(STARS_KEY, {});
  let designs = load(DESIGN_KEY, {});
  let levelIdx = 0, level = null;
  let beams = [];          // [{a:[x,y], b:[x,y], m}]
  let history = [];        // undo: [{add: beam} | {remove: beam, at} | {clear: beams}]
  let mat = 'road';
  let drag = null;         // { from, to, ok, why }
  let mode = 'menu';       // 'menu' | 'build' | 'test' | 'done'
  let sim = null, acc = 0, time = 0, endT = 0, slow = false;
  let particles = [], shake = 0;
  let tipShown = false;

  // ---------- helpers ----------
  const spent = () => beams.reduce((a, b) => a + beamCost(b), 0);
  const starsFor = cost => (cost <= level.stars[1] ? 3 : cost <= level.stars[0] ? 2 : 1);
  const unlocked = i => i === 0 || stars[i - 1] > 0 || stars[i] > 0;
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  const isAnchor = p => level.anchors.some(a => same(a, p));
  const money = n => '$' + n.toLocaleString('en-GB');

  // the camera fits the part of the world this level uses (bigger on phones)
  function bounds(lv) {
    const xs = lv.anchors.map(a => a[0]);
    const ys = lv.anchors.map(a => a[1]);
    const x0 = Math.max(0, Math.min(...xs) - 4), x1 = Math.min(WORLD_W, Math.max(Math.max(...xs) + 4, lv.flag + 2));
    const y0 = lv.water - 1.2, y1 = Math.min(WORLD_H, Math.max(...ys) + 5);
    return { x0, x1, y0, y1 };
  }
  function layout() {
    const hud = ui.querySelector('.bb-hud');
    const top = hud ? Math.max(HUD_H, hud.offsetHeight) : HUD_H;
    const bot = level ? 62 : 0; // room for the materials bar (kept in tests too, so nothing jumps)
    const B = bounds(level || LEVELS[0]);
    const w = view.width, h = view.height - top - bot;
    const s = Math.min(w / (B.x1 - B.x0), h / (B.y1 - B.y0));
    const ox = (w - (B.x1 - B.x0) * s) / 2, oy = top + (h - (B.y1 - B.y0) * s) / 2;
    // zoom: everything is scaled by cam.z, then slid by cam.x / cam.y (screen pixels)
    return { s: s * cam.z, ox: ox * cam.z + cam.x, oy: oy * cam.z + cam.y, vx0: B.x0, vy1: B.y1 };
  }
  const cam = { z: 1, x: 0, y: 0 };
  function clampCam() {
    cam.z = Math.max(1, Math.min(4, cam.z));
    cam.x = Math.max(view.width * (1 - cam.z), Math.min(0, cam.x));
    cam.y = Math.max(view.height * (1 - cam.z), Math.min(0, cam.y));
    ui.querySelector('.bb-zoom .out')?.toggleAttribute('disabled', cam.z <= 1.001);
  }
  // zoom by k, keeping the screen point (mx, my) still
  function zoomAt(k, mx, my) {
    const z = Math.max(1, Math.min(4, cam.z * k));
    cam.x = mx - z * (mx - cam.x) / cam.z;
    cam.y = my - z * (my - cam.y) / cam.z;
    cam.z = z;
    clampCam();
  }
  function resetCam() { cam.z = 1; cam.x = 0; cam.y = 0; clampCam(); }
  const toScreen = (L, x, y) => [L.ox + (x - L.vx0) * L.s, L.oy + (L.vy1 - y) * L.s];
  const toWorld = (L, px, py) => [(px - L.ox) / L.s + L.vx0, L.vy1 - (py - L.oy) / L.s];

  // every dot you can build from: fixed ones + ends of your beams
  function allNodes() {
    const map = new Map();
    level.anchors.forEach(a => map.set(keyOf(a), { p: a, fixed: true }));
    beams.forEach(b => [b.a, b.b].forEach(p => { if (!map.has(keyOf(p))) map.set(keyOf(p), { p, fixed: false }); }));
    return [...map.values()];
  }
  function insideRock(p) {
    return level.rocks.some(r => p[0] >= r.x - 0.01 && p[0] <= r.x + r.w + 0.01 && p[1] <= r.y + r.h + 0.01 && p[1] >= r.y);
  }
  // grid points along a beam (not its ends): you can join on there, and the beam splits in two
  function splitPoints() {
    const pts = [];
    const seen = new Set(allNodes().map(n => keyOf(n.p)));
    for (const b of beams) {
      const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1];
      const n = gcd(Math.abs(dx), Math.abs(dy));
      for (let k = 1; k < n; k++) {
        const q = [b.a[0] + dx / n * k, b.a[1] + dy / n * k];
        if (!seen.has(keyOf(q))) { seen.add(keyOf(q)); pts.push(q); }
      }
    }
    return pts;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  function splitAt(p) { // returns undo info, or null if p is not along a beam
    const i = beams.findIndex(b => !same(b.a, p) && !same(b.b, p) && distToSeg(p, b.a, b.b) < 1e-6);
    if (i < 0) return null;
    const orig = beams[i];
    const parts = [{ a: orig.a, b: p, m: orig.m }, { a: p, b: orig.b, m: orig.m }];
    beams.splice(i, 1, ...parts);
    return { orig, at: i, parts };
  }
  function nearestNode(p, radius) {
    let best = null, bd = radius;
    for (const n of [...allNodes(), ...splitPoints().map(q => ({ p: q }))]) {
      const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1]);
      if (d < bd) { bd = d; best = n.p; }
    }
    return best;
  }
  function distToSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]);
  }
  function beamAt(p, radius) {
    let best = -1, bd = radius;
    beams.forEach((b, i) => { const d = distToSeg(p, b.a, b.b); if (d < bd) { bd = d; best = i; } });
    return best;
  }

  // where the beam you're dragging would end
  function target(from, raw, pick) {
    const M = MATERIALS[mat];
    const node = nearestNode(raw, pick);
    if (node && !same(node, from) && Math.hypot(node[0] - from[0], node[1] - from[1]) <= M.maxLen + 1e-6) return node;
    let p = [Math.round(raw[0]), Math.round(raw[1])];
    if (Math.hypot(p[0] - from[0], p[1] - from[1]) <= M.maxLen + 1e-6) return p;
    // too long: the grid point nearest your finger that is short enough
    const ang = Math.atan2(raw[1] - from[1], raw[0] - from[0]);
    const want = [from[0] + Math.cos(ang) * M.maxLen, from[1] + Math.sin(ang) * M.maxLen];
    let best = null, bd = 1e9;
    const R = Math.ceil(M.maxLen);
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
      const q = [from[0] + dx, from[1] + dy];
      if (Math.hypot(dx, dy) > M.maxLen + 1e-6 || (!dx && !dy)) continue;
      const d = Math.hypot(q[0] - want[0], q[1] - want[1]);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  function check(from, to) {
    if (!to || same(from, to)) return 'none';
    const b = { a: from, b: to, m: mat };
    if (to[0] < 0 || to[0] > WORLD_W || to[1] > WORLD_H - 0.5) return 'Off the edge';
    if (to[1] <= level.water) return 'Not in the water';
    if (!isAnchor(to) && insideRock(to)) return 'Not inside the rock';
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    if (insideRock(mid) && !(from[1] === to[1] && level.rocks.some(r => Math.abs(r.y + r.h - from[1]) < 0.01))) return 'Not through the rock';
    const dir = [to[0] - from[0], to[1] - from[1]];
    const along = q => { // same line, overlapping
      const qd = [q.b[0] - q.a[0], q.b[1] - q.a[1]];
      if (Math.abs(dir[0] * qd[1] - dir[1] * qd[0]) > 1e-6) return false;
      const qm = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
      return distToSeg(mid, q.a, q.b) < 1e-6 || distToSeg(qm, from, to) < 1e-6;
    };
    if (beams.some(along)) return 'Already a beam there';
    if (spent() + beamCost(b) > level.budget) return 'Not enough money!';
    return '';
  }

  // ---------- screens ----------
  function showMenu() {
    mode = 'menu';
    resetCam();
    sim = null;
    const total = Object.values(stars).reduce((a, b) => a + b, 0);
    ui.innerHTML = `
      <div class="bb-menu ui-overlay"><div class="ui-panel wide">
        <div class="ui-kicker">${total} / ${LEVELS.length * 3} stars</div>
        <h2 class="ui-title">Bridge Builder</h2>
        <p class="ui-sub">Build a bridge that holds. Then watch them drive across!</p>
        <div class="bb-levels ui-choices tight">
          ${LEVELS.map((lv, i) => {
            const open = unlocked(i);
            const st = stars[i] || 0;
            return `<button class="bb-lv ui-choice ${open ? '' : 'locked'}" data-i="${i}" ${open ? '' : 'disabled'}>
              <span class="num">${open ? i + 1 : '🔒'}</span>
              <span class="nm">${lv.name}</span>
              <span class="st">${[1, 2, 3].map(n => `<b class="${n <= st ? 'on' : ''}">${icon('star')}</b>`).join('')}</span>
            </button>`;
          }).join('')}
        </div>
      </div></div>`;
    ui.querySelectorAll('.bb-lv').forEach(b => b.addEventListener('click', () => {
      sound.pop();
      startLevel(+b.dataset.i);
    }));
  }

  function startLevel(i) {
    levelIdx = i;
    level = LEVELS[i];
    beams = (designs[i] || []).filter(b => MATERIALS[b.m] && level.materials.includes(b.m));
    history = [];
    if (!level.materials.includes(mat)) mat = 'road';
    resetCam();
    tipShown = false;
    particles = [];
    enterBuild();
  }

  function enterBuild() {
    mode = 'build';
    sim = null;
    drag = null;
    slow = false;
    ui.innerHTML = `
      <div class="bb-hud">
        <div class="bb-title"><span class="n">${levelIdx + 1}</span> ${level.name}</div>
        <div class="bb-money">
          <div class="bar"><div class="fill"></div></div>
          <div class="txt"></div>
        </div>
        <div class="bb-btns">
          <button class="ui-hud-btn bb-btn levels" aria-label="Levels">${icon('menu')}</button>
          <button class="ui-hud-btn bb-btn undo" aria-label="Undo">${icon('undo')}</button>
          <button class="ui-hud-btn bb-btn clear" aria-label="Clear all">${icon('trash')}</button>
          <button class="ui-btn go bb-go" aria-label="Test">${icon('play')} Test</button>
        </div>
      </div>
      <div class="bb-mats">
        ${level.materials.map((m, n) => `<button class="bb-mat ${m === mat ? 'on' : ''}" data-m="${m}">
          <i class="sw sw-${m}"></i><span class="nm">${MATERIALS[m].name}</span><small>${money(MATERIALS[m].cost)}/m</small>
        </button>`).join('')}
        <button class="bb-mat bb-erase ${mat === 'erase' ? 'on' : ''}" data-m="erase">
          <i class="sw">${icon('eraser')}</i><span class="nm">Delete</span><small>tap a beam</small>
        </button>
      </div>
      <div class="bb-zoom">
        <button class="ui-hud-btn bb-btn in" aria-label="Zoom in">${icon('plus')}</button>
        <button class="ui-hud-btn bb-btn out" aria-label="Zoom out">${icon('minus')}</button>
      </div>
      <div class="bb-cars">${level.vehicles.map(v => `<span class="bb-car" style="--c:${VEHICLES[v].color}">${VEHICLES[v].name}</span>`).join('')}</div>
      <div class="bb-tip ${level.tip && !tipShown ? 'show' : ''}">${level.tip || ''}</div>
      <div class="bb-toast"></div>`;
    tipShown = true;
    const q = sel => ui.querySelector(sel);
    q('.levels').onclick = () => { sound.pop(); keepDesign(); showMenu(); };
    q('.undo').onclick = () => { sound.pop(); undo(); };
    q('.clear').onclick = () => {
      if (!beams.length) return;
      sound.pop();
      history.push({ clear: beams });
      beams = [];
      changed();
    };
    q('.bb-go').onclick = () => { sound.pop(); mode === 'build' ? test() : enterBuild(); };
    ui.querySelectorAll('.bb-mat').forEach(b => b.onclick = () => { sound.tok(); pickMat(b.dataset.m); });
    q('.bb-zoom .in').onclick = () => { sound.tok(); zoomAt(1.5, view.width / 2, view.height / 2); };
    q('.bb-zoom .out').onclick = () => { sound.tok(); cam.z <= 1.8 ? resetCam() : zoomAt(1 / 1.5, view.width / 2, view.height / 2); };
    clampCam();
    updateHud();
  }

  function pickMat(m) {
    if (m !== 'erase' && !level.materials.includes(m)) return;
    mat = m;
    ui.querySelectorAll('.bb-mat').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  }

  function keepDesign() {
    designs[levelIdx] = beams;
    save(DESIGN_KEY, designs);
  }

  function changed() {
    keepDesign();
    updateHud();
    ui.querySelector('.bb-tip')?.classList.remove('show');
  }

  function undo() {
    const h = history.pop();
    if (!h) return;
    if (h.add) {
      beams = beams.filter(b => b !== h.add);
      (h.splits || []).slice().reverse().forEach(sp => {
        const i = beams.indexOf(sp.parts[0]);
        beams = beams.filter(b => !sp.parts.includes(b));
        beams.splice(i < 0 ? sp.at : Math.min(i, beams.length), 0, sp.orig);
      });
    }
    if (h.remove) beams.splice(h.at, 0, h.remove);
    if (h.clear) beams = h.clear;
    changed();
  }

  function updateHud() {
    const fill = ui.querySelector('.bb-money .fill');
    if (!fill || !level) return;
    const used = spent();
    const left = level.budget - used;
    fill.style.width = Math.max(0, left / level.budget * 100) + '%';
    fill.classList.toggle('low', left < level.budget * 0.15);
    const st = starsFor(used);
    ui.querySelector('.bb-money .txt').innerHTML = `${money(left)} left
      <span class="st">${[1, 2, 3].map(n => `<b class="${n <= st ? 'on' : ''}">${icon('star')}</b>`).join('')}</span>`;
    const testing = mode !== 'build';
    const gb = ui.querySelector('.bb-go');
    const lost = sim && sim.state.status === 'lost';
    gb.innerHTML = testing ? `${icon(lost ? 'edit' : 'stop')} ${lost ? 'Fix it' : 'Stop'}` : `${icon('play')} Test`;
    gb.classList.toggle('go', !testing);
    gb.classList.toggle('danger', testing && !lost);
    gb.classList.toggle('primary', !!lost);
    ui.querySelector('.undo').disabled = testing || !history.length;
    ui.querySelector('.clear').disabled = testing || !beams.length;
    ui.querySelector('.bb-mats').classList.toggle('hide', testing);
  }

  function test() {
    if (!beams.some(b => b.m === 'road')) { toast('Build some road first!'); return; }
    mode = 'test';
    drag = null;
    acc = 0;
    endT = 0;
    sim = createSim(level, beams);
    ui.querySelector('.bb-tip')?.classList.remove('show');
    updateHud();
  }

  function toast(text) {
    const t = ui.querySelector('.bb-toast');
    if (!t) return;
    t.textContent = text;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }

  function showWin() {
    mode = 'done';
    const cost = spent();
    const got = starsFor(cost);
    if (!(stars[levelIdx] >= got)) { stars[levelIdx] = got; save(STARS_KEY, stars); }
    const last = levelIdx >= LEVELS.length - 1;
    const pop = document.createElement('div');
    pop.className = 'bb-pop ui-overlay';
    pop.innerHTML = `
      <div class="card ui-panel">
        <div class="ui-kicker">Level ${levelIdx + 1} · ${level.name}</div>
        <h3 class="ui-title">${got === 3 ? 'Master builder!' : got === 2 ? 'Great bridge!' : 'It held!'}</h3>
        <div class="big-stars">${[1, 2, 3].map(n => `<b class="${n <= got ? 'on' : ''}" style="animation-delay:${n * 0.25}s">${icon('star')}</b>`).join('')}</div>
        <p class="ui-sub">Cost ${money(cost)}. ${got < 3 ? `Spend ${money(level.stars[got === 2 ? 1 : 0])} or less for ${got + 1} stars.` : 'All the stars!'}</p>
        <div class="ui-row bb-foot">
          <button class="ui-btn ghost levels">${icon('menu')} Levels</button>
          <span class="ui-row">
            <button class="ui-btn again">${icon('edit')} Improve</button>
            ${last ? '' : `<button class="ui-btn primary next">${icon('next')} Next</button>`}
          </span>
        </div>
      </div>`;
    ui.appendChild(pop);
    pop.querySelector('.again').onclick = () => { sound.pop(); enterBuild(); };
    pop.querySelector('.levels').onclick = () => { sound.pop(); showMenu(); };
    const nx = pop.querySelector('.next');
    if (nx) nx.onclick = () => { sound.pop(); startLevel(levelIdx + 1); };
  }

  // ---------- input ----------
  // one finger: build (from a dot), delete (Delete tool) or slide the view.
  // two fingers: pinch to zoom and slide. Mouse wheel zooms too.
  const touches = new Map();   // pointerId -> [x, y] on the canvas
  let pinch = null;            // { d, mx, my }
  let pan = null;              // { x, y }
  let erasing = false;
  function local(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  function pointer(e) {
    const [x, y] = local(e);
    return toWorld(layout(), x, y);
  }
  const pickRadius = () => Math.max(0.35, 26 / layout().s);
  function pinchInfo() {
    const [a, b] = [...touches.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
  }
  function eraseAt(p) {
    const bi = beamAt(p, Math.max(0.3, 18 / layout().s));
    if (bi < 0) return false;
    const [b] = beams.splice(bi, 1);
    history.push({ remove: b, at: bi });
    sound.tone(220, 0.12, 'square', 0.12, 110);
    burst((b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2, 6, [MATERIALS[b.m].color, '#fff'], 3);
    changed();
    return true;
  }
  function onDown(e) {
    if (mode === 'menu' || mode === 'done') return;
    canvas.setPointerCapture?.(e.pointerId);
    if (e.isPrimary) { touches.clear(); pinch = null; } // first finger of a new touch: forget any stuck ones
    touches.set(e.pointerId, local(e));
    if (touches.size === 2) { // second finger: stop building, start pinching
      drag = null; pan = null; erasing = false;
      pinch = pinchInfo();
      return;
    }
    if (touches.size > 2) return;
    const p = pointer(e);
    if (mode === 'build' && mat === 'erase') {
      erasing = true;
      if (!eraseAt(p)) pan = { x: e.clientX, y: e.clientY };
      return;
    }
    const from = mode === 'build' ? nearestNode(p, pickRadius()) : null;
    if (from) {
      drag = { from, to: null, ok: false, why: 'none', raw: p };
      return;
    }
    pan = { x: e.clientX, y: e.clientY, moved: 0, onBeam: mode === 'build' && beamAt(p, Math.max(0.3, 18 / layout().s)) >= 0 };
  }
  function onMove(e) {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, local(e));
    if (pinch && touches.size >= 2) {
      const n = pinchInfo();
      zoomAt(n.d / pinch.d, n.mx, n.my);
      cam.x += n.mx - pinch.mx; cam.y += n.my - pinch.my;
      clampCam();
      pinch = n;
      return;
    }
    if (pan) {
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      pan.moved = (pan.moved || 0) + Math.hypot(dx, dy);
      cam.x += dx; cam.y += dy;
      clampCam();
      pan.x = e.clientX; pan.y = e.clientY;
      return;
    }
    if (erasing) { eraseAt(pointer(e)); return; }
    if (!drag) return;
    const p = pointer(e);
    drag.raw = p;
    const to = target(drag.from, p, pickRadius() * 0.8);
    if (!drag.to || !to || !same(to, drag.to)) {
      drag.to = to;
      drag.why = check(drag.from, to);
      drag.ok = drag.why === '';
      if (drag.ok) sound.tone(500 + beamLen({ a: drag.from, b: to }) * 80, 0.03, 'triangle', 0.05);
    }
  }
  function onUp(e) {
    touches.delete(e.pointerId);
    if (pinch) { if (touches.size < 2) pinch = null; return; } // wait for all fingers up
    erasing = false;
    if (pan) {
      // a tap (not a slide) on empty sky: help them out
      if (mode === 'build' && mat !== 'erase' && (pan.moved || 0) < 8) toast(pan.onBeam ? 'Pick Delete to remove beams' : 'Start from a dot');
      pan = null;
      return;
    }
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.ok) {
      const b = { a: d.from, b: d.to, m: mat };
      const splits = [splitAt(d.from), splitAt(d.to)].filter(Boolean);
      beams.push(b);
      history.push({ add: b, splits });
      sound.tok();
      changed();
    } else if (d.why && d.why !== 'none') {
      toast(d.why);
      sound.bump();
    }
  }
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', e => { touches.delete(e.pointerId); drag = null; pan = null; pinch = null; erasing = false; });
  const onWheel = e => {
    if (mode === 'menu' || mode === 'done') return;
    e.preventDefault();
    const [x, y] = local(e);
    zoomAt(Math.exp(-e.deltaY * 0.0015), x, y);
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const onKey = e => {
    if (!level || mode === 'menu' || mode === 'done') return;
    if (e.code === 'Space') { e.preventDefault(); mode === 'build' ? test() : enterBuild(); }
    if (mode !== 'build') return;
    if (e.code === 'KeyZ') undo();
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0 && level.materials[n]) pickMat(level.materials[n]);
    if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') pickMat('erase');
  };
  window.addEventListener('keydown', onKey);

  // ---------- update ----------
  function burst(x, y, n, colors, speed = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 2, life: 0.8 + Math.random() * 0.8,
        c: colors[i % colors.length], r: 0.06 + Math.random() * 0.1, rot: Math.random() * 6, stick: Math.random() < 0.5 });
    }
  }

  function update(dt) {
    time += dt;
    particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 14 * dt; p.life -= dt; p.rot += dt * 8; });
    particles = particles.filter(p => p.life > 0);
    shake = Math.max(0, shake - dt * 1.6);
    if (!sim || mode === 'build') return;

    acc += dt * (slow ? 0.3 : 1);
    while (acc >= STEP) {
      if (sim.state.status === 'running') sim.step(); else sim.stepFree();
      acc -= STEP;
    }
    for (const ev of sim.state.events.splice(0)) {
      if (ev.type === 'snap') {
        shake = Math.min(0.6, shake + 0.25);
        slow = true; setTimeout(() => { slow = false; }, 700);
        sound.tone(ev.m === 'steel' ? 900 : ev.m === 'cable' ? 1400 : 300, 0.18, 'square', 0.16, 60);
        sound.splash();
        burst(ev.x, ev.y, 14, ev.m === 'steel' ? ['#cfd8dc', '#ffeb3b', '#fff'] : [MATERIALS[ev.m].color, '#5d4037', '#ffe0b2'], 5);
      }
      if (ev.type === 'splash') {
        sound.splash();
        burst(ev.x, ev.y + 0.2, 30, ['#e1f5fe', '#81d4fa', '#fff'], 7);
      }
      if (ev.type === 'arrive') sound.tone(880, 0.15, 'triangle', 0.18, 1320);
      if (ev.type === 'win') { sound.win(); sound.cheer(); burst(level.flag, level.right[1] + 3, 50, ['#ffeb3b', '#e53935', '#42a5f5', '#66bb6a', '#fff'], 8); }
      if (ev.type === 'lose') {
        sound.bump();
        toast({ splash: 'Splash! 💦 Fix your bridge', flip: 'Flipped over!', fell: 'Oh no! It fell!', stuck: 'Stuck! Try again' }[ev.reason]);
        updateHud();
      }
    }
    if (sim.state.status === 'won' && mode === 'test') {
      endT += dt;
      if (endT > 1.6) showWin();
    }
  }

  // ---------- draw ----------
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function drawSky(L) {
    const W = view.width, H = view.height;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5aa9e6');
    g.addColorStop(0.55, '#a8d8f0');
    g.addColorStop(1, '#ffe2b8');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    const sx = W * 0.82, sy = Math.max(L.s * 3, H * 0.2);
    ctx.fillStyle = 'rgba(255,241,170,.35)';
    const sr = Math.min(L.s, 26);
    ctx.beginPath(); ctx.arc(sx, sy, sr * 2.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(sx, sy, sr * 1.5, 0, 7); ctx.fill();
    // far mountains
    const range = (base, amp, col, seed, step) => {
      ctx.beginPath();
      ctx.moveTo(-20, H + 20);
      const xa = toWorld(L, 0, 0)[0] - step, xb = toWorld(L, W, 0)[0] + step;
      for (let x = Math.floor(xa / step) * step; x <= xb; x += step) {
        const y = base + amp * (rnd(Math.floor(x / step) + seed) * 0.7 + 0.3);
        const [a, b] = toScreen(L, x, y);
        ctx.lineTo(a, b);
      }
      ctx.lineTo(W + 20, H + 20);
      ctx.fillStyle = col;
      ctx.fill();
    };
    range(8, 7, 'rgba(120,144,180,.45)', 3, 3.5);
    range(6, 5, 'rgba(110,130,150,.55)', 11, 2.5);
    // clouds
    [[5, 18.5, 1], [17, 19.5, 1.2], [27, 17.5, 0.8]].forEach(([cx, cy, k], i) => {
      const rr = Math.min(L.s, 30) * k;
      const px = ((cx / WORLD_W * W + time * 6 * (i + 1)) % (W + rr * 6)) - rr * 3;
      const py = H * (0.24 + 0.06 * i);
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, 7); ctx.arc(px + rr, py - rr * 0.5, rr * 1.15, 0, 7); ctx.arc(px + rr * 2.1, py, rr * 0.9, 0, 7);
      ctx.fill();
    });
  }

  function drawWater(L, front) {
    const W = view.width, H = view.height;
    const [, wy] = toScreen(L, 0, level.water);
    if (!front) {
      const g = ctx.createLinearGradient(0, wy, 0, H);
      g.addColorStop(0, '#29b6f6');
      g.addColorStop(1, '#01579b');
      ctx.fillStyle = g;
      ctx.fillRect(-20, wy, W + 40, H - wy + 20);
      return;
    }
    // see-through front wave so sinking things look underwater
    ctx.fillStyle = 'rgba(3,105,170,.45)';
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let px = -20; px <= W + 20; px += 12) {
      ctx.lineTo(px, wy + Math.sin(px * 0.03 + time * 2) * L.s * 0.12);
    }
    ctx.lineTo(W + 20, H + 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = Math.max(1.5, L.s * 0.08);
    ctx.beginPath();
    for (let px = -20; px <= W + 20; px += 12) {
      const y = wy + Math.sin(px * 0.03 + time * 2) * L.s * 0.12;
      px === -20 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  function drawRocks(L) {
    const W = view.width;
    for (const [i, r] of level.rocks.entries()) {
      const pillar = i >= 2;
      let [x0, y0] = toScreen(L, r.x, r.y + r.h);
      let [x1, y1] = toScreen(L, r.x + r.w, r.y);
      x0 = Math.max(x0, -40); x1 = Math.min(x1, W + 40);
      y1 = view.height + 40;
      if (pillar) {
        const g = ctx.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, '#bdbdbd'); g.addColorStop(0.5, '#e0e0e0'); g.addColorStop(1, '#9e9e9e');
        ctx.fillStyle = g;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 2;
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        continue;
      }
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // stripes of rock
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      for (let k = 0; k < 9; k++) {
        const yy = y0 + L.s * (0.9 + k * 1.3);
        ctx.fillStyle = k % 2 ? 'rgba(93,64,55,.22)' : 'rgba(255,224,178,.16)';
        ctx.fillRect(x0, yy, x1 - x0, L.s * 0.55);
      }
      ctx.restore();
      // grass on top
      ctx.fillStyle = '#7cb342';
      ctx.fillRect(x0, y0 - L.s * 0.05, x1 - x0, L.s * 0.35);
      ctx.fillStyle = '#558b2f';
      ctx.fillRect(x0, y0 + L.s * 0.3, x1 - x0, L.s * 0.08);
    }
    // ledges
    (level.ledges || []).forEach(([x, y]) => {
      const left = x < WORLD_W / 2;
      const [a, b] = toScreen(L, left ? x - 1.2 : x, y);
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(a, b, L.s * 1.2, L.s * 0.5);
    });
    // posts for cables
    (level.posts || []).forEach(p => {
      const base = level.rocks.find(r => p.x >= r.x && p.x <= r.x + r.w);
      const [a, b] = toScreen(L, p.x, p.top);
      const [, c] = toScreen(L, p.x, base ? base.y + base.h : 0);
      const w = L.s * 0.5;
      const g = ctx.createLinearGradient(a - w / 2, 0, a + w / 2, 0);
      g.addColorStop(0, '#9e9e9e'); g.addColorStop(0.5, '#eeeeee'); g.addColorStop(1, '#8a8a8a');
      ctx.fillStyle = g;
      ctx.fillRect(a - w / 2, b, w, c - b);
      ctx.fillRect(a - w * 0.9, b - L.s * 0.2, w * 1.8, L.s * 0.35);
    });
    // finish flag
    const fx = Math.min(level.flag, WORLD_W - 1), fy = level.right[1];
    const [fa, fb] = toScreen(L, fx, fy);
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = Math.max(2, L.s * 0.1);
    ctx.beginPath(); ctx.moveTo(fa, fb); ctx.lineTo(fa, fb - L.s * 3); ctx.stroke();
    const wave = Math.sin(time * 4) * L.s * 0.15;
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.moveTo(fa, fb - L.s * 3); ctx.lineTo(fa + L.s * 1.5, fb - L.s * 2.6 + wave); ctx.lineTo(fa, fb - L.s * 2.1);
    ctx.fill();
  }

  function drawGrid(L) {
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    const r = Math.max(1, Math.min(2.5, L.s * 0.05));
    for (let x = 0; x <= WORLD_W; x++) for (let y = Math.ceil(level.water + 0.01); y <= WORLD_H - 1; y++) {
      if (insideRock([x, y])) continue;
      const [a, b] = toScreen(L, x, y);
      ctx.fillRect(a - r, b - r, r * 2, r * 2);
    }
  }

  // stress 0 → green, 0.5 → yellow, 1 → red
  function stressColor(s) {
    s = Math.max(0, Math.min(1, s));
    const h = 120 - 120 * s;
    return `hsl(${h}, 85%, ${50 - s * 8}%)`;
  }

  function beamShape(L, a, b, m, stress) {
    const M = MATERIALS[m];
    const [x0, y0] = toScreen(L, a[0], a[1]);
    const [x1, y1] = toScreen(L, b[0], b[1]);
    ctx.lineCap = 'round';
    if (m === 'cable') {
      ctx.strokeStyle = stress === undefined ? M.color : stressColor(stress);
      ctx.lineWidth = Math.max(2, L.s * 0.1);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      return;
    }
    if (m === 'road') {
      // deck below the line: asphalt with a yellow middle line
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const flip = Math.cos(ang) < 0 ? -1 : 1;
      const nx = -Math.sin(ang) * flip, ny = Math.cos(ang) * flip;
      const t = Math.max(7, M.thick * L.s);
      const off = (k) => [nx * t * k, ny * t * k];
      const [ox, oy] = off(0.5);
      ctx.strokeStyle = stress === undefined ? '#6d4c41' : stressColor(stress);
      ctx.lineWidth = t;
      ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.lineTo(x1 + ox, y1 + oy); ctx.stroke();
      ctx.strokeStyle = '#424242';
      ctx.lineWidth = t * 0.45;
      const [px, py] = off(0.22);
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.stroke();
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = Math.max(1, t * 0.08);
      ctx.setLineDash([L.s * 0.35, L.s * 0.3]);
      ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    const w = Math.max(3, M.thick * L.s);
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = w + 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = stress === undefined ? M.color : stressColor(stress);
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (m === 'steel' && stress === undefined) {
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = Math.max(1, w * 0.25);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }

  function drawDot(L, p, fixed, hot) {
    const [x, y] = toScreen(L, p[0], p[1]);
    const r = Math.max(4, Math.min(fixed ? 13 : 10, L.s * (fixed ? 0.28 : 0.2))) * (hot ? 1.4 : 1);
    ctx.fillStyle = fixed ? '#ff7043' : '#fff';
    ctx.strokeStyle = fixed ? '#fff' : '#37474f';
    ctx.lineWidth = Math.max(1.5, L.s * 0.06);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  }

  function drawBuild(L) {
    drawGrid(L);
    // roads behind, then supports, then cables
    const order = { road: 0, wood: 1, steel: 2, cable: 3 };
    [...beams].sort((a, b) => order[a.m] - order[b.m]).forEach(b => beamShape(L, b.a, b.b, b.m));
    if (drag) {
      const M = MATERIALS[mat];
      const [cx, cy] = toScreen(L, drag.from[0], drag.from[1]);
      ctx.strokeStyle = 'rgba(255,255,255,.6)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, M.maxLen * L.s, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      if (drag.to) {
        ctx.globalAlpha = 0.85;
        beamShape(L, drag.from, drag.to, mat);
        ctx.globalAlpha = 1;
        if (!drag.ok) {
          const [x1, y1] = toScreen(L, drag.to[0], drag.to[1]);
          ctx.strokeStyle = '#ef5350'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.stroke();
        }
        const [tx, ty] = toScreen(L, drag.to[0], drag.to[1]);
        const label = money(beamCost({ a: drag.from, b: drag.to, m: mat }));
        ctx.font = '800 15px Nunito, system-ui, sans-serif';
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = drag.ok ? 'rgba(16,18,38,.8)' : 'rgba(198,40,40,.9)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx - tw / 2, ty - 42, tw, 24, 8) : ctx.rect(tx - tw / 2, ty - 42, tw, 24); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, tx, ty - 30);
      }
    }
    const hot = drag ? keyOf(drag.from) : null;
    // little rings where you can join onto the middle of a beam
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = Math.max(1.5, Math.min(2.5, L.s * 0.05));
    splitPoints().forEach(q => {
      const [x, y] = toScreen(L, q[0], q[1]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(3, Math.min(7, L.s * 0.13)) * (keyOf(q) === hot ? 1.6 : 1), 0, 7); ctx.stroke();
    });
    allNodes().forEach(n => drawDot(L, n.p, n.fixed, keyOf(n.p) === hot));
  }

  function drawTest(L) {
    const order = { road: 0, wood: 1, steel: 2, cable: 3 };
    const parts = [...sim.parts].sort((a, b) => order[a.m] - order[b.m]);
    for (const p of parts) {
      const s = p.broken || p.snapped ? undefined : p.stress;
      if (p.body) {
        const pos = p.body.getPosition(), ang = p.body.getAngle(), hl = beamLen(p.src) / 2;
        const c = Math.cos(ang), sn = Math.sin(ang);
        const a = [pos.x - c * hl, pos.y - sn * hl], b = [pos.x + c * hl, pos.y + sn * hl];
        // road was built right-to-left? keep its deck under the line the same way
        const rev = p.src.b[0] < p.src.a[0];
        beamShape(L, rev ? b : a, rev ? a : b, p.m, s);
      } else if (p.joints[0] && p.joints[0].j) {
        const pa = p.na.fixed ? [p.na.x, p.na.y] : [p.na.body.getPosition().x, p.na.body.getPosition().y];
        const pb = p.nb.fixed ? [p.nb.x, p.nb.y] : [p.nb.body.getPosition().x, p.nb.body.getPosition().y];
        beamShape(L, pa, pb, p.m, s);
      }
    }
    for (const n of sim.nodes.values()) {
      const pos = n.fixed ? [n.x, n.y] : [n.body.getPosition().x, n.body.getPosition().y];
      const [x, y] = toScreen(L, pos[0], pos[1]);
      ctx.fillStyle = n.fixed ? '#ff7043' : '#eceff1';
      ctx.strokeStyle = '#37474f'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, Math.max(3, L.s * (n.fixed ? 0.22 : 0.14)), 0, 7); ctx.fill(); ctx.stroke();
    }
    sim.cars.forEach(c => drawVehicle(L, c));
  }

  function drawVehicle(L, car) {
    const { spec } = car;
    const s = L.s;
    // wheels
    car.wheels.forEach(w => {
      const p = w.getPosition();
      const [x, y] = toScreen(L, p.x, p.y);
      const r = spec.wheelR * s;
      ctx.fillStyle = '#212121';
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#bdbdbd';
      ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#757575'; ctx.lineWidth = Math.max(1, r * 0.15);
      const a = -w.getAngle();
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); ctx.lineTo(x - Math.cos(a) * r * 0.5, y - Math.sin(a) * r * 0.5); ctx.stroke();
    });
    const p = car.chassis.getPosition();
    const [x, y] = toScreen(L, p.x, p.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-car.chassis.getAngle());
    ctx.scale(s, s);
    const w = spec.w, h = spec.h;
    const rr = (x0, y0, ww, hh, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, ww, hh, r) : ctx.rect(x0, y0, ww, hh); };
    ctx.lineWidth = 0.06;
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    const glass = '#b3e5fc';
    if (car.id === 'car') {
      ctx.fillStyle = spec.color;
      rr(-w / 2, -h / 2, w, h, 0.18); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, -h / 2); ctx.lineTo(-w * 0.18, -h / 2 - 0.5); ctx.lineTo(w * 0.15, -h / 2 - 0.5); ctx.lineTo(w * 0.3, -h / 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.moveTo(-w * 0.24, -h / 2 - 0.05); ctx.lineTo(-w * 0.15, -h / 2 - 0.42); ctx.lineTo(w * 0.12, -h / 2 - 0.42); ctx.lineTo(w * 0.23, -h / 2 - 0.05);
      ctx.fill();
    } else if (car.id === 'van') {
      ctx.fillStyle = spec.color;
      rr(-w / 2, -h / 2, w, h, 0.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = glass;
      rr(w * 0.22, -h / 2 + 0.12, w * 0.22, h * 0.38, 0.08); ctx.fill();
      rr(-w * 0.1, -h / 2 + 0.12, w * 0.26, h * 0.38, 0.08); ctx.fill();
    } else if (car.id === 'truck') {
      // trailer + cab
      ctx.fillStyle = '#eceff1';
      rr(-w / 2, -h / 2, w * 0.68, h, 0.08); ctx.fill(); ctx.stroke();
      ctx.fillStyle = spec.color;
      rr(-w / 2 + 0.15, -h / 2 + 0.2, w * 0.68 - 0.3, h * 0.25, 0.05); ctx.fill();
      rr(w * 0.2, -h / 2 + 0.3, w * 0.3, h - 0.3, 0.15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = glass;
      rr(w * 0.33, -h / 2 + 0.42, w * 0.13, h * 0.32, 0.06); ctx.fill();
    } else {
      ctx.fillStyle = spec.color;
      rr(-w / 2, -h / 2, w, h, 0.25); ctx.fill(); ctx.stroke();
      ctx.fillStyle = glass;
      for (let k = 0; k < 5; k++) { rr(-w / 2 + 0.35 + k * 0.95, -h / 2 + 0.2, 0.75, h * 0.35, 0.08); ctx.fill(); }
      ctx.fillStyle = '#fff';
      ctx.fillRect(-w / 2, h * 0.05, w, 0.12);
    }
    // headlight
    ctx.fillStyle = '#fff59d';
    ctx.beginPath(); ctx.arc(w / 2 - 0.08, h * 0.12, 0.09, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawParticles(L) {
    for (const p of particles) {
      const [x, y] = toScreen(L, p.x, p.y);
      ctx.globalAlpha = Math.min(1, p.life * 1.5);
      ctx.fillStyle = p.c;
      if (p.stick) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot);
        ctx.fillRect(-p.r * L.s * 1.6, -p.r * L.s * 0.4, p.r * L.s * 3.2, p.r * L.s * 0.8);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, p.r * L.s), 0, 7); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.clearRect(0, 0, view.width, view.height);
    if (!level) { // menu backdrop
      level = LEVELS[0];
      const L = layout();
      drawSky(L); drawWater(L); drawRocks(L); drawWater(L, true);
      level = null;
      return;
    }
    const L = layout();
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
    drawSky(L);
    drawWater(L);
    drawRocks(L);
    if (mode === 'build') drawBuild(L);
    else if (sim) drawTest(L);
    drawWater(L, true);
    drawParticles(L);
    ctx.restore();
  }

  canvas._bbLayout = () => ({ ...layout(), r: canvas.getBoundingClientRect() }); // for automated tests
  const stop = startLoop(update, draw);
  showMenu();

  return () => {
    stop();
    window.removeEventListener('keydown', onKey);
    view.destroy();
    ui.remove();
    css.remove();
  };
}
