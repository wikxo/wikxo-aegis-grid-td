export class Particle {
  constructor(x, y, color, speed = 90, size = 3, life = 0.45) {
    const angle = Math.random() * Math.PI * 2;
    const vel = (0.3 + Math.random() * 0.7) * speed;
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * vel;
    this.vy = Math.sin(angle) * vel;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class PulseRing {
  constructor(x, y, maxRadius, color = '#38bdf8', duration = 0.32) {
    this.x = x;
    this.y = y;
    this.maxRadius = maxRadius;
    this.color = color;
    this.life = duration;
    this.maxLife = duration;
  }

  update(dt) {
    this.life -= dt;
  }

  draw(ctx) {
    const progress = 1 - Math.max(0, this.life / this.maxLife);
    const radius = 8 + (this.maxRadius - 8) * progress;
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export class BeamEffect {
  constructor(x1, y1, x2, y2, color = '#f43f5e', duration = 0.18) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.color = color;
    this.life = duration;
    this.maxLife = duration;
  }

  update(dt) {
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 4 * alpha + 1;
    ctx.shadowBlur = 16;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.moveTo(this.x1, this.y1);
    ctx.lineTo(this.x2, this.y2);
    ctx.stroke();

    // Inner white hot core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5 * alpha;
    ctx.beginPath();
    ctx.moveTo(this.x1, this.y1);
    ctx.lineTo(this.x2, this.y2);
    ctx.stroke();
    ctx.restore();
  }
}

export class LightningEffect {
  constructor(points, color = '#c084fc', duration = 0.16) {
    this.segments = [];
    for (let i = 0; i < points.length - 1; i++) {
      this.segments.push(this.buildJagged(points[i], points[i + 1]));
    }
    this.color = color;
    this.life = duration;
    this.maxLife = duration;
  }

  buildJagged(a, b) {
    const steps = 5;
    const pts = [a];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: a.x + dx * t + (Math.random() - 0.5) * 18,
        y: a.y + dy * t + (Math.random() - 0.5) * 18
      });
    }
    pts.push(b);
    return pts;
  }

  update(dt) {
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2.5;
    ctx.shadowBlur = 14;
    ctx.shadowColor = this.color;

    for (const seg of this.segments) {
      ctx.beginPath();
      ctx.moveTo(seg[0].x, seg[0].y);
      for (let i = 1; i < seg.length; i++) {
        ctx.lineTo(seg[i].x, seg[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#fbbf24') {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.75;
    this.maxLife = 0.75;
  }

  update(dt) {
    this.y -= 26 * dt;
    this.life -= dt;
  }

  draw(ctx) {
    const alpha = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#000000';
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}
