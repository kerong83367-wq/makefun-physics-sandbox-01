// Gravity Workshop — physics.js
// One job: the hand-written Verlet physics engine. Particles, distance
// constraints (rigid sticks and soft springs), static ground segments, and
// circle collisions. No library, no network, deterministic per fixed step.

export class Particle {
  constructor(x, y, radius, invMass) {
    this.id = Particle.nextId++;
    this.x = x;
    this.y = y;
    this.px = x; // previous position: velocity is (pos - prev)
    this.py = y;
    this.fx = 0; // accumulated force for this step (thrusters)
    this.fy = 0;
    this.radius = radius;
    this.invMass = invMass; // 0 = pinned / static
    this.part = null; // back-reference to the part that owns this particle
    this.grabbed = false;
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
  speed() { return Math.hypot(this.vx, this.vy); }
}

Particle.nextId = 1;

// A distance constraint between two particles.
// kind 'stick' is rigid wood (snaps when over-strained);
// kind 'spring' is soft and stretchy and never snaps.
// `edge` is the half-thickness of the beam the constraint draws: other
// particles collide with the segment as a capsule, so a plank is a floor
// a ball can roll on and a block's edge is a solid face, not just two points.
export class Constraint {
  constructor(a, b, kind, stiffness, breakStrain, edge = 0) {
    this.a = a;
    this.b = b;
    this.kind = kind;
    this.stiffness = stiffness;
    this.breakStrain = breakStrain; // 0 = unbreakable
    this.edge = edge;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y);
    this.strain = 0; // |current - rest| / rest, updated every solve
    this.broken = false;
  }
  current() { return Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y); }
  solve() {
    if (this.broken) return;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    this.strain = Math.abs(dist - this.rest) / this.rest;
    const diff = (dist - this.rest) / dist;
    const w = this.a.invMass + this.b.invMass;
    if (w === 0) return;
    const k = this.stiffness;
    const ox = dx * diff * k;
    const oy = dy * diff * k;
    this.a.x += ox * (this.a.invMass / w);
    this.a.y += oy * (this.a.invMass / w);
    this.b.x -= ox * (this.b.invMass / w);
    this.b.y -= oy * (this.b.invMass / w);
  }
}

export class World {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.particles = [];
    this.constraints = [];
    this.segments = []; // static ground: {ax, ay, bx, by, bounce, friction}
    this.gravity = 0.42;
    this.gravityOn = true;
    this.paused = false;
    this.time = 0;
    this.brokenThisStep = [];
    this.impactEvents = []; // {x, y, strength} for sound + dust
  }

  addSegment(ax, ay, bx, by, bounce = 0.35, friction = 0.92) {
    this.segments.push({ ax, ay, bx, by, bounce, friction });
  }

  addParticle(p) {
    this.particles.push(p);
    return p;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  removeParticles(list) {
    const set = new Set(list);
    this.particles = this.particles.filter((p) => !set.has(p));
    this.constraints = this.constraints.filter((c) => !set.has(c.a) && !set.has(c.b));
  }

  // One fixed step (called twice per 60 fps frame for stability).
  step() {
    if (this.paused) return;
    this.time += 1;
    this.brokenThisStep.length = 0;
    this.impactEvents.length = 0;
    const g = this.gravityOn ? this.gravity : 0;

    // Integrate: Verlet with drag and accumulated forces.
    for (const p of this.particles) {
      if (p.invMass === 0 || p.grabbed) {
        p.fx = 0; p.fy = 0;
        continue;
      }
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + p.fx * p.invMass;
      p.y += vy + (g + p.fy * p.invMass);
      p.fx = 0; p.fy = 0;
    }

    // Solve constraints several times, then check for breaks.
    // (The pass count lives in config: tall builds need many passes
    // for the ground's support to reach the top in one step.)
    // Alternate the sweep direction each pass: a fixed order biases
    // the whole lattice one way, and a tall tower walks off its base.
    for (let i = 0; i < 12; i++) {
      if (i % 2 === 0) {
        for (const c of this.constraints) c.solve();
      } else {
        for (let j = this.constraints.length - 1; j >= 0; j--) this.constraints[j].solve();
      }
    }
    for (const c of this.constraints) {
      if (!c.broken && c.breakStrain > 0 && c.strain > c.breakStrain) {
        c.broken = true;
        this.brokenThisStep.push(c);
      }
    }
    if (this.brokenThisStep.length) {
      this.constraints = this.constraints.filter((c) => !c.broken);
    }

    this.collideSegments();
    this.collideConstraintSegments();
    this.collideParticles();
    this.collideWalls();
  }

  // Beam and block edges are solid: a particle that is not part of the
  // constraint is pushed out of the capsule around the segment, so balls
  // roll on planks and rest on block faces instead of slipping between
  // two corner particles.
  collideConstraintSegments() {
    // A particle welded to either end of a segment rests on the joint
    // itself, not on the beam: colliding it with the segment would push
    // it off the joint every step while the weld pulls it back.
    const linked = new Set();
    for (const c of this.constraints) {
      const key = c.a.id < c.b.id ? `${c.a.id}|${c.b.id}` : `${c.b.id}|${c.a.id}`;
      linked.add(key);
    }
    const isLinked = (p, q) => {
      const key = p.id < q.id ? `${p.id}|${q.id}` : `${q.id}|${p.id}`;
      return linked.has(key);
    };
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      for (const c of this.constraints) {
        if (c.broken || c.edge <= 0) continue;
        if (p === c.a || p === c.b) continue;
        if (isLinked(p, c.a) || isLinked(p, c.b)) continue;
        if (p.part !== null && c.a.part !== null && p.part === c.a.part) continue;
        const abx = c.b.x - c.a.x;
        const aby = c.b.y - c.a.y;
        const len2 = abx * abx + aby * aby || 1;
        let t = ((p.x - c.a.x) * abx + (p.y - c.a.y) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = c.a.x + abx * t;
        const cy = c.a.y + aby * t;
        let dx = p.x - cx;
        let dy = p.y - cy;
        let dist = Math.hypot(dx, dy);
        const minDist = p.radius + c.edge;
        if (dist >= minDist) continue;
        if (dist < 0.0001) { dx = 0; dy = -1; dist = 1; }
        let nx = dx / dist;
        let ny = dy / dist;
        // Same rule as the ground: push to the side the particle came
        // from, never through the beam to the far side.
        const apx = p.px - cx;
        const apy = p.py - cy;
        if (apx * nx + apy * ny < 0) { nx = -nx; ny = -ny; }
        p.x = cx + nx * minDist;
        p.y = cy + ny * minDist;
        const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
        if (vn < 0) {
          const tx = -ny;
          const ty = nx;
          const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
          const nvx = nx * (-vn * 0.3) + tx * vt * 0.95;
          const nvy = ny * (-vn * 0.3) + ty * vt * 0.95;
          p.px = p.x - nvx;
          p.py = p.y - nvy;
          if (-vn > 6) this.impactEvents.push({ x: p.x, y: p.y, strength: Math.min(1, -vn / 14) });
        }
      }
    }
  }

  collideSegments() {
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      for (const s of this.segments) {
        if (this.resolveSegmentHit(p, s)) continue;
        // Swept check: a fast particle can jump clean over the segment
        // in one step (its whole move is longer than its radius), so
        // test the movement segment too and snap it back to the side
        // it came from.
        const hit = closestBetweenSegments(p.px, p.py, p.x, p.y, s.ax, s.ay, s.bx, s.by);
        const ddx = hit.x1 - hit.x2;
        const ddy = hit.y1 - hit.y2;
        const dd = Math.hypot(ddx, ddy);
        if (dd >= p.radius) continue;
        let nx = dd < 0.0001 ? 0 : ddx / dd;
        let ny = dd < 0.0001 ? -1 : ddy / dd;
        // Closest point on the static segment to the current position.
        const abx = s.bx - s.ax;
        const aby = s.by - s.ay;
        const len2 = abx * abx + aby * aby || 1;
        let t = ((p.x - s.ax) * abx + (p.y - s.ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.ax + abx * t;
        const cy = s.ay + aby * t;
        // Always snap back to the side the particle came from (the
        // approach normal): after tunnelling, the current position is on
        // the wrong side, so its own direction would push it deeper.
        p.x = cx + nx * p.radius;
        p.y = cy + ny * p.radius;
        this.reflectOffSegment(p, s, nx, ny);
      }
    }
  }

  // Point check for the current position; returns true when it resolved a hit.
  resolveSegmentHit(p, s) {
    const abx = s.bx - s.ax;
    const aby = s.by - s.ay;
    const len2 = abx * abx + aby * aby || 1;
    let t = ((p.x - s.ax) * abx + (p.y - s.ay) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.ax + abx * t;
    const cy = s.ay + aby * t;
    let dx = p.x - cx;
    let dy = p.y - cy;
    let dist = Math.hypot(dx, dy);
    if (dist >= p.radius) return false;
    if (dist < 0.0001) { dx = 0; dy = -1; dist = 1; }
    let nx = dx / dist;
    let ny = dy / dist;
    // The push must go to the side the particle came from: a particle the
    // solver just dragged a hair past the line would otherwise be pushed
    // out the far side, landing exactly one radius past it — a dead zone
    // the next step never catches, so it free-falls through the floor.
    const apx = p.px - cx;
    const apy = p.py - cy;
    if (apx * nx + apy * ny < 0) { nx = -nx; ny = -ny; }
    p.x = cx + nx * p.radius;
    p.y = cy + ny * p.radius;
    this.reflectOffSegment(p, s, nx, ny);
    return true;
  }

  // Bounce: reflect the normal part of the velocity, damp the tangent.
  reflectOffSegment(p, s, nx, ny) {
    const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
    if (vn < 0) {
      const rest = s.bounce;
      const tx = -ny;
      const ty = nx;
      const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
      const nvx = nx * (-vn * rest) + tx * vt * s.friction;
      const nvy = ny * (-vn * rest) + ty * vt * s.friction;
      p.px = p.x - nvx;
      p.py = p.y - nvy;
      if (-vn > 6) this.impactEvents.push({ x: p.x, y: p.y, strength: Math.min(1, -vn / 14) });
    }
  }

  collideParticles() {
    const ps = this.particles;
    // Particles joined by a constraint (same part, or welded together)
    // must not collide with each other: their rest gap is smaller than
    // their radii, so collision would fight the constraint and inject
    // energy until the whole build explodes.
    const linked = new Set();
    for (const c of this.constraints) {
      const key = c.a.id < c.b.id ? `${c.a.id}|${c.b.id}` : `${c.b.id}|${c.a.id}`;
      linked.add(key);
    }
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (a.part !== null && a.part === b.part) continue;
        const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
        if (linked.has(key)) continue;
        const minDist = a.radius + b.radius;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const pushA = overlap * (a.invMass / w);
        const pushB = overlap * (b.invMass / w);
        a.x -= nx * pushA;
        a.y -= ny * pushA;
        b.x += nx * pushB;
        b.y += ny * pushB;
        if (overlap > 3) {
          this.impactEvents.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, overlap / 10) });
        }
      }
    }
  }

  collideWalls() {
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      if (p.x < p.radius) { p.x = p.radius; p.px = p.x + (p.x - p.px) * 0.3; }
      if (p.x > this.width - p.radius) { p.x = this.width - p.radius; p.px = p.x + (p.x - p.px) * 0.3; }
      if (p.y > this.height - p.radius) { p.y = this.height - p.radius; p.py = p.y - (p.y - p.py) * 0.3; }
    }
  }

  // Nearest particle within `radius` of (x, y), or null.
  pickParticle(x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const p of this.particles) {
      const d = Math.hypot(p.x - x, p.y - y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }
}

// Closest points between segment (ax,ay)->(bx,by) and segment
// (cx,cy)->(dx,dy): {x1,y1} on the first, {x2,y2} on the second.
function closestBetweenSegments(ax, ay, bx, by, cx, cy, dx, dy) {
  const d1x = bx - ax;
  const d1y = by - ay;
  const d2x = dx - cx;
  const d2y = dy - cy;
  const rx = ax - cx;
  const ry = ay - cy;
  const a = d1x * d1x + d1y * d1y;
  const e = d2x * d2x + d2y * d2y;
  const f = d2x * rx + d2y * ry;
  let s = 0;
  let t = 0;
  if (a <= 1e-9 && e <= 1e-9) {
    s = 0; t = 0;
  } else if (a <= 1e-9) {
    s = 0; t = Math.max(0, Math.min(1, f / e));
  } else {
    const c = d1x * rx + d1y * ry;
    if (e <= 1e-9) {
      t = 0; s = Math.max(0, Math.min(1, -c / a));
    } else {
      const b = d1x * d2x + d1y * d2y;
      const denom = a * e - b * b;
      s = denom > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / denom)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
      else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); }
    }
  }
  return { x1: ax + d1x * s, y1: ay + d1y * s, x2: cx + d2x * t, y2: cy + d2y * t };
}
