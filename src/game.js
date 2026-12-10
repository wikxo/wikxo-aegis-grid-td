import { TILE_SIZE, COLS, ROWS, TILE_BUILD, TILE_PATH, TILE_BLOCKED, MAPS, buildMapGrid } from './maps.js';
import { Enemy, WAVES } from './enemies.js';
import { TOWER_TYPES, Tower } from './towers.js';
import { Particle, FloatingText } from './effects.js';

export class Game {
  constructor(canvas, storage, sfx, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.storage = storage;
    this.sfx = sfx;
    this.callbacks = callbacks;

    this.mapIndex = 0;
    this.grid = [];
    this.waypoints = [];

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];

    this.gold = 200;
    this.lives = 20;
    this.score = 0;
    this.currentWave = 0; // 0 = pre-wave 1
    this.totalWaves = WAVES.length;

    this.spawners = [];
    this.betweenWaveTimer = 0;

    this.selectedShopTower = null;
    this.selectedTower = null;
    this.previewUpgradeRange = false;
    this.hoverTile = { c: -1, r: -1 };

    this.gameSpeed = 1;
    this.paused = false;
    this.running = false;
    this.gameOver = false;
    this.animTime = 0;

    this.lastTimestamp = 0;
    this.bindCanvasEvents();
    requestAnimationFrame(ts => this.loop(ts));
  }

  startMap(mapIndex) {
    this.mapIndex = mapIndex;
    const mapDef = MAPS[mapIndex] || MAPS[0];
    const built = buildMapGrid(mapDef);
    this.grid = built.grid;
    this.waypoints = built.pixelWaypoints;

    const upg = this.storage.data.upgrades;
    this.gold = 180 + (upg.startingGold || 0) * 25;
    this.lives = 20 + (upg.coreShields || 0) * 3;
    this.damageMultiplier = 1 + (upg.turretDamage || 0) * 0.06;

    this.score = 0;
    this.currentWave = 0;
    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];
    this.spawners = [];
    this.betweenWaveTimer = 0;

    this.selectedShopTower = null;
    this.selectedTower = null;
    this.gameSpeed = 1;
    this.paused = false;
    this.gameOver = false;
    this.running = true;

    this.syncUI();
  }

  bindCanvasEvents() {
    this.canvas.addEventListener('mousemove', e => {
      const { c, r } = this.getGridCoords(e);
      this.hoverTile = { c, r };
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoverTile = { c: -1, r: -1 };
    });

    this.canvas.addEventListener('contextmenu', e => {
      e.preventDefault();
      this.selectedShopTower = null;
      this.selectedTower = null;
      this.syncUI();
    });

    this.canvas.addEventListener('click', e => {
      if (!this.running || this.gameOver) return;
      const { c, r } = this.getGridCoords(e);
      if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return;

      const existing = this.getTowerAt(c, r);

      if (this.selectedShopTower) {
        if (this.canBuildAt(c, r)) {
          const def = TOWER_TYPES[this.selectedShopTower];
          if (this.gold >= def.cost) {
            this.gold -= def.cost;
            const tower = new Tower(this.selectedShopTower, c, r, this.damageMultiplier);
            this.towers.push(tower);
            this.sfx.placeTower();
            this.selectedTower = tower;
            // Keep selectedShopTower active only if player can still afford another
            if (this.gold < def.cost) {
              this.selectedShopTower = null;
            }
            this.syncUI();
            return;
          }
        }
      }

      if (existing) {
        this.selectedShopTower = null;
        this.selectedTower = existing;
        this.sfx.uiClick();
      } else {
        this.selectedTower = null;
      }
      this.syncUI();
    });
  }

  getGridCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    return {
      c: Math.floor(x / TILE_SIZE),
      r: Math.floor(y / TILE_SIZE)
    };
  }

  getTowerAt(c, r) {
    return this.towers.find(t => t.col === c && t.row === r) || null;
  }

  canBuildAt(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    if (this.grid[r][c] !== TILE_BUILD) return false;
    if (this.getTowerAt(c, r)) return false;
    return true;
  }

  selectShopTower(typeKey) {
    this.selectedTower = null;
    this.selectedShopTower = this.selectedShopTower === typeKey ? null : typeKey;
    this.sfx.uiClick();
    this.syncUI();
  }

  upgradeSelectedTower() {
    if (!this.selectedTower) return;
    const cost = this.selectedTower.nextUpgradeCost;
    if (cost === null || this.gold < cost) return;

    this.gold -= cost;
    this.selectedTower.upgrade();
    this.sfx.upgradeTower();
    this.floatingTexts.push(new FloatingText(this.selectedTower.x, this.selectedTower.y - 16, `LVL ${this.selectedTower.level}!`, '#10b981'));
    this.syncUI();
  }

  sellSelectedTower() {
    if (!this.selectedTower) return;
    const refund = this.selectedTower.sellValue;
    this.gold += refund;
    this.floatingTexts.push(new FloatingText(this.selectedTower.x, this.selectedTower.y, `+$${refund}`, '#fbbf24'));
    this.towers = this.towers.filter(t => t !== this.selectedTower);
    this.selectedTower = null;
    this.sfx.sellTower();
    this.syncUI();
  }

  setTowerPriority(prio) {
    if (!this.selectedTower) return;
    this.selectedTower.priority = prio;
    this.sfx.uiClick();
    this.syncUI();
  }

  canSendWaveEarly() {
    if (!this.running || this.gameOver) return false;
    if (this.currentWave >= this.totalWaves) return false;
    // Allow sending wave 1 immediately, between waves, or mid-wave once current wave finishes spawning
    return this.spawners.length === 0;
  }

  sendNextWave() {
    if (!this.canSendWaveEarly()) return;

    let earlyBonus = 0;
    if (this.currentWave > 0 && (this.enemies.length > 0 || this.betweenWaveTimer > 0)) {
      earlyBonus = 15 + Math.round(this.betweenWaveTimer * 2);
      this.gold += earlyBonus;
      const spawnWp = this.waypoints[0];
      this.floatingTexts.push(new FloatingText(spawnWp.x + 28, spawnWp.y, `EARLY +$${earlyBonus}`, '#fbbf24'));
    }

    this.betweenWaveTimer = 0;
    this.currentWave++;
    const waveDef = WAVES[this.currentWave - 1];

    // Queue groups sequentially with staggered delayOffset
    let delayOffset = 0;
    for (const grp of waveDef.groups) {
      this.spawners.push({
        type: grp.type,
        remaining: grp.count,
        interval: grp.interval,
        timer: delayOffset
      });
      delayOffset += grp.count * grp.interval + 0.8;
    }

    this.sfx.waveStart();
    this.callbacks.onBanner(`WAVE ${this.currentWave} ${this.currentWave === 10 || this.currentWave === 15 ? '// BOSS ALERT' : 'INCOMING'}`);
    this.syncUI();
  }

  toggleSpeed() {
    this.gameSpeed = this.gameSpeed === 1 ? 2 : 1;
    this.sfx.uiClick();
    this.syncUI();
    return this.gameSpeed;
  }

  togglePause() {
    this.paused = !this.paused;
    this.sfx.uiClick();
    this.syncUI();
    return this.paused;
  }

  spawnDamageNumber(x, y, amount, color) {
    this.floatingTexts.push(new FloatingText(
      x + (Math.random() - 0.5) * 12,
      y - 12,
      `-${amount}`,
      color
    ));
  }

  loop(timestamp) {
    const rawDt = (timestamp - this.lastTimestamp) / 1000 || 0;
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(rawDt, 0.1);

    if (this.running && !this.paused && !this.gameOver) {
      this.update(clampedDt * this.gameSpeed);
    }

    if (this.running) {
      this.animTime += clampedDt;
      this.draw();
    }

    requestAnimationFrame(ts => this.loop(ts));
  }

  update(dt) {
    // 1. Update wave spawners
    for (let i = this.spawners.length - 1; i >= 0; i--) {
      const sp = this.spawners[i];
      sp.timer -= dt;
      if (sp.timer <= 0 && sp.remaining > 0) {
        this.enemies.push(new Enemy(sp.type, this.waypoints, this.currentWave));
        sp.remaining--;
        sp.timer += sp.interval;
      }
      if (sp.remaining <= 0) {
        this.spawners.splice(i, 1);
      }
    }

    // Auto countdown between waves (if wave > 0 and all enemies cleared)
    if (this.currentWave > 0 && this.currentWave < this.totalWaves && this.spawners.length === 0 && this.enemies.length === 0) {
      if (this.betweenWaveTimer === 0) {
        this.betweenWaveTimer = 10; // 10s prep timer
      } else {
        this.betweenWaveTimer -= dt;
        if (this.betweenWaveTimer <= 0) {
          this.betweenWaveTimer = 0;
          this.sendNextWave();
        }
      }
    }

    // 2. Update towers
    for (const tower of this.towers) {
      tower.update(dt, this);
    }

    // 3. Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this.projectiles[i].update(dt, this);
      if (this.projectiles[i].done) {
        this.projectiles.splice(i, 1);
      }
    }

    // 4. Update enemies
    let stateChanged = false;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.update(dt);

      if (e.dead) {
        this.gold += e.bounty;
        this.score += e.score;
        stateChanged = true;

        if (e.typeKey === 'boss') {
          this.sfx.bossExplosion();
          for (let p = 0; p < 28; p++) {
            this.effects.push(new Particle(e.x, e.y, e.color, 150, 4, 0.65));
          }
        } else {
          this.sfx.enemyPop();
          for (let p = 0; p < 10; p++) {
            this.effects.push(new Particle(e.x, e.y, e.color, 95, 3, 0.4));
          }
        }
        this.floatingTexts.push(new FloatingText(e.x, e.y, `+$${e.bounty}`, '#fbbf24'));
        this.enemies.splice(i, 1);
      } else if (e.reachedCore) {
        this.lives = Math.max(0, this.lives - e.damage);
        this.sfx.baseHit();
        stateChanged = true;
        for (let p = 0; p < 14; p++) {
          this.effects.push(new Particle(e.x, e.y, '#f43f5e', 110, 3.5, 0.45));
        }
        this.enemies.splice(i, 1);

        if (this.lives <= 0) {
          this.endGame(false);
          return;
        }
      }
    }

    // 5. Update visual effects & floating text
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].update(dt);
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Check Victory
    if (this.currentWave === this.totalWaves && this.spawners.length === 0 && this.enemies.length === 0 && !this.gameOver) {
      this.score += this.lives * 50 + this.gold;
      this.endGame(true);
      return;
    }

    if (stateChanged || this.betweenWaveTimer > 0 || this.spawners.length === 0) {
      this.syncUI();
    }
  }

  endGame(victory) {
    this.gameOver = true;
    const wavesCleared = victory ? this.totalWaves : Math.max(0, this.currentWave - 1);
    const shards = this.storage.recordRun({
      score: this.score,
      mapIndex: this.mapIndex,
      clearedAllWaves: victory,
      wavesCleared
    });

    this.syncUI();
    this.callbacks.onGameEnd({
      victory,
      score: this.score,
      wavesCleared,
      totalWaves: this.totalWaves,
      shards
    });
  }

  syncUI() {
    this.callbacks.onSync({
      gold: this.gold,
      lives: this.lives,
      currentWave: this.currentWave,
      totalWaves: this.totalWaves,
      score: this.score,
      gameSpeed: this.gameSpeed,
      paused: this.paused,
      selectedShopTower: this.selectedShopTower,
      selectedTower: this.selectedTower,
      canSendEarly: this.canSendWaveEarly(),
      betweenWaveTimer: this.betweenWaveTimer
    });
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 1. Background Grid & Obstacles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const cell = this.grid[r][c];

        if (cell === TILE_PATH) {
          ctx.fillStyle = '#0d1829';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
          ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#070c17';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = 'rgba(35, 50, 82, 0.35)';
          ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

          if (cell === TILE_BLOCKED) {
            ctx.fillStyle = '#131d33';
            ctx.strokeStyle = '#283a63';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16, 5);
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    }

    // 2. Glowing Waypoint Track Line & Animated Flow Chevrons
    if (this.waypoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -this.animTime * 28;
      ctx.beginPath();
      ctx.moveTo(this.waypoints[0].x, this.waypoints[0].y);
      for (let i = 1; i < this.waypoints.length; i++) {
        ctx.lineTo(this.waypoints[i].x, this.waypoints[i].y);
      }
      ctx.stroke();
      ctx.restore();

      // Spawn Portal (Start)
      const start = this.waypoints[0];
      const pulse = 14 + Math.sin(this.animTime * 4) * 3;
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#f43f5e';
      ctx.beginPath();
      ctx.arc(start.x, start.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Command Core (End Base)
      const end = this.waypoints[this.waypoints.length - 1];
      const corePulse = 15 + Math.cos(this.animTime * 3.5) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.2)';
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#00f0ff';
      ctx.beginPath();
      ctx.arc(end.x, end.y, corePulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Hover Placement Preview (Green/Red Validity + Range Circle)
    const { c, r } = this.hoverTile;
    if (this.selectedShopTower && c >= 0 && c < COLS && r >= 0 && r < ROWS) {
      const def = TOWER_TYPES[this.selectedShopTower];
      const valid = this.canBuildAt(c, r) && this.gold >= def.cost;
      const cx = c * TILE_SIZE + TILE_SIZE / 2;
      const cy = r * TILE_SIZE + TILE_SIZE / 2;

      ctx.save();
      ctx.fillStyle = valid ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.32)';
      ctx.strokeStyle = valid ? '#10b981' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.fillRect(c * TILE_SIZE + 2, r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.strokeRect(c * TILE_SIZE + 2, r * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

      // Range circle
      ctx.beginPath();
      ctx.fillStyle = valid ? 'rgba(0, 240, 255, 0.07)' : 'rgba(244, 63, 94, 0.06)';
      ctx.strokeStyle = valid ? 'rgba(0, 240, 255, 0.5)' : 'rgba(244, 63, 94, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.arc(cx, cy, def.levels[0].range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Selected Placed Tower Range Circle
    if (this.selectedTower) {
      const t = this.selectedTower;
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.07)';
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.stats.range, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Next level range preview when hovering Upgrade button
      if (this.previewUpgradeRange && t.level < 3) {
        const nextRange = t.def.levels[t.level].range;
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(t.x, t.y, nextRange, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Towers
    for (const tower of this.towers) {
      tower.draw(ctx, tower === this.selectedTower);
    }

    // 6. Enemies
    for (const enemy of this.enemies) {
      enemy.draw(ctx);
    }

    // 7. Projectiles, Beams, Lightning & Particles
    for (const proj of this.projectiles) {
      proj.draw(ctx);
    }
    for (const fx of this.effects) {
      fx.draw(ctx);
    }
    for (const ft of this.floatingTexts) {
      ft.draw(ctx);
    }

    // Pause Overlay
    if (this.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(7, 11, 20, 0.55)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 28px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIMULATION PAUSED', this.canvas.width / 2, this.canvas.height / 2);
      ctx.restore();
    }
  }
}
