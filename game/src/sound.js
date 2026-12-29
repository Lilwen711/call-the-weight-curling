// sound.js — every noise the rink makes, synthesised. No audio files:
// granite rumble is filtered noise that follows the fastest stone, brooms
// are a pulsed swish, a hit is three short inharmonic partials (the clack
// carries across a real rink), and scoring gets a warm two-note bell.

export class RinkSound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.swishGain = null;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;   // brown-ish, like ice under granite
      data[i] = last * 3.2;
    }
    this.noise = buf;

    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = buf; rumbleSrc.loop = true;
    const rumbleFilter = this.ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 420;
    this.rumbleGain = this.ctx.createGain(); this.rumbleGain.gain.value = 0;
    rumbleSrc.connect(rumbleFilter).connect(this.rumbleGain).connect(this.ctx.destination);
    rumbleSrc.start();

    const swishSrc = this.ctx.createBufferSource();
    swishSrc.buffer = buf; swishSrc.loop = true; swishSrc.playbackRate.value = 1.7;
    const swishFilter = this.ctx.createBiquadFilter();
    swishFilter.type = 'bandpass'; swishFilter.frequency.value = 2600; swishFilter.Q.value = 0.7;
    this.swishGain = this.ctx.createGain(); this.swishGain.gain.value = 0;
    swishSrc.connect(swishFilter).connect(this.swishGain).connect(this.ctx.destination);
    swishSrc.start();
  }

  // Called every frame with the fastest stone and whether brooms are down.
  bed(fastestSpeed, sweeping, doubleBroom, phase) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0
      : Math.min(0.3, Math.max(0, (fastestSpeed - 12) / 1500));
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    const pulse = 0.55 + 0.45 * Math.sin(phase * 22);
    const swish = this.muted || !sweeping ? 0 : (doubleBroom ? 0.16 : 0.1) * pulse;
    this.swishGain.gain.setTargetAtTime(swish, t, 0.05);
  }

  clack(impactSpeed) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const mag = Math.min(1, Math.max(0.12, impactSpeed / 430));
    for (const [freq, gain] of [[1240, 0.24], [2530, 0.14], [3980, 0.07]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq * (0.97 + Math.random() * 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(mag * gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.18);
    }
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(mag * 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp).connect(g).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.06);
  }

  release() { this.blip(196, 0.05, 0.05); }
  call() { this.blip(587, 0.07, 0.09); this.blip(880, 0.06, 0.12, 0.07); }
  made() { this.blip(784, 0.08, 0.14); this.blip(1047, 0.08, 0.2, 0.09); }
  missed() { this.blip(330, 0.06, 0.16); this.blip(262, 0.05, 0.22, 0.1); }

  score(points) {
    if (!this.ctx || this.muted) return;
    const notes = points === 0 ? [392, 392] : [523, 659, 784, 1047];
    notes.slice(0, Math.max(2, points + 1)).forEach((f, i) =>
      this.blip(f, 0.09, 0.34, i * 0.11));
  }

  blip(freq, gain, dur, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
}
