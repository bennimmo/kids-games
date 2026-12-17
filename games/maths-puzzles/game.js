// Maths Puzzles – a set of number puzzles (more types to come).
// Pentagons: each pentagon has a number in the middle and one on every side.
// Pick the two side numbers that add up to the middle, then tap the middle.
// Five pentagons sit round a final one; each one solved sends its middle number
// to a side of the final pentagon. Solve the final one to finish the level.
import { sound } from '../../js/engine/sound.js';
import { icon } from '../../js/engine/icons.js';

const SAVE_KEY = 'kg-maths-puzzles';
const COLOURS = ['#ff8a65', '#ffd54f', '#81c784', '#4fc3f7', '#ba68c8'];
const INNER_COLOUR = '#f48fb1';

// Outer middle numbers come from lo..hi. near: wrong numbers sit close to the right ones.
const LEVELS = [
  { lo: 5, hi: 10 },
  { lo: 6, hi: 12 },
  { lo: 8, hi: 15 },
  { lo: 10, hi: 18, near: true },
  { lo: 12, hi: 20, near: true },
  { lo: 14, hi: 25, near: true },
  { lo: 18, hi: 30, near: true },
  { lo: 20, hi: 40, near: true },
  { lo: 25, hi: 50, near: true },
  { lo: 30, hi: 60, near: true },
  { lo: 40, hi: 75, near: true },
  { lo: 50, hi: 99, near: true },
];

// ---------- numbers ----------
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pairsMaking = (nums, t) => {
  let n = 0;
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (nums[i] + nums[j] === t) n++;
  return n;
};

// Five different side numbers where exactly one pair adds up to t.
function makeSides(t, lv) {
  for (let tries = 0; tries < 3000; tries++) {
    const a = rint(1, t - 1), b = t - a;
    if (a === b) continue;
    const set = [a, b];
    const maxD = t + Math.max(3, Math.round(t * 0.3));
    let guard = 0;
    while (set.length < 5 && guard++ < 80) {
      let d;
      if (lv.near && Math.random() < 0.6) d = pick([a, b]) + pick(t > 20 ? [-2, -1, 1, 2, 10, -10] : [-2, -1, 1, 2]);
      else d = Math.random() < 0.8 ? rint(1, t - 1) : rint(t + 1, maxD);
      if (d < 1 || d === t || set.includes(d)) continue;
      set.push(d);
    }
    if (set.length === 5 && pairsMaking(set, t) === 1) return shuffle(set);
  }
  // never really needed: a safe fallback
  const a = Math.max(1, Math.floor(t / 2) - 1);
  return shuffle([a, t - a, t + 1, t + 2, t + 3]);
}

// Five different outer middles, and a final target made by exactly one pair of them.
function makeLevel(lv) {
  for (;;) {
    const s = new Set();
    while (s.size < 5) s.add(rint(lv.lo, lv.hi));
    const mids = shuffle([...s]);
    const ok = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const t = mids[i] + mids[j];
      if (pairsMaking(mids, t) === 1) ok.push(t);
    }
    if (ok.length) return { mids, final: pick(ok) };
  }
}

// ---------- shape ----------
const R_IN = 122, R_OUT = 104;
const AP_IN = R_IN * Math.cos(Math.PI / 5), AP_OUT = R_OUT * Math.cos(Math.PI / 5);
const DIST = AP_IN + AP_OUT + 26;
const DIRS = [126, 198, 270, 342, 54]; // outer pentagons sit off these sides of the final one
const rad = d => d * Math.PI / 180;
const at = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const VIEW = '-325 -322 650 604';

// Side i faces normals[i]; corners sit 36° either side.
function pentShape(cx, cy, r, normals) {
  return normals.map(n => at(cx, cy, r, n - 36).map(v => v.toFixed(1)).join(',')).join(' ');
}

function load() {
  try { return Object.assign({ stars: {}, how: false }, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
  catch (e) { return { stars: {}, how: false }; }
}

// A small flower of pentagons for menus (no numbers).
function flowerArt() {
  const s = 0.32;
  let out = `<svg viewBox="-110 -110 220 210" aria-hidden="true">`;
  DIRS.forEach((d, k) => {
    const [x, y] = at(0, 0, DIST * s, d);
    const ns = [0, 1, 2, 3, 4].map(i => d + 180 + 72 * i);
    out += `<polygon points="${pentShape(x, y, R_OUT * s, ns)}" fill="${COLOURS[k]}" opacity=".9" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;
  });
  out += `<polygon points="${pentShape(0, 0, R_IN * s, DIRS)}" fill="${INNER_COLOUR}" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`;
  out += `<circle r="13" fill="#fff"/></svg>`;
  return out;
}

export function mount(stage) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./style.css', import.meta.url).href;
  document.head.appendChild(css);

  const root = document.createElement('div');
  root.className = 'mp';
  stage.appendChild(root);
  const fx = document.createElement('canvas');
  fx.className = 'mp-fx';
  const ctx = fx.getContext('2d');

  let save = load();
  const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };
  let timers = [];
  const later = (ms, fn) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  // ---------- sounds ----------
  const sfx = {
    tick: () => sound.tone(880, 0.06, 'triangle', 0.12),
    untick: () => sound.tone(520, 0.06, 'triangle', 0.1),
    right: () => [659, 831, 988].forEach((f, i) => later(i * 90, () => sound.tone(f, 0.22, 'triangle', 0.16))),
    wrong: () => { sound.tone(220, 0.18, 'sawtooth', 0.07, 150); },
    land: n => sound.tone(700 + n * 90, 0.12, 'sine', 0.16, 1100 + n * 90),
    unlock: () => [523, 784, 1047].forEach((f, i) => later(i * 70, () => sound.tone(f, 0.3, 'sine', 0.14))),
    final: () => [523, 659, 784, 1047, 1319].forEach((f, i) => later(i * 110, () => sound.tone(f, 0.35, 'triangle', 0.16))),
  };

  // ---------- particles ----------
  let parts = [], raf = 0, last = 0;
  function sizeFx() {
    const dpr = window.devicePixelRatio || 1;
    fx.width = root.clientWidth * dpr; fx.height = root.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ro = new ResizeObserver(sizeFx);
  ro.observe(root);
  function burst(x, y, colour, n = 34, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (120 + Math.random() * 320) * power;
      parts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * power,
        r: 4 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        life: 1 + Math.random() * 0.6, t: 0, c: Math.random() < 0.55 ? colour : pick([...COLOURS, '#fff', INNER_COLOUR]),
        shape: pick(['pent', 'dot', 'bar']),
      });
    }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ctx.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => (p.t += dt) < p.life);
    for (const p of parts) {
      p.vy += 520 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (p.life - p.t) * 2.5);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      ctx.beginPath();
      if (p.shape === 'dot') ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
      else if (p.shape === 'bar') ctx.rect(-p.r, -p.r * 0.35, p.r * 2, p.r * 0.7);
      else for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * p.r, Math.sin(a) * p.r); }
      ctx.fill();
      ctx.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
    if (!raf) ctx.clearRect(0, 0, fx.width, fx.height);
  }

  // ---------- screens ----------
  function overlay(html) {
    const o = document.createElement('div');
    o.className = 'ui-overlay';
    o.innerHTML = `<div class="ui-panel">${html}</div>`;
    root.appendChild(o);
    return o;
  }

  function showHub() {
    clearTimers();
    root.innerHTML = '';
    const o = overlay(`
      <div class="ui-kicker">Maths Puzzles</div>
      <h2 class="ui-title">Pick a puzzle</h2>
      <div class="mp-types">
        <button class="mp-type" data-t="pent">${flowerArt()}Pentagons<small>Find the two that add up</small></button>
        <button class="mp-type soon">${flowerArt().replace(/fill="#[0-9a-f]{6}"/g, 'fill="#555a7a"')}More soon<small>New puzzles on the way</small></button>
      </div>`);
    o.querySelector('[data-t="pent"]').addEventListener('click', () => { sound.pop(); showLevels(); });
  }

  function starText(n) { return n ? '★'.repeat(n) + '☆'.repeat(3 - n) : ''; }

  function showLevels() {
    clearTimers();
    root.innerHTML = '';
    const done = Object.keys(save.stars).map(Number);
    const open = Math.min(LEVELS.length, (done.length ? Math.max(...done) : 0) + 1);
    const o = overlay(`
      <div class="ui-kicker">Pentagons</div>
      <h2 class="ui-title">Choose a level</h2>
      <div class="mp-levels">
        ${LEVELS.map((_, i) => {
          const n = i + 1, s = save.stars[n] || 0;
          return `<button class="mp-lv${n === open && !s ? ' next' : ''}" data-l="${n}" ${n > open ? 'disabled' : ''}>${n}<span class="st">${starText(s)}</span></button>`;
        }).join('')}
      </div>
      <div class="ui-row" style="width:100%;justify-content:space-between">
        <button class="ui-btn ghost back">${icon('back')} Puzzles</button>
        <button class="ui-btn ghost how">How to play</button>
      </div>`);
    o.querySelectorAll('.mp-lv').forEach(b => b.addEventListener('click', () => { sound.pop(); play(+b.dataset.l); }));
    o.querySelector('.back').addEventListener('click', () => { sound.pop(); showHub(); });
    o.querySelector('.how').addEventListener('click', () => { sound.pop(); howTo(showLevels); });
  }

  function howTo(then) {
    // a tiny worked example: 3 + 4 = 7
    const ns = [0, 1, 2, 3, 4].map(i => -90 + 36 + 72 * i);
    const vals = [3, 9, 4, 8, 1];
    const ex = `<svg viewBox="-70 -70 140 136">
      <polygon points="${pentShape(0, 0, 64, ns)}" fill="#3a2f5a" stroke="#ffd54f" stroke-width="3" stroke-linejoin="round"/>
      ${ns.map((n, i) => { const [x, y] = at(0, 0, 36, n); const on = i === 0 || i === 2;
        return `<circle cx="${x}" cy="${y}" r="12" fill="${on ? '#fff' : 'rgba(255,255,255,.1)'}" stroke="${on ? '#ffd54f' : 'rgba(255,255,255,.3)'}" stroke-width="2"/>
        <text x="${x}" y="${y}" fill="${on ? '#15172e' : '#fff'}" font-size="13" font-weight="900" text-anchor="middle" dominant-baseline="central">${vals[i]}</text>`; }).join('')}
      <circle r="15" fill="#ffd54f" stroke="#fff" stroke-width="2"/><text fill="#15172e" font-size="15" font-weight="900" text-anchor="middle" dominant-baseline="central">7</text>
    </svg>`;
    const o = overlay(`
      <div class="ui-kicker">How to play</div>
      <div class="mp-how">${ex}<div>
        <p>Find the <b>two side numbers</b> that add up to the <b>middle</b>.</p>
        <p>Tap them, then <b>tap the middle</b>.</p>
        <p>Solve all five, then the <b>big one in the centre</b>.</p></div></div>
      <button class="ui-btn primary big go-on">Got it</button>`);
    o.querySelector('.go-on').addEventListener('click', () => {
      sound.pop(); save.how = true; store(); o.remove(); then();
    });
  }

  // ---------- a level ----------
  let L = null; // the level being played

  function play(n) {
    clearTimers();
    if (!save.how) { root.innerHTML = ''; howTo(() => play(n)); return; }
    const lv = LEVELS[n - 1];
    const { mids, final } = makeLevel(lv);
    const pents = DIRS.map((d, k) => {
      const [cx, cy] = at(0, 0, DIST, d);
      return {
        k, cx, cy, r: R_OUT, colour: COLOURS[k], target: mids[k], nums: makeSides(mids[k], lv),
        normals: [0, 1, 2, 3, 4].map(i => d + 180 + 72 * i), solved: false,
      };
    });
    pents.push({
      k: 5, cx: 0, cy: 0, r: R_IN, colour: INNER_COLOUR, target: final, nums: mids.slice(),
      normals: DIRS.slice(), solved: false, inner: true, shown: [false, false, false, false, false],
    });
    for (const p of pents) p.pos = p.normals.map(nrm => at(p.cx, p.cy, p.r * Math.cos(Math.PI / 5) * 0.67, nrm));
    L = { n, pents, sel: null, picks: [], mistakes: 0, left: 5, busy: false, zoom: null, box: VIEW.split(' ').map(Number) };

    root.innerHTML = `
      <div class="mp-top">
        <button class="ui-hud-btn mp-out" aria-label="See all" hidden>${icon('back')}</button>
        <span class="ui-chip">Level ${n}</span>
        <button class="ui-hud-btn levels" aria-label="Levels">${icon('menu')}</button>
      </div>
      <div class="mp-board"><svg viewBox="${VIEW}" preserveAspectRatio="xMidYMid meet">${pents.map(pentSVG).join('')}<g class="mp-float"></g></svg></div>
      <div class="mp-prompt">Pick two numbers that add up to the middle</div>`;
    root.appendChild(fx);
    sizeFx();
    root.querySelector('.levels').addEventListener('click', () => { sound.pop(); showLevels(); });
    root.querySelector('.mp-out').addEventListener('click', () => { sound.pop(); zoomTo(null); });
    if (small()) say('Tap a pentagon to start');
    const svg = root.querySelector('.mp-board svg');
    svg.addEventListener('pointerdown', onTap);
  }

  function fontFor(v, big) {
    const s = String(v).length;
    return big ? (s > 2 ? 26 : 32) : (s > 2 ? 20 : 25);
  }

  function pentSVG(p) {
    const sideR = p.r * Math.cos(Math.PI / 5) * 0.67;
    const midR = p.inner ? 36 : 31;
    const sides = p.normals.map((nrm, i) => {
      const [x, y] = at(p.cx, p.cy, sideR, nrm);
      const hide = p.inner;
      return `<line class="guide" data-g="${i}" x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${p.cx.toFixed(1)}" y2="${p.cy.toFixed(1)}"/>
        <g class="mp-num${hide ? ' hidden' : ''}" data-p="${p.k}" data-i="${i}">
          <circle class="hit" cx="${x}" cy="${y}" r="34"/>
          <g class="a"><circle class="b" cx="${x}" cy="${y}" r="24"/>
          <text x="${x}" y="${y}" font-size="${fontFor(p.nums[i])}">${hide ? '?' : p.nums[i]}</text></g>
        </g>`;
    }).join('');
    return `<g class="mp-pent${p.inner ? ' locked' : ''}" data-pent="${p.k}" style="--c:${p.colour}"><g class="a">
      <polygon class="shape" points="${pentShape(p.cx, p.cy, p.r, p.normals)}"/>
      ${sides}
      <g class="mp-num mp-mid" data-p="${p.k}" data-i="m">
        <circle class="hit" cx="${p.cx}" cy="${p.cy}" r="${midR + 8}"/>
        <g class="a"><circle class="b" cx="${p.cx}" cy="${p.cy}" r="${midR}"/>
        <text x="${p.cx}" y="${p.cy}" font-size="${fontFor(p.target, true)}">${p.target}</text></g>
      </g>
    </g></g>`;
  }

  const $ = s => root.querySelector(s);
  const pentEl = k => $(`[data-pent="${k}"]`);
  const numEl = (k, i) => $(`.mp-num[data-p="${k}"][data-i="${i}"]`);
  function anim(el, cls) {
    if (!el) return;
    el.classList.remove(cls); void el.getBBox?.(); el.getBoundingClientRect();
    el.classList.add(cls);
    later(1200, () => el.classList.remove(cls));
  }
  function say(text, hot = false) {
    const el = $('.mp-prompt');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('hot', hot);
  }
  // board point -> screen point inside root
  function toScreen(x, y) {
    const svg = $('.mp-board svg');
    const m = svg.getScreenCTM();
    const r = root.getBoundingClientRect();
    const pt = new DOMPoint(x, y).matrixTransform(m);
    return [pt.x - r.left, pt.y - r.top];
  }

  function clearSel() {
    if (L.sel === null) return;
    const k = L.sel;
    root.querySelectorAll(`.mp-num.sel[data-p="${k}"]`).forEach(e => e.classList.remove('sel'));
    pentEl(k).querySelectorAll('.guide.on').forEach(g => g.classList.remove('on'));
    numEl(k, 'm').classList.remove('ready');
    L.sel = null; L.picks = [];
  }
  function showSel() {
    const k = L.sel, p = L.pents[k];
    p.normals.forEach((_, i) => {
      const on = L.picks.includes(i);
      numEl(k, i).classList.toggle('sel', on);
      pentEl(k).querySelector(`.guide[data-g="${i}"]`).classList.toggle('on', on);
    });
    numEl(k, 'm').classList.toggle('ready', L.picks.length === 2);
  }

  // ---------- phones: zoom into one pentagon so the numbers are big ----------
  // Small = a number bubble would be under ~50px across when showing the whole board.
  function small() {
    const svg = $('.mp-board svg');
    if (!svg) return false;
    const sc = Math.min(svg.clientWidth / 650, svg.clientHeight / 604);
    return 48 * sc < 50;
  }
  function boxFor(k) {
    if (k === null) return VIEW.split(' ').map(Number);
    const p = L.pents[k], s = p.r * 2.45;
    return [p.cx - s / 2, p.cy - s / 2, s, s];
  }
  function zoomTo(k, done) {
    L.zoom = k;
    const out = $('.mp-out');
    if (out) out.hidden = k === null;
    if (k === null) say(L.left ? 'Tap a pentagon' : 'Now the big one in the centre!', !L.left);
    else { const p = L.pents[k]; say(p.inner ? 'Final puzzle: which two add up?' : 'Pick two numbers that add up to the middle'); }
    const from = L.box.slice(), to = boxFor(k), t0 = performance.now(), dur = 420;
    const svg = $('.mp-board svg');
    const step = now => {
      if (!svg.isConnected) return;
      const u = Math.min(1, (now - t0) / dur), e = 1 - (1 - u) ** 3;
      L.box = from.map((v, i) => v + (to[i] - v) * e);
      svg.setAttribute('viewBox', L.box.map(v => v.toFixed(2)).join(' '));
      if (u < 1) requestAnimationFrame(step); else if (done) done();
    };
    requestAnimationFrame(step);
  }

  function toBoard(cx, cy) {
    const svg = $('.mp-board svg');
    return new DOMPoint(cx, cy).matrixTransform(svg.getScreenCTM().inverse());
  }
  // Which pentagon (by distance to its middle) and which number (the closest one) was tapped.
  // Taps go to the nearest number, so a slightly-off tap still lands on the one meant.
  function hitTest(e) {
    const pt = toBoard(e.clientX, e.clientY);
    let k = null, best = Infinity;
    for (const p of L.pents) {
      const d = Math.hypot(pt.x - p.cx, pt.y - p.cy) / p.r;
      if (d < 0.95 && d < best) { best = d; k = p.k; }
    }
    if (k === null) return null;
    const p = L.pents[k];
    let i = 'm', bd = Math.hypot(pt.x - p.cx, pt.y - p.cy) - (p.inner ? 36 : 31);
    p.pos.forEach(([x, y], j) => { const d = Math.hypot(pt.x - x, pt.y - y) - 24; if (d < bd) { bd = d; i = j; } });
    return { k, i, near: bd < 18 };
  }

  function onTap(e) {
    if (!L || L.busy) return;
    const hit = hitTest(e);
    if (!hit) { if (L.zoom !== null) { sound.pop(); zoomTo(null); } return; }
    const k = hit.k, p = L.pents[k];
    if (p.solved) { if (L.zoom !== null && L.zoom !== k) zoomTo(null); return; }
    if (p.inner && L.left > 0) {
      sfx.wrong(); anim(pentEl(k).firstElementChild, 'mp-shake');
      say('Solve the five outside first', true);
      return;
    }
    if (L.zoom !== k && small()) { sound.pop(); clearSel(); zoomTo(k); return; }
    if (!hit.near) return;
    if (hit.i === 'm') return tapMiddle(k);
    const i = hit.i;
    if (L.sel !== k) { clearSel(); L.sel = k; }
    const pos = L.picks.indexOf(i);
    if (pos >= 0) { L.picks.splice(pos, 1); sfx.untick(); }
    else {
      L.picks.push(i); sfx.tick();
      if (L.picks.length > 2) L.picks.shift();
      anim(numEl(k, i).querySelector('.a'), 'mp-bounce');
    }
    showSel();
    if (L.picks.length === 2) say('Now tap the middle number', true);
    else say(p.inner ? 'Final puzzle: which two add up?' : 'Pick two numbers that add up to the middle');
  }

  function tapMiddle(k) {
    const p = L.pents[k];
    if (L.sel !== k || L.picks.length < 2) {
      sfx.untick(); anim(numEl(k, 'm').querySelector('.a'), 'mp-bounce');
      say('Pick two side numbers first', true);
      return;
    }
    const [a, b] = L.picks.map(i => p.nums[i]);
    if (a + b === p.target) right(k, a, b);
    else wrong(k, a, b);
  }

  function wrong(k, a, b) {
    L.mistakes++;
    sfx.wrong();
    anim(pentEl(k).firstElementChild, 'mp-shake');
    say(`${a} + ${b} = ${a + b}. Not ${L.pents[k].target}, try again!`, true);
    L.busy = true;
    later(450, () => { L.busy = false; clearSel(); });
  }

  function right(k, a, b) {
    const p = L.pents[k];
    p.solved = true;
    const picks = L.picks.slice();
    numEl(k, 'm').classList.remove('ready');
    root.querySelectorAll(`.mp-num.sel[data-p="${k}"]`).forEach(e => e.classList.remove('sel'));
    picks.forEach(i => numEl(k, i).classList.add('used'));
    L.sel = null; L.picks = [];
    const el = pentEl(k);
    el.classList.add('solved');
    anim(el.firstElementChild, p.inner ? 'mp-spin' : 'mp-pop');
    // ring + sum text
    const float = $('.mp-float');
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ring.setAttribute('class', 'mp-ring'); ring.setAttribute('cx', p.cx); ring.setAttribute('cy', p.cy); ring.setAttribute('r', 40);
    ring.style.setProperty('--c', p.colour);
    float.appendChild(ring);
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('class', 'mp-sum'); t.setAttribute('x', p.cx); t.setAttribute('y', p.cy - p.r * 0.2);
    t.setAttribute('font-size', p.inner ? 44 : 34);
    t.textContent = `${a} + ${b} = ${p.target}`;
    float.appendChild(t);
    later(1500, () => { ring.remove(); t.remove(); });
    const [sx, sy] = toScreen(p.cx, p.cy);

    if (p.inner) {
      sfx.final();
      say('Brilliant!', true);
      burst(sx, sy, p.colour, 80, 1.5);
      const z = L.zoom !== null ? 700 : 0;
      if (z) later(600, () => zoomTo(null, () => say('Brilliant!', true)));
      L.pents.slice(0, 5).forEach((q, i) => later(z + 150 + i * 120, () => {
        anim(pentEl(i).firstElementChild, 'mp-pop');
        const [qx, qy] = toScreen(q.cx, q.cy);
        burst(qx, qy, q.colour, 26);
      }));
      later(z + 1700, won);
      return;
    }
    sfx.right();
    burst(sx, sy, p.colour);
    L.left--;
    say(L.left ? ['Yes!', 'Nice one!', 'Spot on!', 'Great adding!'][Math.floor(Math.random() * 4)] : 'Now the big one in the centre!', true);
    if (L.zoom !== null) {
      L.busy = true;
      later(950, () => zoomTo(null, () => { L.busy = false; flyToCentre(k); }));
    } else later(550, () => flyToCentre(k));
  }

  // The solved middle number flies to its side of the final pentagon.
  function flyToCentre(k) {
    const p = L.pents[k], inner = L.pents[5];
    const sideR = inner.r * Math.cos(Math.PI / 5) * 0.67;
    const [tx, ty] = at(0, 0, sideR, inner.normals[k]);
    const float = $('.mp-float');
    if (!float) return;
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('class', 'mp-fly');
    t.setAttribute('font-size', fontFor(p.target, true));
    t.setAttribute('fill', '#fff'); t.setAttribute('font-weight', 900);
    t.setAttribute('text-anchor', 'middle'); t.setAttribute('dominant-baseline', 'central');
    t.style.filter = `drop-shadow(0 0 8px ${p.colour})`;
    t.textContent = p.target;
    float.appendChild(t);
    const t0 = performance.now(), dur = 650;
    const step = now => {
      if (!t.isConnected) return;
      const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      const x = p.cx + (tx - p.cx) * e, y = p.cy + (ty - p.cy) * e - Math.sin(u * Math.PI) * 40;
      t.setAttribute('x', x); t.setAttribute('y', y);
      if (u < 1) return requestAnimationFrame(step);
      t.remove();
      inner.shown[k] = true;
      const n = numEl(5, k);
      n.classList.remove('hidden');
      n.querySelector('text').textContent = inner.nums[k];
      anim(n.querySelector('.a'), 'mp-bounce');
      const shown = inner.shown.filter(Boolean).length;
      sfx.land(shown);
      const [sx, sy] = toScreen(tx, ty);
      burst(sx, sy, p.colour, 12, 0.5);
      if (shown === 5) {
        later(250, () => {
          pentEl(5).classList.remove('locked');
          anim(pentEl(5).firstElementChild, 'mp-pop');
          sfx.unlock();
          say(small() ? 'Final puzzle! Tap the centre pentagon' : 'Final puzzle: which two add up?', true);
        });
      }
    };
    requestAnimationFrame(step);
  }

  function won() {
    const n = L.n;
    const stars = L.mistakes === 0 ? 3 : L.mistakes <= 2 ? 2 : 1;
    save.stars[n] = Math.max(save.stars[n] || 0, stars);
    store();
    sound.win();
    const last = n >= LEVELS.length;
    const o = overlay(`
      <div class="ui-kicker">Level ${n}</div>
      <h2 class="ui-title">${['Solved!', 'Well done!', 'Brilliant!'][stars - 1]}</h2>
      <div class="mp-stars">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
      <p class="ui-sub">${L.mistakes ? `${L.mistakes} wrong ${L.mistakes === 1 ? 'try' : 'tries'}` : 'No mistakes!'}</p>
      <div class="ui-row">
        <button class="ui-btn ghost lv">${icon('menu')} Levels</button>
        <button class="ui-btn again">${icon('retry')} Again</button>
        <button class="ui-btn primary big next">${last ? 'Play more' : 'Next'} ${icon('next')}</button>
      </div>`);
    o.querySelector('.lv').addEventListener('click', () => { sound.pop(); showLevels(); });
    o.querySelector('.again').addEventListener('click', () => { sound.pop(); play(n); });
    o.querySelector('.next').addEventListener('click', () => { sound.pop(); play(last ? n : n + 1); });
  }

  showHub();

  return () => {
    clearTimers();
    cancelAnimationFrame(raf);
    ro.disconnect();
    root.remove();
    css.remove();
  };
}

// for tests
export const _test = { makeSides, makeLevel, pairsMaking, LEVELS };
