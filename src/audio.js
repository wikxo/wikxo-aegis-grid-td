export class SoundFX {
  constructor(muted = false) {
    this.ctx = null;
    this.muted = muted;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  playTone({ freq = 440, endFreq = null, duration = 0.1, type = 'sine', gain = 0.12 }) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(amp);
    amp.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise({ duration = 0.12, gain = 0.1, filterFreq = 900 }) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(amp);
    amp.connect(this.ctx.destination);

    noise.start(now);
    noise.stop(now + duration);
  }

  shootBlaster() {
    this.playTone({ freq: 720, endFreq: 220, duration: 0.07, type: 'triangle', gain: 0.08 });
  }

  shootFrost() {
    this.playTone({ freq: 980, endFreq: 480, duration: 0.14, type: 'sine', gain: 0.08 });
  }

  shootSniper() {
    this.playTone({ freq: 1200, endFreq: 110, duration: 0.18, type: 'sawtooth', gain: 0.11 });
    this.playNoise({ duration: 0.12, gain: 0.08, filterFreq: 1600 });
  }

  shootTesla() {
    this.playTone({ freq: 520, endFreq: 1380, duration: 0.09, type: 'square', gain: 0.06 });
  }

  enemyPop() {
    this.playNoise({ duration: 0.09, gain: 0.07, filterFreq: 750 });
    this.playTone({ freq: 240, endFreq: 90, duration: 0.09, type: 'sine', gain: 0.07 });
  }

  bossExplosion() {
    this.playNoise({ duration: 0.45, gain: 0.18, filterFreq: 450 });
    this.playTone({ freq: 150, endFreq: 35, duration: 0.45, type: 'sawtooth', gain: 0.15 });
  }

  placeTower() {
    this.playTone({ freq: 320, endFreq: 640, duration: 0.09, type: 'triangle', gain: 0.1 });
  }

  upgradeTower() {
    this.playTone({ freq: 440, endFreq: 880, duration: 0.15, type: 'sine', gain: 0.11 });
  }

  sellTower() {
    this.playTone({ freq: 580, endFreq: 290, duration: 0.12, type: 'triangle', gain: 0.09 });
  }

  baseHit() {
    this.playTone({ freq: 180, endFreq: 55, duration: 0.25, type: 'sawtooth', gain: 0.16 });
  }

  waveStart() {
    this.playTone({ freq: 330, endFreq: 660, duration: 0.22, type: 'triangle', gain: 0.1 });
  }

  uiClick() {
    this.playTone({ freq: 600, endFreq: 750, duration: 0.04, type: 'sine', gain: 0.06 });
  }
}
