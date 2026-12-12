export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _playTone(freq, type, duration, gainVal = 0.1, rampTo = 0) {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (rampTo > 0) {
        osc.frequency.exponentialRampToValueAtTime(rampTo, now + duration);
      }

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      // Ignore audio errors
    }
  }

  card() {
    this._playTone(440, 'sine', 0.1, 0.08, 880);
  }

  hit() {
    this._playTone(120, 'sawtooth', 0.15, 0.15, 40);
  }

  block() {
    this._playTone(300, 'triangle', 0.2, 0.12, 150);
  }

  hurt() {
    this._playTone(100, 'sawtooth', 0.25, 0.18, 50);
  }

  poison() {
    this._playTone(523, 'sine', 0.2, 0.1, 261);
  }

  coin() {
    this._playTone(987, 'sine', 0.15, 0.1, 1318);
  }

  victory() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => {
        this._playTone(f, 'triangle', 0.3, 0.12);
      }, i * 120);
    });
  }

  defeat() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [400, 320, 250, 180].forEach((f, i) => {
      setTimeout(() => {
        this._playTone(f, 'sawtooth', 0.35, 0.15);
      }, i * 150);
    });
  }

  click() {
    this._playTone(600, 'sine', 0.05, 0.05, 300);
  }

  power() {
    this._playTone(350, 'triangle', 0.4, 0.12, 700);
  }
}
