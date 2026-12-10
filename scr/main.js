import { StorageManager, META_UPGRADE_CONFIG } from './storage.js';
import { SoundFX } from './audio.js';
import { MAPS } from './maps.js';
import { TOWER_TYPES } from './towers.js';
import { Game } from './game.js';

const storage = new StorageManager();
const sfx = new SoundFX(storage.data.muted);

// DOM Elements
const canvas = document.getElementById('game-canvas');
const hudGold = document.getElementById('hud-gold');
const hudLives = document.getElementById('hud-lives');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudHighScore = document.getElementById('hud-highscore');
const hudShards = document.getElementById('hud-shards');

const btnNextWave = document.getElementById('btn-next-wave');
const btnSpeed = document.getElementById('btn-speed');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnMenu = document.getElementById('btn-menu');

const towerShopEl = document.getElementById('tower-shop');
const inspectorEl = document.getElementById('inspector-panel');
const inspTitle = document.getElementById('insp-title');
const inspLevel = document.getElementById('insp-level');
const inspDmg = document.getElementById('insp-dmg');
const inspRate = document.getElementById('insp-rate');
const inspRange = document.getElementById('insp-range');
const inspSpecial = document.getElementById('insp-special');
const btnUpgrade = document.getElementById('btn-upgrade');
const inspUpgCost = document.getElementById('insp-upg-cost');
const btnSell = document.getElementById('btn-sell');
const inspSellVal = document.getElementById('insp-sell-val');
const prioBtns = document.querySelectorAll('.prio-btn');

const bannerToast = document.getElementById('banner-toast');
const modalStart = document.getElementById('modal-start');
const mapListEl = document.getElementById('map-list');
const metaListEl = document.getElementById('meta-list');
const labShardsEl = document.getElementById('lab-shards');

const modalEnd = document.getElementById('modal-end');
const endTitle = document.getElementById('end-title');
const endSubtitle = document.getElementById('end-subtitle');
const endScore = document.getElementById('end-score');
const endWaves = document.getElementById('end-waves');
const endShards = document.getElementById('end-shards');
const btnRetry = document.getElementById('btn-retry');
const btnEndMenu = document.getElementById('btn-end-menu');

let bannerTimeout = null;

function showBanner(text) {
  bannerToast.textContent = text;
  bannerToast.classList.remove('hidden');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    bannerToast.classList.add('hidden');
  }, 2400);
}

// Build Tower Shop Cards
function renderShop() {
  towerShopEl.innerHTML = '';
  for (const key of Object.keys(TOWER_TYPES)) {
    const def = TOWER_TYPES[key];
    const card = document.createElement('div');
    card.className = 'shop-card';
    card.dataset.key = key;
    card.innerHTML = `
      <div class="shop-card-top">
        <span class="shop-name">
          <span class="color-pip" style="background:${def.color};box-shadow:0 0 8px ${def.color}"></span>
          [${def.hotkey}] ${def.name}
        </span>
        <span class="shop-cost">$${def.cost}</span>
      </div>
      <div class="shop-desc">${def.desc}</div>
    `;
    card.addEventListener('click', () => game.selectShopTower(key));
    towerShopEl.appendChild(card);
  }
}

function updateMuteButton() {
  btnMute.textContent = storage.data.muted ? 'SFX: OFF' : 'SFX: ON';
}

// Instantiate Game Engine
const game = new Game(canvas, storage, sfx, {
  onBanner: showBanner,
  onSync: state => {
    hudGold.textContent = `$${state.gold}`;
    hudLives.textContent = state.lives;
    hudWave.textContent = `${state.currentWave} / ${state.totalWaves}`;
    hudScore.textContent = state.score;
    hudHighScore.textContent = storage.data.highScore;
    hudShards.textContent = storage.data.techShards;

    btnSpeed.textContent = `${state.gameSpeed}x`;
    btnPause.textContent = state.paused ? 'Resume' : 'Pause';

    // Next Wave button text & availability
    if (state.currentWave >= state.totalWaves) {
      btnNextWave.textContent = 'Final Wave Active';
      btnNextWave.disabled = true;
    } else if (state.currentWave === 0) {
      btnNextWave.textContent = 'Start Wave 1';
      btnNextWave.disabled = false;
    } else if (state.canSendEarly) {
      const timerTxt = state.betweenWaveTimer > 0 ? ` (${Math.ceil(state.betweenWaveTimer)}s)` : ' (+Bonus)';
      btnNextWave.textContent = `Send Wave ${state.currentWave + 1}${timerTxt}`;
      btnNextWave.disabled = false;
    } else {
      btnNextWave.textContent = `Wave ${state.currentWave} Spawning...`;
      btnNextWave.disabled = true;
    }

    // Update shop card selection & affordability states
    document.querySelectorAll('.shop-card').forEach(card => {
      const key = card.dataset.key;
      const cost = TOWER_TYPES[key].cost;
      card.classList.toggle('selected', state.selectedShopTower === key);
      card.classList.toggle('unaffordable', state.gold < cost);
    });

    // Update Tower Inspector
    if (state.selectedTower) {
      const t = state.selectedTower;
      inspectorEl.classList.remove('hidden');
      inspTitle.textContent = t.def.name;
      inspLevel.textContent = `LVL ${t.level}`;
      inspDmg.textContent = t.effectiveDamage;
      inspRate.textContent = `${t.stats.rate.toFixed(2)} /s`;
      inspRange.textContent = t.stats.range;
      inspSpecial.textContent = t.def.special;

      prioBtns.forEach(b => {
        b.classList.toggle('active', b.dataset.prio === t.priority);
      });

      if (t.level >= 3) {
        btnUpgrade.disabled = true;
        btnUpgrade.innerHTML = 'MAX LEVEL';
      } else {
        const upgCost = t.nextUpgradeCost;
        btnUpgrade.disabled = state.gold < upgCost;
        btnUpgrade.innerHTML = `Upgrade (<span>$${upgCost}</span>)`;
      }

      inspSellVal.textContent = `$${t.sellValue}`;
    } else {
      inspectorEl.classList.add('hidden');
    }
  },
  onGameEnd: result => {
    modalEnd.classList.remove('hidden');
    endTitle.textContent = result.victory ? 'SECTOR SECURED!' : 'CORE BREACHED';
    endTitle.style.color = result.victory ? '#10b981' : '#f43f5e';
    endSubtitle.textContent = result.victory
      ? 'All hostile waves neutralized. Sector telemetry recorded.'
      : 'Hostile forces overwhelmed your perimeter defenses.';
    endScore.textContent = result.score;
    endWaves.textContent = `${result.wavesCleared} / ${result.totalWaves}`;
    endShards.textContent = `+${result.shards}`;
  }
});

// Render Command Deck Modal (Maps & Persistent Tech Lab)
function renderCommandDeck() {
  labShardsEl.textContent = storage.data.techShards;
  hudHighScore.textContent = storage.data.highScore;
  hudShards.textContent = storage.data.techShards;

  mapListEl.innerHTML = '';
  MAPS.forEach((m, idx) => {
    const unlocked = storage.data.unlockedMaps.includes(idx);
    const div = document.createElement('div');
    div.className = 'map-card';
    div.innerHTML = `
      <div>
        <h4>${m.name}</h4>
        <p>${unlocked ? m.difficulty : 'Locked • Reach Wave 10 on previous sector'}</p>
      </div>
      <button class="btn ${unlocked ? 'btn-accent' : ''}" ${unlocked ? '' : 'disabled'}>
        ${unlocked ? 'Deploy' : 'Locked'}
      </button>
    `;
    if (unlocked) {
      div.querySelector('button').addEventListener('click', () => {
        sfx.uiClick();
        modalStart.classList.add('hidden');
        game.startMap(idx);
      });
    }
    mapListEl.appendChild(div);
  });

  metaListEl.innerHTML = '';
  for (const [key, cfg] of Object.entries(META_UPGRADE_CONFIG)) {
    const lvl = storage.data.upgrades[key] || 0;
    const isMax = lvl >= cfg.maxLevel;
    const cost = storage.getUpgradeCost(key);

    const div = document.createElement('div');
    div.className = 'meta-card';
    div.innerHTML = `
      <div>
        <h4>${cfg.name} <span class="badge">${lvl} / ${cfg.maxLevel}</span></h4>
        <p>${cfg.desc}</p>
      </div>
      <button class="btn ${!isMax && storage.data.techShards >= cost ? 'btn-upgrade' : ''}" ${isMax || storage.data.techShards < cost ? 'disabled' : ''}>
        ${isMax ? 'MAX' : `${cost} Shards`}
      </button>
    `;

    div.querySelector('button').addEventListener('click', () => {
      if (storage.buyUpgrade(key)) {
        sfx.upgradeTower();
        renderCommandDeck();
      }
    });
    metaListEl.appendChild(div);
  }
}

// Bind HUD & Inspector Controls
btnNextWave.addEventListener('click', () => game.sendNextWave());
btnSpeed.addEventListener('click', () => game.toggleSpeed());
btnPause.addEventListener('click', () => game.togglePause());

btnMute.addEventListener('click', () => {
  const muted = storage.toggleMute();
  sfx.setMuted(muted);
  updateMuteButton();
});

btnMenu.addEventListener('click', () => {
  sfx.uiClick();
  game.running = false;
  renderCommandDeck();
  modalStart.classList.remove('hidden');
});

btnUpgrade.addEventListener('click', () => game.upgradeSelectedTower());
btnUpgrade.addEventListener('mouseenter', () => { game.previewUpgradeRange = true; });
btnUpgrade.addEventListener('mouseleave', () => { game.previewUpgradeRange = false; });

btnSell.addEventListener('click', () => game.sellSelectedTower());

prioBtns.forEach(btn => {
  btn.addEventListener('click', () => game.setTowerPriority(btn.dataset.prio));
});

btnRetry.addEventListener('click', () => {
  sfx.uiClick();
  modalEnd.classList.add('hidden');
  game.startMap(game.mapIndex);
});

btnEndMenu.addEventListener('click', () => {
  sfx.uiClick();
  modalEnd.classList.add('hidden');
  renderCommandDeck();
  modalStart.classList.remove('hidden');
});

// Keyboard Shortcuts
window.addEventListener('keydown', e => {
  if (!game.running || game.gameOver) return;
  if (e.key === '1') game.selectShopTower('blaster');
  else if (e.key === '2') game.selectShopTower('frost');
  else if (e.key === '3') game.selectShopTower('sniper');
  else if (e.key === '4') game.selectShopTower('tesla');
  else if (e.key === 'Escape') {
    game.selectedShopTower = null;
    game.selectedTower = null;
    game.syncUI();
  } else if (e.code === 'Space') {
    e.preventDefault();
    game.togglePause();
  }
});

// Initialize UI
renderShop();
updateMuteButton();
renderCommandDeck();
