// Bridge Builder – physics. No DOM in here.
// Takes a level + the player's beams and steps the world (planck.js).
// Every joint (a dot) is a tiny body. Every beam is pinned to the dots at its ends.
// If a pin is pulled too hard the beam snaps off that dot.
import * as planck from '../../js/vendor/planck.mjs';

const { Vec2 } = planck;
export const STEP = 1 / 60;
const GRAVITY = 10;
const SETTLE = 0.6;      // seconds the bridge settles before anything drives

// collision groups
const GROUND = 1, BEAM = 2, ROAD = 4, CAR = 8;

// what you can build with. strength = how hard (newtons) a pin can be pulled.
export const MATERIALS = {
  road:  { name: 'Road',  cost: 80,  maxLen: 3.2, thick: 0.32, density: 55,  strength: 30000, color: '#8d6e63' },
  wood:  { name: 'Wood',  cost: 40,  maxLen: 3.2, thick: 0.2,  density: 45,  strength: 20000, color: '#d7a35d' },
  steel: { name: 'Steel', cost: 90,  maxLen: 4.5, thick: 0.18, density: 100, strength: 55000, color: '#90a4ae' },
  cable: { name: 'Cable', cost: 25,  maxLen: 14,  thick: 0.07, density: 0,   strength: 45000, color: '#37474f', rope: true },
  // a piston pulls shorter (or pushes longer) to open the bridge for a ship, then goes back
  hydro: { name: 'Piston', cost: 150, maxLen: 8,   thick: 0.24, density: 0,   strength: 80000, color: '#ffb300', piston: true },
};
export const PISTON_PULL = 0.6, PISTON_PUSH = 1.35;  // how far a piston moves (x its length)
const MOVE = 2;        // seconds a piston takes to move

// a ship as two boxes: the hull in the water, and sails / cargo above it
export function boatBoxes(level, b) {
  const up = b.kind === 'barge' ? b.w * 0.8 : b.w * 0.55;
  return [
    { x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: level.water - 1, y1: level.water + 1.2 },
    { x0: b.x - up / 2, x1: b.x + up / 2, y0: level.water + 1.2, y1: level.water + b.h },
  ];
}
function segHitsBox(a, b, r) {
  // Liang-Barsky clip of the segment against the box
  let t0 = 0, t1 = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [p, q] of [[-dx, a[0] - r.x0], [dx, r.x1 - a[0]], [-dy, a[1] - r.y0], [dy, r.y1 - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

// things that drive across. mass in kg.
export const VEHICLES = {
  car:   { name: 'Car',   w: 2.4, h: 0.62, mass: 500,  wheelR: 0.36, axles: [-0.8, 0.8],        speed: 7, color: '#e53935' },
  van:   { name: 'Van',   w: 3.0, h: 1.2,  mass: 1000, wheelR: 0.4,  axles: [-1.0, 1.0],        speed: 6, color: '#fdd835' },
  truck: { name: 'Truck', w: 4.6, h: 1.5,  mass: 2000, wheelR: 0.45, axles: [-1.7, -0.7, 1.6], speed: 5, color: '#1e88e5' },
  bus:   { name: 'Bus',   w: 5.6, h: 1.6,  mass: 2800, wheelR: 0.46, axles: [-2.0, -1.0, 2.0], speed: 5, color: '#ff9800' },
};

export const beamLen = b => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
export const beamCost = b => Math.round(beamLen(b) * MATERIALS[b.m].cost);
const pull = q => q.rope ? Math.abs(q.j.m_impulse || 0) / STEP : q.j.getReactionForce(1 / STEP).length();
export const keyOf = p => `${p[0]},${p[1]}`;

// opts.strength: beams this many times stronger (easy mode)
// opts.splits:   keys of joints that come apart while the pistons are open
export function createSim(level, beams, opts = {}) {
  const strong = opts.strength || 1;
  const world = new planck.World({ gravity: Vec2(0, -GRAVITY) });
  const events = [];
  const state = { status: 'running', time: 0, reason: '', events, arrived: 0 };

  // ---- ground (cliffs, pillars) ----
  const ground = world.createBody();
  for (const r of level.rocks) {
    ground.createFixture(planck.Box(r.w / 2, r.h / 2, Vec2(r.x + r.w / 2, r.y + r.h / 2), 0),
      { friction: 0.9, filterCategoryBits: GROUND });
  }

  // ---- dots ----
  const anchors = new Set(level.anchors.map(keyOf));
  const nodes = new Map(); // key -> { body, x, y, fixed }
  const newNode = p => {
    const body = world.createBody({ type: 'dynamic', position: Vec2(p[0], p[1]) });
    body.createFixture(planck.Circle(0.12), { density: 300, filterCategoryBits: BEAM, filterMaskBits: 0 });
    return { body, x: p[0], y: p[1], fixed: false };
  };
  // split joints: beams going left hold one half, beams going right the other.
  // (a split joint on a fixed dot lets go of everything)
  const hasPiston = beams.some(b => MATERIALS[b.m].piston);
  const splitKeys = new Set();
  if (hasPiston) for (const k of opts.splits || []) {
    const touching = beams.filter(b => keyOf(b.a) === k || keyOf(b.b) === k);
    const x = +k.split(',')[0];
    const lefts = touching.filter(b => (keyOf(b.a) === k ? b.b[0] : b.a[0]) < x).length;
    if (anchors.has(k) ? touching.length : lefts && lefts < touching.length) splitKeys.add(k);
  }
  const locks = []; // { A, B, j } the two halves of a split joint, pinned together when shut
  // pinned centre to centre, so two halves that are a little apart get pulled together
  const lockUp = L => {
    L.j = world.createJoint(planck.RevoluteJoint({
      collideConnected: false,
      localAnchorA: L.A.fixed ? Vec2(L.A.x, L.A.y) : Vec2(0, 0), localAnchorB: Vec2(0, 0),
    }, L.A.body, L.B.body));
  };
  const nodeAt = (p, other) => {
    let k = keyOf(p);
    if (splitKeys.has(k)) {
      const base = k, side = anchors.has(k) ? 'R' : other[0] < p[0] ? 'L' : 'R';
      k = base + '|' + side;
      if (!nodes.has(k)) {
        const n = newNode(p);
        nodes.set(k, n);
        const mateKey = base + '|' + (side === 'L' ? 'R' : 'L');
        const mate = anchors.has(base) ? { body: ground, x: p[0], y: p[1], fixed: true } : nodes.get(mateKey);
        if (anchors.has(base)) nodes.set(mateKey, mate);
        if (mate) { const L = { A: mate, B: n }; lockUp(L); locks.push(L); }
      }
      return nodes.get(k);
    }
    if (nodes.has(k)) return nodes.get(k);
    const n = anchors.has(k) ? { body: ground, x: p[0], y: p[1], fixed: true } : newNode(p);
    nodes.set(k, n);
    return n;
  };

  // ---- beams ----
  const parts = beams.map(b => {
    const M = MATERIALS[b.m];
    const na = nodeAt(b.a, b.b), nb = nodeAt(b.b, b.a);
    const L = beamLen(b);
    const part = { m: b.m, src: b, stress: 0, broken: false, joints: [], body: null, na, nb };
    if (M.piston) {
      if (na.fixed && nb.fixed) return part;
      // a real piston: a little cylinder pinned to one dot, with a motor that slides the other dot
      // along it. The motor only pushes so hard, so a stuck piston just stops.
      const ang = Math.atan2(nb.y - na.y, nb.x - na.x);
      const cyl = world.createBody({ type: 'dynamic', position: Vec2(na.x, na.y), angle: ang });
      cyl.createFixture(planck.Box(0.3, 0.15, Vec2(0.3, 0), 0), { density: 200, filterCategoryBits: BEAM, filterMaskBits: 0 });
      world.createJoint(planck.RevoluteJoint({ collideConnected: false }, cyl, na.body, Vec2(na.x, na.y)));
      part.target = b.push ? PISTON_PUSH : PISTON_PULL;
      part.L0 = L; part.full = L * (part.target - 1);
      const j = world.createJoint(planck.PrismaticJoint({
        collideConnected: false, enableLimit: true,
        lowerTranslation: Math.min(0, part.full), upperTranslation: Math.max(0, part.full),
        enableMotor: true, maxMotorForce: M.strength * strong * 0.4, motorSpeed: 0,
      }, cyl, nb.body, Vec2(nb.x, nb.y), Vec2(Math.cos(ang), Math.sin(ang))));
      part.joints.push({ j, end: 1 });
      return part;
    }
    if (M.rope) {
      if (na.fixed && nb.fixed) return part; // between two fixed dots: nothing to hold
      // (planck's RopeJoint only takes one anchor point, so give both ends as local points)
      const j = world.createJoint(planck.RopeJoint({
        maxLength: L, collideConnected: false,
        localAnchorA: na.body.getLocalPoint(Vec2(na.x, na.y)),
        localAnchorB: nb.body.getLocalPoint(Vec2(nb.x, nb.y)),
      }, na.body, nb.body));
      part.joints.push({ j, end: 0, rope: true });
      return part;
    }
    const cx = (b.a[0] + b.b[0]) / 2, cy = (b.a[1] + b.b[1]) / 2;
    const ang = Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]);
    const body = world.createBody({ type: 'dynamic', position: Vec2(cx, cy), angle: ang, angularDamping: 0.3 });
    const isRoad = b.m === 'road';
    // easy mode: flat-ish wood and steel can be driven on too (only from above, so cars
    // pass under top beams instead of crashing into them)
    const drive = !isRoad && opts.anyDrive && Math.abs(Math.sin(ang)) < 0.5;
    // a road's top is on the line between its dots, so cars roll on smoothly from the cliff.
    // keep the road deck pointing up even if it was drawn right-to-left.
    const up = isRoad && Math.cos(ang) < 0 ? 1 : -1;
    body.createFixture(planck.Box(L / 2, M.thick / 2, Vec2(0, isRoad ? up * M.thick / 2 : 0), 0), {
      density: M.density, friction: 1,
      filterCategoryBits: isRoad || drive ? ROAD : BEAM,
      filterMaskBits: isRoad || drive ? CAR : 0, // beams pass through rock, so nothing gets jammed
      userData: drive ? { drive: true, half: L / 2 } : null,
    });
    part.body = body;
    [na, nb].forEach((n, end) => {
      const j = world.createJoint(planck.RevoluteJoint({ collideConnected: false }, body, n.body, Vec2(n.x, n.y)));
      part.joints.push({ j, end });
    });
    return part;
  });

  // one-way beams: a wheel only lands on one if it is above the beam's line
  if (opts.anyDrive) {
    world.on('pre-solve', contact => {
      const fa = contact.getFixtureA(), fb = contact.getFixtureB();
      const beamF = fa.getUserData()?.drive ? fa : fb.getUserData()?.drive ? fb : null;
      if (!beamF) return;
      const other = beamF === fa ? fb : fa;
      const bb = beamF.getBody();
      const local = bb.getLocalPoint(other.getBody().getPosition());
      // beam's local y is "up" when it points right; flip if it was drawn right-to-left
      const up = Math.cos(bb.getAngle()) >= 0 ? local.y : -local.y;
      if (up < 0.05 || Math.abs(local.x) > beamF.getUserData().half + 0.6) contact.setEnabled(false);
    });
  }

  // ---- what happens when ----
  // pistons open -> ships sail through -> pistons shut -> vehicles drive
  const pistons = parts.filter(p => p.L0);
  const boats = level.boats || [];
  const tl = { open0: null, close0: null, boat0: null, boat1: null, drive: SETTLE };
  if (pistons.length) {
    tl.open0 = SETTLE;
    if (boats.length) { tl.boat0 = tl.open0 + MOVE + 0.4; tl.boat1 = tl.boat0 + 1.2; tl.close0 = tl.boat1 + 0.3; }
    else tl.close0 = tl.open0 + MOVE + 0.8;
    tl.drive = tl.close0 + MOVE + 0.9;
  } else if (boats.length) { tl.boat0 = 1.6; tl.boat1 = 2.8; tl.drive = 3; }
  const smooth = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const openAmount = t => (tl.open0 === null ? 0 : t < tl.close0 ? smooth((t - tl.open0) / MOVE) : 1 - smooth((t - tl.close0) / MOVE));
  const posOf = n => (n.fixed ? [n.x, n.y] : [n.body.getPosition().x, n.body.getPosition().y]);
  const ends = p => {
    if (!p.body) return [posOf(p.na), posOf(p.nb)];
    const c = p.body.getPosition(), a = p.body.getAngle(), h = beamLen(p.src) / 2;
    return [[c.x - Math.cos(a) * h, c.y - Math.sin(a) * h], [c.x + Math.cos(a) * h, c.y + Math.sin(a) * h]];
  };
  let unlocked = false, relocked = false;
  function movePistons() {
    const t = state.time;
    if (tl.open0 === null) return;
    if (!unlocked && t >= tl.open0) {
      unlocked = true;
      locks.forEach(L => { world.destroyJoint(L.j); L.j = null; });
      events.push({ type: 'open' });
    }
    const amt = openAmount(t);
    for (const p of pistons) {
      const j = p.joints[0].j;
      if (!j) continue;
      // steer the motor towards where the piston should be right now
      const err = p.full * amt - j.getJointTranslation();
      if (relocked) continue;
      j.setMotorSpeed(Math.max(-2, Math.min(2, err * 5)));
      p.na.body.setAwake(true); p.nb.body.setAwake(true);
    }
    if (!relocked && t >= tl.close0 + MOVE + 0.15) {
      relocked = true;
      // split joints click shut again if the two halves came back together
      locks.forEach(L => {
        const a = posOf(L.A), b = posOf(L.B);
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.8) lockUp(L);
      });
      // pistons relax now: their end stops carry the load, not the motors
      pistons.forEach(p => { const j = p.joints[0].j; if (j) { j.setMaxMotorForce(MATERIALS.hydro.strength * 0.03); j.setMotorSpeed(0); j.setLimits(Math.min(0, p.full) - 0.04, Math.max(0, p.full) + 0.04); } });
      events.push({ type: 'shut' });
    }
  }
  let boatHit = false;
  function checkBoats() {
    if (boatHit || tl.boat0 === null || state.time < tl.boat0 || state.time > tl.boat1) return;
    for (const b of boats) for (const box of boatBoxes(level, b)) for (const p of parts) {
      if (p.broken || p.snapped) continue;
      const [a, c] = ends(p);
      if (!segHitsBox(a, c, box)) continue;
      boatHit = true;
      events.push({ type: 'boatcrash', x: Math.max(box.x0, Math.min(box.x1, (a[0] + c[0]) / 2)), y: Math.max(box.y0, Math.min(box.y1, (a[1] + c[1]) / 2)) });
      p.joints.forEach((q, i) => breakPart(p, i));
      return;
    }
  }

  // ---- vehicles ----
  // they drive in a line at the same speed (the slowest one's), so nobody bumps
  const speed = Math.min(...level.vehicles.map(id => VEHICLES[id].speed));
  let back = level.start[0];
  const cars = level.vehicles.map((id, i) => {
    const spec = VEHICLES[id];
    if (i) back -= spec.w / 2 + 3;
    const c = makeVehicle(world, spec, id, back, level.start[1]);
    c.speed = speed;
    back -= spec.w / 2;
    return c;
  });

  function breakPart(p, which) {
    const jj = p.joints[which];
    if (!jj || !jj.j) return;
    world.destroyJoint(jj.j);
    jj.j = null;
    if (p.joints.every(q => !q.j)) p.broken = true;
    if (!p.snapped) {
      p.snapped = true;
      const node = jj.end === 0 ? p.na : p.nb;
      const pos = node.fixed ? Vec2(node.x, node.y) : node.body.getPosition();
      events.push({ type: 'snap', x: pos.x, y: pos.y, m: p.m });
    }
  }

  function step() {
    if (state.status !== 'running') return;
    state.time += STEP;
    const driving = state.time > tl.drive;
    movePistons();
    for (const c of cars) {
      if (c.done) continue;
      const go = driving;
      c.joints.forEach(j => { j.enableMotor(go); j.setMotorSpeed(go ? -c.speed / c.spec.wheelR : 0); });
    }
    world.step(STEP, 30, 20);

    // how hard is each beam being pulled?
    for (const p of parts) {
      if (p.broken) continue;
      // while the pistons are swinging the bridge about, go easy on it
      const moving = tl.open0 !== null && state.time < tl.drive + 0.5 ? 1.8 : 1;
      const strength = MATERIALS[p.m].strength * strong * moving;
      let worst = 0, worstI = -1;
      p.joints.forEach((q, i) => {
        if (!q.j) return;
        const f = pull(q);
        if (f > worst) { worst = f; worstI = i; }
      });
      const ratio = worst / strength;
      p.load = p.load === undefined ? ratio : p.load * 0.7 + ratio * 0.3; // smooth out one-frame jolts
      p.stress = p.load;
      if (p.load > 1 && state.time > 0.05) breakPart(p, worstI);
    }

    checkBoats();

    // vehicles
    for (const c of cars) {
      const pos = c.chassis.getPosition();
      if (!c.done && pos.x > level.flag) {
        c.done = true;
        state.arrived++;
        events.push({ type: 'arrive', id: c.id });
      }
      if (c.done) {
        // stop gently on the far side
        c.joints.forEach(j => { j.enableMotor(true); j.setMotorSpeed(0); });
      }
      if (pos.y < level.water - 0.6 && !c.splashed) {
        c.splashed = true;
        events.push({ type: 'splash', x: pos.x, y: level.water });
      }
      const up = Math.cos(c.chassis.getAngle());
      c.flipT = up < 0 ? (c.flipT || 0) + STEP : 0;
    }
    if (boatHit) lose('boat');
    else if (state.arrived === cars.length) { state.status = 'won'; events.push({ type: 'win' }); }
    else if (cars.some(c => c.splashed)) lose('splash');
    else if (cars.some(c => c.flipT > 1.5)) lose('flip');
    else if (cars.some(c => c.chassis.getPosition().y < level.water - 6)) lose('fell');
    else if (state.time > tl.drive + 45 + (level.width || 40) * 0.4) lose('stuck');
  }

  function lose(reason) {
    state.status = 'lost';
    state.reason = reason;
    events.push({ type: 'lose', reason });
  }

  // keep simulating after the end so crashes look good, but stop judging
  function stepFree() {
    world.step(STEP, 20, 10);
    for (const p of parts) {
      if (p.broken) continue;
      let worst = 0, wi = -1;
      p.joints.forEach((q, i) => { if (q.j) { const f = pull(q); if (f > worst) { worst = f; wi = i; } } });
      p.load = p.load * 0.7 + worst / (MATERIALS[p.m].strength * strong) * 0.3;
      p.stress = p.load;
      if (p.load > 1) breakPart(p, wi);
    }
    for (const c of cars) {
      const pos = c.chassis.getPosition();
      if (pos.y < level.water - 0.6 && !c.splashed) { c.splashed = true; events.push({ type: 'splash', x: pos.x, y: level.water }); }
    }
  }

  return { world, state, step, stepFree, parts, nodes, cars, timeline: tl, locks, maxStress: () => Math.max(0, ...parts.map(p => p.broken ? 0 : p.stress)) };
}

function makeVehicle(world, spec, id, x, groundY) {
  const area = spec.w * spec.h;
  const rideH = spec.wheelR + 0.15 + spec.h / 2;
  const chassis = world.createBody({ type: 'dynamic', position: Vec2(x, groundY + rideH), angularDamping: 0.5 });
  chassis.createFixture(planck.Box(spec.w / 2, spec.h / 2), {
    density: spec.mass * 0.85 / area, friction: 0.5, filterCategoryBits: CAR, filterMaskBits: GROUND | ROAD,
  });
  // low weight so it does not tip over
  const md = { mass: 0, center: Vec2(), I: 0 };
  chassis.getMassData(md);
  md.center = Vec2(0, -spec.h * 0.35);
  chassis.setMassData(md);
  const wheelMass = spec.mass * 0.15 / spec.axles.length;
  const wheels = [], joints = [];
  for (const ax of spec.axles) {
    const w = world.createBody({ type: 'dynamic', position: Vec2(x + ax, groundY + spec.wheelR) });
    w.createFixture(planck.Circle(spec.wheelR), {
      density: wheelMass / (Math.PI * spec.wheelR * spec.wheelR), friction: 1.4, restitution: 0.05,
      filterCategoryBits: CAR, filterMaskBits: GROUND | ROAD,
    });
    const j = world.createJoint(planck.WheelJoint({
      motorSpeed: 0, maxMotorTorque: spec.mass * GRAVITY * spec.wheelR * 0.9 / spec.axles.length, enableMotor: false,
      frequencyHz: 5, dampingRatio: 0.8,
    }, chassis, w, w.getPosition(), Vec2(0, 1)));
    wheels.push(w); joints.push(j);
  }
  return { id, spec, chassis, wheels, joints, done: false };
}
