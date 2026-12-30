// The Edge of the Map: everything that moves by itself. People strolling, wildlife, the sun and moon, weather, and toys.
import * as THREE from '../../js/vendor/three.module.min.js';
import { ball, cone, torus, box, put, join, clayMaterial, rng, clamp, lerp, smooth } from './clay.js';
import { ground, canStand, isSea, zoneAt, ZONES, PEAKS, BOG, WOOD, TOWN, ISLES, dist } from './land.js';
import { SPECIES, HERDS } from './animals.js';
import { BALLS, KICK } from './props.js';
import { ROAM } from './folk.js';

export const DAY = 540; // seconds from one sunrise to the next
const slotR = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const step12 = t => Math.floor(t * 12) / 12, lerpA = (a, b, t) => { const d = ((b - a + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; return a + d * Math.min(1, t); };
// time of day: [when, sky, light from above, light from below, how much, sun colour, how much]. 0 = sunrise, 0.6 = sunset, 0.7 to 0.92 = night
const C = c => new THREE.Color(c), KEYS = [
  [0, 0xffd2b8, 0xfff0e6, 0xe8c4b0, 1.55, 0xffc8a0, 1.7], [0.07, 0x9fdcf5, 0xe6f5ff, 0xe0b080, 1.5, 0xfff0d6, 2.5], [0.5, 0x9fdcf5, 0xe6f5ff, 0xe0b080, 1.5, 0xfff0d6, 2.5], [0.57, 0xffd49a, 0xffeed8, 0xeab898, 1.55, 0xffc078, 2.3],
  [0.625, 0xf4a0a8, 0xf4d8f0, 0xc8a0b8, 1.5, 0xffa080, 1.2], [0.67, 0x4a4a86, 0xa8a8ee, 0x6a6296, 1.15, 0x9ab0ff, 0.12], [0.71, 0x26346a, 0x9cb0f8, 0x56669c, 1.2, 0xb4c8ff, 0.9], [0.9, 0x26346a, 0x9cb0f8, 0x56669c, 1.2, 0xb4c8ff, 0.9], [0.95, 0x6a6296, 0xc0b0e8, 0x8a7098, 1.2, 0xc8a8d8, 0.12], [1, 0xffd2b8, 0xfff0e6, 0xe8c4b0, 1.55, 0xffc8a0, 1.7],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], C(k[5]), k[6]]);
const GREY = C(0x9aa8b8), HAZE = C(0xf0d0a0), MIST = C(0xdde6e8);

export function makeLife(X) { // X: scene, cam, world, Q, sun, hemi, sound, toast, get me, hero, zone, T, moving, tapped, spotted(id)
  const { scene, world: W, Q, sun, hemi, sound } = X, D = Math.min(1, Q.scatter + 0.1), r = rng(99), v3 = new THREE.Vector3(), col = new THREE.Color();
  const sky = new THREE.Group(); scene.add(sky);
  const S = { clock: 0.1, night: 0, dir: new THREE.Vector3(-0.55, 0.85, 0.5).normalize(), kind: 'clear', wet: 0, get raining() { return S.kind === 'rain' && S.k > 0.4; }, k: 0, left: 30 };

  // ---------------------------------------------------------------- the sky
  const flat = o => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, ...o });
  const sunM = new THREE.Mesh(join(ball(20, 20, 20, 0xffd84a, { seg: 20, lump: 1 }), Array.from({ length: 10 }, (_, i) => put(cone(4, 12, 0xffb52b, { seg: 6 }), Math.cos(i * 0.628) * 22, Math.sin(i * 0.628) * 22, 0, { rz: i * 0.628 - 1.571 }))), flat());
  const moonM = new THREE.Mesh(join(ball(17, 17, 17, 0xfff4d8, { seg: 20, lump: 0.6 }), [[-6, 5, 4], [5, -3, 5], [1, 8, 2.6], [-4, -7, 3]].map(([x, y, s]) => put(ball(s, s, 1.4, 0xe6d6b0, { seg: 9 }), x, y, Math.sqrt(270 - x * x - y * y)))), flat());
  const starP = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { const a = r() * 6.283, y = r() * 0.95 + 0.04, q = Math.sqrt(1 - y * y) * 480; starP.set([Math.cos(a) * q, y * 480, Math.sin(a) * q], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(starP, 3)); const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff6d8, size: 3 * (Q.dpr > 1.4 ? 1.3 : 1), sizeAttenuation: false, fog: false, transparent: true, depthWrite: false, opacity: 0 }));
  const shoot = new THREE.Mesh(put(ball(1.2, 1.2, 16, 0xffffff, { seg: 6 }), 0, 0, 0), flat()); shoot.visible = false; let shootT = 6;
  const bow = new THREE.Mesh(join([0xf0483e, 0xff8f2b, 0xffd23f, 0x2fbf71, 0x2f8ff0, 0x6a5bd0, 0xff8fc8].map((c, i) => torus(150 - i * 6.4, 3.4, c, { seg: 5, steps: 40, lump: 0.5 })).map(g => put(g, 0, 0, 0, { rx: 1.571 }))), flat({ opacity: 0 })); bow.visible = false; let bowK = 0, bowT = 0;
  sky.add(sunM, moonM, stars, shoot, bow); sky.traverse(o => { o.frustumCulled = false; o.renderOrder = -5; }); bow.renderOrder = -4;

  // ---------------------------------------------------------------- lamps, windows and fires glow
  const gt = (() => { const N = 64, p = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot(i - 31.5, j - 31.5) / 31, a = clamp(1 - d, 0, 1), q = (j * N + i) * 4; p[q] = p[q + 1] = p[q + 2] = 255; p[q + 3] = 255 * (a * a * 0.75 + (d < 0.16 ? 0.25 : 0)); } const t = new THREE.DataTexture(p, N, N); t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const glowMat = o => new THREE.PointsMaterial({ map: gt, color: 0xffc860, size: 5.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: o });
  const closer = m => { m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= 1.0 - 0.8 / max(1.0, length(mvPosition.xyz)); gl_Position = projectionMatrix * mvPosition;'); }; return m; };
  const outGlow = closer(glowMat(0)), inGlow = closer(glowMat(0.75));
  function addGlows(group, list, mat) { if (!list || !list.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); group.add(new THREE.Points(g, mat)); }
  addGlows(W.main, W.main.userData.glows, outGlow);
  const beam = new THREE.Mesh(join([0, Math.PI].map(a => { const g = put(cone(3.4, 34, 0xfff0b0, { seg: 10, lump: 0 }), 0, -34, 0); return put(g, 0, 0, 0, { rx: -Math.PI / 2, ry: 0 }).rotateY(a); })), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.set(96, ground(96, 66) + 8.6, 66); W.main.add(beam);

  // ---------------------------------------------------------------- things that drift past: rain, snow, leaves, sand, fireflies, bubbles
  const N = Math.round(420 * D), ig = new THREE.InstancedBufferGeometry(); { const o = new THREE.OctahedronGeometry(1, 0); ig.setAttribute('position', o.attributes.position); ig.setAttribute('normal', o.attributes.normal); const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = r(); ig.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); ig.instanceCount = 0; }
  const U = { T: { value: 0 }, at: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(34, 18, 34) }, off: { value: new THREE.Vector3() }, size: { value: new THREE.Vector3(0.05, 0.05, 0.05) }, wob: { value: 0 }, spin: { value: 0 }, blink: { value: 0 }, ca: { value: new THREE.Color() }, cb: { value: new THREE.Color() }, lum: { value: 1 }, fade: { value: 0 } };
  const dm = new THREE.ShaderMaterial({ uniforms: U, transparent: false,
    vertexShader: `attribute vec4 seed; uniform float T, wob, spin, blink, fade; uniform vec3 at, box, off, size; varying float vL; varying float vC;
      void main() { vec3 q = seed.xyz * box + off * (0.75 + seed.w * 0.5); q.x += sin(T * (0.6 + seed.w) + seed.y * 30.0) * wob; q.z += cos(T * (0.5 + seed.x) + seed.z * 30.0) * wob; q.y += sin(T * 0.9 + seed.x * 40.0) * wob * 0.4;
        q = mod(q - at + box * 0.5, box) - box * 0.5; float e = smoothstep(0.5, 0.42, max(abs(q.x) / box.x, abs(q.z) / box.z));
        float s = (0.6 + seed.w * 0.8) * fade * e; s *= smoothstep(3.0, 9.0, distance(cameraPosition, at + q)); if (blink > 0.5) s *= smoothstep(0.1, 0.8, sin(T * (1.0 + seed.y * 1.6) + seed.z * 40.0));
        float a = T * spin * (0.5 + seed.x) + seed.y * 6.28, c = cos(a), d = sin(a); vec3 p = position * size * s; p.xy = mat2(c, d, -d, c) * p.xy; p.yz = mat2(c, d, -d, c) * p.yz; if (spin < 0.01) p = position * size * s;
        vL = 0.78 + 0.3 * normal.y; vC = step(0.5, fract(seed.w * 7.0)); gl_Position = projectionMatrix * viewMatrix * vec4(at + q + p, 1.0); }`,
    fragmentShader: 'uniform vec3 ca, cb; uniform float lum; varying float vL; varying float vC; void main() { gl_FragColor = vec4(mix(ca, cb, vC) * vL * lum, 1.0); \n#include <colorspace_fragment>\n }' });
  const drift = new THREE.Mesh(ig, dm); drift.frustumCulled = false; scene.add(drift);
  // count, box, how it moves, size, wobble, spin, two colours, blink, stays bright at night
  const DR = {
    rain: [1, [30, 20, 30], [1.5, -15, 0.6], [0.028, 0.3, 0.028], 0, 0, 0x7cc8f0, 0xb8e6ff], snow: [1, [34, 18, 34], [0.8, -1.7, 0.3], [0.085, 0.085, 0.085], 0.5, 0.6, 0xffffff, 0xe8f2ff], blizzard: [1, [30, 16, 30], [7, -4, 1.4], [0.09, 0.09, 0.09], 0.5, 0.8, 0xffffff, 0xe8f2ff],
    leaves: [0.2, [38, 12, 38], [4.4, -0.7, 1], [0.17, 0.02, 0.1], 0.9, 2.4, 0xff9a3c, 0x9acb4a], petals: [0.24, [38, 14, 38], [2.2, -0.6, 0.6], [0.13, 0.018, 0.09], 0.8, 2, 0xffb0cc, 0xffffff], fluff: [0.12, [36, 10, 36], [0.7, 0.05, 0.3], [0.05, 0.05, 0.05], 0.8, 0, 0xffffff, 0xfff2c0],
    sand: [0.85, [34, 9, 34], [11, -0.3, 2], [0.13, 0.03, 0.03], 0.3, 0, 0xffd08a, 0xf2b060], fireflies: [0.2, [34, 5, 34], [0.1, 0, 0.1], [0.075, 0.075, 0.075], 1.6, 0, 0xfff27a, 0xc8ff7a, 1, 1],
    bubbles: [0.22, [30, 18, 30], [0, 1.6, 0], [0.09, 0.09, 0.09], 0.4, 0, 0xd8fbff, 0xa8e8f8, 0, 1], dust: [0.16, [28, 10, 28], [0.15, 0.06, 0.1], [0.035, 0.035, 0.035], 0.6, 0, 0xffe2b0, 0xc8b0ff, 1, 1], glints: [0.2, [34, 12, 34], [0.2, 0.25, 0], [0.05, 0.05, 0.05], 0.6, 0, 0xffffff, 0x9af0ff, 1, 1],
  };
  let dk = null, dw = null, fadeV = 0; const vel = new THREE.Vector3(), offs = new THREE.Vector3();
  function setDrift(k) { dk = k; if (!k) { ig.instanceCount = 0; return; } const [n, b, v, s, w, sp, a, c, bl] = DR[k]; ig.instanceCount = Math.round(N * n); U.box.value.set(...b); vel.set(...v); offs.set(0, 0, 0); U.size.value.set(...s); U.wob.value = w; U.spin.value = sp; U.ca.value.set(a); U.cb.value.set(c); U.blink.value = bl || 0; }

  // ---------------------------------------------------------------- weather
  const next = () => { const F = X.me.F, sh = X.shared(), slot = sh === null ? 0 : Math.floor(sh / 45); let q = Math.random(), wet = F.done ? 0.3 : 0.17; S.k = 0; if (sh !== null) { q = slotR(slot); wet = 0.24; if (slot % 2 && S.kind === 'clear') q = 1; } if (S.kind !== 'clear') { if (S.kind === 'rain' && S.night < 0.4) { bowT = 34; if (!X.zone && !inSands2()) X.toast('Look up! A **rainbow**!'); } S.kind = 'clear'; S.left = sh === null ? 30 + Math.random() * 45 : 45 - sh % 45 + 0.5; return; } if (q < wet) { S.kind = 'rain'; S.left = F.done ? 55 : 28; } else if (q < 0.55) { S.kind = 'wind'; S.left = 40; } else if (q < 0.72) { S.kind = 'mist'; S.left = 45; } else { S.kind = 'clear'; S.left = 40; } if (sh !== null) S.left = 45 - sh % 45 + 0.5; };
  const inSands2 = () => X.hero.position.x < -165;
  function local() { // what's falling just here?
    const p = X.hero.position, z = X.zone; if (z) return { mine: 'dust', sunken: 'bubbles', sky: S.night > 0.6 ? 'fireflies' : 'petals', moon: 'glints', source: 'glints' }[z];
    const w = S.k > 0.3 ? S.kind : 'clear'; if (dist(p.x, p.z, PEAKS) < 52 && p.y > 22) return w === 'wind' || w === 'rain' ? 'blizzard' : 'snow';
    if (p.x < -165) return w === 'wind' ? 'sand' : null; if (w === 'rain') return 'rain'; if (S.night > 0.6) return dist(p.x, p.z, BOG) < 52 || dist(p.x, p.z, WOOD) < 66 || p.x > 200 || dist(p.x, p.z, TOWN) < 40 ? 'fireflies' : null;
    if (w === 'wind') return dist(p.x, p.z, TOWN) < 48 ? 'petals' : 'leaves'; return p.x > 85 && p.x < 200 ? null : 'fluff';
  }
  const near = []; let nearT = 0, dropT = 0, birdT = 4;

  function light(dt) {
    const z = X.zone, p = X.hero.position, me = X.me; S.clock = (S.clock + dt / DAY) % 1; S.age += dt; S.own -= dt;
    { const sh = X.shared(); if (sh !== null && S.own < 0) { const to = (sh / DAY) % 1, d = ((to - S.clock) % 1 + 1) % 1; if (S.age < 12 && !S.met) { S.clock = to; S.left = Math.min(S.left, 1); } else if (d > 0.004 && d < 0.996) S.clock = (S.clock + Math.min(d, dt * 0.05)) % 1; S.met = 1; } } me.clock = +S.clock.toFixed(4);
    const t = S.clock; let i = 1; while (KEYS[i][0] < t) i++; const a = KEYS[i - 1], b = KEYS[i], u = (t - a[0]) / (b[0] - a[0]); S.night = smooth(0.62, 0.69, t) * smooth(0.97, 0.92, t);
    S.left -= dt; if (S.left < 0) next(); S.k = clamp(S.k + (S.left > 4 ? dt : -dt) / 4, 0, 1);
    const out = !z || z === 'sky', rain = !z && S.kind === 'rain' && !inSands2() ? S.k : 0; S.wet += ((rain ? 1 : 0) - S.wet) * Math.min(1, dt * 0.25); W.landMat.roughness = lerp(0.72, 0.42, S.wet);
    outGlow.opacity = S.night; beam.material.opacity = S.night * 0.2; beam.visible = S.night > 0.02 && !z; beam.rotation.y = X.T * 0.5;
    sky.visible = out; if (out) {
      const c = scene.background; c.copy(a[1]).lerp(b[1], u); hemi.color.copy(a[2]).lerp(b[2], u); hemi.groundColor.copy(a[3]).lerp(b[3], u); hemi.intensity = lerp(a[4], b[4], u); sun.color.copy(a[5]).lerp(b[5], u); sun.intensity = lerp(a[6], b[6], u);
      const day = 1 - S.night * 0.7, high = dist(p.x, p.z, PEAKS) < 52 && p.y > 22, storm = !z && S.kind === 'wind' ? S.k * (inSands2() ? 0.7 : high ? 0.6 : 0) : 0;
      let mist = !z && S.kind === 'mist' ? S.k * 0.8 : 0; if (!z && dist(p.x, p.z, BOG) < 50) mist = Math.max(mist, 0.45); S.mist = lerp(S.mist || 0, mist, Math.min(1, dt)); S.storm = lerp(S.storm || 0, storm, Math.min(1, dt)); S.gloom = lerp(S.gloom || 0, rain, Math.min(1, dt));
      if (S.gloom > 0.01) { col.copy(GREY).multiplyScalar(day); c.lerp(col, S.gloom * 0.65); sun.intensity *= 1 - S.gloom * 0.45; } if (S.mist > 0.01) { col.copy(MIST).multiplyScalar(lerp(0.3, 1, 1 - S.night)); c.lerp(col, S.mist * 0.6); sun.intensity *= 1 - S.mist * 0.2; } if (S.storm > 0.01) { col.copy(inSands2() ? HAZE : MIST).multiplyScalar(day * day); c.lerp(col, S.storm * 0.8); }
      const thick = Math.max(S.mist * 0.75, S.storm, S.gloom * 0.4); scene.fog.color.copy(c); scene.fog.near = (z ? 120 : 110) * (1 - thick * 0.75); scene.fog.far = (z ? 330 : 340) * (1 - thick * 0.6);
      // sun and moon go over from east to west. Shadows move in little steps, like stop-motion.
      const du = clamp((t + 0.05) / 0.72, 0, 1), nu = clamp((t - 0.64) / 0.34, 0, 1), isDay = t < 0.67 || t >= 0.95, w = Math.floor((isDay ? (t >= 0.95 ? 0 : du) : nu) * 180) / 180;
      S.dir.set(Math.cos(w * Math.PI) * 0.85, 0.5 + Math.sin(w * Math.PI) * 0.55, 0.45).normalize();
      const put2 = (m, q, vis) => { m.visible = vis > 0.01; m.material.opacity = vis; m.position.set(Math.cos(q * Math.PI) * 430, Math.sin(q * Math.PI) * 300 - 14, -210); m.lookAt(0, 0, 0); };
      put2(sunM, t >= 0.95 ? 0.02 + (t - 1) * 0.4 : (t + 0.01) / 0.66, (t < 0.665 || t > 0.975 ? 1 : 0) * (1 - thick * 0.9)); put2(moonM, nu, (nu > 0 && nu < 1 ? 1 : 0) * (1 - thick * 0.9));
      stars.material.opacity = S.night * (1 - thick); stars.visible = stars.material.opacity > 0.01; stars.rotation.y = t * 1.5;
      const cl = W.skyMat; cl.color.setScalar(lerp(1, 0.42, S.night) * (1 - S.gloom * 0.3)); cl.emissiveIntensity = lerp(0.28, 0.1, S.night);
      bowT -= dt; bowK = clamp(bowK + (bowT > 0 && !z ? dt : -dt) / 5, 0, 1); bow.visible = bowK > 0.01; bow.material.opacity = bowK * 0.62; bow.position.set(-60, -52, -330);
      shootT -= dt; if (shootT < 0 && S.night > 0.7) { shootT = 5 + Math.random() * 9; shoot.userData = { t: 0, x: Math.random() * 400 - 200, z: Math.random() < 0.5 ? -350 : 350 }; } const q = shoot.userData; if (q.t !== undefined && q.t < 1) { q.t += dt * 1.1; shoot.visible = S.night > 0.5; shoot.position.set(q.x + q.t * 150, 270 - q.t * 90, q.z); shoot.lookAt(sky.position.x + q.x + 900, sky.position.y - 270, sky.position.z + q.z); shoot.material.opacity = Math.sin(q.t * Math.PI); } else shoot.visible = false;
      sky.position.copy(X.cam.position);
    } else { S.dir.set(-0.55, 0.85, 0.5).normalize(); }
    // drifting things
    dw = local(); if (dw !== dk) { fadeV -= dt * 1.4; if (fadeV <= 0) { fadeV = 0; setDrift(dw); } } else fadeV = Math.min(1, fadeV + dt * 0.8);
    U.fade.value = fadeV; U.T.value = step12(X.T); drift.visible = !!dk && fadeV > 0.01; if (dk) { offs.addScaledVector(vel, dt); U.off.value.copy(offs); U.at.value.copy(X.view.at).y += 3; U.lum.value = DR[dk][9] || !out ? 1 : lerp(1, 0.55, S.night); }
    // sounds, very quiet
    if (dk === 'rain' && (dropT -= dt) < 0) { dropT = 0.2; sound.noise(0.32, 1500, 0.02 * fadeV); } birdT -= dt; if (birdT < 0) { birdT = 5 + Math.random() * 9; if (!z || z === 'sky') { if (S.night > 0.6) { if (Math.random() < 0.3) { sound.tone(330, 0.25, 'sine', 0.035, 300); setTimeout(() => sound.tone(300, 0.5, 'sine', 0.035, 250), 380); } else for (let k = 0; k < 4; k++) setTimeout(() => sound.tone(4200, 0.03, 'sine', 0.012), k * 70); } else if (!S.gloom || S.gloom < 0.3) { const f = 1700 + Math.random() * 900; for (let k = 0; k < 3; k++) setTimeout(() => sound.tone(f + k * 160, 0.07, 'sine', 0.018, f + 500), k * 120); } } }
  }

  // ---------------------------------------------------------------- finding a way
  const clear = (x0, z0, x1, z1, rad, cols) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.8)); for (let i = 1; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); if (!canStand(x, z)) return false; for (const c of cols) if (c.r > 0 && Math.hypot(c.x - x, c.z - z) < c.r + rad) return false; } return true; };

  // ---------------------------------------------------------------- people go for a stroll
  function strollers(P) {
    for (const id in W.people) {
      const g = W.people[id], p = P[id], R = p.R || ROAM[id]; if (!R || g.userData.st) continue; const ox = g.userData.ox || 0, t = W.things.find(q => q.person === id), c = W.colliders.find(q => q.r === 0.75 && Math.abs(q.x - p.x - ox) < 0.01 && Math.abs(q.z - p.z) < 0.01);
      g.userData.st = { R, id, t, c, hx: p.x + ox, hz: p.z, ox, x: p.x + ox, z: p.z, pause: 1 + Math.random() * 5, near: null, zone: p.zone || null };
    }
  }
  const TH = {}; // where things are, so nobody stands in front of them
  function walkPeople(dt) {
    const h = X.hero.position; for (const id in W.people) {
      const g = W.people[id], u = g.userData, s = u.st; if (!s || s.zone !== (X.zone || null)) continue;
      const d = Math.hypot(s.x - h.x, s.z - h.z), when = X.people[id].when; if (when) { const on = when === 'night' ? S.night > 0.5 : S.night < 0.5; if (s.off !== !on && (d > 26 || s.off === undefined || X.dimmed)) { s.off = !on; s.c.r = on ? 0.75 : -1; } g.visible = !s.off && d < 90; s.t.off = s.off; if (s.off) continue; }
      if (d > 95 || !g.visible) continue; if (u.wait || X.wants === s.t) { u.go = 0; s.pause = Math.max(s.pause, 1.5); u.wait = 0; continue; }
      if (s.pause > 0) { s.pause -= dt; u.go = 0; if (s.pause <= 0) {
        s.near ||= W.colliders.filter(c => c !== s.c && Math.hypot(c.x - s.hx, c.z - s.hz) < s.R + 5 + Math.max(0, c.r)); TH[id] ||= W.things.filter(q => q !== s.t && !q.person && Math.hypot(q.x - s.hx, q.z - s.hz) < s.R + 6);
        for (let k = 0; k < 8; k++) { const a = Math.random() * 6.283, q = s.R * Math.sqrt(Math.random()), x = s.hx + Math.cos(a) * q, z = s.hz + Math.sin(a) * q; if (Math.hypot(x - s.x, z - s.z) < 1.5 || TH[id].some(o => Math.hypot(o.x - x, o.z - z) < 3.2) || !clear(s.x, s.z, x, z, 0.75, s.near)) continue; s.tx = x; s.tz = z; s.pause = 0; break; }
        if (s.pause <= 0 && s.tx === undefined) s.pause = 2; } continue; }
      const dx = s.tx - s.x, dz = s.tz - s.z, l = Math.hypot(dx, dz); if (l < 0.15 || (d < 2.2 && dx * (h.x - s.x) + dz * (h.z - s.z) > 0)) { s.tx = undefined; s.pause = 2 + Math.random() * 6; u.go = 0; u.home = Math.random() < 0.5 ? g.rotation.y : Math.random() * 6.28; continue; }
      const v = Math.min(l, 1.5 * dt); s.x += dx / l * v; s.z += dz / l * v; g.position.set(s.x - s.ox, ground(s.x, s.z), s.z); s.c.x = s.t.x = s.x; s.c.z = s.t.z = s.z; s.t.y = g.position.y; u.home = Math.atan2(dx, dz); u.go = 0.75;
    }
  }

  // ---------------------------------------------------------------- wildlife
  const geos = {}, mats = W.small, herds = {}, wingMat = clayMaterial({ scale: 0.6, bump: 0.3 }); wingMat.side = THREE.DoubleSide;
  function addHerds(place, group, ox) {
    const L = herds[place] = []; for (const [sp, hx, hz, n0, R] of HERDS[place] || []) {
      const P = SPECIES[sp], geo = geos[sp] ||= P.geo(), wg = P.wing && (geos[sp + '_w'] ||= P.wing()), g = new THREE.Group(), n = n0 > 3 ? Math.max(3, Math.round(n0 * D)) : n0, H = { sp, id: P.of || sp, P, g, x: hx, z: hz, R, ox, A: [], see: P.see || (P.mode === 'fly' ? 15 : P.mode === 'flit' ? 6 : 8.5) }; group.add(g); g.visible = false;
      for (let i = 0; i < n; i++) {
        const o = new THREE.Group(), b = new THREE.Mesh(geo, mats); b.castShadow = P.mode !== 'flit' && P.mode !== 'fly'; o.add(b); const w = wg ? [1, -1].map(s => { const q = new THREE.Group(), m = new THREE.Mesh(wg, wingMat); if (s < 0) m.scale.x = -1; q.add(m); q.position.x = s * 0.06; o.add(q); return q; }) : null; o.scale.setScalar(0.9 + (i % 3) * 0.12); g.add(o);
        const a = i * 2.4 + hx, x = hx + ox + (n > 1 ? Math.cos(a) * R * 0.5 : 0), z = hz + (n > 1 ? Math.sin(a) * R * 0.5 : 0); H.A.push({ o, w, i, x, z, y: 0, t: i * 0.9, a, u: i / n, tx: null });
      }
      L.push(H);
    }
  }
  function roam(H, q, dt, T, h) {
    const P = H.P, d = Math.hypot(q.x - h.x, q.z - h.z), k = step12(T), hop = P.hop ?? 0.32; H.cols ||= W.colliders.filter(c => !c.friend && Math.hypot(c.x - H.x - H.ox, c.z - H.z) < H.R * 2.4 + c.r + 2);
    if (!q.ok) { q.ok = 1; for (let n = 0; n < 24 && (!canStand(q.x, q.z) || H.cols.some(c => c.r > 0 && Math.hypot(c.x - q.x, c.z - q.z) < c.r + 0.35)); n++) { const a = n * 2.4, l = n / 24 * H.R; q.x = H.x + H.ox + Math.cos(a) * l; q.z = H.z + Math.sin(a) * l; } }
    let v = P.v; const scared = P.fear && d < P.fear && !X.asleep;
    if (P.friend && d < 11 && Math.hypot(h.x - H.x - H.ox, h.z - H.z) < 34) { if (d > 2.4) { q.tx = h.x - (h.x - q.x) / d * 1.9; q.tz = h.z - (h.z - q.z) / d * 1.9; q.t = 1; v = d > 5 ? 6.4 : 3.6; } else { q.tx = null; q.o.rotation.y = lerpA(q.o.rotation.y, Math.atan2(h.x - q.x, h.z - q.z), dt * 5); q.o.rotation.z = Math.sin(k * 16) * 0.07; } }
    else if (scared && (!q.run || T > q.run)) { q.run = T + 0.7; const a = Math.atan2(q.x - h.x, q.z - h.z); for (const e of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const x = q.x + Math.sin(a + e) * 5, z = q.z + Math.cos(a + e) * 5; if (Math.hypot(x - H.x - H.ox, z - H.z) < H.R * 2 && clear(q.x, q.z, x, z, 0.3, H.cols)) { q.tx = x; q.tz = z; break; } } if (P.fly && q.lift === undefined) q.lift = 0; }
    const run = q.run && T < q.run + 0.6; if (run) v = Math.max(3.4, P.v * 2.2);
    if (q.tx === null) { q.t -= dt; if (q.t < 0) { q.t = 1 + Math.random() * 4; const a = Math.random() * 6.283, l = Math.sqrt(Math.random()) * H.R, x = H.x + H.ox + Math.cos(a) * l, z = H.z + Math.sin(a) * l; if (clear(q.x, q.z, x, z, 0.3, H.cols)) { q.tx = x; q.tz = z; } } }
    let go = 0; if (q.tx !== null) { const dx = q.tx - q.x, dz = q.tz - q.z, l = Math.hypot(dx, dz); if (l < 0.12) { q.tx = null; } else { const s = Math.min(l, v * dt); q.x += dx / l * s; q.z += dz / l * s; go = 1; q.o.rotation.y = lerpA(q.o.rotation.y, Math.atan2(dx, dz), dt * 9); } }
    if (q.lift !== undefined) { q.lift += dt / 1.8; if (q.lift >= 1) q.lift = undefined; }
    const y = ground(q.x, q.z) + (P.mode === 'hop' ? go * Math.abs(Math.sin(k * (run ? 11 : 7) + q.i)) * hop : 0) + (P.bob ? 0.15 + Math.sin(k * 1.7 + q.i) * 0.12 : 0) + (q.lift !== undefined ? Math.sin(q.lift * Math.PI) * 3 : 0);
    q.o.position.set(q.x - H.ox, y, q.z); if (P.mode === 'walk' && !P.friend) q.o.rotation.z = go * Math.sin(k * (run ? 18 : 11) + q.i) * 0.07; else if (go) q.o.rotation.z = 0;
    if (!go && P.mode !== 'sit') q.o.rotation.x = Math.sin(k * 1.3 + q.i * 2) > 0.75 ? 0.16 : 0; else q.o.rotation.x = 0;
  }
  function animals(dt, T) {
    const h = X.hero.position, up = X.high; for (const H of herds[X.zone || 'main'] || []) {
      const P = H.P, hd = Math.hypot(h.x - H.x - H.ox, h.z - H.z), on = (!P.when || !(!X.zone || X.zone === 'sky') || X.zone === 'mine' || (P.when === 'night' ? S.night > 0.5 : S.night < 0.5)) && hd < 62 + H.R + (P.mode === 'leap' ? 40 : 0); if (H.g.visible !== on) H.g.visible = on; if (!on) continue;
      const k = step12(T); let best = 1e9; for (const q of H.A) {
        const o = q.o, i = q.i, ph = i * 1.7 + H.x;
        if (P.mode === 'hop' || P.mode === 'walk') roam(H, q, dt, T, h);
        else if (P.mode === 'sit') { const y = ground(q.x, q.z); o.position.set(q.x - H.ox, y + (P.up || 0), q.z); const d = Math.hypot(q.x - h.x, q.z - h.z), duck = P.fear === 0 && 0; o.rotation.y = lerpA(o.rotation.y, d < 14 ? Math.atan2(h.x - q.x, h.z - q.z) : Math.sin(k * 0.5 + ph) * 1.6, dt * 3); o.scale.y = 1 + Math.sin(k * 2 + ph) * 0.03 - duck; }
        else if (P.mode === 'fly') { const rr = H.R * (0.75 + (i % 3) * 0.2), a = T * P.v / rr + q.u * 2.2 + ph * 0.02 + i * 0.35, base = Math.max(0, ground(H.x + H.ox, H.z)); q.x = H.x + H.ox + Math.cos(a) * rr; q.z = H.z + Math.sin(a) * rr * 0.8; o.position.set(q.x - H.ox, base + P.y + Math.sin(T * 0.9 + ph) * 1.1 + (i % 2) * 0.8, q.z); o.rotation.set(0, -a, 0.22); const f = P.glide ? 0.12 + (Math.sin(k * 0.5 + i) > 0.85 ? Math.sin(k * 14) * 0.5 : 0) : Math.sin(k * 15 + i) * 0.7; q.w[0].rotation.z = f; q.w[1].rotation.z = -f; }
        else if (P.mode === 'flit') { const s = P.v || 1, a = T * 0.35 * s + ph, b = T * 0.53 * s + ph * 1.7; const x = H.x + H.ox + (Math.cos(a) * 0.7 + Math.sin(b) * 0.4) * H.R * 0.8, z = H.z + (Math.sin(a * 0.9) * 0.7 + Math.cos(b * 1.1) * 0.4) * H.R * 0.8, ry = Math.atan2(x - q.x, z - q.z); q.x = x; q.z = z; o.position.set(x - H.ox, Math.max(ground(x, z), 0) + 1.3 + Math.sin(k * 2.3 * s + ph) * 0.5, z); if (Number.isFinite(ry)) o.rotation.y = lerpA(o.rotation.y, ry, dt * 5); const f = Math.sin(k * (s > 1 ? 31 : 17) + i) * (s > 1 ? 0.5 : 0.95) + 0.25; q.w[0].rotation.z = f; q.w[1].rotation.z = -f; }
        else if (P.mode === 'pond') { const a = T * 0.16 + q.u * 6.283, x = H.x + (H.dx || 0) + Math.cos(a) * 2.2, z = H.z + (H.dz || 0) + Math.sin(a) * 1.5; q.x = x; q.z = z; o.position.set(x, (H.py ??= ground(H.x, H.z)) + 0.06 + Math.sin(k * 2 + i) * 0.03, z); o.rotation.y = -a; o.rotation.x = Math.sin(T * 0.7 + i * 2) > 0.93 ? 1.1 : 0; }
        else if (P.mode === 'leap') { const a = T * P.v / H.R + i * 0.28, s = Math.sin(a * 5 + i * 0.4), c = Math.cos(a * 5 + i * 0.4); q.x = H.x + Math.cos(a) * H.R; q.z = H.z + Math.sin(a) * H.R; o.position.set(q.x, s * 2.4 - 0.7, q.z); o.rotation.set(-c * 0.75, -a, 0, 'YXZ'); o.visible = s > -0.3; if (o.visible !== q.was) { q.was = o.visible; if (hd < 34) { X.puff('snow', q.x, 0.2, q.z, 4); if (hd < 26) sound.noise(0.25, 900, 0.04); } } }
        else if (P.mode === 'drift') { const rr = H.R * (0.5 + (i % 4) * 0.17), a = T * P.v / Math.max(3, rr) + q.u * (P.v > 1 ? 1.4 : 6.283); q.x = H.x + H.ox + Math.cos(a) * rr; q.z = H.z + Math.sin(a) * rr; const b = P.bob ? Math.abs(Math.sin(k * 1.6 + ph)) : 0; o.position.set(q.x - H.ox, ground(q.x, q.z) + P.y + Math.sin(T * 0.8 + ph) * 0.6, q.z); o.rotation.y = -a + (P.v > 1 ? Math.sin(k * 9 + i) * 0.16 : 0); if (P.bob === 1) o.scale.set(1 + b * 0.14, 1.12 - b * 0.22, 1 + b * 0.14); }
        const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < best) best = d;
      }
      if (best < H.see + (X.riding ? 6 : 0) && !up) X.spotted(H.id);
    }
  }
  // the older animals (sheep, frogs, crabs, penguins, the camel) count too
  const OLD = [['sheep', 17.6, -28.5, 9], ['sheep', 30, 34, 11], ['frog', 5, 98, 13], ['frog', -18, 92, 10], ['crab', 105, 42, 10], ['crab', 103, 4, 8], ['penguin', 24, -138, 11], ['camel', -203, -33.4, 8, F => !F.camel], ['camel', -211, 31, 8, F => F.camel]]; let oldT = 0;

  // ---------------------------------------------------------------- balls to kick
  const balls = []; function addBalls(place, group, ox) { for (const [k, x, z, pl] of KICK) { if ((HERDS[pl] && pl !== 'main' ? pl : 'main') !== place) continue; const geo = BALLS[k](); geo.computeBoundingBox(); const rad = geo.boundingBox.max.y, m = new THREE.Mesh(geo, W.small); m.castShadow = true; group.add(m); balls.push({ m, rad, x: x + ox, z, hx: x + ox, hz: z, vx: 0, vz: 0, y: 0, vy: 0, ox, place, g: place === 'moon' ? 3.4 : 16 }); } }
  function kick(dt) {
    const h = X.hero.position, zn = X.zone || 'main'; for (const b of balls) {
      if (b.place !== zn) continue; const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz), gy = Math.max(ground(b.x, b.z), 0); if (d > 70) { if (b.x !== b.hx) { b.x = b.hx; b.z = b.hz; b.vx = b.vz = 0; } b.y = b.y || gy; }
      if (d < b.rad + 0.62 && !X.high && Math.abs(h.y - gy) < 2 && d > 0.01) { const s = X.riding ? 13 : 8.5; b.vx = dx / d * s; b.vz = dz / d * s; b.vy = 4.2; if (T0 > (b.q || 0)) { b.q = T0 + 0.3; sound.bump(); } }
      const v = Math.hypot(b.vx, b.vz), base = gy; b.vy -= b.g * dt; b.y += b.vy * dt; if (b.y < base) { b.y = base; b.vy = b.vy < -1.6 ? -b.vy * 0.5 : 0; }
      if (v > 0.05) { const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (canStand(nx, nz) || isSea(nx, nz)) { b.x = nx; b.z = nz; } else { b.vx *= -0.5; b.vz *= -0.5; } for (const c of W.colliders) { if (c.r <= 0) continue; const ex = b.x - c.x, ez = b.z - c.z, e = Math.hypot(ex, ez), R = c.r + b.rad; if (e < R && e > 0.001) { const nX = ex / e, nZ = ez / e, dot = b.vx * nX + b.vz * nZ; b.x = c.x + nX * R; b.z = c.z + nZ * R; if (dot < 0) { b.vx -= 1.6 * dot * nX; b.vz -= 1.6 * dot * nZ; } } }
        const f = Math.exp(-dt * (b.y > base + 0.05 ? 0.2 : 0.95)); b.vx *= f; b.vz *= f; b.m.rotation.x += b.vz * dt / b.rad; b.m.rotation.z -= b.vx * dt / b.rad; } else b.vx = b.vz = 0;
      if (isSea(b.x, b.z)) { b.sea = (b.sea || 0) + dt; if (b.sea > 6) { b.sea = 0; b.x = b.hx; b.z = b.hz; b.vx = b.vz = 0; } } else b.sea = 0;
      b.m.position.set(b.x - b.ox, b.y + b.rad * 0.92, b.z);
    }
  }

  // ---------------------------------------------------------------- hide small things a long way off
  let lodT = 0, T0 = 0; function lod() { const p = X.cam.position, up = X.high ? 1.7 : 1; for (const l of W.lod) l.o.visible = Math.hypot(p.x - l.x, p.z - l.z) < l.d * up * Q.far; }

  addHerds('main', W.main, 0); addBalls('main', W.main, 0); strollers(X.people);
  for (const H of herds.main) if (H.sp === 'duck' && W.pondAt) { H.x = W.pondAt[0]; H.z = W.pondAt[1]; }
  const done = new Set(['main']);
  Object.assign(S, {
    herds, balls, lod,
    zone(id) { if (id && !done.has(id)) { done.add(id); const g = W.zones[id].group, ox = ZONES[id].x; addHerds(id, g, ox); addBalls(id, g, ox); addGlows(g, g.userData.glows, id === 'sky' ? outGlow : inGlow); strollers(X.people); } setDrift(null); fadeV = 0; },
    start() { S.age = 0; S.own = 0; S.met = 0; S.clock = X.me.clock ?? 0.1; S.kind = 'clear'; S.k = 0; S.left = 45; S.mist = S.gloom = S.storm = S.wet = 0; bowT = bowK = 0; lod(); },
    setClock(t) { S.clock = t; S.own = 240; for (const id in W.people) { const s = W.people[id].userData.st; if (s) s.off = undefined; } },
    weather(k) { S.kind = k; S.k = 1; S.left = 30; },
    tick(dt) { const T = T0 = X.T; light(dt); walkPeople(dt); animals(dt, T); kick(dt); if ((lodT -= dt) < 0) { lodT = 0.35; lod(); } if (!X.zone && (oldT -= dt) < 0) { oldT = 0.5; const p = X.hero.position; if (!X.high) for (const [id, x, z, R, f] of OLD) if (Math.hypot(p.x - x, p.z - z) < R && (!f || f(X.me.F))) X.spotted(id); } },
  });
  return S;
}
