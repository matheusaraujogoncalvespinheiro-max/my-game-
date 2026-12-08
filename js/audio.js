/* js/audio.js — Procedural Realistic Web Audio API sound effects (zero external assets needed) */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.master = null;
      this.ambientStarted = false;
      this.freezerDesired = false;
      this.freezerNodes = null;
      this.showerDesired = false;
      this.showerNodes = null;
      this.sinkDesired = false;
      this.sinkNodes = null;
      this.genDesired = false;
      this.genVol = 0.22;
      this.genNodes = null;
      this._noiseLoopBuf = null;
    }

    unlock() {
      if (this.muted) return;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.48;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx) {
        this.startAmbient();
      }
      if (this.freezerDesired && !this.freezerNodes && this.ctx) {
        this._startFreezerNodes();
      }
      if (this.showerDesired && !this.showerNodes && this.ctx) {
        this._startShowerNodes();
      }
      if (this.sinkDesired && !this.sinkNodes && this.ctx) {
        this._startSinkNodes();
      }
      if (this.genDesired && !this.genNodes && this.ctx) {
        this._startGenNodes();
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.05);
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
        gain.gain.setValueAtTime(0.05, t);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start();
        lfo.start();
      } catch (_) {}
    }

    _getLoopingPinkNoiseBuffer() {
      if (this._noiseLoopBuf && this._noiseLoopBuf.sampleRate === this.ctx.sampleRate) {
        return this._noiseLoopBuf;
      }
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      // Paul Kellet pink-noise approximation for smooth natural air/fan sound
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
      // Crossfade edges for click-free seamless looping
      const fade = Math.min(2048, len >> 4);
      for (let i = 0; i < fade; i++) {
        const a = i / fade;
        data[i] = data[i] * a + data[len - fade + i] * (1 - a);
      }
      this._noiseLoopBuf = buf;
      return buf;
    }

    playNoiseBurst(duration, lowHz, highHz, volume, delaySec = 0) {
      if (this.muted || !this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.42));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (lowHz + highHz) * 0.5;
      filter.Q.value = Math.max(0.7, ((lowHz + highHz) * 0.5) / Math.max(80, highHz - lowHz));

      const gain = this.ctx.createGain();
      gain.gain.value = volume;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(this.ctx.currentTime + delaySec);
    }

    // Crisp mechanical brass latch / handle click
    _playLatchClick(delaySec, freqBase, volume) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime + delaySec;

      // Sharp filtered metallic transient
      this.playNoiseBurst(0.022, freqBase * 0.65, freqBase * 1.65, volume * 0.95, delaySec);

      // Two short inharmonic metallic latch partials
      [1.0, 1.63].forEach((mult, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freqBase * mult, t);
        osc.frequency.exponentialRampToValueAtTime(freqBase * mult * 0.72, t + 0.026);
        g.gain.setValueAtTime(volume * (idx === 0 ? 0.32 : 0.18), t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.028);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.032);
      });
    }

    // Solid wooden door-into-frame impact thud
    _playWoodThud(delaySec, freqStart, freqEnd, volume) {
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime + delaySec;

      // Low resonant wooden body punch
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, t);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, t + 0.11);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(volume, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.15);

      // Woody knock noise component
      this.playNoiseBurst(0.075, 110, 480, volume * 0.62, delaySec);
    }

    // Authentic stick-slip wooden door hinge creak + air movement whoosh
    _playStickSlipCreak(delaySec, duration, pitchScale, volume) {
      if (this.muted || !this.ctx) return;
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);

      // Synthesize organic stick-slip micro-impulses (real hinges stick and slip discretely)
      let phase = 0;
      let envPulse = 0;
      const phaseJitter = Math.random() * 6.28;
      for (let i = 0; i < len; i++) {
        const u = i / len;
        // Natural hinge angular-velocity modulation (speeds up then slows down)
        const rateHz = (46 + 34 * Math.sin(u * Math.PI * 1.25 + 0.25) + 14 * Math.sin(u * 13.0 + phaseJitter)) * pitchScale;
        phase += Math.max(20, rateHz) / sr;
        if (phase >= 1.0) {
          phase -= 1.0;
          envPulse = 0.72 + Math.random() * 0.55;
        }
        // Sharp woody slip impulse with fast decay
        const slip = envPulse * (Math.random() * 0.22 + 0.88) * (phase < 0.18 ? 1.0 : -0.32);
        envPulse *= 0.92;
        // Overall smooth creak swell envelope
        const macroEnv = Math.sin(Math.min(1, u) * Math.PI) * (0.7 + 0.3 * Math.sin(u * Math.PI * 3.0));
        data[i] = slip * macroEnv;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const t = this.ctx.currentTime + delaySec;
      const creakOut = this.ctx.createGain();
      creakOut.gain.setValueAtTime(0.001, t);
      creakOut.gain.linearRampToValueAtTime(volume, t + 0.045);
      creakOut.gain.setValueAtTime(volume * 0.92, t + duration * 0.65);
      creakOut.gain.exponentialRampToValueAtTime(0.001, t + duration);
      creakOut.connect(this.master);

      // Parallel wooden door & brass hinge resonant formants
      const formants = [
        { freq: 410 * pitchScale, Q: 6.5, gain: 0.72 },
        { freq: 920 * pitchScale, Q: 9.0, gain: 0.52 },
        { freq: 1680 * pitchScale, Q: 11.0, gain: 0.24 }
      ];
      formants.forEach((fm) => {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fm.freq, t);
        bp.frequency.linearRampToValueAtTime(fm.freq * 0.91, t + duration);
        bp.Q.value = fm.Q;
        const fg = this.ctx.createGain();
        fg.gain.value = fm.gain;
        src.connect(bp);
        bp.connect(fg);
        fg.connect(creakOut);
      });

      src.start(t);

      // Subtle door-swing air whoosh layer underneath
      const whooshLen = Math.max(1, Math.floor(sr * (duration * 0.95)));
      const wBuf = this.ctx.createBuffer(1, whooshLen, sr);
      const wData = wBuf.getChannelData(0);
      for (let i = 0; i < whooshLen; i++) {
        const u = i / whooshLen;
        wData[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const wSrc = this.ctx.createBufferSource();
      wSrc.buffer = wBuf;
      const wFilter = this.ctx.createBiquadFilter();
      wFilter.type = 'bandpass';
      wFilter.frequency.setValueAtTime(220, t);
      wFilter.frequency.linearRampToValueAtTime(360, t + duration * 0.45);
      wFilter.frequency.linearRampToValueAtTime(160, t + duration * 0.95);
      wFilter.Q.value = 0.9;
      const wGain = this.ctx.createGain();
      wGain.gain.value = volume * 0.36;
      wSrc.connect(wFilter);
      wFilter.connect(wGain);
      wGain.connect(this.master);
      wSrc.start(t);
    }

    // Realistic Door Opening & Closing Sound (handle latch + wooden creak + solid closing thud)
    playDoorCreak(opening, style = 'wood') {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const isHeavy = style === 'heavy';
      const v = 0.94 + Math.random() * 0.12;

      if (opening) {
        // 1. Brass lever handle pressed down (*clik*)
        this._playLatchClick(0.0, (isHeavy ? 2450 : 2950) * v, isHeavy ? 0.28 : 0.23);
        // 2. Latch bolt retracting from strike plate (*clack*)
        this._playLatchClick(0.058, (isHeavy ? 1850 : 2250) * v, isHeavy ? 0.32 : 0.27);
        // 3. Door leaf unsealing from jamb (soft wooden release bump)
        this._playWoodThud(0.088, isHeavy ? 102 : 128, isHeavy ? 42 : 52, isHeavy ? 0.18 : 0.13);
        // 4. Authentic stick-slip wooden hinge creak + door swing air whoosh
        this._playStickSlipCreak(0.105, isHeavy ? 0.56 : 0.44, (isHeavy ? 0.84 : 1.02) * v, isHeavy ? 0.34 : 0.27);
        // 5. Gentle lever spring return click
        this._playLatchClick(0.42, 3450 * v, 0.11);
      } else {
        // 1. Short door swing whoosh + subtle closing hinge groan
        this._playStickSlipCreak(0.0, isHeavy ? 0.26 : 0.22, (isHeavy ? 0.78 : 0.94) * v, isHeavy ? 0.20 : 0.16);
        // 2. Solid wooden impact against door jamb (*THUMP*)
        this._playWoodThud(0.21, isHeavy ? 108 : 134, isHeavy ? 34 : 44, isHeavy ? 0.54 : 0.42);
        // 3. Subtle secondary frame settle bounce
        this._playWoodThud(0.242, isHeavy ? 88 : 110, 38, isHeavy ? 0.16 : 0.12);
        // 4. Crisp metallic latch catching into strike plate (*CLACK*)
        this._playLatchClick(0.248, (isHeavy ? 2200 : 2650) * v, isHeavy ? 0.34 : 0.28);
        this._playLatchClick(0.292, 3550 * v, 0.12);
      }
    }

    // Fridge magnetic rubber gasket suction open / cushioned seal close
    playFridgeDoor(opening) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const sr = this.ctx.sampleRate;

      if (opening) {
        // Magnetic rubber seal suction peel (*fshhh-pop*)
        const len = Math.floor(sr * 0.22);
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const u = i / len;
          data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI) * (0.6 + 0.4 * u);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(280, t);
        bp.frequency.exponentialRampToValueAtTime(1150, t + 0.14);
        bp.frequency.exponentialRampToValueAtTime(520, t + 0.22);
        bp.Q.value = 1.8;
        const g = this.ctx.createGain();
        g.gain.value = 0.26;
        src.connect(bp);
        bp.connect(g);
        g.connect(this.master);
        src.start(t);

        // Soft rubbery pop release + cold air rush + tiny relay click
        this._playWoodThud(0.03, 95, 48, 0.18);
        this.playNoiseBurst(0.28, 1100, 3200, 0.11, 0.07);
        this._playLatchClick(0.08, 3200, 0.12);
      } else {
        // Air compression puff + cushioned rubber gasket seal thump
        this.playNoiseBurst(0.09, 160, 620, 0.14, 0.0);
        this._playWoodThud(0.11, 102, 38, 0.38);
        this.playNoiseBurst(0.11, 320, 980, 0.11, 0.13);
      }
    }

    // Continuous Freezer / Refrigerator Compressor Motor Hum (ON while fridge open, OFF when closed)
    setFreezerMotor(active) {
      this.freezerDesired = !!active;
      if (this.freezerDesired) {
        this.unlock();
        if (!this.ctx || this.freezerNodes) return;
        this._startFreezerNodes();
      } else {
        this._stopFreezerNodes();
      }
    }

    _startFreezerNodes() {
      if (!this.ctx || this.freezerNodes) return;
      try {
        const t = this.ctx.currentTime;

        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.0001, t);
        outGain.gain.linearRampToValueAtTime(0.30, t + 0.24);
        outGain.connect(this.master);

        // Compressor warm lowpass + metallic casing resonance
        const compFilter = this.ctx.createBiquadFilter();
        compFilter.type = 'lowpass';
        compFilter.frequency.setValueAtTime(340, t);
        compFilter.Q.value = 1.8;

        const compPeak = this.ctx.createBiquadFilter();
        compPeak.type = 'peaking';
        compPeak.frequency.setValueAtTime(180, t);
        compPeak.Q.value = 2.6;
        compPeak.gain.value = 6.0;

        // Compressor gain with subtle mechanical motor vibration LFO
        const compGain = this.ctx.createGain();
        compGain.gain.setValueAtTime(0.52, t);

        const vibLfo = this.ctx.createOscillator();
        const vibGain = this.ctx.createGain();
        vibLfo.type = 'sine';
        vibLfo.frequency.setValueAtTime(3.8, t);
        vibGain.gain.setValueAtTime(0.055, t);
        vibLfo.connect(vibGain);
        vibGain.connect(compGain.gain);

        // 60Hz AC compressor motor fundamental + 120Hz electro-mechanical buzz + sub body
        const osc60 = this.ctx.createOscillator();
        osc60.type = 'sawtooth';
        osc60.frequency.setValueAtTime(59.6, t);
        const g60 = this.ctx.createGain();
        g60.gain.value = 0.42;

        const osc120 = this.ctx.createOscillator();
        osc120.type = 'triangle';
        osc120.frequency.setValueAtTime(120.3, t);
        const g120 = this.ctx.createGain();
        g120.gain.value = 0.48;

        const oscSub = this.ctx.createOscillator();
        oscSub.type = 'sine';
        oscSub.frequency.setValueAtTime(60.0, t);
        const gSub = this.ctx.createGain();
        gSub.gain.value = 0.55;

        osc60.connect(g60);   g60.connect(compFilter);
        osc120.connect(g120); g120.connect(compFilter);
        oscSub.connect(gSub); gSub.connect(compFilter);

        compFilter.connect(compPeak);
        compPeak.connect(compGain);
        compGain.connect(outGain);

        // Evaporator fan hum + cold freezer air circulation hiss (looping pink noise)
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this._getLoopingPinkNoiseBuffer();
        noiseSrc.loop = true;

        const fanBand = this.ctx.createBiquadFilter();
        fanBand.type = 'bandpass';
        fanBand.frequency.setValueAtTime(290, t);
        fanBand.Q.value = 1.6;
        const fanGain = this.ctx.createGain();
        fanGain.gain.value = 0.45;

        const coldAirBand = this.ctx.createBiquadFilter();
        coldAirBand.type = 'bandpass';
        coldAirBand.frequency.setValueAtTime(1550, t);
        coldAirBand.Q.value = 0.95;
        const coldAirGain = this.ctx.createGain();
        coldAirGain.gain.value = 0.22;

        noiseSrc.connect(fanBand);
        fanBand.connect(fanGain);
        fanGain.connect(outGain);

        noiseSrc.connect(coldAirBand);
        coldAirBand.connect(coldAirGain);
        coldAirGain.connect(outGain);

        // Slow subtle airflow fluctuation
        const airLfo = this.ctx.createOscillator();
        const airLfoGain = this.ctx.createGain();
        airLfo.type = 'sine';
        airLfo.frequency.setValueAtTime(0.42, t);
        airLfoGain.gain.setValueAtTime(32, t);
        airLfo.connect(airLfoGain);
        airLfoGain.connect(compFilter.frequency);

        osc60.start(t);
        osc120.start(t);
        oscSub.start(t);
        vibLfo.start(t);
        airLfo.start(t);
        noiseSrc.start(t);

        this.freezerNodes = {
          outGain,
          osc60,
          osc120,
          oscSub,
          vibLfo,
          airLfo,
          noiseSrc
        };
      } catch (_) {}
    }

    _stopFreezerNodes() {
      const nodes = this.freezerNodes;
      if (!nodes || !this.ctx) {
        this.freezerNodes = null;
        return;
      }
      this.freezerNodes = null;
      try {
        const t = this.ctx.currentTime;
        // Brief compressor spin-down + smooth fade to zero (zero clicks, full stop!)
        nodes.outGain.gain.cancelScheduledValues(t);
        nodes.outGain.gain.setValueAtTime(Math.max(0.0001, nodes.outGain.gain.value), t);
        nodes.outGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

        nodes.osc60.frequency.setValueAtTime(59.6, t);
        nodes.osc60.frequency.exponentialRampToValueAtTime(38, t + 0.18);
        nodes.osc120.frequency.setValueAtTime(120.3, t);
        nodes.osc120.frequency.exponentialRampToValueAtTime(76, t + 0.18);
        nodes.oscSub.frequency.setValueAtTime(60.0, t);
        nodes.oscSub.frequency.exponentialRampToValueAtTime(38, t + 0.18);

        const stopAt = t + 0.21;
        nodes.osc60.stop(stopAt);
        nodes.osc120.stop(stopAt);
        nodes.oscSub.stop(stopAt);
        nodes.vibLfo.stop(stopAt);
        nodes.airLfo.stop(stopAt);
        nodes.noiseSrc.stop(stopAt);

        setTimeout(() => {
          try { nodes.outGain.disconnect(); } catch (_) {}
        }, 280);
      } catch (_) {}
    }

    playLockedRattle() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      this._playLatchClick(0.0, 2200, 0.26);
      this._playWoodThud(0.02, 130, 62, 0.16);
      this._playLatchClick(0.115, 2050, 0.22);
      this._playWoodThud(0.13, 120, 58, 0.14);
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

    // Realistic Toilet Flush Sound (lever click -> swirling water rush -> suction glug -> tank refill hiss)
    playToiletFlush() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const sr = this.ctx.sampleRate;

      // 1. Chrome lever clunk & tank flapper release
      this._playLatchClick(0.0, 2400, 0.22);
      this._playWoodThud(0.035, 145, 72, 0.16);

      // 2. Swirling water rush down the porcelain bowl (0.06s -> 2.15s)
      const rushDur = 2.15;
      const rLen = Math.floor(sr * rushDur);
      const rBuf = this.ctx.createBuffer(1, rLen, sr);
      const rData = rBuf.getChannelData(0);
      for (let i = 0; i < rLen; i++) {
        const u = i / rLen;
        const swell = Math.sin(Math.min(1, u * 1.15) * Math.PI);
        const swirlMod = 0.78 + 0.22 * Math.sin(u * 42.0);
        rData[i] = (Math.random() * 2 - 1) * swell * swirlMod;
      }
      const rSrc = this.ctx.createBufferSource();
      rSrc.buffer = rBuf;

      const rBand = this.ctx.createBiquadFilter();
      rBand.type = 'bandpass';
      rBand.frequency.setValueAtTime(420, t + 0.06);
      rBand.frequency.exponentialRampToValueAtTime(1420, t + 0.52);
      rBand.frequency.exponentialRampToValueAtTime(340, t + 1.85);
      rBand.frequency.exponentialRampToValueAtTime(190, t + 2.15);
      rBand.Q.value = 1.1;

      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(0.001, t + 0.06);
      rGain.gain.linearRampToValueAtTime(0.42, t + 0.34);
      rGain.gain.setValueAtTime(0.38, t + 1.25);
      rGain.gain.exponentialRampToValueAtTime(0.001, t + 2.20);

      rSrc.connect(rBand);
      rBand.connect(rGain);
      rGain.connect(this.master);
      rSrc.start(t + 0.06);

      // 3. Siphon vortex suction glug/gurgle (1.15s -> 2.05s)
      [1.18, 1.42, 1.66, 1.86].forEach((delay, idx) => {
        const gOsc = this.ctx.createOscillator();
        const gGain = this.ctx.createGain();
        const gFilt = this.ctx.createBiquadFilter();
        gOsc.type = 'triangle';
        const f0 = 230 - idx * 24;
        gOsc.frequency.setValueAtTime(f0, t + delay);
        gOsc.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + delay + 0.14);
        gFilt.type = 'bandpass';
        gFilt.frequency.value = f0 * 1.4;
        gFilt.Q.value = 3.2;
        gGain.gain.setValueAtTime(0.001, t + delay);
        gGain.gain.linearRampToValueAtTime(0.18 - idx * 0.025, t + delay + 0.03);
        gGain.gain.exponentialRampToValueAtTime(0.0008, t + delay + 0.16);
        gOsc.connect(gFilt);
        gFilt.connect(gGain);
        gGain.connect(this.master);
        gOsc.start(t + delay);
        gOsc.stop(t + delay + 0.18);
      });

      // 4. Cistern tank refill pressurized water hiss (1.65s -> 3.80s) + float valve click
      const fillDur = 2.15;
      const fLen = Math.floor(sr * fillDur);
      const fBuf = this.ctx.createBuffer(1, fLen, sr);
      const fData = fBuf.getChannelData(0);
      for (let i = 0; i < fLen; i++) {
        const u = i / fLen;
        const env = Math.min(1, u * 6) * Math.max(0, 1 - Math.pow(u, 2.2));
        fData[i] = (Math.random() * 2 - 1) * env;
      }
      const fSrc = this.ctx.createBufferSource();
      fSrc.buffer = fBuf;
      const fBand = this.ctx.createBiquadFilter();
      fBand.type = 'bandpass';
      fBand.frequency.setValueAtTime(3400, t + 1.65);
      fBand.frequency.linearRampToValueAtTime(4400, t + 3.75);
      fBand.Q.value = 1.4;
      const fGain = this.ctx.createGain();
      fGain.gain.value = 0.13;
      fSrc.connect(fBand);
      fBand.connect(fGain);
      fGain.connect(this.master);
      fSrc.start(t + 1.65);

      this._playLatchClick(3.75, 2900, 0.08);
    }

    // Continuous Realistic Shower Water Spray & Porcelain Tub Splash (ON/OFF)
    setShowerWater(active) {
      this.showerDesired = !!active;
      if (this.showerDesired) {
        this.unlock();
        if (!this.ctx || this.showerNodes) return;
        this._startShowerNodes();
      } else {
        this._stopShowerNodes();
      }
    }

    _startShowerNodes() {
      if (!this.ctx || this.showerNodes) return;
      try {
        const t = this.ctx.currentTime;
        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.0001, t);
        outGain.gain.linearRampToValueAtTime(0.32, t + 0.25);
        outGain.connect(this.master);

        const src = this.ctx.createBufferSource();
        src.buffer = this._getLoopingPinkNoiseBuffer();
        src.loop = true;

        // Crisp overhead shower nozzle spray hiss
        const sprayFilt = this.ctx.createBiquadFilter();
        sprayFilt.type = 'bandpass';
        sprayFilt.frequency.setValueAtTime(2850, t);
        sprayFilt.Q.value = 0.72;
        const sprayGain = this.ctx.createGain();
        sprayGain.gain.value = 0.55;

        // Warm splashing body hitting the hollow ceramic bathtub
        const tubFilt = this.ctx.createBiquadFilter();
        tubFilt.type = 'bandpass';
        tubFilt.frequency.setValueAtTime(760, t);
        tubFilt.Q.value = 1.05;
        const tubGain = this.ctx.createGain();
        tubGain.gain.value = 0.45;

        const splashLfo = this.ctx.createOscillator();
        const splashLfoGain = this.ctx.createGain();
        splashLfo.type = 'sine';
        splashLfo.frequency.setValueAtTime(5.2, t);
        splashLfoGain.gain.setValueAtTime(95, t);
        splashLfo.connect(splashLfoGain);
        splashLfoGain.connect(tubFilt.frequency);

        src.connect(sprayFilt); sprayFilt.connect(sprayGain); sprayGain.connect(outGain);
        src.connect(tubFilt);   tubFilt.connect(tubGain);     tubGain.connect(outGain);

        src.start(t);
        splashLfo.start(t);
        this.showerNodes = { outGain, src, splashLfo };
      } catch (_) {}
    }

    _stopShowerNodes() {
      const nodes = this.showerNodes;
      if (!nodes || !this.ctx) {
        this.showerNodes = null;
        return;
      }
      this.showerNodes = null;
      try {
        const t = this.ctx.currentTime;
        nodes.outGain.gain.cancelScheduledValues(t);
        nodes.outGain.gain.setValueAtTime(Math.max(0.0001, nodes.outGain.gain.value), t);
        nodes.outGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        nodes.src.stop(t + 0.25);
        nodes.splashLfo.stop(t + 0.25);
        setTimeout(() => {
          try { nodes.outGain.disconnect(); } catch (_) {}
        }, 320);
      } catch (_) {}
    }

    // Continuous Realistic Bathroom Sink Faucet Water Stream & Basin Splash (ON/OFF)
    setSinkWater(active) {
      this.sinkDesired = !!active;
      if (this.sinkDesired) {
        this.unlock();
        if (!this.ctx || this.sinkNodes) return;
        this._startSinkNodes();
      } else {
        this._stopSinkNodes();
      }
    }

    _startSinkNodes() {
      if (!this.ctx || this.sinkNodes) return;
      try {
        const t = this.ctx.currentTime;
        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.0001, t);
        outGain.gain.linearRampToValueAtTime(0.24, t + 0.16);
        outGain.connect(this.master);

        const src = this.ctx.createBufferSource();
        src.buffer = this._getLoopingPinkNoiseBuffer();
        src.loop = true;

        // Crisp faucet aerator stream hiss
        const streamFilt = this.ctx.createBiquadFilter();
        streamFilt.type = 'bandpass';
        streamFilt.frequency.setValueAtTime(3400, t);
        streamFilt.Q.value = 1.1;
        const streamGain = this.ctx.createGain();
        streamGain.gain.value = 0.45;

        // Ceramic sink basin splash resonance
        const basinFilt = this.ctx.createBiquadFilter();
        basinFilt.type = 'bandpass';
        basinFilt.frequency.setValueAtTime(1180, t);
        basinFilt.Q.value = 2.2;
        const basinGain = this.ctx.createGain();
        basinGain.gain.value = 0.52;

        const rippleLfo = this.ctx.createOscillator();
        const rippleLfoGain = this.ctx.createGain();
        rippleLfo.type = 'sine';
        rippleLfo.frequency.setValueAtTime(7.4, t);
        rippleLfoGain.gain.setValueAtTime(160, t);
        rippleLfo.connect(rippleLfoGain);
        rippleLfoGain.connect(basinFilt.frequency);

        src.connect(streamFilt); streamFilt.connect(streamGain); streamGain.connect(outGain);
        src.connect(basinFilt);  basinFilt.connect(basinGain);   basinGain.connect(outGain);

        src.start(t);
        rippleLfo.start(t);
        this.sinkNodes = { outGain, src, rippleLfo };
      } catch (_) {}
    }

    _stopSinkNodes() {
      const nodes = this.sinkNodes;
      if (!nodes || !this.ctx) {
        this.sinkNodes = null;
        return;
      }
      this.sinkNodes = null;
      try {
        const t = this.ctx.currentTime;
        nodes.outGain.gain.cancelScheduledValues(t);
        nodes.outGain.gain.setValueAtTime(Math.max(0.0001, nodes.outGain.gain.value), t);
        nodes.outGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        nodes.src.stop(t + 0.20);
        nodes.rippleLfo.stop(t + 0.20);
        setTimeout(() => {
          try { nodes.outGain.disconnect(); } catch (_) {}
        }, 260);
      } catch (_) {}
    }

    // Continuous 3D Gasoline Power Generator Engine Chug (distance-attenuated; stops on blackout!)
    setGeneratorSound(active, targetVol = 0.22) {
      this.genDesired = !!active;
      this.genVol = Math.max(0.0001, Math.min(0.45, targetVol));
      if (this.genDesired) {
        if (!this.ctx) return; // starts once user unlocks audio
        if (!this.genNodes) {
          this._startGenNodes();
        } else {
          this.genNodes.outGain.gain.setTargetAtTime(this.genVol, this.ctx.currentTime, 0.15);
        }
      } else {
        this._stopGenNodes();
      }
    }

    _startGenNodes() {
      if (!this.ctx || this.genNodes) return;
      try {
        const t = this.ctx.currentTime;
        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.0001, t);
        outGain.gain.linearRampToValueAtTime(this.genVol, t + 0.35);
        outGain.connect(this.master);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(240, t);
        lp.Q.value = 2.4;

        // 4-stroke engine cylinder firing chug modulation (~16.5 Hz)
        const chugGain = this.ctx.createGain();
        chugGain.gain.setValueAtTime(0.55, t);
        const chugLfo = this.ctx.createOscillator();
        const chugLfoGain = this.ctx.createGain();
        chugLfo.type = 'sine';
        chugLfo.frequency.setValueAtTime(16.5, t);
        chugLfoGain.gain.setValueAtTime(0.24, t);
        chugLfo.connect(chugLfoGain);
        chugLfoGain.connect(chugGain.gain);

        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(44, t);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(88.5, t);

        osc1.connect(lp);
        osc2.connect(lp);
        lp.connect(chugGain);
        chugGain.connect(outGain);

        // Mechanical exhaust air rumble
        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this._getLoopingPinkNoiseBuffer();
        noiseSrc.loop = true;
        const exFilt = this.ctx.createBiquadFilter();
        exFilt.type = 'bandpass';
        exFilt.frequency.setValueAtTime(190, t);
        exFilt.Q.value = 1.4;
        const exGain = this.ctx.createGain();
        exGain.gain.value = 0.38;
        noiseSrc.connect(exFilt);
        exFilt.connect(exGain);
        exGain.connect(outGain);

        osc1.start(t);
        osc2.start(t);
        chugLfo.start(t);
        noiseSrc.start(t);
        this.genNodes = { outGain, osc1, osc2, chugLfo, noiseSrc };
      } catch (_) {}
    }

    _stopGenNodes() {
      const nodes = this.genNodes;
      if (!nodes || !this.ctx) {
        this.genNodes = null;
        return;
      }
      this.genNodes = null;
      try {
        const t = this.ctx.currentTime;
        nodes.outGain.gain.cancelScheduledValues(t);
        nodes.outGain.gain.setValueAtTime(Math.max(0.0001, nodes.outGain.gain.value), t);
        nodes.outGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        nodes.osc1.frequency.exponentialRampToValueAtTime(18, t + 0.55);
        nodes.osc2.frequency.exponentialRampToValueAtTime(36, t + 0.55);
        nodes.chugLfo.frequency.exponentialRampToValueAtTime(5, t + 0.55);
        const stopAt = t + 0.58;
        nodes.osc1.stop(stopAt);
        nodes.osc2.stop(stopAt);
        nodes.chugLfo.stop(stopAt);
        nodes.noiseSrc.stop(stopAt);
        setTimeout(() => {
          try { nodes.outGain.disconnect(); } catch (_) {}
        }, 650);
      } catch (_) {}
    }

    // Dramatic Electrical Blackout Sound when Generator Gasoline hits 0%!
    playPowerOutage() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Heavy main breaker trip clunk
      this._playWoodThud(0.0, 120, 32, 0.55);
      this._playLatchClick(0.02, 1800, 0.32);
      // Descending electrical transformer power-down whine
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(310, t + 0.04);
      osc.frequency.exponentialRampToValueAtTime(34, t + 1.15);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t + 0.04);
      lp.frequency.exponentialRampToValueAtTime(120, t + 1.15);
      g.gain.setValueAtTime(0.001, t + 0.04);
      g.gain.linearRampToValueAtTime(0.24, t + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.20);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(t + 0.04);
      osc.stop(t + 1.24);
    }

    // Gasoline Refuel Glug + Optional Engine Restart Crank!
    playGeneratorRefuel(restarting) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Liquid gasoline glugs pouring into tank
      [0.0, 0.14, 0.28, 0.44].forEach((d, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        const f = 190 + idx * 32;
        o.frequency.setValueAtTime(f, t + d);
        o.frequency.exponentialRampToValueAtTime(f * 1.45, t + d + 0.10);
        g.gain.setValueAtTime(0.001, t + d);
        g.gain.linearRampToValueAtTime(0.18, t + d + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.11);
        o.connect(g);
        g.connect(this.master);
        o.start(t + d);
        o.stop(t + d + 0.12);
      });
      if (restarting) {
        // Starter pull & engine rev back online + electrical breaker click!
        this.playNoiseBurst(0.22, 320, 1200, 0.22, 0.56);
        this._playLatchClick(0.84, 2400, 0.26);
        const rev = this.ctx.createOscillator();
        const rg = this.ctx.createGain();
        rev.type = 'sawtooth';
        rev.frequency.setValueAtTime(32, t + 0.62);
        rev.frequency.exponentialRampToValueAtTime(92, t + 0.98);
        rev.frequency.exponentialRampToValueAtTime(52, t + 1.32);
        const rlp = this.ctx.createBiquadFilter();
        rlp.type = 'lowpass';
        rlp.frequency.value = 340;
        rg.gain.setValueAtTime(0.001, t + 0.62);
        rg.gain.linearRampToValueAtTime(0.24, t + 0.78);
        rg.gain.exponentialRampToValueAtTime(0.001, t + 1.35);
        rev.connect(rlp); rlp.connect(rg); rg.connect(this.master);
        rev.start(t + 0.62);
        rev.stop(t + 1.38);
      }
    }

    // MASSIVE 5x Giant Hospital Diesel Tractor-Generator Roar (heavy low sub + piston chug + exhaust rumble!)
    setHospitalGeneratorSound(enabled, volume = 0.65) {
      if (this.muted || !this.ctx || !enabled || volume <= 0.004) {
        if (this.hospGenNodes && this.ctx) {
          const n = this.hospGenNodes;
          this.hospGenNodes = null;
          try {
            const t = this.ctx.currentTime;
            n.outGain.gain.cancelScheduledValues(t);
            n.outGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
            [n.osc1, n.osc2, n.osc3, n.chugLfo, n.noiseSrc].forEach(s => s.stop(t + 0.48));
            setTimeout(() => { try { n.outGain.disconnect(); } catch (_) {} }, 550);
          } catch (_) {}
        }
        return;
      }
      if (this.hospGenNodes) {
        try {
          this.hospGenNodes.outGain.gain.setTargetAtTime(Math.min(0.95, volume), this.ctx.currentTime, 0.08);
        } catch (_) {}
        return;
      }
      try {
        const t = this.ctx.currentTime;
        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.001, t);
        outGain.gain.linearRampToValueAtTime(Math.min(0.95, volume), t + 0.35);
        outGain.connect(this.master);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(340, t);

        const chugGain = this.ctx.createGain();
        chugGain.gain.setValueAtTime(0.48, t);

        const chugLfo = this.ctx.createOscillator();
        chugLfo.type = 'sawtooth';
        chugLfo.frequency.setValueAtTime(11.5, t);
        const lfoAmp = this.ctx.createGain();
        lfoAmp.gain.value = 0.24;
        chugLfo.connect(lfoAmp);
        lfoAmp.connect(chugGain.gain);

        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(26.5, t);
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sawtooth';
        osc2.frequency.setValueAtTime(53.0, t);
        const osc3 = this.ctx.createOscillator();
        osc3.type = 'triangle';
        osc3.frequency.setValueAtTime(79.5, t);

        osc1.connect(lp); osc2.connect(lp); osc3.connect(lp);
        lp.connect(chugGain);
        chugGain.connect(outGain);

        const noiseSrc = this.ctx.createBufferSource();
        noiseSrc.buffer = this._getLoopingPinkNoiseBuffer();
        noiseSrc.loop = true;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(145, t);
        bp.Q.value = 1.1;
        const nGain = this.ctx.createGain();
        nGain.gain.value = 0.72;
        noiseSrc.connect(bp); bp.connect(nGain); nGain.connect(outGain);

        osc1.start(t); osc2.start(t); osc3.start(t); chugLfo.start(t); noiseSrc.start(t);
        this.hospGenNodes = { outGain, osc1, osc2, osc3, chugLfo, noiseSrc };
      } catch (_) {}
    }

    playDrinkWater() {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      [0.0, 0.16, 0.34].forEach((d, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(260 + i * 35, t + d);
        o.frequency.exponentialRampToValueAtTime(420 + i * 25, t + d + 0.11);
        g.gain.setValueAtTime(0.001, t + d);
        g.gain.linearRampToValueAtTime(0.18, t + d + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.12);
        o.connect(g); g.connect(this.master);
        o.start(t + d); o.stop(t + d + 0.13);
      });
    }

    playGlassShatter(volume = 0.36) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      // Sharp electrical arc pop + cascading crystalline tube shatter shards
      this.playNoiseBurst(0.11, 2200, 7200, volume, 0.0);
      this.playNoiseBurst(0.24, 1400, 5600, volume * 0.65, 0.08);
      [0.02, 0.07, 0.14, 0.22].forEach((d, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(1650 + idx * 420 + (idx % 2) * 310, t + d);
        o.frequency.exponentialRampToValueAtTime(620, t + d + 0.09);
        g.gain.setValueAtTime(volume * 0.28, t + d);
        g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.10);
        o.connect(g); g.connect(this.master);
        o.start(t + d); o.stop(t + d + 0.11);
      });
    }

    playCircuitFlicker(volume = 0.16) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(120, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(volume, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      o.connect(bp); bp.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.21);
      this.playNoiseBurst(0.04, 1100, 3400, volume * 0.65, 0.01);
    }

    playMonsterSound(kind) {
      this.unlock();
      if (this.muted || !this.ctx) return;
      const t = this.ctx.currentTime;
      if (kind === 'freeze') {
        // Sharp hissing recoil shriek when flashlight shines in its eyes!
        this.playNoiseBurst(0.32, 950, 3200, 0.30, 0.0);
        return;
      }
      if (kind === 'whisper' || kind === 'stalk_breath') {
        // Eerie raspy breathing / hollow click in dark corridor (psychological dread!)
        this.playNoiseBurst(0.42, 420, 1450, 0.22, 0.0);
        this.playNoiseBurst(0.36, 300, 1100, 0.16, 0.48);
        [0.12, 0.22, 0.52].forEach((d, i) => {
          const clickO = this.ctx.createOscillator();
          const clickG = this.ctx.createGain();
          clickO.type = 'square';
          clickO.frequency.setValueAtTime(95 + i * 28, t + d);
          clickO.frequency.exponentialRampToValueAtTime(42, t + d + 0.04);
          clickG.gain.setValueAtTime(0.14, t + d);
          clickG.gain.exponentialRampToValueAtTime(0.001, t + d + 0.045);
          clickO.connect(clickG); clickG.connect(this.master);
          clickO.start(t + d); clickO.stop(t + d + 0.05);
        });
        return;
      }
      if (kind === 'smash') {
        this.playGlassShatter(0.42);
        const oS = this.ctx.createOscillator();
        const gS = this.ctx.createGain();
        oS.type = 'sawtooth';
        oS.frequency.setValueAtTime(140, t);
        oS.frequency.exponentialRampToValueAtTime(52, t + 0.28);
        gS.gain.setValueAtTime(0.24, t);
        gS.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        oS.connect(gS); gS.connect(this.master);
        oS.start(t); oS.stop(t + 0.32);
        return;
      }
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = kind === 'notice' ? 1100 : 720;
      o.type = 'sawtooth';
      if (kind === 'notice' || kind === 'roar') {
        o.frequency.setValueAtTime(160, t);
        o.frequency.exponentialRampToValueAtTime(62, t + 0.72);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.80);
        this.playNoiseBurst(0.45, 350, 1600, 0.24, 0.04);
      } else {
        o.frequency.setValueAtTime(115, t);
        o.frequency.exponentialRampToValueAtTime(42, t + 0.32);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.36);
      }
    }
  }

  global.SoundEngine = new SoundEngine();
})(window);
