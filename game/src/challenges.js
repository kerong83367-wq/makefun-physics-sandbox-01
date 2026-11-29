// Gravity Workshop — challenges.js
// One job: the goals beyond free play. Three challenges with live progress
// and stars, plus the running score the HUD shows.

import { CHALLENGES } from './config.js';
import { partCenter, partTop } from './parts.js';

export class ChallengeBook {
  constructor(game) {
    this.game = game;
    this.done = { tower: false, bridge: false, ring: false };
    this.towerHoldFrames = 0;
    this.ringArmed = true; // a ball must enter the ring from the left
    this.events = []; // {text, at} recent celebrations for the HUD
  }

  reset() {
    this.done = { tower: false, bridge: false, ring: false };
    this.towerHoldFrames = 0;
    this.events.length = 0;
  }

  starCount() {
    return Object.values(this.done).filter(Boolean).length;
  }

  // Called every frame with the live parts list.
  update(parts) {
    // No stars before the player starts: the starter scene behind the
    // title screen must not complete a challenge on its own.
    if (!this.game.started) return;
    const { world } = this.game;
    // --- Sky Tower: any part's top above the star line, held 3 seconds.
    if (!this.done.tower) {
      let top = Infinity;
      for (const p of parts) top = Math.min(top, partTop(p));
      if (top < CHALLENGES[0].targetY) {
        this.towerHoldFrames += 1;
        if (this.towerHoldFrames > 180) this.complete('tower', 'Sky Tower reached the stars!');
      } else {
        this.towerHoldFrames = 0;
      }
    }

    // --- Gap Bridge: a ball rolling across the gap into the green zone.
    if (!this.done.bridge) {
      for (const p of parts) {
        if (p.kind !== 'ball' && p.kind !== 'wheel') continue;
        const c = partCenter(p);
        if (c.x > CHALLENGES[1].zone.x0 && c.y > CHALLENGES[1].zone.y0 && c.y < 640) {
          this.complete('bridge', 'Ball crossed the gap — bridge holds!');
          break;
        }
      }
    }

    // --- Ring Shot: a ball passing through the ring, left to right.
    if (!this.done.ring) {
      const ring = CHALLENGES[2].ring;
      for (const p of parts) {
        if (p.kind !== 'ball' && p.kind !== 'wheel') continue;
        const c = partCenter(p);
        const d = Math.hypot(c.x - ring.x, c.y - ring.y);
        const movingRight = p.particles[0].vx > 1.5;
        if (d < ring.r - 6 && movingRight) {
          this.complete('ring', 'Ring shot! Right through the middle!');
          break;
        }
      }
    }
    void world;
  }

  complete(id, text) {
    if (this.done[id]) return;
    this.done[id] = true;
    this.events.push({ text, at: performance.now() });
    this.game.onChallengeComplete(id, text);
  }

  // HUD text lines: title, progress, done or not.
  lines(parts) {
    let top = Infinity;
    for (const p of parts) top = Math.min(top, partTop(p));
    const towerPct = this.done.tower
      ? 'done'
      : top === Infinity
        ? 'build something tall'
        : `top at ${Math.round(640 - top)}px of ${640 - CHALLENGES[0].targetY}px`;
    return [
      { id: 'tower', title: 'Sky Tower', sub: towerPct, done: this.done.tower },
      { id: 'bridge', title: 'Gap Bridge', sub: this.done.bridge ? 'done' : 'roll a ball across the gap', done: this.done.bridge },
      { id: 'ring', title: 'Ring Shot', sub: this.done.ring ? 'done' : 'launch a ball through the ring', done: this.done.ring },
    ];
  }
}
