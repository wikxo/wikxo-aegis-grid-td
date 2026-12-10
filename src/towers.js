import { TILE_SIZE } from './maps.js';
import { BeamEffect, LightningEffect, Particle, PulseRing, FloatingText } from './effects.js';

export const TOWER_TYPES = {
  blaster: {
    key: 'blaster',
    hotkey: '1',
    name: 'Blaster',
    cost: 60,
    color: '#00f0ff',
    special: 'Fast Kinetic',
    desc: 'Rapid single-target bolts. Reliable all-rounder.',
    levels: [
      { damage: 20, rate: 2.6, range: 135, upgradeCost: 55 },
      { damage: 32, rate: 3.1, range: 150, upgradeCost: 85 },
      { damage: 50, rate: 3.7, range: 168, upgradeCost: null }
    ]
  },
  frost: {
    key: 'frost',
    hotkey: '2',
    name: 'Cryo Pulse',
    cost: 85,
    color: '#38bdf8',
    special: 'AoE Slow',
    desc: 'Emits cryo shells that burst to slow nearby hostiles.',
    levels: [
      { damage: 12, rate: 1.15, range: 125, splash: 62, slow: 0.58, slowDur: 2.0, upgradeCost: 70 },
      { damage: 20, rate: 1.35, range: 140, splash: 74, slow: 0.48, slowDur: 2.5, upgradeCost: 105 },
      { damage: 34, rate: 1.6, range: 156, splash: 88, slow: 0.38, slowDur: 3.0, upgradeCost: null }
    ]
  },
  sniper: {
    key: 'sniper',
    hotkey: '3',
    name: 'Railgun',
    cost: 120,
    color: '#f43f5e',
    special: 'Armor-Piercing',
    desc: 'Extreme range instant rail beam. Ignores enemy armor.',
    levels: [
      { damage: 85, rate: 0.55, range: 250, upgradeCost: 95 },
      { damage: 145, rate: 0.68, range: 285, upgradeCost: 140 },
      { damage: 240, rate: 0.82, range: 325, upgradeCost: null }
    ]
  },
  tesla: {
    key: 'tesla',
    hotkey: '4',
    name: 'Tesla Coil',
    cost: 110,
    color: '#c084fc',
    special: 'Chain Lightning',
    desc: 'Arcs high-voltage lightning across clustered swarms.',
    levels: [
      { damage: 30, rate: 1.25, range: 140, chains: 3, chainRange: 85, upgradeCost: 90 },
      { damage: 46, rate: 1.45, range: 155, chains: 4, chainRange: 95, upgradeCost: 135 },
      { damage: 72, rate: 1.7, range: 172, chains: 5, chainRange: 110, upgradeCost: null }
    ]
  }
};

export class Projectile {
  constructor({ x, y, target, speed, damage, color, splash = 0, slow = 1, slowDur = 0 }) {
    this.x = x;
    this.y = y;
    this.target = target;
    this.lastTargetX = target.x;
    this.lastTargetY = target.y;
    this.speed = speed;
    this.damage = damage;
    this.color = color;
    this.splash = splash;
    this.slow = slow;
    this.slowDur = slowDur;
    this.trail = [];
    this.done = false;
  }

  update(dt, game) {
    if (this.done) return;

    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 5) this.trail.shift();

    if (this.target && !this.target.dead && !this.target.reachedCore) {
      this.lastTargetX = this.target.x;
      this.lastTargetY = this.target.y;
    }

    const dx = this.lastTargetX - this.x;
    const dy = this.lastTargetY - this.y;
    const dist = Math.hypot(dx, dy);
    const step = this.speed * dt;

    if (dist <= step + 6) {
      this.x = this.lastTargetX;
      this.y = this.lastTargetY;
      this.onImpact(game);
      this.done = true;
    } else {
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
    }
  }

  onImpact(game) {
    if (this.splash > 0) {
      // Cryo AoE pulse
      game.effects.push(new PulseRing(this.x, this.y, this.splash, this.color, 0.3));
      for (const enemy of game.enemies) {
        if (enemy.dead || enemy.reachedCore) continue;
        if (Math.hypot(enemy.x - this.x, enemy.y - this.y) <= this.splash) {
          const dealt = enemy.takeDamage(this.damage, false);
          if (this.slow < 1) {
            enemy.applySlow(this.slow, this.slowDur);
          }
          game.spawnDamageNumber(enemy.x, enemy.y, dealt, '#7dd3fc');
        }
      }
      for (let i = 0; i < 8; i++) {
        game.effects.push(new Particle(this.x, this.y, this.color, 95, 3, 0.35));
      }
    } else if (this.target && !this.target.dead && !this.target.reachedCore) {
      const dealt = this.target.takeDamage(this.damage, false);
      game.spawnDamageNumber(this.target.x, this.target.y, dealt, '#e2e8f0');
      for (let i = 0; i < 5; i++) {
        game.effects.push(new Particle(this.x, this.y, this.color, 80, 2.5, 0.25));
      }
    }
  }

  draw(ctx) {
    ctx.save();
    // Glowing motion trail
    if (this.trail.length > 1) {
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (let i = 1; i < this.trail.length; i++) {
        ctx.lineTo(this.trail[i].x, this.trail[i].y);
      }
      ctx.lineTo(this.x, this.y);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.splash > 0 ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class Tower {
  constructor(typeKey, col, row, damageMultiplier = 1) {
    this.typeKey = typeKey;
    this.def = TOWER_TYPES[typeKey];
    this.col = col;
    this.row = row;
    this.x = col * TILE_SIZE + TILE_SIZE / 2;
    this.y = row * TILE_SIZE + TILE_SIZE / 2;

    this.level = 1; // 1 to 3
    this.totalInvested = this.def.cost;
    this.priority = 'first'; // 'first' | 'closest' | 'strongest'
    this.angle = 0;
    this.cooldown = 0;
    this.recoil = 0;
    this.damageMultiplier = damageMultiplier;
  }

  get stats() {
    return this.def.levels[this.level - 1];
  }

  get effectiveDamage() {
    return Math.round(this.stats.damage * this.damageMultiplier);
  }

  get nextUpgradeCost() {
    return this.stats.upgradeCost;
  }

  get sellValue() {
    return Math.round(this.totalInvested * 0.7);
  }

  upgrade() {
    if (this.level >= 3) return false;
    const cost = this.nextUpgradeCost;
    this.totalInvested += cost;
    this.level++;
    return true;
  }

  selectTarget(enemies) {
    const range = this.stats.range;
    let candidates = [];

    for (const e of enemies) {
      if (e.dead || e.reachedCore) continue;
      const dist = Math.hypot(e.x - this.x, e.y - this.y);
      if (dist <= range) {
        candidates.push({ enemy: e, dist });
      }
    }

    if (candidates.length === 0) return null;

    if (this.priority === 'first') {
      candidates.sort((a, b) => b.enemy.distanceTraveled - a.enemy.distanceTraveled);
    } else if (this.priority === 'closest') {
      candidates.sort((a, b) => a.dist - b.dist);
    } else if (this.priority === 'strongest') {
      candidates.sort((a, b) => b.enemy.hp - a.enemy.hp);
    }

    return candidates[0].enemy;
  }

  update(dt, game) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 18);

    const target = this.selectTarget(game.enemies);
    if (!target) return;

    // Smooth turret tracking
    const desiredAngle = Math.atan2(target.y - this.y, target.x - this.x);
    let diff = desiredAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += diff * Math.min(1, dt * 15);

    if (this.cooldown <= 0) {
      this.fire(target, game);
      this.cooldown = 1 / this.stats.rate;
      this.recoil = 4;
    }
  }

  fire(target, game) {
    const muzzleX = this.x + Math.cos(this.angle) * 16;
    const muzzleY = this.y + Math.sin(this.angle) * 16;
    const dmg = this.effectiveDamage;

    if (this.typeKey === 'blaster') {
      game.sfx.shootBlaster();
      game.projectiles.push(new Projectile({
        x: muzzleX,
        y: muzzleY,
        target,
        speed: 440,
        damage: dmg,
        color: this.def.color
      }));
    } else if (this.typeKey === 'frost') {
      game.sfx.shootFrost();
      game.projectiles.push(new Projectile({
        x: muzzleX,
        y: muzzleY,
        target,
        speed: 320,
        damage: dmg,
        color: this.def.color,
        splash: this.stats.splash,
        slow: this.stats.slow,
        slowDur: this.stats.slowDur
      }));
    } else if (this.typeKey === 'sniper') {
      game.sfx.shootSniper();
      const dealt = target.takeDamage(dmg, true); // Armor-piercing
      game.effects.push(new BeamEffect(muzzleX, muzzleY, target.x, target.y, this.def.color, 0.2));
      game.spawnDamageNumber(target.x, target.y, dealt, '#fda4af');
      for (let i = 0; i < 8; i++) {
        game.effects.push(new Particle(target.x, target.y, this.def.color, 120, 3, 0.35));
      }
    } else if (this.typeKey === 'tesla') {
      game.sfx.shootTesla();
      const hitSet = new Set([target]);
      const points = [{ x: this.x, y: this.y }, { x: target.x, y: target.y }];

      // Primary hit (bypasses armor)
      const firstDealt = target.takeDamage(dmg, true);
      game.spawnDamageNumber(target.x, target.y, firstDealt, '#e9d5ff');

      let current = target;
      let chainDamage = dmg;

      for (let c = 1; c < this.stats.chains; c++) {
        let nearest = null;
        let nearestDist = Infinity;

        for (const e of game.enemies) {
          if (e.dead || e.reachedCore || hitSet.has(e)) continue;
          const d = Math.hypot(e.x - current.x, e.y - current.y);
          if (d <= this.stats.chainRange && d < nearestDist) {
            nearest = e;
            nearestDist = d;
          }
        }

        if (!nearest) break;
        hitSet.add(nearest);
        points.push({ x: nearest.x, y: nearest.y });
        chainDamage = Math.round(chainDamage * 0.8);
        const dDealt = nearest.takeDamage(chainDamage, true);
        game.spawnDamageNumber(nearest.x, nearest.y, dDealt, '#d8b4fe');
        current = nearest;
      }

      game.effects.push(new LightningEffect(points, this.def.color, 0.18));
    }
  }

  draw(ctx, isSelected = false) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Selection glow ring
    if (isSelected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Metallic tactical base plate
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = this.def.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, -17, 34, 34, 6);
    ctx.fill();
    ctx.stroke();

    // Level indicator pips along bottom of base
    for (let i = 0; i < this.level; i++) {
      const px = -7 + i * 7;
      ctx.fillStyle = this.def.color;
      ctx.beginPath();
      ctx.arc(px, 12, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rotating turret head
    ctx.rotate(this.angle);
    ctx.translate(-this.recoil, 0);

    ctx.fillStyle = this.def.color;
    ctx.shadowBlur = 10;
    ctx.shadowColor = this.def.color;

    if (this.typeKey === 'blaster') {
      ctx.fillRect(2, -6, 15, 4);
      ctx.fillRect(2, 2, 15, 4);
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.typeKey === 'frost') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const r = 11;
        i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(4, -3, 10, 6);
    } else if (this.typeKey === 'sniper') {
      ctx.fillRect(0, -3, 22, 6);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(4, -1.5, 14, 3);
      ctx.fillStyle = this.def.color;
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(7, -6);
      ctx.lineTo(7, 6);
      ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fill();
    } else if (this.typeKey === 'tesla') {
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
