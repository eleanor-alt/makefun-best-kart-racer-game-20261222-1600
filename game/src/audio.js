// Tiny WebAudio synth: engine hum, drift squeal, item chimes and a marimba-ish
// island loop. No audio files — every sound is oscillators and filtered noise.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows speed.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = 'square';
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineSub.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain).connect(this.master);
      this.engineOsc.start(); this.engineSub.start();
    } catch { this.ctx = null; }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, freq) {
    if (!this.ctx || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }

  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14); }
  pickup() { this.tone(660, 0.12, 'triangle', 0.2); this.tone(990, 0.18, 'triangle', 0.2, null, 0.08); }
  boost() { this.noise(0.45, 0.22, 900); this.tone(300, 0.45, 'sawtooth', 0.1, 900); }
  spin() { this.tone(700, 0.6, 'square', 0.12, 140); }
  pop() { this.tone(520, 0.15, 'sine', 0.22, 980); }
  firefly() { this.tone(1200, 0.3, 'sine', 0.14, 1800); }
  lap() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.18, null, i * 0.1)); }
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.2, null, i * 0.16)); }

  /** Called every frame: engine pitch from speed, plus the background loop. */
  update(dt, speedRatio, racing) {
    if (!this.ctx) return;
    const target = racing ? 0.035 + Math.abs(speedRatio) * 0.05 : 0;
    this.engineGain.gain.value += (target - this.engineGain.gain.value) * 0.12;
    const pitch = 70 + Math.abs(speedRatio) * 240;
    this.engineOsc.frequency.value = pitch;
    this.engineSub.frequency.value = pitch * 0.5 + 2;
    this.engineFilter.frequency.value = 500 + Math.abs(speedRatio) * 1400;
    if (!racing || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.24;
      // A breezy C-major island riff, two bars, marimba plucks over a soft bass.
      const riff = [523, 659, 784, 659, 880, 784, 659, 587, 523, 659, 784, 1047, 880, 784, 659, 587];
      const bass = [131, 0, 196, 0, 175, 0, 196, 0, 131, 0, 196, 0, 147, 0, 196, 0];
      const i = this.noteIndex++ % riff.length;
      this.tone(riff[i], 0.22, 'triangle', 0.055);
      if (bass[i]) this.tone(bass[i], 0.3, 'sine', 0.09);
    }
  }
}
