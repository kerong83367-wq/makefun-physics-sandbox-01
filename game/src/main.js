// Gravity Workshop — main.js
// One job: own the game state and the frame loop. Wires the canvas, the
// toolbar and the keyboard to the world, runs the physics, updates the
// challenges, and hands the renderer something to draw every frame.

import { WORLD, TOOLS, PRESETS } from './config.js';
import { World } from './physics.js';
import { Toolbelt } from './tools.js';
import { ChallengeBook } from './challenges.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { removePart } from './parts.js';
import { setupShotScene, SHOT_MODES } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = new World(WORLD.width, WORLD.height);
    this.world.gravity = WORLD.gravity;
    this.parts = [];
    this.tools = new Toolbelt(this);
    this.challenges = new ChallengeBook(this);
    this.renderer = new Renderer(canvas);
    this.sounds = new SoundBank();
    this.score = 0;
    this.placedCount = 0;
    this.breakCount = 0;
    this.started = false;
    this.banner = null;
    this.mouse = { x: 0, y: 0, down: false };

    // Ground: two banks with a gap, a bouncy trampoline pad on the left.
    // The banks grip hard (low friction factor): a tall tower must not
    // be able to walk sideways off its own base.
    this.world.addSegment(0, WORLD.groundY, WORLD.gapLeft, WORLD.groundY, 0.35, 0.75);
    this.world.addSegment(WORLD.gapRight, WORLD.groundY, WORLD.width, WORLD.groundY, 0.35, 0.75);
    this.world.addSegment(60, WORLD.groundY, 220, WORLD.groundY, 0.85, 0.98); // trampoline
    this.buildHud();
    this.bindInput();
  }

  // ---- events from the toolbelt / challenges ----

  onPartPlaced(part, preset = false) {
    this.parts.push(part);
    this.placedCount += 1;
    if (!preset) {
      this.score += 1;
      this.sounds.place();
    }
    this.updateHud();
  }

  onPartRemoved(part) {
    this.parts = this.parts.filter((p) => p !== part);
    this.sounds.erase();
    this.updateHud();
  }

  onToolChange(id) {
    const tool = TOOLS.find((t) => t.id === id);
    const hint = document.getElementById('tool-hint');
    if (hint && tool) hint.textContent = `${tool.label} — ${tool.hint}`;
    document.querySelectorAll('.tool-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === id);
    });
  }

  onChallengeComplete(id, text) {
    this.score += 50;
    this.banner = { text: `★ ${text}`, at: performance.now() };
    this.sounds.star();
    this.updateHud();
  }

  // ---- HUD: toolbar, buttons, challenge list, stats ----

  buildHud() {
    const bar = document.getElementById('toolbar');
    for (const t of TOOLS) {
      const b = document.createElement('button');
      b.className = 'tool-btn';
      b.dataset.tool = t.id;
      b.innerHTML = `<span class="tool-key">${t.key.toUpperCase()}</span> ${t.label}`;
      b.title = t.hint;
      b.addEventListener('click', () => this.tools.select(t.id));
      bar.appendChild(b);
    }
    const presets = document.getElementById('presets');
    for (const p of PRESETS) {
      const b = document.createElement('button');
      b.className = 'preset-btn';
      b.textContent = p.label;
      b.addEventListener('click', () => this.tools.buildPreset(p.id));
      presets.appendChild(b);
    }
    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-gravity').addEventListener('click', () => this.toggleGravity());
    document.getElementById('btn-sound').addEventListener('click', () => this.toggleSound());
    document.getElementById('btn-clear').addEventListener('click', () => this.clearAll());
    document.getElementById('btn-help').addEventListener('click', () => this.showTitle(true));
    this.onToolChange('move');
    this.updateHud();
  }

  updateHud() {
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('stat-parts', `Parts: ${this.parts.length}`);
    set('stat-score', `Score: ${this.score}`);
    set('stat-stars', `★ ${this.challenges.starCount()}/3`);
    set('stat-breaks', `Snaps: ${this.breakCount}`);
    set('btn-pause', this.world.paused ? '▶ Resume' : '⏸ Pause');
    set('btn-gravity', this.world.gravityOn ? 'Gravity: ON' : 'Gravity: OFF');
    const list = document.getElementById('challenge-list');
    if (list) {
      // Rebuild the list only when its text actually changed: rebuilding
      // DOM nodes every frame flickers and wastes time.
      const key = this.challenges.lines(this.parts).map((l) => `${l.id}:${l.done}:${l.sub}`).join('|');
      if (key !== this._challengeKey) {
        this._challengeKey = key;
        list.innerHTML = '';
        for (const line of this.challenges.lines(this.parts)) {
          const div = document.createElement('div');
          div.className = `challenge${line.done ? ' done' : ''}`;
          div.innerHTML = `<b>${line.done ? '★' : '☆'} ${line.title}</b><span>${line.sub}</span>`;
          list.appendChild(div);
        }
      }
    }
  }

  togglePause() {
    this.world.paused = !this.world.paused;
    this.updateHud();
  }

  toggleGravity() {
    this.world.gravityOn = !this.world.gravityOn;
    this.updateHud();
  }

  toggleSound() {
    this.sounds.enabled = !this.sounds.enabled;
    document.getElementById('btn-sound').textContent = this.sounds.enabled ? 'Sound: ON' : 'Sound: OFF';
  }

  clearAll() {
    for (const p of [...this.parts]) removePart(this.world, p);
    this.parts = [];
    this.challenges.reset();
    this.breakCount = 0;
    this.updateHud();
  }

  showTitle(show) {
    document.getElementById('title-screen').classList.toggle('hidden', !show);
    if (show) this.world.paused = true;
    else this.world.paused = false;
    this.updateHud();
  }

  // ---- input ----

  bindInput() {
    const toWorld = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * WORLD.width,
        y: ((e.clientY - r.top) / r.height) * WORLD.height,
      };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      this.sounds.ensure();
      if (!this.started) return;
      const p = toWorld(e);
      this.mouse.down = true;
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.tools.press(p.x, p.y);
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = toWorld(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      if (this.mouse.down) this.tools.move(p.x, p.y);
    });
    const up = (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const p = toWorld(e);
      this.tools.release(p.x, p.y);
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const key = e.key.toLowerCase();
      const tool = TOOLS.find((t) => t.key === key);
      if (tool) { this.tools.select(tool.id); return; }
      if (key === 'p' || key === ' ') { e.preventDefault(); this.togglePause(); }
      else if (key === 'g') this.toggleGravity();
      else if (key === 'c') this.clearAll();
      else if (key === 'h') this.showTitle(true);
      else if (key === 'enter' && !this.started) this.startGame();
    });
    document.getElementById('btn-start').addEventListener('click', () => this.startGame());
  }

  startGame() {
    this.started = true;
    this.showTitle(false);
    this.sounds.ensure();
  }

  // ---- frame loop ----

  frame() {
    // Rockets push their own parts upward every step.
    for (const part of this.parts) {
      if (part.kind === 'rocket' && part.firing) {
        for (const p of part.particles) p.fy -= part.thrust;
      }
    }
    this.world.step();
    this.world.step();
    for (const ev of this.world.impactEvents) {
      this.renderer.burst(ev.x, ev.y, ev.strength);
      this.sounds.thud(ev.strength);
    }
    for (const c of this.world.brokenThisStep) {
      this.breakCount += 1;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      this.renderer.burst(mx, my, 0.9, '#e8a34a');
      this.sounds.snap();
    }
    this.challenges.update(this.parts);
    this.renderer.draw(this, performance.now() / 16);
    this.updateHud();
    requestAnimationFrame(() => this.frame());
  }

  run() {
    const params = new URLSearchParams(location.search);
    const shot = params.get('shot');
    if (shot && SHOT_MODES.includes(shot)) {
      // Screenshot mode: build a staged scene, skip the title screen.
      this.started = true;
      document.getElementById('title-screen').classList.add('hidden');
      setupShotScene(this, shot);
      window.__shotReady = false;
      // The build shot fires early: the tower's weld lattice slowly
      // shears, and at 1.2 s the top block has visibly rotated. At 0.7 s
      // the tower still reads as a neat stack and the bridge wheel is
      // already rolling across.
      const delay = shot === 'collapse' ? 1500 : shot === 'build' ? 700 : 1200;
      setTimeout(() => { window.__shotReady = true; }, delay);
    } else {
      // Normal play: a small starter scene waits behind the title screen.
      this.tools.buildPreset('tower');
      this.tools.buildPreset('bridge');
    }
    this.frame();
  }
}

const canvas = document.getElementById('game-canvas');
const game = new Game(canvas);
window.__game = game;
game.run();
