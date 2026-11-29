// Gravity Workshop — render.js
// One job: draw everything on the canvas — sky, ground, goals, every part
// with a material look, stress colours on strained beams, rocket flames,
// impact dust and the placement ghost. No images: all art is drawn.

import { WORLD, CHALLENGES, PART_STYLE } from './config.js';
import { partCenter } from './parts.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dust = []; // {x, y, vx, vy, life, size, color}
    this.trails = new Map(); // part id -> recent centres, for fast balls
    this.clouds = [
      { x: 120, y: 90, s: 1.0, v: 0.12 },
      { x: 520, y: 60, s: 1.4, v: 0.08 },
      { x: 900, y: 110, s: 0.9, v: 0.15 },
      { x: 1150, y: 70, s: 1.2, v: 0.1 },
    ];
  }

  burst(x, y, strength, color = '#cbb98f') {
    for (let i = 0; i < Math.round(4 + strength * 14); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.5 + Math.random() * (1 + strength * 3);
      this.dust.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 0.6,
        life: 1,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  draw(game, time) {
    const ctx = this.ctx;
    const W = WORLD.width;
    const H = WORLD.height;
    this.drawSky(ctx, W, H, time);
    this.drawGoals(ctx, game);
    this.drawGround(ctx);
    for (const part of game.parts) {
      if (!part.alive) continue;
      this.drawPart(ctx, part, time);
    }
    this.drawDust(ctx);
    this.drawGhost(ctx, game);
    this.drawBanner(ctx, game);
  }

  drawSky(ctx, W, H, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#7ec3ee');
    sky.addColorStop(0.55, '#bfe3f7');
    sky.addColorStop(1, '#ffe9b8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 96, 62, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const c of this.clouds) {
      const x = ((c.x + time * c.v) % 1400) - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * c.s, c.y + 7, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant hills.
    ctx.fillStyle = '#8fc97e';
    ctx.beginPath();
    ctx.moveTo(0, 640);
    ctx.quadraticCurveTo(220, 560, 460, 640);
    ctx.quadraticCurveTo(700, 590, 940, 640);
    ctx.quadraticCurveTo(1120, 600, 1280, 640);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
  }

  drawGoals(ctx, game) {
    // Star line for the tower challenge.
    const ty = CHALLENGES[0].targetY;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(255, 190, 40, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(WORLD.width, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffbe28';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('★ SKY TOWER LINE — build above this', 16, ty - 8);
    ctx.restore();

    // Floating ring.
    const ring = CHALLENGES[2].ring;
    ctx.save();
    ctx.lineWidth = 7;
    ctx.strokeStyle = game.challenges.done.ring ? '#37c978' : '#ff5d8f';
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = game.challenges.done.ring ? '#37c978' : '#ff5d8f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.challenges.done.ring ? 'RING ✓' : 'RING', ring.x, ring.y - ring.r - 8);
    ctx.restore();

    // Green landing zone on the far bank.
    ctx.save();
    ctx.fillStyle = 'rgba(55, 201, 120, 0.25)';
    ctx.fillRect(CHALLENGES[1].zone.x0, 560, 220, 80);
    ctx.strokeStyle = '#37c978';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(CHALLENGES[1].zone.x0, 560, 220, 80);
    ctx.setLineDash([]);
    ctx.fillStyle = '#1d7a44';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAND HERE', CHALLENGES[1].zone.x0 + 110, 585);
    ctx.restore();
  }

  drawGround(ctx) {
    // Two banks with a gap between them, plus a grassy top edge.
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(0, WORLD.groundY, WORLD.gapLeft, 80);
    ctx.fillRect(WORLD.gapRight, WORLD.groundY, WORLD.width - WORLD.gapRight, 80);
    ctx.fillStyle = '#58a34c';
    ctx.fillRect(0, WORLD.groundY, WORLD.gapLeft, 12);
    ctx.fillRect(WORLD.gapRight, WORLD.groundY, WORLD.width - WORLD.gapRight, 12);
    ctx.fillStyle = '#4c8a41';
    for (let x = 8; x < WORLD.width; x += 26) {
      if (x > WORLD.gapLeft - 10 && x < WORLD.gapRight) continue;
      ctx.fillRect(x, WORLD.groundY - 4, 3, 6);
    }
    // Gap warning.
    ctx.fillStyle = '#8a5a20';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— THE GAP —', (WORLD.gapLeft + WORLD.gapRight) / 2, WORLD.groundY + 44);
    ctx.textAlign = 'left';
  }

  // Stress colour: a beam goes pale yellow, then orange, then red as it strains.
  stressColor(strain) {
    if (strain < 0.06) return null;
    if (strain < 0.14) return '#f2c14e';
    if (strain < 0.22) return '#ef7d2e';
    return '#e5322e';
  }

  drawPart(ctx, part, time) {
    const s = PART_STYLE[part.kind];
    if (part.kind === 'ball' || part.kind === 'wheel') {
      const p = part.particles[0];
      // Motion trail for fast balls.
      if (part.kind === 'ball' && p.speed() > 7) {
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 178, 58, 0.5)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 3, p.y - p.vy * 3);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = s.edge;
      ctx.stroke();
      if (part.kind === 'ball') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Wheel spokes spin with rolling speed.
        part.spin = (part.spin ?? 0) + p.vx * 0.02;
        ctx.strokeStyle = '#d8dde6';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const a = part.spin + (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(a) * (p.radius - 4), p.y + Math.sin(a) * (p.radius - 4));
          ctx.stroke();
        }
        ctx.fillStyle = '#9aa3b2';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (part.kind === 'block' || part.kind === 'rocket') {
      const pts = part.particles;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      const strain = Math.max(0, ...part.constraints.map((c) => c.strain));
      const hot = this.stressColor(strain);
      ctx.fillStyle = hot ?? s.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = s.edge;
      ctx.stroke();
      // Wood grain / panel lines.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo((pts[0].x + pts[3].x) / 2, (pts[0].y + pts[3].y) / 2);
      ctx.lineTo((pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2);
      ctx.stroke();
      if (part.kind === 'rocket') {
        const c = partCenter(part);
        const bottom = (pts[2].y + pts[3].y) / 2;
        // Flame while firing.
        const flame = 26 + Math.random() * 22;
        const grad = ctx.createLinearGradient(0, bottom, 0, bottom + flame);
        grad.addColorStop(0, '#ffd94d');
        grad.addColorStop(0.5, '#ff7a2e');
        grad.addColorStop(1, 'rgba(255, 60, 30, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(c.x - 9, bottom);
        ctx.lineTo(c.x + 9, bottom);
        ctx.lineTo(c.x, bottom + flame);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('▲', c.x, c.y + 5);
        ctx.textAlign = 'left';
      } else {
        const c = partCenter(part);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(c.x - 12, c.y - 12, 24, 4);
      }
      ctx.restore();
      return;
    }

    if (part.kind === 'plank') {
      const [a, b] = part.particles;
      const strain = part.constraints[0]?.strain ?? 0;
      const hot = this.stressColor(strain);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = 11;
      ctx.strokeStyle = hot ?? s.color;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.lineWidth = 11;
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + 3);
      ctx.lineTo(b.x, b.y + 3);
      ctx.stroke();
      ctx.fillStyle = s.edge;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (part.kind === 'spring') {
      const [a, b] = part.particles;
      const coils = 7;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? -1 : 1) * 9;
        ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = s.edge;
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (part.kind === 'rope') {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(part.particles[0].x, part.particles[0].y);
      for (let i = 1; i < part.particles.length; i++) {
        ctx.lineTo(part.particles[i].x, part.particles[i].y);
      }
      ctx.stroke();
      const anchor = part.particles[0];
      ctx.fillStyle = '#8a744a';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawDust(ctx) {
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.08;
      d.life -= 0.03;
      if (d.life <= 0) { this.dust.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * d.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawGhost(ctx, game) {
    const g = game.tools.ghost;
    if (!g) return;
    const len = Math.hypot(g.x1 - g.x0, g.y1 - g.y0);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#2b6cb0';
    ctx.lineWidth = game.tools.tool === 'plank' ? 11 : 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.x0, g.y0);
    ctx.lineTo(g.x1, g.y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2b6cb0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${Math.round(len)}px`, (g.x0 + g.x1) / 2 + 10, (g.y0 + g.y1) / 2 - 8);
    ctx.restore();
  }

  drawBanner(ctx, game) {
    const b = game.banner;
    if (!b) return;
    const age = performance.now() - b.at;
    if (age > 3600) { game.banner = null; return; }
    const alpha = age < 300 ? age / 300 : age > 3000 ? Math.max(0, 1 - (age - 3000) / 600) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20, 40, 30, 0.85)';
    const w = 460;
    ctx.beginPath();
    ctx.roundRect((WORLD.width - w) / 2, 84, w, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.text, WORLD.width / 2, 118);
    ctx.restore();
  }
}
