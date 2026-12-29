// Dynamic winter weather system affecting lighting, fog, wind gusts, snow/sleet, and road handling

import * as THREE from 'three';

export const WEATHER_PRESETS = {
  sun: {
    id: 'sun',
    label: 'Crisp Alpine Sun',
    icon: '☀',
    skyTop: 0x3b78b8,
    skyHorizon: 0xdbe8f5,
    fogColor: 0xcfe1f0,
    fogDensity: 0.0046,
    sunColor: 0xfff0d4,
    sunIntensity: 2.35,
    hemiSky: 0xbddcff,
    hemiGround: 0x6f7b8a,
    hemiIntensity: 1.05,
    windSpeed: 1.6,
    snowRate: 0.22,
    sleetFactor: 0.0,
    gripFactor: 1.05,
    dragFactor: 0.96,
    chillRate: 0.85,
    iceBoost: 0.0,
    sunElev: 0.56,
    lensGlow: 0.92,
  },
  snow: {
    id: 'snow',
    label: 'Light Snowfall',
    icon: '❄',
    skyTop: 0x5c758f,
    skyHorizon: 0xc5d2de,
    fogColor: 0xb8c7d6,
    fogDensity: 0.0085,
    sunColor: 0xdde8f4,
    sunIntensity: 1.25,
    hemiSky: 0x9fb8cf,
    hemiGround: 0x5d6a78,
    hemiIntensity: 1.1,
    windSpeed: 4.5,
    snowRate: 0.68,
    sleetFactor: 0.0,
    gripFactor: 0.9,
    dragFactor: 1.05,
    chillRate: 1.45,
    iceBoost: 0.15,
    sunElev: 0.42,
    lensGlow: 0.35,
  },
  blizzard: {
    id: 'blizzard',
    label: 'Whiteout Blizzard',
    icon: '🌬',
    skyTop: 0x3b4d5e,
    skyHorizon: 0x9aaab8,
    fogColor: 0x95a5b5,
    fogDensity: 0.0155,
    sunColor: 0xb8cadb,
    sunIntensity: 0.65,
    hemiSky: 0x8094a8,
    hemiGround: 0x46525e,
    hemiIntensity: 0.95,
    windSpeed: 12.2,
    snowRate: 1.0,
    sleetFactor: 0.15,
    gripFactor: 0.74,
    dragFactor: 1.16,
    chillRate: 2.6,
    iceBoost: 0.35,
    sunElev: 0.3,
    lensGlow: 0.12,
  },
  sleet: {
    id: 'sleet',
    label: 'Freezing Sleet',
    icon: '🌧',
    skyTop: 0x26384b,
    skyHorizon: 0x76899d,
    fogColor: 0x6f8296,
    fogDensity: 0.0112,
    sunColor: 0x9bb7d4,
    sunIntensity: 0.72,
    hemiSky: 0x6c86a1,
    hemiGround: 0x394552,
    hemiIntensity: 0.85,
    windSpeed: 7.4,
    snowRate: 0.84,
    sleetFactor: 1.0,
    gripFactor: 0.64,
    dragFactor: 1.08,
    chillRate: 2.25,
    iceBoost: 0.55,
    sunElev: 0.22,
    lensGlow: 0.2,
  },
};

WEATHER_PRESETS.jungle = {
  id: 'jungle',
  label: 'Jungle Rain',
  icon: '☂',
  skyTop: 0x1f3a33,
  skyHorizon: 0xcfe0c0,
  fogColor: 0x8aa896,
  fogDensity: 0.011,
  sunColor: 0xffe9b0,
  sunIntensity: 2.0,
  hemiSky: 0x9fd0a8,
  hemiGround: 0x2b3a24,
  hemiIntensity: 1.0,
  windSpeed: 1.2,
  snowRate: 0.0,
  sleetFactor: 0.0,
  gripFactor: 0.94,
  dragFactor: 1.0,
  chillRate: 0.2,
  iceBoost: 0.0,
  sunElev: 0.5,
  lensGlow: 0.9,
};

export const WEATHER_ORDER = ['sun', 'snow', 'blizzard', 'sleet'];

export class WeatherSystem {
  constructor() {
    this.currentId = 'sun';
    this.targetId = 'sun';
    this.cycleTimer = 18;
    this.gustTime = 0;

    // Interpolated live parameters
    const p = WEATHER_PRESETS.sun;
    this.state = {
      skyTop: new THREE.Color(p.skyTop),
      skyHorizon: new THREE.Color(p.skyHorizon),
      fogColor: new THREE.Color(p.fogColor),
      sunColor: new THREE.Color(p.sunColor),
      hemiSky: new THREE.Color(p.hemiSky),
      hemiGround: new THREE.Color(p.hemiGround),
      fogDensity: p.fogDensity,
      sunIntensity: p.sunIntensity,
      hemiIntensity: p.hemiIntensity,
      windSpeed: p.windSpeed,
      windX: 1.0,
      snowRate: p.snowRate,
      sleetFactor: p.sleetFactor,
      gripFactor: p.gripFactor,
      dragFactor: p.dragFactor,
      chillRate: p.chillRate,
      iceBoost: p.iceBoost,
      sunElev: p.sunElev,
      lensGlow: p.lensGlow,
    };

    this._tmpSkyTop = new THREE.Color();
    this._tmpSkyHor = new THREE.Color();
    this._tmpFog = new THREE.Color();
    this._tmpSun = new THREE.Color();
    this._tmpHemiSky = new THREE.Color();
    this._tmpHemiGnd = new THREE.Color();
  }

  setWeather(id) {
    if (WEATHER_PRESETS[id]) {
      this.targetId = id;
      this.currentId = id;
      this.cycleTimer = 22;
    }
  }

  cycleNext() {
    const idx = WEATHER_ORDER.indexOf(this.targetId);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    this.setWeather(next);
    return WEATHER_PRESETS[next];
  }

  getActivePreset() {
    return WEATHER_PRESETS[this.targetId];
  }

  update(dt, autoCycle = true) {
    this.gustTime += dt;
    if (autoCycle) {
      this.cycleTimer -= dt;
      if (this.cycleTimer <= 0) {
        const idx = WEATHER_ORDER.indexOf(this.targetId);
        // Occasionally jump to dramatic weather
        const step = Math.random() < 0.72 ? 1 : 2;
        this.targetId = WEATHER_ORDER[(idx + step) % WEATHER_ORDER.length];
        this.currentId = this.targetId;
        this.cycleTimer = 20 + Math.random() * 14;
      }
    }

    const tgt = WEATHER_PRESETS[this.targetId];
    const k = Math.min(1, dt * 0.55);

    this.state.skyTop.lerp(this._tmpSkyTop.setHex(tgt.skyTop), k);
    this.state.skyHorizon.lerp(this._tmpSkyHor.setHex(tgt.skyHorizon), k);
    this.state.fogColor.lerp(this._tmpFog.setHex(tgt.fogColor), k);
    this.state.sunColor.lerp(this._tmpSun.setHex(tgt.sunColor), k);
    this.state.hemiSky.lerp(this._tmpHemiSky.setHex(tgt.hemiSky), k);
    this.state.hemiGround.lerp(this._tmpHemiGnd.setHex(tgt.hemiGround), k);

    this.state.fogDensity += (tgt.fogDensity - this.state.fogDensity) * k;
    this.state.sunIntensity += (tgt.sunIntensity - this.state.sunIntensity) * k;
    this.state.hemiIntensity += (tgt.hemiIntensity - this.state.hemiIntensity) * k;
    this.state.windSpeed += (tgt.windSpeed - this.state.windSpeed) * k;
    this.state.snowRate += (tgt.snowRate - this.state.snowRate) * k;
    this.state.sleetFactor += (tgt.sleetFactor - this.state.sleetFactor) * k;
    this.state.gripFactor += (tgt.gripFactor - this.state.gripFactor) * k;
    this.state.dragFactor += (tgt.dragFactor - this.state.dragFactor) * k;
    this.state.chillRate += (tgt.chillRate - this.state.chillRate) * k;
    this.state.iceBoost += (tgt.iceBoost - this.state.iceBoost) * k;
    this.state.sunElev += (tgt.sunElev - this.state.sunElev) * k;
    this.state.lensGlow += (tgt.lensGlow - this.state.lensGlow) * k;

    // Gusting crosswind wave
    const gust =
      Math.sin(this.gustTime * 0.65) * 0.55 +
      Math.sin(this.gustTime * 1.9 + 1.3) * 0.35 +
      Math.sin(this.gustTime * 3.7) * 0.12;
    this.state.windX = gust * this.state.windSpeed;
  }
}
