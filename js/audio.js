/* js/audio.js — Procedural Web Audio API sound effects (zero external assets needed) */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.ambientStarted = false;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx) {
        this.startAmbient();
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.05);
      }
    }

    startAmbient() {
      if (!this.ctx || this.ambientStarted) return;
      this.ambientStarted = true;
      try {
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(52, t);
        lfo.frequency.setValueAtTime(0.18, t);
        lfoGain.gain.setValueAtTime(4, t);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        gain.gain.setValueAtTime(0.055, t);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start();
        lfo.start();
      } catch (_) {}
    }

    playNoiseBurst(duration, lowHz, highHz, volume) {
      if (this.muted || !this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (lowHz + highHz) * 0.5;
      filter.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.value = volume;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();
    }

    playDoorCreak(opening) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(opening ? 140 : 210, t);
      osc.frequency.exponentialRampToValueAtTime(opening ? 240 : 105, t + 0.28);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.32);
    }

    playLockedRattle() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      this.playNoiseBurst(0.09, 240, 700, 0.24);
      setTimeout(() => this.playNoiseBurst(0.08, 220, 620, 0.18), 110);
    }

    playCurtainSwish() {
      this.unlock();
      this.playNoiseBurst(0.24, 900, 2600, 0.18);
    }

    playSwitchClick() {
      this.unlock();
      this.playNoiseBurst(0.045, 1600, 3800, 0.22);
    }

    playKnock() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const playThud = (delay) => {
        setTimeout(() => {
          if (this.muted || !this.ctx) return;
          const t = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(115, t);
          osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
          gain.gain.setValueAtTime(0.45, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          osc.connect(gain);
          gain.connect(this.master);
          osc.start(t);
          osc.stop(t + 0.15);
          this.playNoiseBurst(0.06, 180, 520, 0.22);
        }, delay);
      };
      playThud(0);
      playThud(220);
      playThud(440);
    }

    playFootstep(surface) {
      if (this.muted || !this.ctx) return;
      if (surface === 'tile') {
        this.playNoiseBurst(0.06, 700, 1900, 0.08);
      } else if (surface === 'concrete') {
        this.playNoiseBurst(0.07, 400, 1200, 0.09);
      } else {
        this.playNoiseBurst(0.08, 160, 520, 0.085);
      }
    }

    playStatic() {
      this.unlock();
      this.playNoiseBurst(0.32, 600, 3200, 0.16);
    }
  }

  global.SoundEngine = new SoundEngine();
})(window);
