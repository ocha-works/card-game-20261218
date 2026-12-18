// Tiny WebAudio synth: no audio files, everything is generated.
// Sound is off until the player enables it (button or M key), which also
// satisfies browser autoplay rules — the context is created on a gesture.

export class SoundBank {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled && !this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.ctx = new AudioCtor();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.enabled) this.tone(660, 0.09, 'sine', 0.12);
    return this.enabled;
  }

  tone(freq, seconds, type = 'sine', gain = 0.1, delay = 0, slideTo = null) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  selectCard() { this.tone(520, 0.06, 'triangle', 0.08); }
  playCard() {
    this.tone(300, 0.12, 'triangle', 0.14, 0, 520);
    this.tone(880, 0.08, 'sine', 0.07, 0.05);
  }
  opponentCard() { this.tone(240, 0.14, 'sawtooth', 0.05, 0, 180); }
  laneWin() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.11, i * 0.07)); }
  laneLose() { [392, 330, 262].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.1, i * 0.08)); }
  hurt() { this.tone(140, 0.22, 'square', 0.08, 0, 90); }
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.12, i * 0.13)); }
  defeat() { [440, 392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.11, i * 0.18)); }
  invalid() { this.tone(180, 0.1, 'square', 0.06); }
}
