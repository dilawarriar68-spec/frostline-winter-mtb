// Procedural Web Audio API synthesizer for realistic cycling acoustics, dynamic weather,
// stone-under-tire impacts, disc brakes, relaxing ambient winter music, fireplace crackle & cocoa brewing!

export class FrostlineAudio {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.muted = false;
    this.musicVol = 0.45;
    this.sfxVol = 0.78;
    this.mode = 'trail'; // 'trail' | 'lodge'

    this._clickTimer = 0;
    this._musicTimer = 0;
    this._musicStep = 0;
    this._chordIdx = 0;
    this._firePopTimer = 0;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Master buses
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.sfxVol;
    this.sfxBus.connect(this.master);

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicVol;
    this.musicBus.connect(this.master);

    // Reusable noise buffer (2 seconds of white noise)
    const bufSize = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    this._setupContinuousNodes();
    this.initialized = true;
  }

  _makeLoopNoise(filterType, freq, Q = 1.0) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = Q;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start();
    return { src, filter, gain };
  }

  _setupContinuousNodes() {
    // 1. Tire rolling sound shaped by speed & road surface (snow / gravel / ice / asphalt / slush)
    this.tireNoise = this._makeLoopNoise('bandpass', 420, 0.9);
    // 2. Aerodynamic rushing wind + blizzard howl
    this.windNoise = this._makeLoopNoise('bandpass', 300, 1.4);
    // 3. Skid / granular snow spray
    this.skidNoise = this._makeLoopNoise('highpass', 1400, 1.1);
    // 4. Metallic disc-brake rotor squeal oscillator pair
    this.brakeOsc = this.ctx.createOscillator();
    this.brakeOsc.type = 'sawtooth';
    this.brakeOsc.frequency.value = 1850;
    this.brakeFilter = this.ctx.createBiquadFilter();
    this.brakeFilter.type = 'bandpass';
    this.brakeFilter.frequency.value = 2150;
    this.brakeFilter.Q.value = 11;
    this.brakeGain = this.ctx.createGain();
    this.brakeGain.gain.value = 0;
    this.brakeOsc.connect(this.brakeFilter);
    this.brakeFilter.connect(this.brakeGain);
    this.brakeGain.connect(this.sfxBus);
    this.brakeOsc.start();

    // 5. Cozy fireplace low hearth rumble (active in Lodge mode)
    this.fireRumble = this._makeLoopNoise('lowpass', 145, 0.7);
    // 6. Kettle / cocoa steam hiss
    this.steamNoise = this._makeLoopNoise('bandpass', 3200, 1.8);
    // 7. Gentle warm ambient pad synth voice pair
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.0;
    this.padFilter = this.ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 680;
    this.padGain.connect(this.padFilter);
    this.padFilter.connect(this.musicBus);
    this.padOscs = [0, 1, 2].map(() => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 220;
      o.connect(this.padGain);
      o.start();
      return o;
    });
  }

  setPaused(paused) {
    try {
      if (!this.ctx) return;
      if (paused) this.ctx.suspend();
      else this.ctx.resume();
    } catch { /* ignore */ }
  }

  setMode(mode) {
    this.mode = mode;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVol = musicVol;
    this.sfxVol = sfxVol;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(musicVol, this.ctx.currentTime, 0.06);
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(sfxVol, this.ctx.currentTime, 0.06);
  }

  // Triggered every frame from game loop
  update(dt, physics, weatherState, cocoaSteam = 0) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;

    if (this.mode === 'trail') {
      const spd = physics.vForward;
      const spdNorm = Math.min(1.2, spd / 28);

      // --- Tire Rolling Sound (distinct per road condition!) ---
      let tireFreq = 440;
      let tireQ = 0.85;
      let tireAmp = 0.04;
      if (physics.grounded) {
        switch (physics.surface.type) {
          case 'snow':
            tireFreq = 360 + spd * 20;
            tireQ = 0.7;
            tireAmp = 0.03 + spdNorm * 0.14;
            break;
          case 'powder':
            tireFreq = 260 + spd * 14;
            tireQ = 0.55;
            tireAmp = 0.06 + spdNorm * 0.19;
            break;
          case 'gravel':
            tireFreq = 680 + spd * 34;
            tireQ = 1.3;
            tireAmp = 0.045 + spdNorm * 0.17;
            break;
          case 'ice':
            tireFreq = 1950 + spd * 45;
            tireQ = 3.2;
            tireAmp = 0.025 + spdNorm * 0.09;
            break;
          case 'slush':
            tireFreq = 980 + spd * 28;
            tireQ = 1.05;
            tireAmp = 0.05 + spdNorm * 0.18;
            break;
          case 'asphalt':
            tireFreq = 520 + spd * 32;
            tireQ = 1.5;
            tireAmp = 0.02 + spdNorm * 0.11;
            break;
          case 'wood':
            tireFreq = 290 + spd * 16;
            tireQ = 2.0;
            tireAmp = 0.055 + spdNorm * 0.14;
            break;
        }
      } else {
        tireAmp = 0.004; // Airborne hush!
      }
      this.tireNoise.filter.frequency.setTargetAtTime(tireFreq, now, 0.06);
      this.tireNoise.filter.Q.setTargetAtTime(tireQ, now, 0.06);
      this.tireNoise.gain.gain.setTargetAtTime(tireAmp, now, 0.06);

      // --- Freehub Ratchet Clicking (Slow ticks when slow, crisp buzzing whine when fast!) ---
      if (physics.grounded && !physics.pedaling && spd > 2.2) {
        const clicksPerSec = Math.min(48, 3.5 + spd * 1.45);
        this._clickTimer -= dt;
        if (this._clickTimer <= 0) {
          this._clickTimer = 1 / clicksPerSec;
          this._playFreehubClick(spdNorm);
        }
      } else if (physics.grounded && physics.pedaling && spd > 1.5) {
        // Subtle soft chain/drivetrain cadence tick when actively pedaling
        const chainTicks = 5 + spd * 0.35;
        this._clickTimer -= dt;
        if (this._clickTimer <= 0) {
          this._clickTimer = 1 / chainTicks;
          this._playChainTick(spdNorm);
        }
      }

      // --- Wind & Dynamic Weather Howl ---
      const windLevel = weatherState.windSpeed / 12;
      const windAmp = 0.03 + spdNorm * 0.18 + windLevel * 0.16;
      const windFreq = 240 + spd * 19 + Math.abs(weatherState.windX) * 28;
      this.windNoise.filter.frequency.setTargetAtTime(Math.min(1800, windFreq), now, 0.12);
      this.windNoise.gain.gain.setTargetAtTime(Math.min(0.42, windAmp), now, 0.1);

      // --- Rear Skid & Snow Spray ---
      const skidAmp = physics.grounded ? physics.skidIntensity * (0.11 + spdNorm * 0.15) : 0;
      const skidFreq = physics.surface.type === 'ice' ? 2800 : physics.surface.type === 'asphalt' ? 1900 : 1250;
      this.skidNoise.filter.frequency.setTargetAtTime(skidFreq, now, 0.05);
      this.skidNoise.gain.gain.setTargetAtTime(skidAmp, now, 0.05);

      // --- Metallic Disc Brake Rotor Squeal ---
      const wetBoost = weatherState.sleetFactor > 0.3 || physics.surface.type === 'slush' || physics.surface.type === 'ice' ? 1.55 : 0.72;
      const squealAmp =
        physics.grounded && physics.brakeStrength > 0.18 && spd > 3.2
          ? Math.min(0.055, physics.brakeStrength * 0.032 * wetBoost * Math.min(1, spd / 12))
          : 0;
      this.brakeOsc.frequency.setTargetAtTime(1750 + spd * 24 + Math.sin(now * 23) * 42, now, 0.04);
      this.brakeGain.gain.setTargetAtTime(squealAmp, now, 0.05);

      // Silence lodge fireplace & kettle indoors
      this.fireRumble.gain.gain.setTargetAtTime(0, now, 0.15);
      this.steamNoise.gain.gain.setTargetAtTime(0, now, 0.15);
    } else {
      // Cozy Alpine Lodge audio mix!
      this.tireNoise.gain.gain.setTargetAtTime(0, now, 0.12);
      this.skidNoise.gain.gain.setTargetAtTime(0, now, 0.12);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.08);
      // Muffled gentle snowfall wind outside the cabin window
      this.windNoise.filter.frequency.setTargetAtTime(210, now, 0.25);
      this.windNoise.gain.gain.setTargetAtTime(0.04, now, 0.25);

      // Roaring warm fireplace rumble + random crackling wood pops
      this.fireRumble.gain.gain.setTargetAtTime(0.24 + Math.sin(now * 2.1) * 0.03, now, 0.2);
      this._firePopTimer -= dt;
      if (this._firePopTimer <= 0) {
        this._firePopTimer = 0.09 + Math.random() * 0.42;
        this._playFireplaceCrackle();
      }

      // Kettle / hot cocoa steam hiss
      this.steamNoise.gain.gain.setTargetAtTime(cocoaSteam * 0.09, now, 0.12);
    }

    // --- Relaxing Generative Ambient Winter Music ---
    this._updateAmbientMusic(dt);
  }

  _playFreehubClick(spdNorm) {
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    // Pitch subtly climbs from calm tick (slow) to metallic zing (fast!)
    osc.frequency.setValueAtTime(1650 + spdNorm * 1050, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.016);
    const amp = 0.025 + spdNorm * 0.022;
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.018);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  _playChainTick(spdNorm) {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1100 + spdNorm * 650;
    f.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.022, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.025);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.03);
  }

  // Distinct stone-under-tire acoustics: small pebble ping vs medium rock crunch vs big boulder thud!
  playStoneHit(size = 'pebble', speed = 15) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1.4, Math.max(0.45, speed / 18));

    if (size === 'pebble') {
      // Crisp tiny rock flicking off rubber tire + subtle ping
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + Math.random() * 260, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
      g.gain.setValueAtTime(0.095 * s, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.065);

      // High pebble rattle flick
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 2600 + Math.random() * 900;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.06 * s, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.sfxBus);
      src.start(now + 0.015);
      src.stop(now + 0.08);
    } else if (size === 'rock') {
      // Solid suspension clunk + rocky gravel scrape
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.14);
      g.gain.setValueAtTime(0.28 * s, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.17);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 980;
      f.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22 * s, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.15);
    } else {
      // Heavy boulder impact + metallic fork bottom-out!
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.28);
      g.gain.setValueAtTime(0.36 * s, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.31);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32 * s, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.25);
    }
  }

  playLanding(impact = 6) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const strength = Math.min(1, Math.max(0.3, impact / 12));
    // Deep pneumatic air-fork thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    g.gain.setValueAtTime(0.34 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.22);
    // Snow crunch
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 950;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.24 * strength, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(f);
    f.connect(ng);
    ng.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.24);
  }

  playJumpWhoosh() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(1400, now + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.38);
  }

  playComboChime(mult = 1) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    const baseFreq = notes[Math.min(notes.length - 1, Math.max(0, mult - 1))];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.005, now + 0.22);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playCheckpoint() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.12, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.065 + 0.55);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.58);
    });
  }

  playFinishFanfare() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.14, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.08 + 0.85);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.9);
    });
  }

  playPedalStroke(gear = 1, side = 1, stamina = 100) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp chainring engagement tick + weighted leg surge thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 115 + gear * 16 + (side > 0 ? 8 : 0);
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.1);

    // Subtle chain engagement brush
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1400 + gear * 220;
    f.Q.value = 2.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.055, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(f);
    f.connect(ng);
    ng.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.06);

    // Light cold-air effort puff when sprinting hard or low stamina!
    if (stamina < 45 && Math.random() < 0.65) {
      const bSrc = this.ctx.createBufferSource();
      bSrc.buffer = this.noiseBuf;
      const bf = this.ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 680;
      bf.Q.value = 1.6;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.01, now);
      bg.gain.linearRampToValueAtTime(0.06, now + 0.06);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      bSrc.connect(bf);
      bf.connect(bg);
      bg.connect(this.sfxBus);
      bSrc.start(now);
      bSrc.stop(now + 0.24);
    }
  }

  playGearShift(up = true) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(up ? 860 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(up ? 1320 : 420, now + 0.032);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playGate() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77, 1318.5].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.11, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 0.34);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(now + i * 0.045);
      o.stop(now + i * 0.045 + 0.36);
    });
  }

  playBrazier() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(360, now);
    f.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.44);
  }

  playDamage() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(150, now);
    o.frequency.exponentialRampToValueAtTime(34, now + 0.32);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    o.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    o.start(now);
    o.stop(now + 0.36);
  }

  playStageFail() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [329.63, 277.18, 220].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.14, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.55);
      o.connect(g);
      g.connect(this.musicBus);
      o.start(now + i * 0.14);
      o.stop(now + i * 0.14 + 0.58);
    });
  }

  playUpgradeClick() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 659.25].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.12, now + idx * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.25);
      o.connect(g);
      g.connect(this.sfxBus);
      o.start(now + idx * 0.055);
      o.stop(now + idx * 0.055 + 0.26);
    });
  }

  playCocoaAction(type = 'pour') {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    if (type === 'heat') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.linearRampToValueAtTime(480, now + 0.25);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (type === 'pour' || type === 'whisk') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(type === 'pour' ? 760 : 1280, now);
      f.frequency.linearRampToValueAtTime(type === 'pour' ? 1420 : 1850, now + 0.42);
      f.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.5);
    } else {
      // Cozy mug clink + warm harmonic chord!
      [880, 1174.66, 1318.5].forEach((freq, i) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.09, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.06 + 0.65);
        o.connect(g);
        g.connect(this.sfxBus);
        o.start(now + i * 0.06);
        o.stop(now + i * 0.06 + 0.7);
      });
    }
  }

  _playFireplaceCrackle() {
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1800 + Math.random() * 2400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.03 + Math.random() * 0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.012 + Math.random() * 0.025);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.04);
  }

  _updateAmbientMusic(dt) {
    // Relaxing cozy winter lo-fi / Nordic chord progression: Fmaj9 -> Em7 -> Dm9 -> Cmaj9
    const chords = [
      [174.61, 220.0, 261.63], // Fmaj
      [164.81, 196.0, 246.94], // Em
      [146.83, 174.61, 220.0], // Dm
      [130.81, 164.81, 196.0], // Cmaj
    ];
    const arpScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

    this._musicTimer -= dt;
    if (this._musicTimer <= 0) {
      this._musicTimer = this.mode === 'lodge' ? 0.95 : 0.72;
      const now = this.ctx.currentTime;

      if (this._musicStep % 8 === 0) {
        const chord = chords[this._chordIdx % chords.length];
        this._chordIdx++;
        this.padOscs.forEach((o, i) => o.frequency.setTargetAtTime(chord[i], now, 0.35));
        this.padFilter.frequency.setTargetAtTime(this.mode === 'lodge' ? 460 : 720, now, 0.4);
        this.padGain.gain.setTargetAtTime(this.mode === 'lodge' ? 0.075 : 0.055, now, 0.5);
      }

      // Delicate twinkling winter celesta / Rhodes pluck
      if (Math.random() < (this.mode === 'lodge' ? 0.58 : 0.72)) {
        const freq = arpScale[(this._musicStep * 2 + Math.floor(Math.random() * 3)) % arpScale.length];
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = this.mode === 'lodge' ? freq * 0.5 : freq;
        const amp = this.mode === 'lodge' ? 0.042 : 0.036;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 1.35);
        o.connect(g);
        g.connect(this.musicBus);
        o.start(now);
        o.stop(now + 1.4);
      }
      this._musicStep++;
    }
  }
}
