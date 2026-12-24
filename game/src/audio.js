// Tiny WebAudio synth: no audio files, every sound is an oscillator blip.
// The context is created on the first user gesture, as browsers require.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur = 0.12, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  coin() { this.tone(1180, 0.09, 'square', 0.08); this.tone(1760, 0.14, 'square', 0.07, null, 0.06); }
  pickup() { this.tone(660, 0.12, 'triangle', 0.18, 990); }
  deliver() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.2, null, i * 0.09)); }
  fanfare() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.22, null, i * 0.12)); }
  click() { this.tone(840, 0.05, 'square', 0.06); }
  buy() { this.tone(880, 0.1, 'triangle', 0.18); this.tone(1320, 0.16, 'triangle', 0.18, null, 0.08); }
  denied() { this.tone(220, 0.18, 'sawtooth', 0.1, 160); }
  bump() { this.tone(120, 0.1, 'sine', 0.22, 70); }
  step() { this.tone(180 + Math.random() * 60, 0.04, 'sine', 0.03); }
  horn() { this.tone(440, 0.22, 'square', 0.12); this.tone(554, 0.22, 'square', 0.1); }

  // Scooter engine: a sawtooth whose pitch follows road speed.
  setEngine(on, speedRatio = 0) {
    if (!this.ctx) return;
    if (on && !this.engineOsc && !this.muted) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineGain.gain.value = 0.035;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 700;
      this.engineOsc.connect(filter); filter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
    }
    if (this.engineOsc) {
      this.engineOsc.frequency.value = 55 + speedRatio * 150;
      if (!on) {
        const osc = this.engineOsc;
        this.engineGain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);
        setTimeout(() => { try { osc.stop(); } catch (e) { /* already stopped */ } }, 200);
        this.engineOsc = null; this.engineGain = null;
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setEngine(false);
    return this.muted;
  }
}
