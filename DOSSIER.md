# Gravity Workshop — Dossier

An original 2D physics sandbox game. Pure static HTML/CSS/JavaScript,
zero network requests, runs offline in any desktop browser.

## What it is

You are handed an empty yard, a gap in the ground, a floating ring, and a
toolbar full of parts. Build towers, bridges, catapults and rocket cars out
of wood and steel — then watch gravity, strain and momentum decide whether
they stand, sag, snap or fly.

## How to play

- **Mouse:** click to place a part. Drag to draw planks, springs and ropes
  to an exact length and angle. Drag any placed part to move it.
  Right-click does nothing destructive; use the Eraser tool (key 8) to remove.
- **Keys:** `1` Ball · `2` Block · `3` Plank · `4` Spring · `5` Rope ·
  `6` Wheel · `7` Rocket · `8` Eraser · `V` Move · `P` Pause ·
  `G` Gravity on/off · `C` Clear · `H` Help.
- **One-click builds:** Tower, Bridge, Catapult and Rocket Car presets build
  a working structure instantly — then the physics owns it. The Tower is a
  three-row pyramid (six blocks); tall skinny towers slump and topple in
  this engine, which is half the fun. The Rocket Car mounts its rocket
  dead centre, so thrust runs through the centre of mass and it lifts
  straight instead of backflipping.
- **Challenges (stars):** Sky Tower — build above the gold line (110 px
  above the ground) and hold it 3 seconds. Gap Bridge — span the gap and
  roll a ball into the green zone. Ring Shot — launch a ball through the
  floating ring.

## Physics

Hand-written Verlet engine (`game/src/physics.js`, no library):

- **Particles + constraints.** Every part is a cluster of point masses held
  together by distance constraints. Blocks are four particles with edge and
  diagonal sticks; planks are two particles with one beam; ropes are chains.
- **Two constraint kinds.** Rigid sticks (wood) solve to their rest length
  and *snap* when strain passes a threshold — that is what makes towers
  collapse instead of wobbling forever. Springs solve softly (stiffness
  0.22) and stretch, storing and releasing energy for catapults.
- **Collisions.** Particles collide with static ground segments (with
  bounce and friction, including a bouncy trampoline pad), with each other
  as circles, and with the world walls. Beams and block edges are also
  solid: every stick is a capsule other particles bounce off, so balls
  roll along planks and rest on block faces instead of slipping between
  two corner points. Fast particles use swept (segment-vs-segment)
  collision so they cannot tunnel through thin beams, and the ground
  always pushes a particle back toward the side it came from. Impact
  speed drives dust bursts, thud sounds and stress flashes.
- **Welding.** Parts placed touching each other weld together with
  unbreakable sticks, so a tower or bridge behaves as one structure.
  Welds only join structural kinds (block, plank, spring, rope, rocket):
  balls and wheels never weld, so they keep rolling. The solver sweeps
  constraints forward on even passes and backward on odd ones, so no
  direction bias walks a tall build off its base; the ground banks grip
  hard for the same reason.
- **Forces.** Gravity is a single toggleable constant; rockets add a steady
  upward force to their own particles every step, so a rocket car genuinely
  lifts off once thrust beats weight.
- **Stress visualisation.** A beam's colour shifts pale yellow → orange →
  red as its strain grows, so the player can see which joint is about to
  fail before it does.

## Files

- `game/index.html` — page shell, toolbar, HUD, title screen.
- `game/src/config.js` — all tuning: world size, tools, part styles, goals.
- `game/src/physics.js` — Verlet engine: particles, constraints, collisions.
- `game/src/parts.js` — part factories (ball, block, plank, spring, rope,
  wheel, rocket) and removal.
- `game/src/tools.js` — toolbar behaviour: place, drag, erase, presets.
- `game/src/challenges.js` — the three goals, progress and stars.
- `game/src/render.js` — canvas art: sky, ground, goals, materials, stress,
  flames, dust, ghost preview.
- `game/src/audio.js` — synthesized WebAudio effects (no audio files).
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/main.js` — game state, input wiring, frame loop.
- `game/src/style.css` — page layout around the canvas.

## Screenshots

Taken with Playwright headless Chromium at 1280×720 from the game's own
`?shot=` scenes (`shoot.py`):

1. `1-start.jpg` — title screen over a busy demo yard.
2. `2-build.jpg` — mid-build: tower, bridge, balls rolling, plank ghost
   (fires at 0.7 s, before the tower's weld lattice has time to shear).
3. `3-collapse.jpg` — an over-strained tower mid-collapse, beams snapping.
4. `4-flight.jpg` — rocket car in flight over the gap, ball through the ring.
