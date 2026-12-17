// Column take away: one sum at a time, written like a worksheet.
// The child writes the answer with a finger, one digit per box (and can do working-out
// anywhere else on the paper). The digits are read by a tiny net (digits.js) and checked.
// About 6 in 10 sums need borrowing from the next column, the rest don't, so they have to look.
import { sound } from '../../js/engine/sound.js';
import { icon } from '../../js/engine/icons.js';
import { loadDigits, strokesToImage, classify } from './digits.js';

export const COL_MODES = [
  { id: 'c21', label: '43<br>−&nbsp;7', name: 'Tens take away ones', a: 2, b: [1], par: 200, colour: '#81c784' },
  { id: 'c22', label: '52<br>−27', name: 'Tens take away tens', a: 2, b: [2], par: 240, colour: '#4fc3f7' },
  { id: 'c33', label: '432<br>−178', name: 'Hundreds', a: 3, b: [2, 3, 3], par: 360, colour: '#ba68c8' },
];
const SUMS = 10;
const PTS_FIRST = 100, PTS_LATER = 40, PTS_SPEED = 5;

const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const digitsOf = (n, len) => String(n).padStart(len, ' ').split('').map(c => (c === ' ' ? null : +c));
const needsBorrow = (a, b) => { const A = digitsOf(a, 4), B = digitsOf(b, 4); return A.some((d, i) => B[i] !== null && d < B[i]); };

function makeSum(mode, borrow) {
  for (;;) {
    const bl = pick(mode.b);
    const a = rint(10 ** (mode.a - 1) + (mode.a === 2 ? 10 : 0), 10 ** mode.a - 1);
    const b = rint(bl === 1 ? 2 : 10 ** (bl - 1), Math.min(10 ** bl - 1, a - 1));
    if (b < 2 || a - b < 1) continue;
    if (b % 10 === 0 && Math.random() < 0.8) continue; // a 0 to take away is too easy, mostly
    if (needsBorrow(a, b) !== borrow) continue;
    return { a, b, ans: a - b };
  }
}
export function makeSet(mode) {
  const flags = Array.from({ length: SUMS }, (_, i) => i < 6);
  for (let i = flags.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [flags[i], flags[j]] = [flags[j], flags[i]]; }
  return flags.map(f => makeSum(mode, f));
}

// api: { root, overlay, burst, save, store, later, every, clearTimers, showHub, setPause, fx, sizeFx }
export function columns(api) {
  const { root, overlay, burst, save, store, later } = api;
  const $ = s => root.querySelector(s);
  const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  loadDigits().catch(() => {});

  let G = null; // the go: mode, sums, i, scores, clock
  let S = null; // this sum: strokes, boxes, layout
  let ro = null;

  function showModes() {
    api.clearTimers();
    stop();
    root.innerHTML = '';
    const o = overlay(`
      <div class="ui-kicker">Column take away</div>
      <h2 class="ui-title">Write the answer</h2>
      <p class="ui-sub">${SUMS} sums against the clock. Watch out for borrowing!</p>
      <div class="mp-modes">
        ${COL_MODES.map(m => `<button class="mp-mode" data-m="${m.id}" style="--m:${m.colour}">
          <span class="cs-mini">${m.label}</span>
          <b>${m.name}</b>
          <small>${save.best[m.id] ? `Best ${save.best[m.id]}` : 'No score yet'}</small>
        </button>`).join('')}
      </div>
      <div class="ui-row" style="width:100%;justify-content:flex-start">
        <button class="ui-btn ghost back">${icon('back')} Puzzles</button>
      </div>`);
    o.querySelectorAll('.mp-mode').forEach(b => b.addEventListener('click', () => {
      sound.pop(); start(COL_MODES.find(m => m.id === b.dataset.m));
    }));
    o.querySelector('.back').addEventListener('click', () => { sound.pop(); stop(); api.showHub(); });
  }

  function stop() {
    if (ro) { ro.disconnect(); ro = null; }
    api.setPause(null);
    G = null; S = null;
  }

  function start(mode) {
    api.clearTimers();
    G = { mode, sums: makeSet(mode), i: -1, first: 0, later: 0, mistakes: 0, time: 0, t0: 0 };
    api.setPause(() => { if (G && G.t0) pause(); });
    next();
  }
  const now = () => G.time + (G.t0 ? (performance.now() - G.t0) / 1000 : 0);
  function runClock(on) {
    if (on && !G.t0) G.t0 = performance.now();
    if (!on && G.t0) { G.time += (performance.now() - G.t0) / 1000; G.t0 = 0; }
  }

  function next() {
    G.i++;
    if (G.i >= SUMS) return done();
    const sum = G.sums[G.i];
    const n = String(sum.a).length;
    S = { sum, n, strokes: [], cur: null, wrong: new Set(), missed: false, busy: false, U: 80 };
    root.innerHTML = `
      <div class="mp-top">
        <span class="ui-chip">Sum ${G.i + 1}/${SUMS}</span>
        <span class="ui-chip mp-time">${fmt(now())}</span>
        <button class="ui-hud-btn pause" aria-label="Pause">${icon('pause')}</button>
      </div>
      <div class="cs-wrap">
        <div class="cs-paper"><div class="cs-sheet"></div><canvas class="cs-ink"></canvas></div>
        <div class="cs-tools">
          <button class="ui-btn round undo" aria-label="Undo">${icon('undo')}</button>
          <button class="ui-btn round clear" aria-label="Clear">${icon('eraser')}</button>
          <button class="ui-btn go big check">${icon('check')} Check</button>
        </div>
      </div>
      <div class="mp-prompt">Write the answer in the boxes. Working out can go anywhere.</div>`;
    root.appendChild(api.fx);
    api.sizeFx();
    $('.pause').addEventListener('click', () => { sound.pop(); pause(); });
    $('.undo').addEventListener('click', () => { sound.tone(520, 0.06, 'triangle', 0.1); S.strokes.pop(); draw(); });
    $('.clear').addEventListener('click', () => { sound.tone(420, 0.08, 'triangle', 0.1); S.strokes = []; S.wrong.clear(); markBoxes(); draw(); });
    $('.check').addEventListener('click', check);
    const cv = $('.cs-ink');
    cv.addEventListener('pointerdown', penDown);
    cv.addEventListener('pointermove', penMove);
    cv.addEventListener('pointerup', penUp);
    cv.addEventListener('pointercancel', penUp);
    if (ro) ro.disconnect();
    ro = new ResizeObserver(layout);
    ro.observe($('.cs-wrap'));
    layout();
    runClock(true);
    api.every(250, () => { const el = $('.mp-time'); if (el && G) el.textContent = fmt(now()); });
  }

  // ---------- the paper (all sizes in U = one column's width) ----------
  const PAD = 0.45, ROW = { borrow: 0, top: 0.75, bot: 1.75, line: 2.9, ans: 3.1 }, H = 4.25;
  const cols = () => S.n + 1; // sign column + digit columns
  const boxRect = i => ({ x: PAD + 1 + i + 0.07, y: PAD + ROW.ans, w: 0.86, h: 1.05 });

  function layout() {
    if (!S) return;
    const wrap = $('.cs-wrap'), paper = $('.cs-paper');
    if (!wrap || !paper) return;
    const W = cols() + PAD * 2, Hh = H + PAD * 2;
    const availW = wrap.clientWidth - 16, availH = wrap.clientHeight - 96;
    const U = Math.max(40, Math.min(130, availW / W, availH / Hh));
    S.U = U;
    paper.style.width = `${W * U}px`;
    paper.style.height = `${Hh * U}px`;
    paper.style.setProperty('--u', `${U}px`);
    const { a, b } = S.sum;
    const A = digitsOf(a, S.n), B = digitsOf(b, S.n);
    const cell = (col, row, txt, cls = '') =>
      `<div class="cs-d ${cls}" style="left:${(PAD + col) * U}px;top:${(PAD + row) * U}px">${txt ?? ''}</div>`;
    let h = '';
    A.forEach((d, i) => { h += cell(1 + i, ROW.top, d); });
    h += cell(0, ROW.bot, '−', 'sign');
    B.forEach((d, i) => { h += cell(1 + i, ROW.bot, d); });
    h += `<div class="cs-line" style="left:${PAD * U}px;top:${(PAD + ROW.line) * U}px;width:${cols() * U}px"></div>`;
    for (let i = 0; i < S.n; i++) {
      const r = boxRect(i);
      h += `<div class="cs-box" data-i="${i}" style="left:${r.x * U}px;top:${r.y * U}px;width:${r.w * U}px;height:${r.h * U}px"><span class="cs-read"></span></div>`;
    }
    $('.cs-sheet').innerHTML = h;
    const cv = $('.cs-ink'), dpr = window.devicePixelRatio || 1;
    cv.width = W * U * dpr; cv.height = Hh * U * dpr;
    cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    markBoxes();
    draw();
  }

  function draw() {
    const cv = $('.cs-ink');
    if (!cv || !S) return;
    const g = cv.getContext('2d'), U = S.U;
    g.clearRect(0, 0, cv.width, cv.height);
    g.strokeStyle = g.fillStyle = '#2b2d42';
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = Math.max(3, U * 0.065);
    const all = S.cur ? [...S.strokes, S.cur] : S.strokes;
    for (const s of all) {
      if (s.done) continue;
      const p = s.pts;
      g.beginPath();
      if (p.length === 1) { g.arc(p[0][0] * U, p[0][1] * U, g.lineWidth / 2, 0, 7); g.fill(); continue; }
      p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * U, y * U));
      g.stroke();
    }
  }

  function pos(e) {
    const r = $('.cs-ink').getBoundingClientRect();
    return [(e.clientX - r.left) / S.U, (e.clientY - r.top) / S.U];
  }
  function penDown(e) {
    if (!S || S.busy || S.cur || $('.ui-overlay')) return;
    e.preventDefault();
    e.target.setPointerCapture?.(e.pointerId);
    S.cur = { id: e.pointerId, pts: [pos(e)] };
    draw();
  }
  function penMove(e) {
    if (!S?.cur || e.pointerId !== S.cur.id) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) {
      const p = pos(ev), l = S.cur.pts[S.cur.pts.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.012) S.cur.pts.push(p);
    }
    draw();
  }
  function penUp(e) {
    if (!S?.cur || e.pointerId !== S.cur.id) return;
    const s = S.cur;
    S.cur = null;
    s.box = boxOf(s.pts);
    // writing again in a box marked wrong starts that box afresh
    if (s.box !== null && S.wrong.has(s.box)) {
      S.strokes = S.strokes.filter(t => t.box !== s.box);
      S.wrong.delete(s.box);
      markBoxes();
    }
    S.strokes.push(s);
    draw();
  }
  // The answer box a stroke belongs to (by the middle of the stroke), or null = working-out.
  function boxOf(pts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let i = 0; i < S.n; i++) {
      const r = boxRect(i);
      if (cx >= r.x - 0.05 && cx <= r.x + r.w + 0.05 && cy >= r.y - 0.3 && cy <= r.y + r.h + 0.35) return i;
    }
    return null;
  }
  function markBoxes(reads = null) {
    root.querySelectorAll('.cs-box').forEach(b => {
      const i = +b.dataset.i;
      b.classList.toggle('bad', S.wrong.has(i));
      const r = b.querySelector('.cs-read');
      if (reads) r.textContent = S.wrong.has(i) ? (reads[i] ? `looks like ${reads[i][0].d}` : 'empty') : '';
      else if (!S.wrong.has(i)) r.textContent = '';
    });
  }

  // ---------- checking ----------
  async function check() {
    if (!S || S.busy) return;
    const net = await loadDigits().catch(() => null);
    if (!net) { api.say?.('Could not load the number reader. Check the internet and try again.'); return; }
    const want = digitsOf(S.sum.ans, S.n); // null = leading blank
    const reads = [];
    let anyInk = false;
    for (let i = 0; i < S.n; i++) {
      const strokes = S.strokes.filter(s => s.box === i).map(s => s.pts);
      if (strokes.length) anyInk = true;
      const img = strokes.length ? strokesToImage(strokes, 0.12) : null;
      reads.push(img ? classify(net, img) : null);
    }
    if (!anyInk) { say('Write your answer in the boxes first', true); sound.tone(520, 0.06, 'triangle', 0.1); return; }
    S.wrong.clear();
    want.forEach((w, i) => {
      const r = reads[i];
      let ok;
      if (w === null) ok = !r || r[0].d === 0;
      else ok = !!r && (r[0].d === w || (r[1].d === w && r[1].p >= 0.2));
      if (!ok) S.wrong.add(i);
    });
    if (!S.wrong.size) return right(want);
    // wrong
    G.mistakes++;
    S.missed = true;
    sound.tone(220, 0.18, 'sawtooth', 0.07, 150);
    markBoxes(reads);
    const p = $('.cs-paper');
    p.classList.remove('mp-shake'); void p.offsetWidth; p.classList.add('mp-shake');
    say(S.wrong.size === 1 ? 'Not quite. Fix the red box.' : 'Not quite. Fix the red boxes.', true);
  }

  function right(want) {
    S.busy = true;
    if (S.missed) G.later++; else G.first++;
    runClock(false);
    // swap the ink in the boxes for neat digits
    S.strokes.forEach(s => { if (s.box !== null) s.done = true; });
    draw();
    root.querySelectorAll('.cs-box').forEach(b => {
      const i = +b.dataset.i;
      b.classList.add('good');
      b.querySelector('.cs-read').textContent = '';
      if (want[i] !== null) b.insertAdjacentHTML('beforeend', `<span class="cs-neat" style="animation-delay:${i * 0.08}s">${want[i]}</span>`);
    });
    [784, 988, 1175].forEach((f, i) => later(i * 90, () => sound.tone(f, 0.2, 'triangle', 0.15)));
    const r = $('.cs-paper').getBoundingClientRect(), rr = root.getBoundingClientRect();
    burst(r.left - rr.left + r.width / 2, r.top - rr.top + r.height * 0.75, G.mode.colour, 40);
    say(pick(['Yes!', 'Spot on!', 'Nice one!', 'Great working!']), true);
    later(1300, () => { if (G) next(); });
  }

  function say(text, hot = false) {
    const el = $('.mp-prompt');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('hot', hot);
  }
  api.say = say;

  function pause() {
    if (!G || $('.ui-overlay')) return;
    runClock(false);
    const o = overlay(`
      <h2 class="ui-title">Paused</h2>
      <p class="ui-sub">${G.mode.name} · Sum ${G.i + 1}/${SUMS} · ${fmt(now())}</p>
      <div class="ui-row">
        <button class="ui-btn ghost quit">${icon('leave')} Quit</button>
        <button class="ui-btn restart">${icon('retry')} Restart</button>
        <button class="ui-btn primary big resume">${icon('play')} Resume</button>
      </div>`);
    o.querySelector('.resume').addEventListener('click', () => { sound.pop(); o.remove(); if (S && !S.busy) runClock(true); });
    o.querySelector('.restart').addEventListener('click', () => { sound.pop(); start(G.mode); });
    o.querySelector('.quit').addEventListener('click', () => { sound.pop(); showModes(); });
  }

  function done() {
    api.clearTimers();
    const m = G.mode, secs = Math.round(G.time);
    const speed = Math.max(0, m.par - secs) * PTS_SPEED;
    const score = G.first * PTS_FIRST + G.later * PTS_LATER + speed;
    const old = save.best[m.id] || 0, best = score > old;
    if (best) { save.best[m.id] = score; store(); }
    sound.win();
    if (best) later(300, () => { const r = root.getBoundingClientRect(); burst(r.width / 2, r.height * 0.3, '#ffd36e', 90, 1.6); });
    const o = overlay(`
      <div class="ui-kicker">${m.name}</div>
      <h2 class="ui-title">${best ? 'New best!' : 'All done!'}</h2>
      <div class="mp-score">${score}</div>
      <div class="mp-break">
        <span>Right first go</span><b>${G.first} × ${PTS_FIRST}</b>
        ${G.later ? `<span>Right after fixing</span><b>${G.later} × ${PTS_LATER}</b>` : ''}
        <span>Time ${fmt(secs)}</span><b>${speed ? `+${speed} speed` : 'no speed bonus'}</b>
        <span>Mistakes</span><b>${G.mistakes || 'none!'}</b>
      </div>
      <p class="ui-sub">${best ? (old ? `Old best: ${old}` : 'Your first score!') : `Best: ${old}`}</p>
      <div class="ui-row">
        <button class="ui-btn ghost modes">${icon('back')} Back</button>
        <button class="ui-btn primary big again">${icon('retry')} Play again</button>
      </div>`);
    o.querySelector('.modes').addEventListener('click', () => { sound.pop(); showModes(); });
    o.querySelector('.again').addEventListener('click', () => { sound.pop(); start(m); });
  }

  return { showModes, stop };
}
