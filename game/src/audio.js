// STARFORGE SALVAGE — audio.js
// One job: every sound the game makes, synthesized live with WebAudio. No audio files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
    this.musicOn = false;
  }

  // Browsers only allow audio after a user gesture; call from the first input.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  shoot() { this.tone(880, 0.09, 'square', 0.10, 220); }
  enemyShoot() { this.tone(320, 0.12, 'sawtooth', 0.07, 140); }
  explosion(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1400);
    this.tone(big ? 120 : 160, 0.35, 'sine', 0.4, 40);
  }
  hit() { this.noise(0.22, 0.4, 700); this.tone(220, 0.3, 'sawtooth', 0.25, 55); }
  graze() { this.tone(1560, 0.06, 'sine', 0.08, 2100); }
  pickup() { this.tone(660, 0.08, 'sine', 0.16); setTimeout(() => this.tone(990, 0.12, 'sine', 0.16), 70); }
  dash() { this.noise(0.14, 0.18, 2400); }
  waveHorn() {
    this.tone(196, 0.35, 'triangle', 0.22);
    setTimeout(() => this.tone(294, 0.4, 'triangle', 0.22), 140);
  }
  upgrade() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.18), i * 80)); }
  gameOver() { [392, 311, 233, 175].forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'triangle', 0.2), i * 190)); }
  click() { this.tone(740, 0.05, 'square', 0.08); }

  // A slow bass pulse under play: called from the main loop with elapsed seconds.
  musicTick(dt, playing) {
    if (!this.ctx || this.muted) return;
    this.musicOn = playing;
    if (!playing) return;
    this.musicTimer += dt;
    const stepDur = 0.42;
    while (this.musicTimer >= stepDur) {
      this.musicTimer -= stepDur;
      const bassLine = [55, 0, 65.4, 0, 49, 0, 58.3, 73.4];
      const note = bassLine[this.musicStep % bassLine.length];
      if (note) this.tone(note, 0.36, 'triangle', 0.10);
      if (this.musicStep % 4 === 2) this.tone(1100, 0.03, 'square', 0.03);
      this.musicStep += 1;
    }
  }
}
