// The Edge of the Map: the drawing table. Draw a body, pull out arms and legs, stick on bits.
import * as THREE from '../../js/vendor/three.module.min.js';
import { icon } from '../../js/engine/icons.js';
import { sound } from '../../js/engine/sound.js';
import { clayMaterial, ball, box, coil, put, join, clamp } from './clay.js';
import { COLORS, swatch, material, disposePerson } from './explorer.js';
import { BITS, BIT_TABS, bitAt, bitGroup, bodyShape, buildDrawn, poseDrawn, cleanDraw, makeBody, firstFace, readLine, limbMesh, lineMesh, pack, drawForMe, roomFor, even } from './draw.js';

const pics = {}; // little pictures of every bit
export function openSketch({ renderer, canvas, cam, root, ui, draw, treasures, done, back, parts, nextLabel, resize }) {
  const $ = s => ui.querySelector(s), click = (n, f) => n && n.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); f(e); });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6ead0);
  scene.add(new THREE.HemisphereLight(0xf4faff, 0xf0c8a0, 1.55));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4); sun.position.set(-3.5, 5, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.001; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);
  const paper = new THREE.Mesh(box(26, 26, 0.4, 0xf8edd6, { seg: 20, lump: 0.03 }), clayMaterial({ scale: 0.3, bump: 0.25 })); paper.position.set(0, -13, -0.95); paper.receiveShadow = true; scene.add(paper);

  let D = draw ? cleanDraw(draw) : null, S = D && bodyShape(D), doll = null, step = D ? 'pull' : 'body', tab = 'eyes', pen = D ? D.c : 0, thick = 11, sel = -1, past = [];
  let line = null, live = null, grab = null, T = 0, swell = null, spin = 0, pops = [], tip = '';
  const say = s => { tip = s; const t = $('.em-tip'); if (t) t.innerHTML = s; };
  const keep = () => { past.push(D ? JSON.stringify(D) : ''); if (past.length > 60) past.shift(); };
  function build() { if (doll) { scene.remove(doll); disposePerson(doll); doll = null; } S = D && bodyShape(D); if (D) { doll = buildDrawn(D, { edit: true }); scene.add(doll); } ring(); }
  function undo() { if (!past.length) return; const p = past.pop(); D = p ? JSON.parse(p) : null; sel = -1; if (!D) step = 'body'; else if (step === 'body') step = 'pull'; sound.pop(); build(); panel(); }

  // dotted loop on the empty paper, to show where to start
  const dotty = new THREE.Mesh(join(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.2832; return put(ball(0.035, 0.035, 0.02, 0xd9bf94, { seg: 8 }), Math.cos(a) * 0.62, Math.sin(a) * 0.78, -0.7); })), material()); scene.add(dotty);

  // --- which bit is picked
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff8f2b, depthTest: false, transparent: true })); halo.renderOrder = 9; halo.visible = false; scene.add(halo);
  const reach = b => { const d = BITS[b.k]; return d.at === 'wrap' ? 0.24 : (d.at === 'hat' ? 0.4 : d.r) * b.s; };
  const middle = b => { const d = BITS[b.k]; if (d.at === 'hat') return [b.x, b.y + 0.18 * b.s]; if (d.at === 'edge') { const o = S.out(b.x, b.y); return [b.x + o[0] * d.r * b.s, b.y + o[1] * d.r * b.s]; } return [b.x, b.y]; };
  function ring() { const b = D && step === 'stick' && D.bits[sel]; halo.visible = !!b; if (b) { const [x, y] = middle(b); halo.position.set(x, y, S.front(x, y) + 0.35); halo.scale.setScalar(reach(b) * 1.15 + 0.06); } }
  const remake = i => { const u = doll.userData, old = u.bits[i], g = bitGroup(D.bits[i], S); u.bodyG.remove(old); disposePerson(old); u.bodyG.add(g); u.bits[i] = g; u.props = u.bits.map(q => q.userData.prop).filter(Boolean); ring(); };
  const drop = i => { D.bits.splice(i, 1); const g = doll.userData.bits.splice(i, 1)[0]; doll.userData.bodyG.remove(g); disposePerson(g); sel = -1; doll.userData.props = doll.userData.bits.map(q => q.userData.prop).filter(Boolean); ring(); };

  // --- the panel
  const dots = () => `<div class="em-dots em-pens">${COLORS.map((c, i) => `<button data-pen="${i}" class="${(sel >= 0 ? D.bits[sel].c : pen) === i ? 'on' : ''}" style="--c:${swatch(c)}" aria-label="Colour ${i + 1}"></button>`).join('')}</div>`;
  function panel() {
    const keepTop = $('.em-opts')?.scrollTop || 0, b = sel >= 0 && D.bits[sel];
    const foot = (next) => `<div class="em-foot"><button class="ui-btn ghost em-back">${icon('back')}Back</button>${step !== 'body' ? `<button class="ui-btn em-undo" ${past.length ? '' : 'disabled'}>Undo</button>` : ''}${next}</div>`;
    if (step === 'body') ui.innerHTML = `<div class="em-maker em-sk"><p class="em-tip">Draw your explorer's **body**. Any shape!</p>${dots()}<div class="em-row2"><button class="ui-btn em-forme">${icon('dice')}Draw one for me</button><button class="ui-btn em-parts">Pick from parts</button></div>${past.length ? '<div class="em-row2"><button class="ui-btn em-undo">Undo</button></div>' : ''}<div class="em-foot"><button class="ui-btn ghost em-back">${icon('back')}Back</button></div></div>`;
    else ui.innerHTML = `<div class="em-maker em-sk ${b ? 'picked' : ''}"><div class="em-tabs em-steps"><button data-st="pull" class="${step === 'pull' ? 'on' : ''}">Draw</button><button data-st="stick" class="${step === 'stick' ? 'on' : ''}">Stick on</button></div><p class="em-tip"></p>
      ${step === 'pull' ? `${dots()}<div class="em-picks em-thick">${[[7, 'Thin'], [11, 'Middle'], [16, 'Fat']].map(t => `<button data-w="${t[0]}" class="${thick === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="em-row2"><button class="ui-btn small em-all">Colour it all</button><button class="ui-btn small em-clear">Start again</button></div>`
      : `${b ? `${dots()}<div class="em-tools"><button data-do="small" aria-label="Smaller">${ICO.minus}</button><button data-do="big" aria-label="Bigger">${icon('plus')}</button><button data-do="turn" aria-label="Turn">${ICO.turn}</button><button data-do="twin" aria-label="Another one">${ICO.twin}</button><button data-do="bin" aria-label="Remove">${icon('trash')}</button></div>` : ''}
        <div class="em-tabs em-kinds">${BIT_TABS.map(t => `<button data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="em-opts"><div class="em-bits">${Object.entries(BITS).filter(([, q]) => q.tab === tab).map(([k, q]) => { const lock = (q.need || 0) > treasures; return `<button data-bit="${k}" ${lock ? 'disabled' : ''} aria-label="${q.name}"><img src="${pic(k)}" alt="" draggable="false">${lock ? `<small>${q.need} treasures</small>` : ''}</button>`; }).join('')}</div></div>`}
      ${foot(`<button class="ui-btn primary em-next">${step === 'pull' ? 'Next' : nextLabel}</button>`)}</div>`;
    say(step === 'body' ? "Draw your explorer's <b>body</b>. Any shape!" : step === 'pull' ? 'Pull out <b>arms</b> and <b>legs</b>. Start on the body.' : b ? 'Drag it where you want it.' : 'Tap a bit to stick it on.');
    if ($('.em-opts')) $('.em-opts').scrollTop = keepTop;
    ui.querySelectorAll('[data-pen]').forEach(n => click(n, () => { const v = +n.dataset.pen; sound.pop(); if (sel >= 0) { keep(); D.bits[sel].c = v; remake(sel); } else pen = v; panel(); }));
    ui.querySelectorAll('[data-w]').forEach(n => click(n, () => { thick = +n.dataset.w; sound.pop(); panel(); }));
    ui.querySelectorAll('[data-st]').forEach(n => click(n, () => go(n.dataset.st)));
    ui.querySelectorAll('[data-tab]').forEach(n => click(n, () => { tab = n.dataset.tab; sel = -1; ring(); sound.pop(); const o = $('.em-opts'); if (o) o.scrollTop = 0; panel(); }));
    ui.querySelectorAll('[data-bit]').forEach(n => click(n, () => stick(n.dataset.bit)));
    ui.querySelectorAll('[data-do]').forEach(n => click(n, () => tool(n.dataset.do)));
    click($('.em-forme'), () => { keep(); D = drawForMe(); pen = D.c; step = 'pull'; sound.squelch(); build(); swell = { t: 0, x: 0, y: 0, s: 0.4 }; panel(); });
    click($('.em-parts'), parts); click($('.em-undo'), undo);
    click($('.em-all'), () => { keep(); const was = D.c; D.c = pen; for (const l of [...D.limbs, ...D.blobs]) if (l.c === was) l.c = pen; for (const q of D.bits) if (BITS[q.k].own && q.c === was) q.c = pen; sound.squelch(); build(); panel(); });
    click($('.em-clear'), () => { keep(); D = null; step = 'body'; sel = -1; sound.squelch(); build(); panel(); });
    click($('.em-back'), () => { if (step === 'stick') go('pull'); else back(); });
    click($('.em-next'), () => { if (step === 'pull') go('stick'); else done(cleanDraw(D)); });
    frameUp();
  }
  function go(s) { step = s; sel = -1; sound.pop(); ring(); panel(); }
  function stick(k) {
    if (!roomFor(D, 'bits')) return say('That is a lot of bits! Take one off first.');
    const q = BITS[k], H = S.y1 - S.y0, eyes = D.bits.filter(b => BITS[b.k].tab === 'eyes'), ex = eyes.length ? eyes.reduce((a, b) => a + b.x, 0) / eyes.length : 0, ey = eyes.length ? eyes.reduce((a, b) => a + b.y, 0) / eyes.length : S.y0 + H * 0.65, near = D.bits.filter(b => b.k === k).length;
    const s0 = clamp((S.x1 - S.x0) / 0.95, 0.5, 1.2); let x = ex, y = ey, s = s0; const row = v => S.row(clamp(v, S.y0 + 0.04, S.y1 - 0.04)) || [-0.2, 0.2];
    if (q.at === 'hat') { y = S.y1 - Math.min(0.16, H * 0.14); const r = row(y); x = (r[0] + r[1]) / 2; s = clamp((r[1] - r[0]) / 0.72 * 1.02, 0.5, 1.7); }
    else if (q.at === 'edge') { const side = near % 2 ? 1 : 0, r = row(y = k === 'wing' ? S.y0 + H * 0.55 : S.y1 - H * 0.13 - Math.floor(near / 2) * H * 0.18); x = r[side]; if (k === 'tuft') { x = (r[0] + r[1]) / 2; y = S.y1 - 0.02; } }
    else if (q.at === 'wrap') y = S.y0 + H * 0.28; else if (q.at === 'back') { x = 0; y = 0; }
    else if (q.tab === 'mouths') y = ey - (k.includes('nose') || k === 'beak' ? 0.14 : k === 'beard' ? 0.42 : 0.3) * s0; else if (k === 'brow') { y = ey + 0.24 * s0; x = ex + (near % 2 ? 0.2 : -0.2) * s0; }
    else if (k === 'bow' || k === 'flower') { y = S.y1 - H * 0.16; x = row(y)[1] * 0.6; } else if (q.tab === 'extras') { y = S.y0 + H * 0.3; x = (near % 3 - 1) * 0.2 * s0; if (k === 'bowtie') x = ex; }
    else if (k !== 'shades') { x = ex + (near % 2 ? 0.2 : -0.2) * s0; y = ey + (eyes.length ? 0.12 : 0); }
    keep(); D.bits.push({ k, x, y, s, r: 0, c: q.c ?? (q.own || k === 'sleepy' || k === 'cross' || k.includes('nose') ? D.c : 9) }); sel = D.bits.length - 1;
    const g = bitGroup(D.bits[sel], S); doll.userData.bodyG.add(g); doll.userData.bits.push(g); if (g.userData.prop) doll.userData.props.push(g.userData.prop); pops.push({ g, t: 0 }); sound.squelch(); spin = k === 'pack' ? 2.4 : 0; ring(); panel();
  }
  function tool(k) {
    const b = D.bits[sel]; if (!b) return; if (k === 'twin') { if (!roomFor(D, 'bits')) return; keep(); D.bits.push({ ...b, x: Math.abs(b.x) > 0.08 ? -b.x : b.x + 0.25, r: -b.r }); sel = D.bits.length - 1; sound.squelch(); build(); return panel(); }
    keep(); if (k === 'bin') { drop(sel); sound.pop(); return panel(); }
    if (k === 'small') b.s = clamp(b.s / 1.18, 0.4, 2.6); if (k === 'big') b.s = clamp(b.s * 1.18, 0.4, 2.6); if (k === 'turn') b.r = (b.r + 2) % 24; sound.tok(); remake(sel); const u = $('.em-undo'); if (u) u.disabled = false;
  }
  function pic(k) {
    if (pics[k]) return pics[k];
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.1, 20), g = bitGroup({ k, x: 0, y: 0, s: 1, r: 0, c: BITS[k].c ?? (BITS[k].tab === 'eyes' || BITS[k].tab === 'mouths' ? 9 : 0) }, null, false);
    s.background = new THREE.Color(0x3d4460); s.add(new THREE.HemisphereLight(0xffffff, 0xd8b8a0, 2), g); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-2, 3, 4); s.add(l);
    if (k === 'pack') g.rotation.y = Math.PI - 0.5; else if (BITS[k].at === 'face') g.rotation.y = -0.2;
    const bb = new THREE.Box3().setFromObject(g), m = bb.getCenter(new THREE.Vector3()), z = bb.getSize(new THREE.Vector3()); c.position.set(m.x, m.y + 0.25, m.z + Math.max(z.x, z.y, 0.16) * 2.6 + z.z / 2); c.lookAt(m);
    renderer.setPixelRatio(1); renderer.setSize(120, 120, false); renderer.render(s, c); const o = document.createElement('canvas'); o.width = o.height = 120; o.getContext('2d').drawImage(canvas, 0, 0, 120, 120); disposePerson(g); resize(); return (pics[k] = o.toDataURL('image/jpeg', 0.86));
  }

  // --- camera: keep the drawing in the part of the screen the panel leaves free
  function frameUp() {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight, m = $('.em-maker'), r = m && m.getBoundingClientRect(), tall = w < h * 1.05, fw = tall ? w : w - (r ? r.width + 28 : 0), fh = tall ? h - (r ? r.height + 16 : 0) : h;
    const px = Math.max(2.75 / fh, 2.5 / fw); cam.position.set(0, 0, 9); cam.up.set(0, 1, 0); cam.lookAt(0, 0, 0); cam.fov = 2 * Math.atan(px * h / 2 / 9) * 180 / Math.PI; cam.aspect = w / h;
    cam.setViewOffset(w, h, tall ? 0 : (w - fw) / 2, tall ? (h - fh) / 2 - (tall ? 14 : 0) : 0, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  // --- fingers
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), v = new THREE.Vector3(), v2 = new THREE.Vector2();
  const spot = e => { const b = canvas.getBoundingClientRect(); v2.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(v2, cam); return ray.ray.intersectPlane(flat, v) ? [v.x, v.y] : null; };
  const noLive = () => { if (live) { scene.remove(live); disposePerson(live); live = null; } };
  function showLine() {
    noLive(); if (line.length < 2) return; const L = even(line, clamp(line.length, 2, 40)); let g;
    const hit = step === 'pull' && readLine(line, S);
    if (hit && hit.limb && roomFor(D, 'limbs')) g = limbMesh({ c: pen, w: thick, p: hit.limb }, S);
    else if (hit && hit.mark) g = new THREE.Mesh(lineMesh({ c: pen, p: hit.mark }, S), material());
    else g = new THREE.Mesh(coil(L.map(p => [p[0], p[1], step === 'body' ? 0 : S.front(...p)]), 0.045, COLORS[pen], { seg: 7, steps: Math.min(90, L.length * 2) }), material());
    g.traverse(o => { o.castShadow = true; }); live = g; scene.add(g);
  }
  function down(e) {
    if (line || grab || swell) return; const p = spot(e); if (!p) return; spin = 0;
    if (step !== 'stick') { line = [p]; return; }
    let best = -1, bd = 1e9; D.bits.forEach((b, i) => { const [x, y] = middle(b), d = BITS[b.k].at === 'wrap' ? Math.abs(p[1] - y) + Math.max(0, Math.abs(p[0]) - S.x1) : Math.hypot(x - p[0], y - p[1]), r = reach(b) + 0.09; if (d < r && d / r < bd) { bd = d / r; best = i; } });
    if (best >= 0) { const b = D.bits[best]; grab = { i: best, dx: b.x - p[0], dy: b.y - p[1], was: JSON.stringify(D), moved: false }; sel = best; ring(); sound.tok(); } else { sel = -1; ring(); grab = { spin: true, x: e.clientX }; }
  }
  function move(e) {
    if (line) { const p = spot(e), q = line[line.length - 1]; if (p && Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.03 && line.length < 500) { line.push(p); line.dirty = true; } return; }
    if (!grab) return; if (grab.spin) { spin = (e.clientX - grab.x) * 0.012; return; }
    const p = spot(e); if (!p) return; const b = D.bits[grab.i], x = clamp(p[0] + grab.dx, -2.5, 2.5), y = clamp(p[1] + grab.dy, -2.5, 2.5); if (!grab.moved && Math.hypot(x - b.x, y - b.y) < 0.02) return;
    grab.moved = true; b.x = x; b.y = y; if (BITS[b.k].at === 'wrap') { b.y = clamp(y, S.y0 + 0.08, S.y1 - 0.08); if (grab.row === undefined || Math.abs(grab.row - b.y) > 0.03) { grab.row = b.y; remake(grab.i); } } const g = doll.userData.bits[grab.i]; const a = bitAt(b, S); g.position.set(a[0], a[1], a[2]); g.rotation.set(a[3], a[4], a[5], 'YXZ'); g.visible = true; grab.off = off(b); g.scale.setScalar(a[6] * (grab.off ? 0.6 : 1)); ring();
  }
  const off = b => BITS[b.k].at !== 'wrap' && S.dist(b.x, b.y) < -0.5;
  function up(cancel) {
    if (grab) {
      const G = grab; grab = null; if (G.spin) { panel(); return; } if (cancel) { if (G.moved) { D = JSON.parse(G.was); build(); } return panel(); }
      if (G.moved) { past.push(G.was); if (G.off) { drop(G.i); sound.pop(); } else { const b = D.bits[G.i]; b.x = Math.round(b.x * 1000) / 1000; b.y = Math.round(b.y * 1000) / 1000; sound.squelch(); } } return panel();
    }
    if (!line) return; const L = line; line = null; noLive(); if (cancel) return;
    if (step === 'body') { const m = makeBody(L, pen); if (!m) return say(L.length < 4 ? 'Press and drag to draw a loop.' : 'Make it a bigger, rounder loop.'); keep(); D = m.d; firstFace(D); step = 'pull'; sound.squelch(); build(); swell = { t: 0, ...m.from }; for (const g of doll.userData.bits) pops.push({ g, t: -0.55, eye: true }); return panel(); }
    const r = readLine(L.length > 1 ? L : [L[0], L[0]], S); if (!r) return say('Start on the body and pull <b>outwards</b>.');
    const kind = r.limb ? 'limbs' : r.blob ? 'blobs' : r.mark ? 'marks' : 'bits'; if (!roomFor(D, kind)) return say('That is plenty! Try <b>Undo</b> first.');
    keep(); if (r.limb) D.limbs.push({ c: pen, w: thick, p: pack(r.limb) }); if (r.blob) D.blobs.push({ c: pen, p: pack(r.blob) }); if (r.mark) D.marks.push({ c: pen, p: pack(r.mark) }); if (r.spot) D.bits.push({ k: 'spot', x: r.spot[0], y: r.spot[1], s: 0.6, r: 0, c: pen });
    sound.squelch(); build(); squash = 1; panel();
  }
  let squash = 0;
  function frame(dt) {
    T += dt; if (line && line.dirty) { line.dirty = false; showLine(); }
    dotty.visible = step === 'body' && !line; dotty.scale.setScalar(1 + Math.sin(Math.floor(T * 12) / 12 * 3) * 0.025);
    if (doll) {
      poseDrawn(doll, T, {}); squash = Math.max(0, squash - dt * 2.6); const w = Math.sin(squash * 9) * squash * 0.1; doll.scale.set(1 + w, 1 - w, 1 + w); doll.position.set(0, 0, 0);
      doll.rotation.y += ((grab || spin || line ? spin : Math.sin(Math.floor(T * 6) / 6 * 0.9) * (step === 'stick' && sel >= 0 ? 0 : 0.1)) - doll.rotation.y) * Math.min(1, dt * 7);
      if (swell) { swell.t += dt / 0.7; const t = Math.min(1, swell.t), e = 1 - Math.pow(1 - t, 3), b = 1 + Math.sin(t * 9) * (1 - t) * 0.16, k = swell.s + (1 - swell.s) * e; doll.position.set(swell.x * (1 - e), swell.y * (1 - e), 0); doll.scale.set(k * b, k / b, Math.max(0.08, e) * k * b); if (t >= 1) { swell = null; squash = 0.7; } }
      halo.visible = halo.visible && !line; halo.rotation.z = Math.floor(T * 12) * 0.1;
    }
    pops = pops.filter(p => { p.t += dt * (p.eye ? 1.6 : 3.4); const b = p.g.userData.bit, s = BITS[b.k].at === 'wrap' ? 1 : b.s, t = clamp(p.t, 0, 1), k = t >= 1 ? 1 : 1 - Math.pow(1 - t, 2) + Math.sin(t * Math.PI) * 0.25; p.g.scale.set(s * (p.eye ? (t > 0 ? 1 : 0.001) : Math.max(0.01, k)), s * Math.max(0.01, k), s * (p.eye ? (t > 0 ? 1 : 0.001) : Math.max(0.01, k))); return p.t < 1; });
  }
  build(); panel();
  return { scene, frame, down, move, up, frameUp, get draw() { return D; }, spot, close() { noLive(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); cam.clearViewOffset(); } };
}
const S1 = p => `<svg class="ic" viewBox="0 0 24 24">${p}</svg>`;
const ICO = { minus: S1('<path d="M5 12h14"/>'), turn: S1('<path d="M5 12a7 7 0 1 0 2.5-5.4"/><path d="M4.500 4v4.500H9"/>'), twin: S1('<circle cx="8" cy="12" r="4.500"/><circle cx="17" cy="12" r="4.500"/>') };
