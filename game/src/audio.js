// audio.js — every sound in the game is synthesised here with WebAudio: no
// audio files, no copyrighted samples. Whistle, kick thump, crowd cheer,
// tackle thud and UI blip are all built from oscillators and filtered noise.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.cheerNoise = null;
  }

  // Browsers only allow audio after a user gesture; call from a click/keydown.
  unlock() {
    try {
      if (!this.context) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') void this.context.resume();
    } catch {
      // Audio is decoration: a failure here must never stop the game.
    }
  }

  get ready() {
    return Boolean(this.context && this.context.state === 'running');
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _noiseBuffer(seconds) {
    if (this.cheerNoise && this.cheerNoise.duration >= seconds) return this.cheerNoise;
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.cheerNoise = buffer;
    return buffer;
  }

  _tone({ type = 'sine', from = 440, to = null, seconds = 0.15, gain = 0.3, when = 0 }) {
    if (!this.ready) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  _noiseBurst({ seconds = 0.12, gain = 0.4, frequency = 1200, type = 'lowpass', when = 0 }) {
    if (!this.ready) return;
    const t0 = this.context.currentTime + when;
    const source = this.context.createBufferSource();
    source.buffer = this._noiseBuffer(seconds + 0.1);
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start(t0);
    source.stop(t0 + seconds + 0.05);
  }

  // A referee whistle: two short blasts with a fast vibrato.
  whistle(blasts = 2) {
    if (!this.ready) return;
    for (let i = 0; i < blasts; i++) {
      const when = i * 0.28;
      this._tone({ type: 'square', from: 2350, to: 2150, seconds: 0.22, gain: 0.16, when });
      this._tone({ type: 'sine', from: 2650, to: 2450, seconds: 0.22, gain: 0.1, when });
    }
  }

  // A kicked ball: low thump plus a short turf swish.
  kick(power = 0.5) {
    this._tone({ type: 'sine', from: 150, to: 55, seconds: 0.12, gain: 0.25 + 0.35 * power });
    this._noiseBurst({ seconds: 0.07, gain: 0.18 * power + 0.05, frequency: 900 });
  }

  // A short pass tick.
  passTick() {
    this._tone({ type: 'sine', from: 320, to: 180, seconds: 0.07, gain: 0.18 });
  }

  // A tackle thud.
  tackleThud() {
    this._noiseBurst({ seconds: 0.1, gain: 0.3, frequency: 500 });
  }

  // The crowd roars: band-passed noise swelling for two seconds, plus a
  // rising whistle underneath when the home side scores.
  crowdCheer(big = true) {
    if (!this.ready) return;
    const t0 = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this._noiseBuffer(2.6);
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 950;
    filter.Q.value = 0.6;
    const amp = this.context.createGain();
    const peak = big ? 0.5 : 0.3;
    amp.gain.setValueAtTime(0.02, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + 0.25);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + 2.4);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start(t0);
    source.stop(t0 + 2.5);
    if (big) this._tone({ type: 'sine', from: 700, to: 1400, seconds: 0.5, gain: 0.06, when: 0.1 });
  }

  // A soft groan when the away side scores.
  crowdGroan() {
    this._noiseBurst({ seconds: 1.1, gain: 0.2, frequency: 420, type: 'bandpass' });
    this._tone({ type: 'sine', from: 300, to: 140, seconds: 0.9, gain: 0.08 });
  }

  // A UI blip for menus and the full-time whistle's tail.
  blip() {
    this._tone({ type: 'sine', from: 660, to: 880, seconds: 0.09, gain: 0.15 });
  }
}
