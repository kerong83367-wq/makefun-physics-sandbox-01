// Gravity Workshop — tools.js
// One job: the build toolbar's behaviour. Placing parts, dragging them,
// erasing them, and the four one-click preset builds (tower, bridge,
// catapult, rocket car).

import { spawnBall, spawnBlock, spawnPlank, spawnSpring, spawnRope, spawnWheel, spawnRocket, removePart, weldPart } from './parts.js';
import { Constraint } from './physics.js';

export class Toolbelt {
  constructor(game) {
    this.game = game;
    this.tool = 'move';
    this.dragStart = null; // {x, y} where a drag-press began
    this.grabbed = null; // particle being dragged by the move tool
    this.ghost = null; // {x0, y0, x1, y1} preview line for plank/spring/rope
  }

  select(id) {
    this.tool = id;
    this.ghost = null;
    this.game.onToolChange(id);
  }

  // Mouse press on the canvas (world coordinates).
  press(x, y) {
    const { world } = this.game;
    if (this.tool === 'move') {
      const p = world.pickParticle(x, y, 34);
      if (p) {
        p.grabbed = true;
        this.grabbed = p;
      }
      return;
    }
    if (this.tool === 'erase') {
      const p = world.pickParticle(x, y, 34);
      if (p && p.part) {
        removePart(world, p.part);
        this.game.onPartRemoved(p.part);
      }
      return;
    }
    if (this.tool === 'plank' || this.tool === 'spring' || this.tool === 'rope') {
      this.dragStart = { x, y };
      this.ghost = { x0: x, y0: y, x1: x, y1: y };
      return;
    }
    // Single-click parts.
    let part = null;
    if (this.tool === 'ball') part = spawnBall(world, x, y);
    else if (this.tool === 'block') part = spawnBlock(world, x, y);
    else if (this.tool === 'wheel') part = spawnWheel(world, x, y);
    else if (this.tool === 'rocket') part = spawnRocket(world, x, y);
    if (part) {
      this.game.onPartPlaced(part);
      weldPart(world, this.game.parts, part);
    }
  }

  move(x, y) {
    if (this.grabbed) {
      this.grabbed.x = x;
      this.grabbed.y = y;
      this.grabbed.px = x;
      this.grabbed.py = y;
      return;
    }
    if (this.ghost && this.dragStart) {
      this.ghost.x1 = x;
      this.ghost.y1 = y;
    }
  }

  release(x, y) {
    if (this.grabbed) {
      const part = this.grabbed.part;
      this.grabbed.grabbed = false;
      this.grabbed = null;
      // Dragging a structural part onto another one welds them together,
      // so the player can assemble builds by hand, not just by clicking.
      if (part) weldPart(this.game.world, this.game.parts, part);
      return;
    }
    if (!this.dragStart) return;
    const { world } = this.game;
    const { x: x0, y: y0 } = this.dragStart;
    let part = null;
    if (this.tool === 'plank') part = spawnPlank(world, x0, y0, x, y);
    else if (this.tool === 'spring') part = spawnSpring(world, x0, y0, x, y);
    else if (this.tool === 'rope') part = spawnRope(world, x0, y0, x, y);
    if (part) {
      this.game.onPartPlaced(part);
      weldPart(world, this.game.parts, part);
    }
    this.dragStart = null;
    this.ghost = null;
  }

  // One-click preset builds. Each is a real structure the physics then owns:
  // the tower can topple, the bridge can sag, the car can drive and fly.
  buildPreset(id) {
    const { world } = this.game;
    const placed = [];
    const put = (p) => {
      if (p) {
        placed.push(p);
        this.game.onPartPlaced(p, true);
        weldPart(world, this.game.parts, p);
      }
      return p;
    };
    if (id === 'tower') {
      // A three-row pyramid: three blocks wide at the base, narrowing
      // to one at the top. It stands solidly (tall skinny towers slump
      // and topple in this engine — which is half the fun, and why the
      // collapse scene exists). The player can still build higher.
      const bx = 300;
      const rows = [
        [bx - 52, bx, bx + 52],
        [bx - 26, bx + 26],
        [bx],
      ];
      rows.forEach((xs, row) => {
        const y = 640 - 24 - row * 52;
        for (const x of xs) put(spawnBlock(world, x, y));
      });
      // No ball on top: a dropped ball knocks the single top block over.
    } else if (id === 'bridge') {
      // A truss across the gap: two deck planks and two diagonals, welded
      // into one frame, its outer ends pinned to the banks so it holds
      // weight instead of sliding into the gap.
      put(spawnBlock(world, 480, 616));
      put(spawnBlock(world, 800, 616));
      const d1 = put(spawnPlank(world, 500, 622, 640, 622));
      const d2 = put(spawnPlank(world, 640, 622, 780, 622));
      put(spawnPlank(world, 500, 622, 640, 600));
      put(spawnPlank(world, 640, 600, 780, 622));
      if (d1) d1.particles[0].invMass = 0; // pinned to the left bank
      if (d2) d2.particles[1].invMass = 0; // pinned to the right bank
      put(spawnBall(world, 430, 580));
      put(spawnWheel(world, 380, 590));
    } else if (id === 'catapult') {
      // A spring arm on a block base, with a ball ready to launch at the ring.
      put(spawnBlock(world, 180, 616));
      put(spawnBlock(world, 226, 616));
      put(spawnBlock(world, 203, 572));
      put(spawnSpring(world, 203, 560, 300, 470));
      put(spawnBall(world, 300, 450));
      put(spawnPlank(world, 150, 560, 310, 520));
    } else if (id === 'rocketcar') {
      // Two wheels, a plank chassis, a rocket mounted dead centre on top
      // with a block payload above it. The thrust runs through the car's
      // centre of mass, so it lifts straight instead of backflipping
      // (a rear-mounted rocket used to flip it). The top beam is short
      // (200–260) so the rocket's two lower corners weld to its ends;
      // the payload welds to the rocket's top corners. Axles are
      // unbreakable: a toy car's wheels should not pop off in a crash.
      const y = 616;
      const w1 = put(spawnWheel(world, 180, y));
      const w2 = put(spawnWheel(world, 280, y));
      const chassis = [
        put(spawnPlank(world, 170, y - 24, 290, y - 24)),
        put(spawnPlank(world, 180, y - 24, 180, y - 58)),
        put(spawnPlank(world, 280, y - 24, 280, y - 58)),
        put(spawnPlank(world, 200, y - 58, 260, y - 58)),
      ];
      put(spawnRocket(world, 230, y - 78));
      put(spawnBlock(world, 230, y - 118));
      const axle = (wheel) => {
        if (!wheel) return;
        const wp = wheel.particles[0];
        let best = null;
        let bestD = 60;
        for (const plank of chassis) {
          if (!plank) continue;
          for (const p of plank.particles) {
            const d = Math.hypot(p.x - wp.x, p.y - wp.y);
            if (d < bestD) { bestD = d; best = p; }
          }
        }
        if (best) {
          const c = new Constraint(wp, best, 'stick', 1.0, 0);
          world.addConstraint(c);
          wheel.constraints.push(c);
        }
      };
      axle(w1);
      axle(w2);
    }
    return placed;
  }
}
