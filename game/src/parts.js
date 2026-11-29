// Gravity Workshop — parts.js
// One job: build the parts a player can place. A part is a small group of
// particles held together by constraints, plus the facts the renderer and
// the challenges need (kind, size, thruster, home position).

import { Particle, Constraint } from './physics.js';
import { PART_STYLE } from './config.js';

let nextId = 1;

function makePart(world, kind, particles, constraints, extra = {}) {
  const part = {
    id: nextId++,
    kind,
    particles,
    constraints,
    alive: true,
    bornAt: world.time,
    ...extra,
  };
  for (const p of particles) p.part = part;
  return part;
}

function addBall(world, x, y, style) {
  const p = new Particle(x, y, style.radius, 1 / style.mass);
  world.addParticle(p);
  return makePart(world, 'ball', [p], [], { radius: style.radius, bounce: style.bounce });
}

export function spawnBall(world, x, y) {
  return addBall(world, x, y, PART_STYLE.ball);
}

export function spawnWheel(world, x, y) {
  const s = PART_STYLE.wheel;
  const p = new Particle(x, y, s.radius, 1 / s.mass);
  world.addParticle(p);
  const part = makePart(world, 'wheel', [p], [], { radius: s.radius, bounce: s.bounce });
  part.spin = 0;
  return part;
}

export function spawnBlock(world, x, y) {
  const s = PART_STYLE.block;
  const h = s.size / 2;
  const m = 1 / s.mass;
  const r = 3;
  const pts = [
    new Particle(x - h, y - h, r, m),
    new Particle(x + h, y - h, r, m),
    new Particle(x + h, y + h, r, m),
    new Particle(x - h, y + h, r, m),
  ];
  for (const p of pts) world.addParticle(p);
  const cs = [];
  const stick = (a, b) => {
    const c = new Constraint(pts[a], pts[b], 'stick', 1.0, 0.28, 2);
    world.addConstraint(c);
    cs.push(c);
  };
  stick(0, 1); stick(1, 2); stick(2, 3); stick(3, 0);
  stick(0, 2); stick(1, 3); // diagonals keep the square rigid
  return makePart(world, 'block', pts, cs, { size: s.size, bounce: s.bounce });
}

export function spawnPlank(world, x0, y0, x1, y1) {
  const s = PART_STYLE.plank;
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 36) return null;
  const m = 1 / s.mass;
  const a = new Particle(x0, y0, 4, m);
  const b = new Particle(x1, y1, 4, m);
  world.addParticle(a);
  world.addParticle(b);
  const c = new Constraint(a, b, 'stick', 0.95, 0.22, 6);
  world.addConstraint(c);
  return makePart(world, 'plank', [a, b], [c], { length: len, bounce: s.bounce });
}

export function spawnSpring(world, x0, y0, x1, y1) {
  const s = PART_STYLE.spring;
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 30) return null;
  const m = 1 / s.mass;
  const a = new Particle(x0, y0, 4, m);
  const b = new Particle(x1, y1, 4, m);
  world.addParticle(a);
  world.addParticle(b);
  const c = new Constraint(a, b, 'spring', 0.22, 0, 3); // soft, unbreakable
  world.addConstraint(c);
  return makePart(world, 'spring', [a, b], [c], { length: len });
}

export function spawnRope(world, x0, y0, x1, y1) {
  const s = PART_STYLE.rope;
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(3, Math.min(9, Math.round(len / 26)));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new Particle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 3, i === 0 ? 0 : 1 / s.mass);
    world.addParticle(p);
    pts.push(p);
  }
  const cs = [];
  for (let i = 0; i < n; i++) {
    const c = new Constraint(pts[i], pts[i + 1], 'stick', 0.9, 0.45, 2);
    world.addConstraint(c);
    cs.push(c);
  }
  return makePart(world, 'rope', pts, cs, { anchor: { x: x0, y: y0 } });
}

export function spawnRocket(world, x, y) {
  const s = PART_STYLE.rocket;
  const h = s.size / 2;
  const m = 1 / s.mass;
  const r = 3;
  const pts = [
    new Particle(x - h, y - h, r, m),
    new Particle(x + h, y - h, r, m),
    new Particle(x + h, y + h, r, m),
    new Particle(x - h, y + h, r, m),
  ];
  for (const p of pts) world.addParticle(p);
  const cs = [];
  const stick = (a, b) => {
    const c = new Constraint(pts[a], pts[b], 'stick', 1.0, 0.3, 2);
    world.addConstraint(c);
    cs.push(c);
  };
  stick(0, 1); stick(1, 2); stick(2, 3); stick(3, 0); stick(0, 2); stick(1, 3);
  const part = makePart(world, 'rocket', pts, cs, { size: s.size, thrust: s.thrust });
  part.firing = true;
  return part;
}

// Remove a part and everything that holds it together.
export function removePart(world, part) {
  if (!part.alive) return;
  part.alive = false;
  world.removeParticles(part.particles);
}

// Parts that touch, stick: when a structural part is placed, weld its
// particles to nearby particles of other structural parts with breakable
// sticks. This is what makes building work at all — without it a tower is
// just a pile and a car is loose wheels. Balls and wheels never weld, so
// they keep rolling; presets may force-weld extra kinds (a wheel axle).
const WELDABLE_KINDS = new Set(['block', 'plank', 'spring', 'rope', 'rocket']);

export function weldPart(world, parts, part, radius = 26, extraKinds = null) {
  const allowed = extraKinds ? new Set([...WELDABLE_KINDS, ...extraKinds]) : WELDABLE_KINDS;
  if (!allowed.has(part.kind)) return;
  for (const p of part.particles) {
    for (const other of parts) {
      if (other === part || !other.alive || !allowed.has(other.kind)) continue;
      for (const q of other.particles) {
        if (Math.hypot(p.x - q.x, p.y - q.y) > radius) continue;
        if (part.constraints.some((c) => (c.a === p && c.b === q) || (c.a === q && c.b === p))) continue;
        // Glue never snaps: the weld's rest length is the near-zero gap
        // between two touching particles, so any relative strain would
        // read as huge. Breakage still happens inside parts, where the
        // sticks have real rest lengths (blocks shear, planks snap).
        const c = new Constraint(p, q, 'stick', 0.9, 0);
        world.addConstraint(c);
        part.constraints.push(c);
        other.constraints.push(c);
      }
    }
  }
}

// The centre of a part, for scoring, labels and the ring check.
export function partCenter(part) {
  let x = 0;
  let y = 0;
  for (const p of part.particles) { x += p.x; y += p.y; }
  return { x: x / part.particles.length, y: y / part.particles.length };
}

// Highest point of any particle in a part (top edge, for the tower goal).
export function partTop(part) {
  let top = Infinity;
  for (const p of part.particles) top = Math.min(top, p.y - p.radius);
  return top;
}
