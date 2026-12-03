import { clamp, lerp, smoothstep } from '../utils/math.js';

/**
 * Procedural Web Audio soundscape that morphs dynamically with scroll depth
 * and gravitational cursor pull (zero external audio files required).
 */
export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.padGain = null;
    this.subGain = null;
    this.windGain = null;
    this.dreamGain = null;
    this.filter = null;
    this.windFilter = null;
    this.subOsc = null;
    this.lastChimeTime = 0;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    // Master lowpass filter that seals shut at the Event Horizon
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 900;
    this.filter.Q.value = 0.7;
    this.filter.connect(this.masterGain);

    // 1) Ethereal harmonic pad (D2, A2, E3, F#3)
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.0;
    this.padGain.connect(this.filter);

    const padFreqs = [73.42, 110.0, 164.81, 185.0];
    padFreqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i - 1.5) * 4.5;
      const g = this.ctx.createGain();
      g.gain.value = i === 0 ? 0.14 : 0.045;
      osc.connect(g);
      g.connect(this.padGain);
      osc.start();
    });

    // 2) Deep Black Hole sub-bass rumble with slow beating dissonance
    this.subGain = this.ctx.createGain();
    this.subGain.gain.value = 0.0;
    this.subGain.connect(this.masterGain);

    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = 41.2;

    const subOsc2 = this.ctx.createOscillator();
    subOsc2.type = 'triangle';
    subOsc2.frequency.value = 43.1;

    const subMix2 = this.ctx.createGain();
    subMix2.gain.value = 0.28;

    this.subOsc.connect(this.subGain);
    subOsc2.connect(subMix2);
    subMix2.connect(this.subGain);
    this.subOsc.start();
    subOsc2.start();

    // 3) Bandpass cosmic wind reacting to gravitational pull
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 180;
    this.windFilter.Q.value = 2.4;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.0;
    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noise.start();

    // 4) Beyond-Horizon crystalline dream chord (A3, B3, E4, F#4)
    this.dreamGain = this.ctx.createGain();
    this.dreamGain.gain.value = 0.0;
    this.dreamGain.connect(this.masterGain);

    [220.0, 246.94, 329.63, 369.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (i - 1.5) * 3;
      const g = this.ctx.createGain();
      g.gain.value = 0.032;
      osc.connect(g);
      g.connect(this.dreamGain);
      osc.start();
    });
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.42 : 0.0001, now, 0.35);
    return this.enabled;
  }

  update(progress, cursorPull, isCaptured) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    const padLevel = smoothstep(0.08, 0.28, progress) * (1 - smoothstep(0.68, 0.86, progress));
    this.padGain.gain.setTargetAtTime(padLevel * 0.45, now, 0.18);

    const bhLevel = smoothstep(0.56, 0.74, progress) * (1 - smoothstep(0.84, 0.90, progress));
    this.subGain.gain.setTargetAtTime(
      bhLevel * 0.24 + cursorPull * 0.18 + (isCaptured ? 0.1 : 0),
      now,
      0.12
    );
    this.subOsc.frequency.setTargetAtTime(41.2 - cursorPull * 7, now, 0.15);

    const windLevel = bhLevel * 0.06 + cursorPull * 0.14 + (isCaptured ? 0.08 : 0);
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.1);
    this.windFilter.frequency.setTargetAtTime(
      140 + cursorPull * 520 + (isCaptured ? 240 : 0),
      now,
      0.1
    );

    const cutoff =
      lerp(320, 1400, smoothstep(0.15, 0.55, progress)) *
      (1 - smoothstep(0.80, 0.89, progress) * 0.86);
    this.filter.frequency.setTargetAtTime(Math.max(120, cutoff), now, 0.15);

    const dreamLevel = smoothstep(0.925, 0.985, progress);
    this.dreamGain.gain.setTargetAtTime(dreamLevel * 0.55, now, 0.25);
  }

  playChime(pitchNorm = 0.5) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastChimeTime < 0.07) return;
    this.lastChimeTime = now;

    const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
    const idx = clamp(Math.floor(pitchNorm * scale.length), 0, scale.length - 1);
    const freq = scale[idx];

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.7);
  }
}
