// Apex Hunter – learn the racing line on real tracks.
// Pick a track, zoom into a corner, draw your line, get scored against the best line,
// then drive it from the cockpit. Random mode mixes corners from every track.
import { TRACKS } from './tracks.js';
import { CARS, withCar, cornerWindow, readStrokes, scoreLine, at, nextStraight, marks as lineMarks, idealOffsets, kmh } from './line.js';
import { makeView, trackView, mixView, viewAt, drawCorner, drawLine, drawStroke, drawPin, drawTrackMap } from './render.js';
import { sound } from '../../js/engine/sound.js';
import { icon } from '../../js/engine/icons.js';
import { firebaseCore, friendUids } from '../../js/engine/net.js';
import { myName, myFace, cleanName, nameHTML } from '../../js/engine/profile.js';

const GAME = 'apex-hunter';
const SAVE_KEY = 'kg-apex-hunter';
const RANDOM_COUNT = 10;
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';

function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* new */ }
  if (!s || !s.best) return { best: {}, randoms: {}, car: 'f1', muted: false, seen: false };
  s = { randoms: {}, car: 'f1', muted: false, seen: false, ...s };
  // older saves had one car per track: "track:corner" -> "car:track:corner"
  for (const k of Object.keys(s.best)) if (k.split(':').length === 2) {
    const t = TRACKS.find(x => x.id === k.split(':')[0]);
    if (t) s.best[`${t.car}:${k}`] = Math.max(s.best[`${t.car}:${k}`] || 0, s.best[k]);
    delete s.best[k];
  }
  if (s.random) { s.randoms.f1 = Math.max(s.randoms.f1 || 0, s.random); delete s.random; }
  if (!CARS[s.car]) s.car = 'f1';
  return s;
}
const kindOf = t => t.kind || t.car;
// each car only races on its own sort of track: F1 car -> race tracks, e-kart -> kart tracks
const tracksFor = car => TRACKS.filter(t => kindOf(t) === car);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const starsOf = sc => (sc >= 880 ? 3 : sc >= 700 ? 2 : sc >= 450 ? 1 : 0);
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function mount(stage) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./style.css', import.meta.url).href;
  document.head.appendChild(css);

  const root = document.createElement('div');
  root.className = 'ah';
  stage.appendChild(root);

  let save = load();
  const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };
  let cleanupScreen = null;
  const clearScreen = () => { if (cleanupScreen) { cleanupScreen(); cleanupScreen = null; } root.innerHTML = ''; };
  const click = (el, fn) => el && el.addEventListener('click', e => { sound.pop(); fn(e); });

  // everything is per car: scores, lines and leaderboards
  const car = () => save.car;
  const key = (t, c) => `${car()}:${t.id}:${c.n}`;
  const bestOf = (t, c) => save.best[key(t, c)] || 0;
  const trackScore = t => t.corners.reduce((s, c) => s + bestOf(t, c), 0);
  const trackStars = t => t.corners.reduce((s, c) => s + starsOf(bestOf(t, c)), 0);
  const boardOf = t => (car() === kindOf(t) ? t.id : `${t.id}-${car()}`);
  const randomBoard = () => (car() === 'f1' ? 'random' : 'random-kart');
  const lapText = s => (s >= 60 ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : `${s.toFixed(1)}s`);
  const carChip = () => `<span class="ah-carchip">${CARS[car()].icon} ${CARS[car()].name}</span>`;

  function overlay(html, cls = '') {
    const o = document.createElement('div');
    o.className = 'ui-overlay ah-ov';
    o.innerHTML = `<div class="ui-panel ${cls}">${html}</div>`;
    root.appendChild(o);
    return o;
  }

  // ------------------------------------------------------------ leaderboard (you + friends only)
  async function submitBest(board, score) {
    if (LOCAL || !score) return;
    try {
      const { D, db, uid } = await firebaseCore();
      const ref = D.ref(db, `games/${GAME}/rooms/lb-${board}/players/${uid}_b`);
      const old = (await D.get(ref)).val();
      if (old && old.score >= score) return;
      await D.set(ref, { name: cleanName(myName()) || 'Racer', face: myFace() || '🙂', score, at: Date.now() });
    } catch (e) { /* offline */ }
  }
  async function boardList(board) {
    if (LOCAL) return [];
    try {
      const { D, db, uid } = await firebaseCore();
      const v = (await D.get(D.ref(db, `games/${GAME}/rooms/lb-${board}/players`))).val() || {};
      const ok = new Set([uid, ...friendUids()]);
      return Object.entries(v).filter(([pid, e]) => ok.has(pid.split('_')[0]) && e && Number.isFinite(e.score))
        .map(([pid, e]) => ({ me: pid.startsWith(uid + '_'), name: cleanName(e.name) || 'Racer', face: e.face || '🙂', score: e.score }))
        .sort((a, b) => b.score - a.score).slice(0, 10);
    } catch (e) { return []; }
  }
  function fillBoard(el, board) {
    if (!el) return;
    el.innerHTML = '<div class="ah-dim">Loading…</div>';
    boardList(board).then(list => {
      if (!el.isConnected) return;
      el.innerHTML = list.length
        ? `<div class="ah-board">${list.map((p, i) => `<div class="${p.me ? 'me' : ''}"><span>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</span><b>${p.face} ${nameHTML(p.name)}</b><i>${p.score}</i></div>`).join('')}</div>`
        : '<div class="ah-dim">No scores yet. You and your friends show up here.</div>';
    });
  }

  // ------------------------------------------------------------ home
  function home() {
    clearScreen();
    const o = overlay(`
      <div class="ui-kicker">Apex Hunter</div>
      <h2 class="ui-title">Find the racing line</h2>
      <div class="ui-sub">Draw the fastest way round real corners, then drive it.</div>
      <div class="ui-label">Your car</div>
      <div class="ah-cars">${Object.values(CARS).map(c => `<button class="ah-car ${car() === c.id ? 'on' : ''}" data-c="${c.id}"><span class="i">${c.icon}</span><b>${c.name}</b><small>${c.blurb}</small></button>`).join('')}</div>
      <div class="ui-choices ah-modes">
        <button class="ui-choice" data-m="tracks"><span class="i">🏁</span>Pick a track<small>${tracksFor(car()).length} ${car() === 'kart' ? 'kart' : 'race'} tracks, every corner</small></button>
        <button class="ui-choice" data-m="random"><span class="i">🎲</span>Random corners<small>${RANDOM_COUNT} corners. Best: ${save.randoms[car()] || '–'}</small></button>
      </div>
      <div class="ui-row"><button class="ui-btn ghost how">❓ How to find the line</button></div>`);
    o.querySelectorAll('.ah-car').forEach(b => click(b, () => { save.car = b.dataset.c; store(); home(); }));
    click(o.querySelector('[data-m="tracks"]'), () => tracks());
    click(o.querySelector('[data-m="random"]'), () => randomSetup());
    click(o.querySelector('.how'), () => howTo(home));
    if (!save.seen) { save.seen = true; store(); howTo(home); }
  }

  function howTo(back) {
    clearScreen();
    const o = overlay(`
      <div class="ui-kicker">How to</div>
      <h2 class="ui-title">Outside → Inside → Outside</h2>
      <svg class="ah-howsvg" viewBox="0 0 300 200" aria-hidden="true">
        <path d="M40 200 L40 110 Q40 40 110 40 L300 40" fill="none" stroke="#3d4147" stroke-width="64"/>
        <path d="M18 200 L18 110 Q18 18 110 18 L300 18" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>
        <path d="M62 200 L62 110 Q62 62 110 62 L300 62" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>
        <path d="M60 200 C60 140 30 110 66 66 C100 30 160 20 290 22" fill="none" stroke="#40e0ff" stroke-width="6" stroke-linecap="round"/>
        <circle cx="60" cy="168" r="8" fill="#22c55e"/><text x="74" y="172" fill="#fff" font-size="14" font-weight="800">1 Turn in</text>
        <circle cx="66" cy="66" r="8" fill="#ffeb3b"/><text x="82" y="96" fill="#fff" font-size="14" font-weight="800">2 Apex</text>
        <circle cx="250" cy="22" r="8" fill="#ef4444"/><text x="196" y="82" fill="#fff" font-size="14" font-weight="800">3 Exit</text>
      </svg>
      <ul class="ah-list">
        <li><b>Start wide.</b> Go to the outside of the track before the corner.</li>
        <li><b>Turn in</b> and aim for the <b>apex</b>: the inside of the corner.</li>
        <li><b>Run out wide</b> on the exit. Use all the track.</li>
        <li>A wide, smooth curve means you can go faster.</li>
        <li>Slow corners: turn in a bit <b>later</b> so you can get on the power early.</li>
      </ul>
      <div class="ui-row"><button class="ui-btn primary ok">Got it!</button></div>`);
    click(o.querySelector('.ok'), back);
  }

  // ------------------------------------------------------------ tracks
  function tracks() {
    clearScreen();
    const list = tracksFor(car());
    const o = overlay(`
      <div class="ui-kicker">Apex Hunter</div>
      <h2 class="ui-title">Pick a track</h2>
      <div class="ui-sub">Driving: ${carChip()} <small class="ah-dim">(change car on the home screen)</small></div>
      <div class="ah-tracks">${list.map(t => `
        <button class="ah-track" data-t="${t.id}">
          <canvas></canvas>
          <b>${t.flag} ${esc(t.name)}</b>
          <small>${kindOf(t) === 'kart' ? 'Kart track' : 'Race track'} · ${t.corners.length} corners · best lap ${lapText(withCar(t, car()).lap)}</small>
          <span class="ah-st">★ ${trackStars(t)}/${t.corners.length * 3}</span>
        </button>`).join('')}</div>
      <div class="ui-row ah-foot"><button class="ui-btn ghost back">${icon('back')} Back</button></div>`, 'wide');
    o.querySelectorAll('.ah-track').forEach(b => {
      const t = TRACKS.find(x => x.id === b.dataset.t);
      const cv = b.querySelector('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
      requestAnimationFrame(() => {
        const W = cv.clientWidth || 160, H = cv.clientHeight || 100;
        cv.width = W * dpr; cv.height = H * dpr;
        drawTrackMap(cv.getContext('2d'), t, W, H, dpr, { pad: 8, lw: 4 });
      });
      click(b, () => trackPage(t));
    });
    click(o.querySelector('.back'), home);
  }

  function trackPage(t) {
    clearScreen();
    const o = overlay(`
      <div class="ui-kicker">${t.flag} ${esc(t.place)}</div>
      <h2 class="ui-title">${esc(t.name)}</h2>
      <div class="ui-sub">${esc(t.blurb)}</div>
      <div class="ah-lapline">${carChip()} Computer's best lap: <b>${lapText(withCar(t, car()).lap)}</b>${t.z ? ` · Hills: ${Math.round(Math.max(...t.z) - Math.min(...t.z))} m up and down` : ''}</div>
      <div class="ah-tp">
        <div class="ah-map"><canvas></canvas></div>
        <div class="ah-corners">${t.corners.map(c => {
          const sc = bestOf(t, c);
          return `<button class="ah-corner" data-n="${c.n}"><span class="num">${c.n}</span><span class="nm"><b>${esc(c.name)}</b><small>${c.type} · ${c.dir}</small></span><span class="sc">${sc ? `<i>${starText(starsOf(sc))}</i>${sc}` : '<i class="new">Try it</i>'}</span></button>`;
        }).join('')}</div>
      </div>
      <div class="ah-total">Track score <b>${trackScore(t)}</b> / ${t.corners.length * 1000}</div>
      <div class="ui-label">You and your friends</div>
      <div class="ah-lb"></div>
      <div class="ui-row ah-foot"><button class="ui-btn ghost back">${icon('back')} Tracks</button></div>`, 'wide');
    const cv = o.querySelector('.ah-map canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    let spots = [];
    const drawMap = () => {
      const W = cv.clientWidth, H = cv.clientHeight;
      if (!W) return;
      cv.width = W * dpr; cv.height = H * dpr;
      spots = drawTrackMap(cv.getContext('2d'), t, W, H, dpr, { numbers: true, r: W < 360 ? 12 : 15, stars: c => starsOf(bestOf(t, c)), lw: 7 });
    };
    requestAnimationFrame(drawMap);
    const ro = new ResizeObserver(drawMap); ro.observe(cv);
    cleanupScreen = () => ro.disconnect();
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = spots.find(s => Math.hypot(s.x - x, s.y - y) < s.r + 8);
      if (hit) { sound.pop(); play({ mode: 'track', t: withCar(t, car()), c: hit.c }); }
    });
    o.querySelectorAll('.ah-corner').forEach(b => click(b, () => play({ mode: 'track', t: withCar(t, car()), c: t.corners.find(c => c.n === +b.dataset.n) })));
    click(o.querySelector('.back'), tracks);
    fillBoard(o.querySelector('.ah-lb'), boardOf(t));
  }

  // ------------------------------------------------------------ random
  function randomSetup() {
    clearScreen();
    const o = overlay(`
      <div class="ui-kicker">Random corners</div>
      <h2 class="ui-title">${RANDOM_COUNT} corners, any ${car() === 'kart' ? 'kart' : 'race'} track</h2>
      <div class="ui-sub">${carChip()} Score up to 1000 per corner. Can you beat ${save.randoms[car()] || 'your first go'}?</div>
      <div class="ui-label">You and your friends</div>
      <div class="ah-lb"></div>
      <div class="ui-row ah-foot"><button class="ui-btn ghost back">${icon('back')} Back</button><button class="ui-btn primary go">🎲 Go!</button></div>`);
    click(o.querySelector('.back'), home);
    click(o.querySelector('.go'), () => {
      const all = [];
      for (const t0 of tracksFor(car())) { const t = withCar(t0, car()); for (const c of t.corners) all.push({ t, c }); }
      const run = { list: shuffle(all).slice(0, RANDOM_COUNT), i: 0, scores: [] };
      play({ mode: 'random', run, t: run.list[0].t, c: run.list[0].c });
    });
    fillBoard(o.querySelector('.ah-lb'), randomBoard());
  }

  function randomEnd(run) {
    clearScreen();
    const total = run.scores.reduce((s, x) => s + x.score, 0);
    const best = total > (save.randoms[car()] || 0);
    if (best) { save.randoms[car()] = total; store(); }
    submitBest(randomBoard(), total);
    if (best) sound.win();
    const o = overlay(`
      <div class="ui-kicker">Random corners</div>
      <h2 class="ui-title">${total} <small>/ ${RANDOM_COUNT * 1000}</small></h2>
      <div class="ui-sub">${best ? '🏆 New best score!' : `Your best: ${save.randoms[car()]}`} · ${carChip()}</div>
      <div class="ah-sum">${run.scores.map(x => `<div><span>${x.t.flag} ${esc(x.t.name)}</span><b>${esc(x.c.name)}</b><i>${starText(starsOf(x.score))}</i><em>${x.score}</em></div>`).join('')}</div>
      <div class="ui-label">You and your friends</div>
      <div class="ah-lb"></div>
      <div class="ui-row ah-foot"><button class="ui-btn ghost back">${icon('back')} Menu</button><button class="ui-btn primary again">🎲 Play again</button></div>`);
    click(o.querySelector('.back'), home);
    click(o.querySelector('.again'), randomSetup);
    setTimeout(() => fillBoard(o.querySelector('.ah-lb'), randomBoard()), 600);
  }

  // ------------------------------------------------------------ play a corner
  function play(g) {
    clearScreen();
    const { t, c } = g;
    const win = cornerWindow(t, c);
    const ideal = idealOffsets(t, win);
    const mk = lineMarks(t, c, win, ideal);
    const el = document.createElement('div');
    el.className = 'ah-play';
    const prog = g.mode === 'random' ? `<span class="ui-chip">${g.run.i + 1} / ${RANDOM_COUNT}</span>` : '';
    el.innerHTML = `
      <canvas class="ah-cv"></canvas>
      <div class="ah-top">
        <button class="ui-hud-btn ah-back" aria-label="Back">${icon('back')}</button>
        <div class="ah-title"><small>${CARS[t.car].icon} ${t.flag} ${esc(t.name)} · Turn ${c.n} ${prog}</small><b>${esc(c.name)}</b><span>${c.type} · ${c.dir === 'left' ? '↰ left' : '↱ right'}${nextStraight(t, c).long ? ' · <em class="ah-long">long straight next!</em>' : ''}</span></div>
        <canvas class="ah-mini"></canvas>
      </div>
      <button class="ui-hud-btn ah-fit" aria-label="Back to the corner" hidden>🎯</button>
      <button class="ui-hud-btn ah-move" aria-label="Move the map" aria-pressed="false">✋</button>
      <div class="ah-msg">Draw from the <b class="g">green dot</b> to the <b>🏁 flag</b>. Lift your finger, move the map, carry on.</div>
      <div class="ah-bar">
        <button class="ui-btn ghost ah-undo" disabled>${icon('undo')} Undo</button>
        <button class="ui-btn ghost ah-clear" disabled>Clear</button>
        <button class="ui-btn ghost ah-hint">💡 Hint</button>
        <button class="ui-btn go ah-go" disabled>Check my line</button>
      </div>
      <div class="ah-card" hidden></div>`;
    root.appendChild(el);
    const cv = el.querySelector('.ah-cv'), ctx = cv.getContext('2d');
    const msg = el.querySelector('.ah-msg'), card = el.querySelector('.ah-card'), goBtn = el.querySelector('.ah-go');
    let W = 0, H = 0, dpr = 1, view = null, stroke = [], strokes = [], line = null, moveMode = false, drawing = false, result = null, hinted = false, anim = 0, animStart = 0, drv = null;
    // start zoomed out on the whole track, then zoom into the corner
    let cornerView = null, wideView = null, intro = performance.now(), introRaf = 0;
    const HOLD = 1100, ZOOM = 1500;
    const introF = () => { if (intro == null) return 1; const e = (performance.now() - intro - HOLD) / ZOOM; return e <= 0 ? 0 : e >= 1 ? 1 : e * e * (3 - 2 * e); };
    // pinch / wheel zoom: userView overrides the corner view until reset
    let userView = null;
    const fitBtn = el.querySelector('.ah-fit');
    function setView() {
      if (!cornerView) return;
      const f = introF();
      view = userView || (f >= 1 ? cornerView : mixView(wideView, cornerView, f));
      fitBtn.hidden = !userView || !!drv;
    }
    // a view at scale sc where world point w sits at screen point (sx, sy)
    function viewPinned(sc, w, sx, sy) {
      const b = cornerView.box, r = cornerView.r, cs = Math.cos(r), sn = Math.sin(r);
      sc = Math.max(wideView.s * 0.7, Math.min(cornerView.s * 5, sc));
      const xr = cs * w.x - sn * w.y, yr = sn * w.x + cs * w.y;
      return viewAt(sc, r, xr - (sx - b.x - b.w / 2) / sc, yr + (sy - b.y - b.h / 2) / sc, b);
    }
    function resetZoom() { userView = null; setView(); paint(); }
    function introTick() {
      if (!el.isConnected || intro == null) return;
      if (!cornerView) { intro = performance.now(); introRaf = requestAnimationFrame(introTick); return; }
      setView(); paint();
      if (introF() >= 1) { intro = null; return; }
      introRaf = requestAnimationFrame(introTick);
    }
    function startIntro() { intro = performance.now(); cancelAnimationFrame(introRaf); introRaf = requestAnimationFrame(introTick); }
    function skipIntro() { if (intro == null) return; intro = null; cancelAnimationFrame(introRaf); setView(); paint(); }

    function layout() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = el.clientWidth; H = el.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      const side = result && W > H * 1.05;
      const box = result
        ? (side ? { x: 10, y: 86, w: W - 380, h: H - 96 } : { x: 10, y: 86, w: W - 20, h: Math.max(160, H - 96 - Math.min(H * 0.5, card.offsetHeight || 300)) })
        : { x: 10, y: 86, w: W - 20, h: H - 86 - 84 };
      cornerView = makeView(t, win, W, H, box);
      wideView = trackView(t, cornerView.r, box);
      userView = null;
      setView();
      const mini = el.querySelector('.ah-mini');
      if (mini.clientWidth) { mini.width = mini.clientWidth * dpr; mini.height = mini.clientHeight * dpr; drawTrackMap(mini.getContext('2d'), t, mini.clientWidth, mini.clientHeight, dpr, { pad: 8, lw: 3, highlight: c }); }
      paint();
    }
    function paint() {
      if (!view) return;
      const fi = introF();
      drawCorner(ctx, t, win, { dpr, W, H, view, all: true });
      if (fi < 0.7) { const i = Math.round((c.a + c.b) / 2); drawPin(ctx, t, i, 0, view, dpr, c.name.startsWith("Turn") ? c.name : `Turn ${c.n}: ${c.name}`, "#ffd54f"); }
      if (hinted && !result) for (const [lbl, i, col] of [['Turn in', mk.turnIn, '#22c55e'], ['Apex', mk.apex, '#ffeb3b'], ['Exit', mk.exit, '#ef4444']]) drawPin(ctx, t, i, ideal[i - win.i0], view, dpr, lbl, col);
      if (result) {
        const u = result.u, half = t.width / 2;
        const f = Math.min(1, (performance.now() - animStart) / 1400);
        drawLine(ctx, t, win.i0, u, view, dpr, { width: 6, colorBy: k => { const d = Math.abs(u[k] - ideal[k]) / half; return d < 0.18 ? '#7CFC6A' : d < 0.38 ? '#ffd54f' : '#ff5252'; } });
        drawLine(ctx, t, win.i0, ideal, view, dpr, { width: 4, color: '#40e0ff', glow: 'rgba(64,224,255,.25)', dash: [10, 8], upto: Math.round(f * ideal.length) });
        if (f >= 1) for (const [lbl, i, col] of [['Turn in', mk.turnIn, '#22c55e'], ['Apex', mk.apex, '#ffeb3b'], ['Exit', mk.exit, '#ef4444']]) drawPin(ctx, t, i, ideal[i - win.i0], view, dpr, lbl, col);
      } else {
        if (line && line.upto > 1) drawLine(ctx, t, win.i0, line.u, view, dpr, { width: 6, color: '#ffeb3b', glow: 'rgba(0,0,0,.3)', upto: line.upto });
        if (drawing && stroke.length) {
          // join the new bit to the end of the line so far
          const e = line && line.upto > 1 ? at(t, win.i0 + line.upto - 1, line.u[line.upto - 1]) : at(t, win.i0, ideal[0]);
          const s0 = stroke[0], gap = Math.hypot(s0.x - e.x, s0.y - e.y) < t.width * 1.5;
          drawStroke(ctx, gap ? [e, ...stroke] : stroke, view, dpr);
        }
        if (fi >= 0.7) drawPin(ctx, t, win.i0, ideal[0], view, dpr, 'Start', '#22c55e');
      }
    }
    const ro = new ResizeObserver(layout); ro.observe(el);
    introRaf = requestAnimationFrame(introTick);
    click(el.querySelector('.ah-mini'), () => { if (!result && !drv && !drawing) { userView = null; startIntro(); } });
    click(fitBtn, resetZoom);

    // drawing
    const toWorld = e => { const r = cv.getBoundingClientRect(); return view.toWorld(e.clientX - r.left, e.clientY - r.top); };
    const local = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let lastScreen = null;
    // one finger draws; two fingers pinch to zoom and drag to look around.
    // After checking a line, one finger drags the map too.
    const touches = new Map();
    let pinch = null;
    function startPinch() {
      const [a, b] = [...touches.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      pinch = { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), s: view.s, w: view.toWorld(mid.x, mid.y) };
    }
    function startPan(p) { pinch = { pan: true, s: view.s, w: view.toWorld(p.x, p.y) }; }
    function movePinch() {
      const pts = [...touches.values()];
      if (pinch.pan) { userView = viewPinned(pinch.s, pinch.w, pts[0].x, pts[0].y); }
      else {
        const [a, b] = pts, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        userView = viewPinned(pinch.s * Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d, pinch.w, mid.x, mid.y);
      }
      setView(); paint();
    }
    cv.addEventListener('pointerdown', e => {
      if (drv) return;
      if (intro != null) { skipIntro(); return; }
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, local(e));
      if (touches.size >= 2) {
        // second finger: stop drawing, put back the old line, start the pinch
        if (drawing) { drawing = false; stroke = []; if (!strokes.length) msg.hidden = false; }
        startPinch(); paint(); return;
      }
      if (result || moveMode || e.button === 1 || e.button === 2) { startPan(local(e)); return; }
      drawing = true; stroke = [toWorld(e)]; lastScreen = { x: e.clientX, y: e.clientY };
      msg.classList.remove('bad'); msg.hidden = true; paint();
    });
    cv.addEventListener('pointermove', e => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, local(e));
      if (pinch) { movePinch(); return; }
      if (!drawing) return;
      if (Math.hypot(e.clientX - lastScreen.x, e.clientY - lastScreen.y) < 3) return;
      lastScreen = { x: e.clientX, y: e.clientY };
      stroke.push(toWorld(e)); paint();
    });
    const end = e => {
      touches.delete(e.pointerId);
      if (pinch) {
        // one finger left after a pinch: keep dragging with it
        if (touches.size === 1) startPan([...touches.values()][0]); else if (!touches.size) pinch = null;
        return;
      }
      if (!drawing) return; drawing = false;
      if (stroke.length >= 2) strokes.push(stroke);
      stroke = []; update(); paint();
    };
    // join all the bits into one line
    function update() {
      line = strokes.length ? readStrokes(t, win, strokes, ideal[0]) : null;
      goBtn.disabled = !line || line.upto < 3;
      el.querySelector('.ah-undo').disabled = el.querySelector('.ah-clear').disabled = !strokes.length;
    }
    const moveBtn = el.querySelector('.ah-move');
    click(moveBtn, () => { moveMode = !moveMode; moveBtn.classList.toggle('on', moveMode); moveBtn.setAttribute('aria-pressed', moveMode); moveBtn.textContent = moveMode ? '✏️' : '✋'; say(moveMode ? 'Drag to move the map. Tap ✏️ to draw again.' : 'Draw on from the end of your line.'); });
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // mouse wheel / trackpad zoom
    cv.addEventListener('wheel', e => {
      if (drv || !view) return;
      e.preventDefault();
      if (intro != null) skipIntro();
      const p = local(e);
      userView = viewPinned(view.s * Math.exp(-e.deltaY * 0.0015), view.toWorld(p.x, p.y), p.x, p.y);
      setView(); paint();
    }, { passive: false });

    function say(text, bad) { msg.innerHTML = text; msg.hidden = false; msg.classList.toggle('bad', !!bad); }
    click(el.querySelector('.ah-clear'), () => { strokes = []; update(); say('Draw from the <b class=\"g\">green dot</b> to the <b>🏁 flag</b>. Lift your finger, move the map, carry on.'); paint(); });
    click(el.querySelector('.ah-undo'), () => { strokes.pop(); update(); if (!strokes.length) say('Draw from the <b class=\"g\">green dot</b> to the <b>🏁 flag</b>. Lift your finger, move the map, carry on.'); paint(); });
    click(el.querySelector('.ah-hint'), () => {
      if (hinted) return;
      hinted = true; el.querySelector('.ah-hint').disabled = true;
      say('Hint on: follow the pins. (Hints take 20% off your score.)');
      paint();
    });
    click(goBtn, () => {
      const r = readStrokes(t, win, strokes, ideal[0]);
      if (!r.ok) {
        sound.bump();
        say(r.why === 'start' ? 'Start drawing near the <b class="g">green dot</b>.' : r.why === 'end' ? 'Carry on from the end of your line to the <b>🏁 flag</b>.' : 'Draw along the track, from the <b class="g">green dot</b> to the <b>🏁 flag</b>.', true);
        return;
      }
      result = { ...scoreLine(t, c, win, r.u, hinted), u: r.u };
      showResult();
    });
    click(el.querySelector('.ah-back'), () => { if (drv) return closeDrive(); leave(); });

    function leave() {
      if (g.mode === 'random') { if (confirmQuit()) home(); }
      else trackPage(t);
    }
    function confirmQuit() { return !g.run.scores.length || window.confirm('Stop this random run?'); }

    function showResult() {
      const k = key(t, c);
      const prev = save.best[k] || 0;
      const newBest = g.mode === 'track' && result.score > prev;
      if (g.mode === 'track' && newBest) {
        save.best[k] = result.score; store();
        submitBest(boardOf(t), trackScore(t));
      }
      if (g.mode === 'random') g.run.scores.push({ t, c, score: result.score });
      result.stars >= 2 ? sound.win() : sound.pop();
      const meT = result.me.time, bestT = result.best.time;
      const diff = meT - bestT;
      const sp = result.split;
      const vminMe = kmh(Math.min(...result.me.v)), vminBest = kmh(Math.min(...result.best.v));
      const nextLabel = g.mode === 'random' ? (g.run.i + 1 < RANDOM_COUNT ? 'Next corner ▶' : 'See score ▶') : (c.n < t.corners.length ? 'Next corner ▶' : 'Track ▶');
      card.innerHTML = `
        <div class="ah-score"><b class="n">0</b><span class="st">${starText(result.stars)}</span>${newBest ? '<span class="nb">New best!</span>' : prev && g.mode === 'track' ? `<span class="pb">Best ${prev}</span>` : ''}</div>
        <div class="ah-times">
          <div><small>Your line</small><b>${meT.toFixed(2)}s</b><i>slowest ${vminMe} km/h</i><i>end speed ${kmh(sp.exitMe)} km/h</i></div>
          <div class="best"><small>Best line</small><b>${bestT.toFixed(2)}s</b><i>slowest ${vminBest} km/h</i><i>end speed ${kmh(sp.exitBest)} km/h</i></div>
        </div>
        <div class="ah-seg">Timed from the green line to the end of the next straight (${Math.round(sp.len)} m)</div>
        <div class="ah-diff">${diff < -0.005 ? `⚡ <b>${(-diff).toFixed(2)}s</b> faster than the best line!` : diff <= 0.005 ? '⚡ As fast as the best line!' : `You are <b>${diff.toFixed(2)}s</b> slower`}</div>
        <ul class="ah-tips">${result.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <div class="ah-key"><span class="y"></span>Your line <span class="c"></span>Best line</div>
        <div class="ah-acts">
          <button class="ui-btn primary ah-godrive">🏎️ Drive it!</button>
          <button class="ui-btn ghost ah-again">${icon('retry')} Try again</button>
          <button class="ui-btn go ah-next">${nextLabel}</button>
        </div>`;
      card.hidden = false;
      el.querySelector('.ah-bar').hidden = true; msg.hidden = true; el.classList.add('done');
      animStart = performance.now();
      layout();
      // count up
      const nEl = card.querySelector('.n');
      const tick = () => {
        if (!card.isConnected) return;
        const f = Math.min(1, (performance.now() - animStart) / 1100);
        nEl.textContent = Math.round(result.score * (1 - (1 - f) ** 3));
        paint();
        if (f < 1.3 && (performance.now() - animStart) < 1500) anim = requestAnimationFrame(tick);
      };
      anim = requestAnimationFrame(tick);
      click(card.querySelector('.ah-again'), () => {
        if (g.mode === 'random') g.run.scores.pop();
        play(g);
      });
      click(card.querySelector('.ah-next'), () => {
        if (g.mode === 'random') {
          g.run.i++;
          if (g.run.i >= RANDOM_COUNT) return randomEnd(g.run);
          const nx = g.run.list[g.run.i];
          play({ ...g, t: nx.t, c: nx.c });
        } else {
          const nc = t.corners.find(x => x.n === c.n + 1);
          nc ? play({ mode: 'track', t, c: nc }) : trackPage(t);
        }
      });
      click(card.querySelector(".ah-godrive"), openDrive);
    }

    // ---------------- cockpit
    let driveImport = null;
    async function openDrive() {
      if (drv) return;
      const holder = document.createElement('div');
      holder.className = 'ah-drivebox';
      el.classList.add('driving');
      holder.innerHTML = `<div class="ah-loading">Getting in the car…</div>`;
      el.appendChild(holder);
      driveImport = driveImport || import('./drive.js');
      const { createDrive } = await driveImport;
      if (!holder.isConnected) return;
      holder.innerHTML = '';
      let lines = true, slow = false;
      drv = createDrive(holder, t, win, { you: result.u, best: ideal }, {
        marks: mk, muted: () => save.muted, number: c.n,
        onEnd: r => endPanel(r),
      });
      if (LOCAL) window.__ahDrive = drv;
      const ctr = document.createElement('div');
      ctr.className = 'ah-dctl';
      ctr.innerHTML = `
        <button class="ui-hud-btn ah-dslow" aria-label="Slow motion">🐢</button>
        <button class="ui-hud-btn on ah-dlines" aria-label="Show lines">〰️</button>
        <button class="ui-hud-btn ah-dsnd ${save.muted ? '' : 'on'}" aria-label="Sound">${save.muted ? '🔇' : '🔊'}</button>`;
      holder.appendChild(ctr);
      const who = document.createElement('div');
      who.className = 'ah-who';
      holder.appendChild(who);
      click(ctr.querySelector('.ah-dslow'), e => { slow = !slow; drv.setSlow(slow ? 0.4 : 1); e.currentTarget.classList.toggle('on', slow); });
      click(ctr.querySelector('.ah-dlines'), e => { lines = !lines; drv.showLines(lines); e.currentTarget.classList.toggle('on', lines); });
      click(ctr.querySelector('.ah-dsnd'), e => { save.muted = !save.muted; store(); e.currentTarget.classList.toggle('on', !save.muted); e.currentTarget.textContent = save.muted ? '🔇' : '🔊'; });
      const start = key => {
        holder.querySelector('.ah-dend')?.remove();
        who.innerHTML = key === 'you' ? '<span class="y"></span>Driving <b>your line</b>' : '<span class="c"></span>Driving the <b>best line</b>';
        drv.play(key);
      };
      const ends = {};
      function endPanel(r) {
        ends[r.key] = r;
        const p = document.createElement('div');
        p.className = 'ah-dend';
        const row = (k, lbl) => ends[k] ? `<div class="${k}"><small>${lbl}</small><b>${ends[k].time.toFixed(2)}s</b><i>${ends[k].vmin}–${ends[k].vtop} km/h</i></div>` : '';
        p.innerHTML = `<div class="ah-times">${row('you', 'Your line')}${row('best', 'Best line')}</div>
          <div class="ah-acts">
            <button class="ui-btn ${r.key === 'you' ? 'primary' : 'ghost'} d-best">${r.key === 'you' ? '🔵 Drive the best line' : '🔵 Best line again'}</button>
            <button class="ui-btn ${r.key === 'you' ? 'ghost' : 'primary'} d-you">🟡 ${r.key === 'you' ? 'My line again' : 'Drive my line'}</button>
            <button class="ui-btn ghost d-back">${icon('back')} Back</button>
          </div>`;
        holder.appendChild(p);
        click(p.querySelector('.d-best'), () => start('best'));
        click(p.querySelector('.d-you'), () => start('you'));
        click(p.querySelector('.d-back'), closeDrive);
      }
      start('you');
    }
    function closeDrive() {
      if (!drv) return;
      drv.destroy(); drv = null;
      el.querySelector('.ah-drivebox')?.remove();
      el.classList.remove('driving');
    }

    cleanupScreen = () => { ro.disconnect(); cancelAnimationFrame(anim); if (drv) { drv.destroy(); drv = null; } };
    requestAnimationFrame(layout);
  }

  home();
  return () => { clearScreen(); css.remove(); root.remove(); };
}
