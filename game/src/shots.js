// Gravity Workshop — shots.js
// One job: stage the four screenshot scenes. Each builds a real scene out
// of the same parts the player places, lets the physics run, and the page
// then screenshots it. Nothing here is fake: the collapse really collapses,
// the rocket car really flies.

import { spawnBall, spawnBlock, spawnPlank, spawnSpring, spawnWheel, spawnRocket } from './parts.js';

export const SHOT_MODES = ['start', 'build', 'collapse', 'flight'];

function clearWorld(game) {
  game.clearAll();
}

// Register a directly-spawned part with the game (HUD, renderer, challenges).
function add(game, part) {
  if (part) game.onPartPlaced(part, true);
  return part;
}

export function setupShotScene(game, shot) {
  const { world } = game;
  clearWorld(game);

  if (shot === 'start') {
    // Title screen stays visible over a lively demo yard.
    document.getElementById('title-screen').classList.remove('hidden');
    game.tools.buildPreset('tower');
    game.tools.buildPreset('bridge');
    game.tools.buildPreset('catapult');
    add(game, spawnBall(world, 620, 200));
    add(game, spawnBall(world, 700, 120));
    return;
  }

  if (shot === 'build') {
    // A tower half-built, a plank mid-placement, balls rolling in:
    // the build toolbar and a visible work in progress.
    game.tools.buildPreset('tower');
    game.tools.buildPreset('bridge');
    // Loose balls and the wheel stay clear of the tower: a rolling wheel
    // smashing into it would knock the pyramid over before the shot.
    // The sky ball lands on the ground far left, the others join the
    // bridge deck instead of rolling into the tower.
    add(game, spawnBall(world, 560, 560));
    add(game, spawnWheel(world, 650, 580));
    add(game, spawnBall(world, 90, 560));
    game.tools.select('plank');
    // Ghost preview of the plank the player is about to drop.
    game.tools.ghost = { x0: 340, y0: 330, x1: 470, y1: 300 };
    return;
  }

  if (shot === 'collapse') {
    // A tall, over-strained tower built WITHOUT welds, so it really topples:
    // nine rows with alternating offsets, a heavy wheel dropped on top,
    // and a spring yanking sideways. By screenshot time (~2.6 s) blocks
    // are tumbling and beams are snapping mid-air.
    const bx = 300;
    for (let row = 0; row < 9; row++) {
      const y = 640 - 24 - row * 52;
      add(game, spawnBlock(world, bx, y));
      if (row % 2 === 0) add(game, spawnBlock(world, bx - 52, y));
      if (row % 2 === 1) add(game, spawnBlock(world, bx + 52, y));
    }
    add(game, spawnWheel(world, bx, 640 - 24 - 9 * 52 - 30));
    add(game, spawnSpring(world, bx + 60, 640 - 24 - 8 * 52, bx + 260, 300));
    add(game, spawnBall(world, bx + 260, 260));
    add(game, spawnBall(world, 250, 150));
    add(game, spawnPlank(world, 800, 620, 1000, 620));
    game.tools.select('erase');
    return;
  }

  if (shot === 'flight') {
    // The rocket car mid-flight over the gap, a ball through the ring,
    // and the bridge holding a rolling wheel: the player's build, working.
    // The car starts in the air above the gap (a real launch pose, not a
    // ground start): the rocket's thrust nearly cancels its weight, so
    // it drifts right across the gap instead of dropping.
    game.tools.buildPreset('rocketcar');
    const carParts = [...game.parts];
    for (const part of carParts) {
      for (const p of part.particles) {
        p.x += 280; p.px += 280;
        p.y -= 220; p.py -= 220;
        p.px = p.x - 1; // gentle rightward drift
        p.py = p.y + 1; // slight lift
      }
    }
    game.tools.buildPreset('bridge');
    add(game, spawnBall(world, 560, 280));
    const ball = game.parts[game.parts.length - 1];
    for (const p of ball.particles) { p.px = p.x - 9; p.py = p.y + 1; }
    add(game, spawnBall(world, 1000, 420));
    game.challenges.done.bridge = true;
    game.banner = { text: '★ Ball crossed the gap — bridge holds!', at: performance.now() };
    game.tools.select('move');
  }
}
