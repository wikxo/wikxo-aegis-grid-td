const STORAGE_KEY = 'aegis_grid_save_v1';

const DEFAULT_SAVE = {
  highScore: 0,
  unlockedMaps: [0],
  techShards: 0,
  muted: false,
  upgrades: {
    startingGold: 0, // +25 gold per level (max 4)
    coreShields: 0,  // +3 lives per level (max 4)
    turretDamage: 0  // +6% damage per level (max 5)
  }
};

export const META_UPGRADE_CONFIG = {
  startingGold: {
    name: 'Supply Drop',
    desc: '+25 Starting Gold per rank',
    maxLevel: 4,
    baseCost: 5
  },
  coreShields: {
    name: 'Reinforced Core',
    desc: '+3 Starting Core HP per rank',
    maxLevel: 4,
    baseCost: 5
  },
  turretDamage: {
    name: 'Overclocked Coils',
    desc: '+6% Global Turret Damage per rank',
    maxLevel: 5,
    baseCost: 6
  }
};

export class StorageManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        upgrades: {
          ...DEFAULT_SAVE.upgrades,
          ...(parsed.upgrades || {})
        }
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota or private-browsing storage errors gracefully
    }
  }

  recordRun({ score, mapIndex, clearedAllWaves, wavesCleared }) {
    if (score > this.data.highScore) {
      this.data.highScore = score;
    }

    const earnedShards = Math.max(1, Math.floor(wavesCleared * 0.8) + (clearedAllWaves ? 8 : 0));
    this.data.techShards += earnedShards;

    // Unlock next map if player beat at least wave 10 or cleared the map
    if ((wavesCleared >= 10 || clearedAllWaves) && !this.data.unlockedMaps.includes(mapIndex + 1)) {
      this.data.unlockedMaps.push(mapIndex + 1);
    }

    this.save();
    return earnedShards;
  }

  getUpgradeCost(key) {
    const cfg = META_UPGRADE_CONFIG[key];
    const lvl = this.data.upgrades[key] || 0;
    return cfg.baseCost * (lvl + 1);
  }

  buyUpgrade(key) {
    const cfg = META_UPGRADE_CONFIG[key];
    const lvl = this.data.upgrades[key] || 0;
    if (lvl >= cfg.maxLevel) return false;

    const cost = this.getUpgradeCost(key);
    if (this.data.techShards < cost) return false;

    this.data.techShards -= cost;
    this.data.upgrades[key] = lvl + 1;
    this.save();
    return true;
  }

  toggleMute() {
    this.data.muted = !this.data.muted;
    this.save();
    return this.data.muted;
  }
}
