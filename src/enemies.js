export const ENEMY_TYPES = {
  runner: {
    name: 'Runner Drone',
    hp: 65,
    speed: 78,
    armor: 0,
    bounty: 12,
    score: 25,
    radius: 11,
    color: '#22d3ee',
    shape: 'circle',
    damage: 1
  },
  scout: {
    name: 'Viper Scout',
    hp: 42,
    speed: 128,
    armor: 0,
    bounty: 14,
    score: 30,
    radius: 10,
    color: '#facc15',
    shape: 'triangle',
    damage: 1
  },
  swarm: {
    name: 'Micro Swarm',
    hp: 30,
    speed: 98,
    armor: 0,
    bounty: 7,
    score: 15,
    radius: 8,
    color: '#4ade80',
    shape: 'diamond',
    damage: 1
  },
  tank: {
    name: 'Aegis Juggernaut',
    hp: 240,
    speed: 48,
    armor: 0.4, // 40% physical damage reduction (bypassed by Sniper & Tesla)
    bounty: 26,
    score: 65,
    radius: 15,
    color: '#fb923c',
    shape: 'hexagon',
    damage: 2
  },
  boss: {
    name: 'Dreadnought Core',
    hp: 1350,
    speed: 36,
    armor: 0.35,
    bounty: 140,
    score: 500,
    radius: 20,
    color: '#f43f5e',
    shape: 'octagon',
    damage: 5
  }
};

// 15 Escalating Waves
export const WAVES = [
  { groups: [{ type: 'runner', count: 8, interval: 0.95 }] },
  { groups: [{ type: 'runner', count: 12, interval: 0.8 }] },
  { groups: [{ type: 'runner', count: 8, interval: 0.75 }, { type: 'scout', count: 6, interval: 0.65 }] },
  { groups: [{ type: 'swarm', count: 18, interval: 0.38 }] },
  { groups: [{ type: 'tank', count: 4, interval: 1.5 }, { type: 'runner', count: 10, interval: 0.65 }] },
  { groups: [{ type: 'scout', count: 14, interval: 0.5 }, { type: 'tank', count: 4, interval: 1.4 }] },
  { groups: [{ type: 'swarm', count: 24, interval: 0.32 }, { type: 'scout', count: 10, interval: 0.5 }] },
  { groups: [{ type: 'tank', count: 8, interval: 1.2 }, { type: 'runner', count: 14, interval: 0.55 }] },
  { groups: [{ type: 'scout', count: 18, interval: 0.42 }, { type: 'swarm', count: 22, interval: 0.28 }] },
  { groups: [{ type: 'tank', count: 5, interval: 1.2 }, { type: 'boss', count: 1, interval: 2.0 }, { type: 'scout', count: 10, interval: 0.5 }] },
  { groups: [{ type: 'runner', count: 20, interval: 0.42 }, { type: 'tank', count: 10, interval: 1.0 }] },
  { groups: [{ type: 'swarm', count: 35, interval: 0.24 }, { type: 'tank', count: 8, interval: 0.95 }] },
  { groups: [{ type: 'scout', count: 25, interval: 0.35 }, { type: 'tank', count: 12, interval: 0.85 }] },
  { groups: [{ type: 'tank', count: 16, interval: 0.78 }, { type: 'swarm', count: 30, interval: 0.24 }] },
  { groups: [{ type: 'tank', count: 10, interval: 0.85 }, { type: 'boss', count: 2, interval: 3.2 }, { type: 'scout', count: 20, interval: 0.35 }] }
];

export class Enemy {
  constructor(typeKey, waypoints, waveNumber) {
    const def = ENEMY_TYPES[typeKey];
    this.typeKey = typeKey;
    this.name = def.name;

    // Smooth wave HP scaling (+13% per wave after wave 1)
    const hpMultiplier = 1 + (waveNumber - 1) * 0.13;
    this.maxHp = Math.round(def.hp * hpMultiplier);
    this.hp = this.maxHp;

    this.baseSpeed = def.speed;
    this.armor = def.armor;
    this.bounty = def.bounty;
    this.score = def.score;
    this.radius = def.radius;
    this.color = def.color;
    this.shape = def.shape;
    this.damage = def.damage;

    this.waypoints = waypoints;
    this.waypointIndex = 1;
    this.x = waypoints[0].x;
    this.y = waypoints[0].y;
    this.distanceTraveled = 0;
    this.angle = 0;
    this.spin = 0;

    // Status effects & feedback
    this.slowFactor = 1;
    this.slowTimer = 0;
    this.hitFlash = 0;
    this.dead = false;
    this.reachedCore = false;
  }

  applySlow(factor, duration) {
    // Keep strongest slow
    if (factor < this.slowFactor || this.slowTimer <= 0) {
      this.slowFactor = factor;
    }
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  takeDamage(amount, armorPiercing = false) {
    const effectiveArmor = armorPiercing ? 0 : this.armor;
    const actual = Math.max(1, Math.round(amount * (1 - effectiveArmor)));
    this.hp -= actual;
    this.hitFlash = 0.09;
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
    }
    return actual;
  }

  update(dt) {
    if (this.dead || this.reachedCore) return;

    if (this.hitFlash > 0) this.hitFlash -= dt;

    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) {
        this.slowFactor = 1;
      }
    }

    this.spin += dt * 1.8;

    const target = this.waypoints[this.waypointIndex];
    if (!target) {
      this.reachedCore = true;
      return;
    }

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);
    this.angle = Math.atan2(dy, dx);

    const moveDist = this.baseSpeed * this.slowFactor * dt;

    if (moveDist >= dist) {
      this.x = target.x;
      this.y = target.y;
      this.distanceTraveled += dist;
      this.waypointIndex++;
      if (this.waypointIndex >= this.waypoints.length) {
        this.reachedCore = true;
      }
    } else {
      this.x += (dx / dist) * moveDist;
      this.y += (dy / dist) * moveDist;
      this.distanceTraveled += moveDist;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Frost aura indicator if slowed
    if (this.slowTimer > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Body rotation
    ctx.save();
    ctx.rotate(this.shape === 'triangle' ? this.angle : this.spin);

    const fill = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 2;
    ctx.shadowBlur = 12;
    ctx.shadowColor = this.color;

    this.drawPolygon(ctx);
    ctx.restore();

    // Health bar
    const barW = Math.max(24, this.radius * 2.1);
    const barH = 4;
    const barY = -this.radius - 10;
    const pct = Math.max(0, this.hp / this.maxHp);

    ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
    ctx.fillRect(-barW / 2, barY, barW, barH);

    ctx.fillStyle = pct > 0.5 ? '#10b981' : pct > 0.25 ? '#fbbf24' : '#f43f5e';
    ctx.fillRect(-barW / 2, barY, barW * pct, barH);

    ctx.restore();
  }

  drawPolygon(ctx) {
    const r = this.radius;
    ctx.beginPath();

    if (this.shape === 'circle') {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    } else if (this.shape === 'triangle') {
      ctx.moveTo(r * 1.2, 0);
      ctx.lineTo(-r * 0.9, r * 0.85);
      ctx.lineTo(-r * 0.5, 0);
      ctx.lineTo(-r * 0.9, -r * 0.85);
      ctx.closePath();
    } else if (this.shape === 'diamond') {
      ctx.moveTo(0, -r);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r, 0);
      ctx.closePath();
    } else if (this.shape === 'hexagon') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else if (this.shape === 'octagon') {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    ctx.fill();
    ctx.stroke();

    // Inner core detail for Tank & Boss
    if (this.typeKey === 'boss' || this.typeKey === 'tank') {
      ctx.fillStyle = '#070b14';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
