// Maths Puzzles – a set of number puzzles (more types to come).
// Pentagons: each pentagon has a number in the middle and one on every side.
// Pick the two side numbers that add up to the middle (or, in take-away modes, whose
// difference is the middle), then tap the middle.
// Five pentagons sit round a final one; each one solved sends its middle number
// to a side of the final pentagon. Solve the final one to finish the round.
// Number bonds: every number stays within the mode's limit (10, 20 or tens to 100).
// A game is 5 rounds against the clock: score = sums right first go + speed bonus.
import { sound } from '../../js/engine/sound.js';
import { icon } from '../../js/engine/icons.js';
import { columns } from './columns.js';

const SAVE_KEY = 'kg-maths-puzzles';
const COLOURS = ['#ff8a65', '#ffd54f', '#81c784', '#4fc3f7', '#ba68c8'];
const INNER_COLOUR = '#f48fb1';

// Middles of the outer pentagons come from lo..hi; nothing on the board goes over max.
// scale: tens mode is bonds to 10 times ten. par: seconds for 5 rounds before the speed bonus runs out.
// op: 'add' (the two make the middle) or 'sub' (bigger take away smaller makes the middle).
const MODES = [
  { id: 'b10', op: 'add', label: '+10', name: 'Bonds to 10', short: 'to 10', lo: 3, hi: 9, max: 10, scale: 1, par: 240, colour: '#81c784' },
  { id: 'b20', op: 'add', label: '+20', name: 'Bonds to 20', short: 'to 20', lo: 4, hi: 18, max: 20, scale: 1, par: 330, near: true, colour: '#4fc3f7' },
  { id: 't100', op: 'add', label: '+10s', name: 'Tens to 100', short: 'tens', lo: 3, hi: 9, max: 10, scale: 10, par: 270, colour: '#ffd54f' },
  { id: 's10', op: 'sub', label: '−10', name: 'Take away within 10', short: 'within 10', lo: 1, hi: 8, max: 10, scale: 1, par: 270, colour: '#ff8a65' },
  { id: 's20', op: 'sub', label: '−20', name: 'Take away within 20', short: 'within 20', lo: 2, hi: 17, max: 20, scale: 1, par: 360, near: true, colour: '#ba68c8' },
];
const OPS = {
  add: { sign: '+', fits: (a, b, t) => a + b === t, sum: (a, b) => `${a} + ${b}`, val: (a, b) => a + b,
    ask: 'Pick two numbers that add up to the middle', fin: 'Final puzzle: which two add up?' },
  sub: { sign: '−', fits: (a, b, t) => Math.abs(a - b) === t, sum: (a, b) => `${Math.max(a, b)} − ${Math.min(a, b)}`, val: (a, b) => Math.abs(a - b),
    ask: 'Pick two numbers: bigger take away smaller = the middle', fin: 'Final puzzle: which two take away to make it?' },
};
const ROUNDS = 5;
const PTS_FIRST = 100, PTS_LATER = 40, PTS_SPEED = 10; // speed: per second under par

// ---------- numbers ----------
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pairsMaking = (nums, t, op = 'add') => {
  let n = 0;
  const fits = OPS[op].fits;
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (fits(nums[i], nums[j], t)) n++;
  return n;
};

// Five different side numbers (1..max) where exactly one pair makes t.
function makeSides(t, mode) {
  const max = mode.max, sub = mode.op === 'sub';
  for (let tries = 0; tries < 3000; tries++) {
    let a, b;
    if (sub) { b = rint(1, max - t); a = b + t; } else { a = rint(1, t - 1); b = t - a; }
    if (a === b) continue;
    const set = [a, b];
    let guard = 0;
    while (set.length < 5 && guard++ < 80) {
      let d;
      if (mode.near && Math.random() < 0.5) d = pick([a, b]) + pick([-2, -1, 1, 2]);
      else if (sub) d = rint(1, max);
      else d = Math.random() < 0.8 || t >= max ? rint(1, t - 1) : rint(t + 1, max);
      if (d < 1 || d > max || d === t || set.includes(d)) continue;
      set.push(d);
    }
    if (set.length === 5 && pairsMaking(set, t, mode.op) === 1) return shuffle(set);
  }
  return null;
}

// One board: five different outer middles, and a final target (<= max) made by exactly one pair of them.
// Tens mode is made as bonds to 10, then everything is times ten.
function makeBoard(mode) {
  for (;;) {
    const s = new Set();
    while (s.size < 5) s.add(rint(mode.lo, mode.hi));
    const mids = shuffle([...s]);
    const ok = [];
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const t = OPS[mode.op].val(mids[i], mids[j]);
      if (t >= 1 && t <= mode.max && pairsMaking(mids, t, mode.op) === 1) ok.push(t);
    }
    if (!ok.length) continue;
    const sides = mids.map(m => makeSides(m, mode));
    if (sides.includes(null)) continue;
    const x = v => v * mode.scale;
    return { mids: mids.map(x), final: x(pick(ok)), sides: sides.map(a => a.map(x)) };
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
  try { return Object.assign({ best: {}, how: false }, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
  catch (e) { return { best: {}, how: false }; }
}

// A worksheet sum for the menu card.
function columnArt() {
  return `<svg viewBox="0 0 110 110" aria-hidden="true">
    <rect x="12" y="6" width="86" height="98" rx="8" fill="#fffdf5" transform="rotate(-4 55 55)"/>
    <g transform="rotate(-4 55 55)" font-family="Nunito, sans-serif" font-weight="900" fill="#2b2d42" text-anchor="middle">
      <text x="62" y="18" font-size="11" fill="#e53935">4</text><text x="74" y="18" font-size="11" fill="#e53935">1</text>
      <text x="58" y="38" font-size="20">5</text><text x="78" y="38" font-size="20">2</text>
      <text x="36" y="60" font-size="20">−</text><text x="58" y="60" font-size="20">2</text><text x="78" y="60" font-size="20">7</text>
      <rect x="28" y="66" width="62" height="3" rx="1.5"/>
      <rect x="48" y="74" width="20" height="24" rx="3" fill="none" stroke="#9aa3c7" stroke-width="2" stroke-dasharray="3 3"/>
      <rect x="68" y="74" width="20" height="24" rx="3" fill="none" stroke="#9aa3c7" stroke-width="2" stroke-dasharray="3 3"/>
      <path d="M53 80 C56 77 62 77 62 82 C62 86 54 90 53 95 L63 95" fill="none" stroke="#3949ab" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M73 79 L83 79 L76 95" fill="none" stroke="#3949ab" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g></svg>`;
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
  let timers = [], clock = 0;
  const later = (ms, fn) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; clearInterval(clock); clock = 0; };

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
        <button class="mp-type" data-t="pent">${flowerArt()}Pentagons<small>Find the two that make the middle</small></button>
        <button class="mp-type" data-t="cols">${columnArt()}Column take away<small>Write the answer</small></button>
      </div>`);
    o.querySelector('[data-t="pent"]').addEventListener('click', () => { sound.pop(); showModes(); });
    o.querySelector('[data-t="cols"]').addEventListener('click', () => { sound.pop(); col.showModes(); });
  }

  const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

  function showModes() {
    clearTimers();
    G = null;
    root.innerHTML = '';
    const o = overlay(`
      <div class="ui-kicker">Pentagons</div>
      <h2 class="ui-title">Number bonds</h2>
      <p class="ui-sub">${ROUNDS} rounds against the clock. Beat your best score!</p>
      <div class="mp-modes">
        ${MODES.map(m => `<button class="mp-mode" data-m="${m.id}" style="--m:${m.colour}">
          <span class="big${m.label.length > 3 ? ' long' : ''}">${m.label}</span>
          <b>${m.name}</b>
          <small>${save.best[m.id] ? `Best ${save.best[m.id]}` : 'No score yet'}</small>
        </button>`).join('')}
      </div>
      <div class="ui-row" style="width:100%;justify-content:space-between">
        <button class="ui-btn ghost back">${icon('back')} Puzzles</button>
        <button class="ui-btn ghost how">How to play</button>
      </div>`);
    o.querySelectorAll('.mp-mode').forEach(b => b.addEventListener('click', () => { sound.pop(); startGame(MODES.find(m => m.id === b.dataset.m)); }));
    o.querySelector('.back').addEventListener('click', () => { sound.pop(); showHub(); });
    o.querySelector('.how').addEventListener('click', () => { sound.pop(); howTo(showModes); });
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
        <p><b>Take away</b> modes: the bigger one take away the smaller one makes the middle.</p>
        <p>Tap them, then <b>tap the middle</b>.</p>
        <p>Solve all five, then the <b>big one in the centre</b>.</p>
        <p>${ROUNDS} rounds. <b>Right first go</b> and <b>fast</b> = big score.</p></div></div>
      <button class="ui-btn primary big go-on">Got it</button>`);
    o.querySelector('.go-on').addEventListener('click', () => {
      sound.pop(); save.how = true; store(); o.remove(); then();
    });
  }

  // ---------- a game: 5 rounds against the clock ----------
  let G = null; // the game: mode, round, scores, clock
  let L = null; // the board being played

  function startGame(mode) {
    clearTimers();
    if (!save.how) { root.innerHTML = ''; howTo(() => startGame(mode)); return; }
    G = { mode, round: 0, first: 0, later: 0, mistakes: 0, time: 0, t0: 0 };
    nextRound();
  }
  const now = () => G.time + (G.t0 ? (performance.now() - G.t0) / 1000 : 0);
  function runClock(on) {
    if (on && !G.t0) G.t0 = performance.now();
    if (!on && G.t0) { G.time += (performance.now() - G.t0) / 1000; G.t0 = 0; }
  }
  function showClock() { const el = $('.mp-time'); if (el && G) el.textContent = fmt(now()); }

  function nextRound() {
    clearTimers();
    G.round++;
    const mode = G.mode;
    const { mids, final, sides } = makeBoard(mode);
    const pents = DIRS.map((d, k) => {
      const [cx, cy] = at(0, 0, DIST, d);
      return {
        k, cx, cy, r: R_OUT, colour: COLOURS[k], target: mids[k], nums: sides[k],
        normals: [0, 1, 2, 3, 4].map(i => d + 180 + 72 * i), solved: false,
      };
    });
    pents.push({
      k: 5, cx: 0, cy: 0, r: R_IN, colour: INNER_COLOUR, target: final, nums: mids.slice(),
      normals: DIRS.slice(), solved: false, inner: true, shown: [false, false, false, false, false],
    });
    for (const p of pents) { p.pos = p.normals.map(nrm => at(p.cx, p.cy, p.r * Math.cos(Math.PI / 5) * 0.67, nrm)); p.missed = false; }
    L = { pents, sel: null, picks: [], left: 5, busy: true, zoom: null, box: VIEW.split(' ').map(Number) };

    root.innerHTML = `
      <div class="mp-top">
        <button class="ui-hud-btn mp-out" aria-label="See all" hidden>${icon('back')}</button>
        <span class="ui-chip">Round ${G.round}/${ROUNDS}</span>
        <span class="ui-chip mp-time">${fmt(now())}</span>
        <button class="ui-hud-btn pause" aria-label="Pause">${icon('pause')}</button>
      </div>
      <div class="mp-board"><svg viewBox="${VIEW}" preserveAspectRatio="xMidYMid meet">${pents.map(pentSVG).join('')}<g class="mp-float"></g></svg></div>
      <div class="mp-prompt">${OPS[mode.op].ask}</div>
      <div class="mp-banner"><small>${mode.name}</small>Round ${G.round}<span>of ${ROUNDS}</span></div>`;
    root.appendChild(fx);
    sizeFx();
    root.querySelector('.pause').addEventListener('click', () => { sound.pop(); pause(); });
    root.querySelector('.mp-out').addEventListener('click', () => { sound.pop(); zoomTo(null); });
    const svg = root.querySelector('.mp-board svg');
    svg.addEventListener('pointerdown', onTap);
    sfx.unlock();
    later(1100, () => {
      $('.mp-banner')?.remove();
      L.busy = false;
      if (!$('.ui-overlay')) runClock(true);
      clock = setInterval(showClock, 250);
      if (small()) say('Tap a pentagon to start');
    });
  }

  function pause() {
    if (!G || $('.ui-overlay')) return;
    runClock(false);
    const o = overlay(`
      <h2 class="ui-title">Paused</h2>
      <p class="ui-sub">${G.mode.name} · Round ${G.round}/${ROUNDS} · ${fmt(now())}</p>
      <div class="ui-row">
        <button class="ui-btn ghost quit">${icon('leave')} Quit</button>
        <button class="ui-btn restart">${icon('retry')} Restart</button>
        <button class="ui-btn primary big resume">${icon('play')} Resume</button>
      </div>`);
    o.querySelector('.resume').addEventListener('click', () => { sound.pop(); o.remove(); if (!L.busy) runClock(true); });
    o.querySelector('.restart').addEventListener('click', () => { sound.pop(); startGame(G.mode); });
    o.querySelector('.quit').addEventListener('click', () => { sound.pop(); showModes(); });
  }

  function fontFor(v, big) {
    const s = String(v).length;
    return big ? (s > 2 ? 26 : 32) : (s > 2 ? 20 : 25);
  }

  // A little + or − in the outer corner, so it's clear what to do with the two numbers.
  function opBadge(p) {
    const [x, y] = at(p.cx, p.cy, p.r * 0.76, p.inner ? 90 : p.normals[0] + 180);
    return `<g class="mp-op"><circle cx="${x}" cy="${y}" r="14"/><text x="${x}" y="${y}">${OPS[G.mode.op].sign}</text></g>`;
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
      ${opBadge(p)}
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
    else { const p = L.pents[k]; say(p.inner ? OPS[G.mode.op].fin : OPS[G.mode.op].ask); }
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
    else say(p.inner ? OPS[G.mode.op].fin : OPS[G.mode.op].ask);
  }

  function tapMiddle(k) {
    const p = L.pents[k];
    if (L.sel !== k || L.picks.length < 2) {
      sfx.untick(); anim(numEl(k, 'm').querySelector('.a'), 'mp-bounce');
      say('Pick two side numbers first', true);
      return;
    }
    const [a, b] = L.picks.map(i => p.nums[i]);
    if (OPS[G.mode.op].fits(a, b, p.target)) right(k, a, b);
    else wrong(k, a, b);
  }

  function wrong(k, a, b) {
    G.mistakes++;
    L.pents[k].missed = true;
    sfx.wrong();
    anim(pentEl(k).firstElementChild, 'mp-shake');
    const op = OPS[G.mode.op];
    say(`${op.sum(a, b)} = ${op.val(a, b)}. Not ${L.pents[k].target}, try again!`, true);
    L.busy = true;
    later(450, () => { L.busy = false; clearSel(); });
  }

  function right(k, a, b) {
    const p = L.pents[k];
    p.solved = true;
    if (p.missed) G.later++; else G.first++;
    if (p.inner) runClock(false);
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
    t.textContent = `${OPS[G.mode.op].sum(a, b)} = ${p.target}`;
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
      L.busy = true;
      later(z + 1700, G.round < ROUNDS ? nextRound : won);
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
          say(small() ? 'Final puzzle! Tap the centre pentagon' : OPS[G.mode.op].fin, true);
        });
      }
    };
    requestAnimationFrame(step);
  }

  function won() {
    clearTimers();
    const m = G.mode, secs = Math.round(G.time);
    const base = G.first * PTS_FIRST + G.later * PTS_LATER;
    const speed = Math.max(0, m.par - secs) * PTS_SPEED;
    const score = base + speed;
    const old = save.best[m.id] || 0;
    const best = score > old;
    if (best) { save.best[m.id] = score; store(); }
    sound.win();
    if (best) later(300, () => { const r = root.getBoundingClientRect(); burst(r.width / 2, r.height * 0.3, '#ffd36e', 90, 1.6); sfx.final(); });
    const o = overlay(`
      <div class="ui-kicker">${m.name}</div>
      <h2 class="ui-title">${best ? 'New best!' : 'All done!'}</h2>
      <div class="mp-score">${score}</div>
      <div class="mp-break">
        <span>Right first go</span><b>${G.first} × ${PTS_FIRST}</b>
        ${G.later ? `<span>Right after a try</span><b>${G.later} × ${PTS_LATER}</b>` : ''}
        <span>Time ${fmt(secs)}</span><b>${speed ? `+${speed} speed` : 'no speed bonus'}</b>
        <span>Mistakes</span><b>${G.mistakes || 'none!'}</b>
      </div>
      <p class="ui-sub">${best ? (old ? `Old best: ${old}` : 'Your first score!') : `Best: ${old}`}</p>
      <div class="ui-row">
        <button class="ui-btn ghost modes">${icon('back')} Modes</button>
        <button class="ui-btn primary big again">${icon('retry')} Play again</button>
      </div>`);
    o.querySelector('.modes').addEventListener('click', () => { sound.pop(); showModes(); });
    o.querySelector('.again').addEventListener('click', () => { sound.pop(); startGame(m); });
  }

  // Column take away lives in columns.js and shares these bits.
  let colPause = null;
  const col = columns({
    root, overlay, burst, save, store, later, clearTimers, showHub, fx, sizeFx,
    every: (ms, fn) => { clearInterval(clock); clock = setInterval(fn, ms); },
    setPause: fn => { colPause = fn; },
  });

  const onHide = () => { if (document.hidden) { if (G && G.t0) pause(); else if (colPause) colPause(); } };
  document.addEventListener('visibilitychange', onHide);

  showHub();

  return () => {
    document.removeEventListener('visibilitychange', onHide);
    clearTimers();
    cancelAnimationFrame(raf);
    ro.disconnect();
    root.remove();
    css.remove();
  };
}

// for tests
export const _test = { makeSides, makeBoard, pairsMaking, MODES };
