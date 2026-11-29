// Gravity Workshop — audio.js
// One job: tiny synthesized sound effects with WebAudio. No audio files,
// nothing fetched: every sound is an oscillator shaped in code.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type, gain) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.5), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  place() { this.tone(520, 0.08, 'triangle', 0.12); }
  erase() { this.tone(220, 0.12, 'sawtooth', 0.08); }
  snap() {
    this.tone(140, 0.18, 'square', 0.14);
    this.tone(90, 0.22, 'sawtooth', 0.1);
  }
  thud(strength) {
    if (strength < 0.25) return;
    this.tone(70 + strength * 40, 0.12, 'sine', 0.1 + strength * 0.16);
  }
  star() {
    this.tone(660, 0.12, 'triangle', 0.14);
    setTimeout(() => this.tone(880, 0.16, 'triangle', 0.14), 110);
    setTimeout(() => this.tone(1320, 0.22, 'triangle', 0.12), 230);
  }
}
