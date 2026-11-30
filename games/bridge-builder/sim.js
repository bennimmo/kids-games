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
};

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
  const nodeAt = p => {
    const k = keyOf(p);
    if (nodes.has(k)) return nodes.get(k);
    let n;
    if (anchors.has(k)) n = { body: ground, x: p[0], y: p[1], fixed: true };
    else {
      const body = world.createBody({ type: 'dynamic', position: Vec2(p[0], p[1]) });
      body.createFixture(planck.Circle(0.12), { density: 300, filterCategoryBits: BEAM, filterMaskBits: 0 });
      n = { body, x: p[0], y: p[1], fixed: false };
    }
    nodes.set(k, n);
    return n;
  };

  // ---- beams ----
  const parts = beams.map(b => {
    const M = MATERIALS[b.m];
    const na = nodeAt(b.a), nb = nodeAt(b.b);
    const L = beamLen(b);
    const part = { m: b.m, src: b, stress: 0, broken: false, joints: [], body: null };
    if (M.rope) {
      part.na = na; part.nb = nb;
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
      const n = jj.end === 0 ? keyOf(p.src.a) : keyOf(p.src.b);
      const node = nodes.get(n);
      const pos = node.body.getWorldPoint ? (node.fixed ? Vec2(node.x, node.y) : node.body.getPosition()) : Vec2(node.x, node.y);
      events.push({ type: 'snap', x: pos.x, y: pos.y, m: p.m });
    }
  }

  function step() {
    if (state.status !== 'running') return;
    state.time += STEP;
    const driving = state.time > SETTLE;
    for (const c of cars) {
      if (c.done) continue;
      const go = driving;
      c.joints.forEach(j => { j.enableMotor(go); j.setMotorSpeed(go ? -c.speed / c.spec.wheelR : 0); });
    }
    world.step(STEP, 30, 20);

    // how hard is each beam being pulled?
    for (const p of parts) {
      if (p.broken) continue;
      const strength = MATERIALS[p.m].strength * strong;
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
    if (state.arrived === cars.length) { state.status = 'won'; events.push({ type: 'win' }); }
    else if (cars.some(c => c.splashed)) lose('splash');
    else if (cars.some(c => c.flipT > 1.5)) lose('flip');
    else if (cars.some(c => c.chassis.getPosition().y < level.water - 6)) lose('fell');
    else if (state.time > 45) lose('stuck');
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

  return { world, state, step, stepFree, parts, nodes, cars, maxStress: () => Math.max(0, ...parts.map(p => p.broken ? 0 : p.stress)) };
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
