// FROSTLINE — 5-Stage Realistic Winter MTB Challenge Game
// Features:
// - 5 unique handcrafted stages (Pinecrest Ridge, Black Ice Chute, Boulderfall Gulch, Timber Jump Park, Whiteout Summit)
// - True screen-relative phone tilt steering (Temple Run-style wide-trail carving + visible ±28° handlebar rotation!)
// - Visceral tap-to-pedal cadence crank drive & crisp heavy BRAKE/reverse Hill Climb dual pedals
// - 3-stop dynamic sky dome + glowing sun disk + panoramic snow-capped alpine mountains
// - Procedural synth audio, upgrades, combo multipliers & cozy fireplace hot cocoa lodge!

import * as THREE from 'three';
import './style.css';
import { STAGES, getStageById } from './stages.js';
import {
  createInitialState,
  saveState,
  UPGRADE_DEFS,
  COCOA_RECIPES,
  getUpgradeCost,
  getBikeStats,
} from './state.js';
import { WinterTrack } from './track.js';
import { WeatherSystem } from './weather.js';
import { BikePhysics } from './bikePhysics.js';
import { BikeVisuals } from './bikeVisuals.js';
import { WinterParticles } from './particles.js';
import { FrostlineAudio } from './audio.js';
import { CozyLodgeScene } from './lodge.js';

const SURFACE_COLORS = {
  snow: '#dcebf7',
  powder: '#ffffff',
  gravel: '#c2936c',
  ice: '#52d4ff',
  slush: '#7fa8bd',
  asphalt: '#596370',
  wood: '#d98a4a',
  mud: '#8a6a4a',
};

const state = createInitialState();
const audio = new FrostlineAudio();
audio.setVolumes(state.musicVolume, state.sfxVolume);

// --- Renderer ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

// --- Graphics quality: 0 low, 1 medium, 2 high. 'auto' starts high and steps down if frames are slow. ---
const GFX = [
  { pr: 1.0, shadow: 1024, density: 0, grade: false },
  { pr: 1.25, shadow: 1024, density: 0.6, grade: true },
  { pr: 1.5, shadow: 2048, density: 1, grade: true },
];
let gfxTier = state.graphics === 'low' ? 0 : state.graphics === 'high' ? 2 : 2;
let gfxSlowMs = 0;
let gfxFrames = 0;
let applyGraphics = () => {};

const trailScene = new THREE.Scene();
trailScene.fog = new THREE.FogExp2(0xd9e0ea, 0.004);

// Rich 3-stop gradient sky dome (top -> mid -> warm horizon alpenglow!)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x24558f) },
    midColor: { value: new THREE.Color(0x6ea0ce) },
    horizonColor: { value: new THREE.Color(0xf0d9bd) },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 horizonColor;
    varying vec3 vWorldPos;
    void main() {
      float h = normalize(vWorldPos).y;
      vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.24, h));
      col = mix(col, topColor, smoothstep(0.24, 0.68, h));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 16), skyMat);
trailScene.add(skyDome);

// Visible crisp winter sun disk on horizon for dramatic scale & lighting!
const sunDisk = new THREE.Mesh(
  new THREE.CircleGeometry(22, 24),
  new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0.9, fog: false })
);
trailScene.add(sunDisk);

// One-time PMREM sky reflections for realistic metallic bike levers, stanchions & black ice
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 14, 10), skyMat.clone()));
trailScene.environment = pmrem.fromScene(envScene, 0.04).texture;
pmrem.dispose();

const trailCamera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 720);
trailScene.add(trailCamera);

const hemiLight = new THREE.HemisphereLight(0xc2dfff, 0x607082, 1.0);
trailScene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffe4b8, 2.55);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 160;
const sd = 38;
sunLight.shadow.camera.left = -sd;
sunLight.shadow.camera.right = sd;
sunLight.shadow.camera.top = sd;
sunLight.shadow.camera.bottom = -sd;
sunLight.shadow.bias = -0.0005;
trailScene.add(sunLight);
trailScene.add(sunLight.target);

applyGraphics = () => {
  const g = GFX[gfxTier];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, g.pr));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (sunLight.shadow.mapSize.x !== g.shadow) {
    sunLight.shadow.mapSize.set(g.shadow, g.shadow);
    if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
  }
  if (particles) particles.sprayDensity = g.density;
  const grade = document.getElementById('color-grade');
  if (grade) grade.style.display = g.grade ? 'block' : 'none';
};

// Game systems
const weather = new WeatherSystem();
const physics = new BikePhysics();
const bikeVisuals = new BikeVisuals(trailScene);
bikeVisuals.attachFirstPersonToCamera(trailCamera);
const particles = new WinterParticles(trailScene);
const lodge = new CozyLodgeScene();
applyGraphics();

let currentStage = getStageById(state.selectedStage);
let track = new WinterTrack(trailScene, currentStage);

// Modes: 'title' | 'playing' | 'summary' | 'lodge'
let mode = 'title';
let elapsedStage = 0;
let timeLeft = currentStage.timeLimit;
let stageScore = 0;
let comboMult = 1;
let comboTimer = 0;
let comboLabel = 'FLOW';
let bestComboRun = 1;
let driftAcc = 0;
let lastTime = performance.now();
let clockTime = 0;

// Cocoa state
let selectedRecipe = COCOA_RECIPES[0];
let cocoaStage = 0;
let cocoaTemp = 48;

// --- Precision 1:1 Mobile Motion Steering Engine (Gimbal-Lock-Free 3D Gravity Vector Projection!) ---
// Maps exact wrist rotation to exact handlebar angle:
//   0° .. 1.2°   = soft tremor deadzone (zero jump!)
//   1.2° .. 14°  = fine micro-adjustment (tiny tilt = tiny smooth handlebar move)
//   14° .. 28°   = natural 1:1 carving zone (phone angle matches handlebar turn!)
//   28° .. 34°   = smooth full-lock corner/dodge without uncomfortable wrist twist
// Works identically in Portrait & Landscape, flat or upright grip!
const COMFORT_MAX_DEG = 34;
const TREMOR_DEADZONE_DEG = 1.2;

let tiltEnabled = false;
let tiltNeutralDeg = 0;
let rawRollDeg = 0;
let filteredRollDeg = 0;
let neutralSamples = [];
let neutralReady = false;
let seenOrientation = false;
let seenMotion = false;
let motionAttached = false;
let motionPermissionState = 'unknown'; // 'unknown' | 'granted' | 'denied' | 'insecure'
let motionStartTime = 0;
let lastSensorPacketMs = 0;

function getScreenAngle() {
  if (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  return typeof window.orientation === 'number' ? window.orientation : 0;
}

// Project device-frame gravity vector into screen-space (sx = right, sy = top, sz = out) -> exact steering-wheel roll!
function gravityToScreenRollDeg(gx, gy, gz) {
  const ang = ((getScreenAngle() % 360) + 360) % 360;
  let sx = gx;
  let sy = gy;
  if (ang === 90) {
    // Landscape left (top of phone on left side)
    sx = -gy;
    sy = gx;
  } else if (ang === 270) {
    // Landscape right (top of phone on right side)
    sx = gy;
    sy = -gx;
  } else if (ang === 180) {
    sx = -gx;
    sy = -gy;
  }
  // Combine upright (-sy) and flat (-sz) down vectors so grip tilt (0°..90° toward eyes) never breaks or flips!
  const downMag = Math.hypot(-sy, -gz);
  if (downMag < 0.08 && Math.abs(sx) < 0.08) return null;
  const roll = Math.atan2(sx, Math.max(0.22, downMag)) * (180 / Math.PI);
  return THREE.MathUtils.clamp(state.invertTilt ? -roll : roll, -75, 75);
}

function ingestRollSample(rollDeg) {
  if (rollDeg === null || !Number.isFinite(rollDeg)) return;
  lastSensorPacketMs = performance.now();
  rawRollDeg = rollDeg;

  // Discard junk initial (0,0,0) packet & average first 4 valid frames as resting neutral grip!
  if (!neutralReady) {
    neutralSamples.push(rollDeg);
    if (neutralSamples.length >= 4) {
      const sum = neutralSamples.reduce((a, b) => a + b, 0);
      tiltNeutralDeg = sum / neutralSamples.length;
      filteredRollDeg = tiltNeutralDeg;
      neutralReady = true;
    } else {
      tiltNeutralDeg = rollDeg;
      filteredRollDeg = rollDeg;
    }
  }
}

function handleOrientation(e) {
  if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
  // Ignore empty initial all-zero stub events common on Android Chrome startup
  if (e.beta === 0 && e.gamma === 0 && !seenOrientation) return;
  seenOrientation = true;
  const b = THREE.MathUtils.degToRad(e.beta);
  const g = THREE.MathUtils.degToRad(e.gamma);
  // Exact W3C unit gravity vector in device frame: g_dev = R_y(-g) * R_x(-b) * (0,0,-1)
  const gx = Math.sin(g) * Math.cos(b);
  const gy = -Math.sin(b);
  const gz = -Math.cos(g) * Math.cos(b);
  ingestRollSample(gravityToScreenRollDeg(gx, gy, gz));
}

function handleDeviceMotion(e) {
  // Only fall back to accelerometer when deviceorientation hasn't reported in the last 800ms
  if (seenOrientation && performance.now() - lastSensorPacketMs < 800) return;
  const acc = e.accelerationIncludingGravity;
  if (!acc || typeof acc.x !== 'number' || typeof acc.y !== 'number') return;
  const mag = Math.hypot(acc.x, acc.y, acc.z || 0);
  if (mag < 1.5) return; // ignore zero/invalid packet
  seenMotion = true;
  // Normalized gravity direction pointing downward in device frame
  const gx = -acc.x / mag;
  const gy = -acc.y / mag;
  const gz = -(acc.z || 0) / mag;
  ingestRollSample(gravityToScreenRollDeg(gx, gy, gz));
}

// Smooth C1 comfort-zone mapping: phone angle deltaDeg -> exact effective handlebar angle & normalized steer (-1..+1)
function mapTiltToSteering(deltaDeg) {
  const absD = Math.abs(deltaDeg);
  if (absD <= TREMOR_DEADZONE_DEG) {
    return { effectiveDeg: 0, steerNorm: 0, handlebarRad: 0 };
  }
  const t = Math.min(1, (absD - TREMOR_DEADZONE_DEG) / (COMFORT_MAX_DEG - TREMOR_DEADZONE_DEG));
  // 78% exact linear 1:1 + 22% gentle progressive curve for effortless fine-grain control near center!
  const shaped = t * (0.78 + 0.22 * t);
  const effectiveDeg = Math.sign(deltaDeg) * shaped * COMFORT_MAX_DEG;
  return {
    effectiveDeg,
    steerNorm: effectiveDeg / COMFORT_MAX_DEG,
    handlebarRad: -THREE.MathUtils.degToRad(effectiveDeg), // negative Y rot turns RIGHT
  };
}

function attachMotionListeners() {
  if (motionAttached) return;
  motionAttached = true;
  motionStartTime = performance.now();
  window.addEventListener('deviceorientation', handleOrientation, true);
  window.addEventListener('deviceorientationabsolute', handleOrientation, true);
  window.addEventListener('devicemotion', handleDeviceMotion, true);
  tiltEnabled = true;
  el.btnEnableTilt.textContent = '📱 Tilt Ready';
  el.btnCalibrate.classList.add('active');
}

function enablePhoneTilt() {
  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    motionPermissionState = 'insecure';
    el.btnEnableTilt.textContent = '⚠ Tilt needs HTTPS';
  }
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then((res) => {
          if (res === 'granted') {
            motionPermissionState = 'granted';
            attachMotionListeners();
            neutralReady = false;
            neutralSamples = [];
          } else {
            motionPermissionState = 'denied';
            el.btnEnableTilt.textContent = '⚠ Allow Motion';
          }
        })
        .catch(() => {
          motionPermissionState = 'denied';
          el.btnEnableTilt.textContent = '⚠ Motion Blocked';
        });
    } else {
      if (motionPermissionState !== 'insecure') motionPermissionState = 'granted';
      attachMotionListeners();
    }
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().catch(() => {});
    }
  } catch {
    attachMotionListeners();
  }
  audio.unlock();
}

function calibrateTilt() {
  if (!motionAttached) {
    enablePhoneTilt();
    return;
  }
  tiltNeutralDeg = rawRollDeg;
  filteredRollDeg = rawRollDeg;
  neutralReady = true;
  neutralSamples = [];
  audio.playUpgradeClick();
}

window.addEventListener('orientationchange', () => {
  // Re-calibrate gently when player switches between Portrait and Landscape!
  neutralReady = false;
  neutralSamples = [];
});

// --- DOM refs ---
const el = {
  titleOverlay: document.getElementById('title-overlay'),
  stageGrid: document.getElementById('stage-grid'),
  titleCoins: document.getElementById('title-coins'),
  raceHud: document.getElementById('race-hud'),
  finishOverlay: document.getElementById('finish-overlay'),
  lodgeOverlay: document.getElementById('lodge-overlay'),
  lensFlare: document.getElementById('lens-flare'),
  frostVignette: document.getElementById('frost-vignette'),
  brakeVignette: document.getElementById('brake-vignette'),
  speedLines: document.getElementById('speed-lines'),
  hudLives: document.getElementById('hud-lives'),
  hudGoalLabel: document.getElementById('hud-goal-label'),
  hudGoalVal: document.getElementById('hud-goal-val'),
  hudTimer: document.getElementById('hud-timer'),
  timerPill: document.getElementById('timer-pill'),
  boostRing: document.getElementById('boost-ring'),
  tiltStatus: document.getElementById('tilt-status'),
  hudProgressPct: document.getElementById('hud-progress-pct'),
  hudProgressFill: document.getElementById('hud-progress-fill'),
  hudProgressDot: document.getElementById('hud-progress-dot'),
  dialRing: document.getElementById('dial-ring'),
  hudSpeed: document.getElementById('hud-speed'),
  surfaceChip: document.getElementById('surface-chip'),
  hudSurfaceDot: document.getElementById('hud-surface-dot'),
  hudSurfaceLabel: document.getElementById('hud-surface-label'),
  hudStaminaFill: document.getElementById('hud-stamina-fill'),
  hudWarmthFill: document.getElementById('hud-warmth-fill'),
  hudBuffChip: document.getElementById('hud-buff-chip'),
  hudBuffText: document.getElementById('hud-buff-text'),
  comboToast: document.getElementById('combo-toast'),
  comboMult: document.getElementById('combo-mult'),
  comboLabel: document.getElementById('combo-label'),
  comboTimerFill: document.getElementById('combo-timer-fill'),
  tapHint: document.getElementById('tap-hint'),
  crashBanner: document.getElementById('crash-banner'),
  pedalBrake: document.getElementById('pedal-brake'),
  pedalLeft: document.getElementById('pedal-left'),
  pedalRight: document.getElementById('pedal-right'),
  btnHopMini: document.getElementById('btn-hop-mini'),
  btnBoostMini: document.getElementById('btn-boost-mini'),
  btnEnableTilt: document.getElementById('btn-enable-tilt'),
  btnCalibrate: document.getElementById('btn-pause-recenter'),
  btnPause: document.getElementById('btn-pause'),
  pauseOverlay: document.getElementById('pause-overlay'),
  pauseMain: document.getElementById('pause-main'),
  pauseSettings: document.getElementById('pause-settings'),
  pauseStage: document.getElementById('pause-stage'),
  countdown: document.getElementById('countdown'),
  motionStreaks: document.getElementById('motion-streaks'),
  segGfxAuto: document.getElementById('seg-gfx-auto'),
  segGfxHigh: document.getElementById('seg-gfx-high'),
  segGfxLow: document.getElementById('seg-gfx-low'),
  segCamFirst: document.getElementById('seg-cam-first'),
  segCamThird: document.getElementById('seg-cam-third'),
  tglSound: document.getElementById('tgl-sound'),
  tglVibe: document.getElementById('tgl-vibe'),
  tglInvert: document.getElementById('tgl-invert'),
  sliderTiltPause: document.getElementById('slider-tilt-pause'),
  staminaCol: document.getElementById('hud-stamina-fill').closest('.gauge-col'),
  warmthCol: document.getElementById('hud-warmth-fill').closest('.gauge-col'),
  finishEyebrow: document.getElementById('finish-eyebrow'),
  finishRankTitle: document.getElementById('finish-rank-title'),
  finishStars: document.getElementById('finish-stars'),
  finishReason: document.getElementById('finish-reason'),
  sumTime: document.getElementById('sum-time'),
  sumGoal: document.getElementById('sum-goal'),
  sumCombo: document.getElementById('sum-combo'),
  sumCoins: document.getElementById('sum-coins'),
  btnFinishNext: document.getElementById('btn-finish-next'),
  lodgeCoins: document.getElementById('lodge-coins'),
  lodgeWarmthFill: document.getElementById('lodge-warmth-fill'),
  lodgeWarmthNum: document.getElementById('lodge-warmth-num'),
  recipeList: document.getElementById('recipe-list'),
  brewStatusText: document.getElementById('brew-status-text'),
  brewTempText: document.getElementById('brew-temp-text'),
  brewFill: document.getElementById('brew-fill'),
  btnCocoaHeat: document.getElementById('btn-cocoa-heat'),
  btnCocoaWhisk: document.getElementById('btn-cocoa-whisk'),
  btnCocoaMarsh: document.getElementById('btn-cocoa-marsh'),
  btnCocoaWhip: document.getElementById('btn-cocoa-whip'),
  btnCocoaSip: document.getElementById('btn-cocoa-sip'),
  cocoaFeedback: document.getElementById('cocoa-feedback'),
  upgradesGrid: document.getElementById('upgrades-grid'),
  sliderTiltSens: document.getElementById('slider-tilt-sens'),
  chkInvertTilt: document.getElementById('chk-invert-tilt'),
  sliderMusic: document.getElementById('slider-music'),
  sliderSfx: document.getElementById('slider-sfx'),
};

// --- Input: Hands ONLY tap PEDAL, BRAKE, HOP, BOOST — NO canvas/handle touch steering! ---
const keys = {};
let paused = false;
let countdownTimers = [];
let brakeHeld = false;
let hopHeld = false;
let boostHeld = false;

// Vibration respects the player's setting and never throws.
function buzz(pattern) {
  if (!state.vibration) return;
  try { if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* ignore */ }
}

// side: -1 = left pad, +1 = right pad, 0 = keyboard (auto-alternates)
function firePedalTap(side = 0, padEl = null) {
  if (!motionAttached) enablePhoneTilt();
  else audio.unlock();
  if (mode !== 'playing' || paused) return;
  const stats = getBikeStats(state);
  const res = physics.triggerPedalStroke(stats, side);
  if (res) {
    buzz(res.weak ? 6 : 10);
    if (padEl) {
      padEl.classList.add('pressed');
      setTimeout(() => padEl.classList.remove('pressed'), 80);
      if (res.weak) {
        padEl.classList.add('wrong');
        setTimeout(() => padEl.classList.remove('wrong'), 160);
      }
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat && (e.code === 'KeyW' || e.code === 'ArrowUp')) firePedalTap();
  if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) { if (paused) resumeGame(); else pauseGame(); }
  keys[e.code] = true;
  if (e.code === 'KeyC' && mode === 'playing' && !paused) toggleCamera();
  if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// Each pad is its own thumb: L pad = left foot, R pad = right foot. Multi-touch safe (pointer events per button).
el.pedalLeft.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); firePedalTap(-1, el.pedalLeft); });
el.pedalRight.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); firePedalTap(1, el.pedalRight); });
for (const pad of [el.pedalLeft, el.pedalRight]) pad.addEventListener('contextmenu', (e) => e.preventDefault());

const bindHold = (btn, onSet) => {
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  const down = (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (paused) return; onSet(true); btn.classList.add('pressed'); };
  const up = () => { onSet(false); btn.classList.remove('pressed'); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
};
bindHold(el.pedalBrake, (v) => (brakeHeld = v));
bindHold(el.btnHopMini, (v) => (hopHeld = v));
bindHold(el.btnBoostMini, (v) => (boostHeld = v));

let tiltStatusText = null;
function setTiltStatus(text) {
  if (text === tiltStatusText) return;
  tiltStatusText = text;
  el.tiltStatus.textContent = text;
  el.tiltStatus.classList.toggle('hidden', !text);
}

function readInput(dt) {
  let steerNorm = 0;
  let handlebarRad = null;
  const hasLiveSensor = tiltEnabled && (seenOrientation || seenMotion);
  if (hasLiveSensor) {
    // Adaptive low-pass filter: steady at rest (eliminates jitter), fast (~30ms) during intentional turns!
    const jumpDeg = Math.abs(rawRollDeg - filteredRollDeg);
    const cutoffHz = THREE.MathUtils.lerp(11, 32, Math.min(1, jumpDeg / 8));
    filteredRollDeg += (rawRollDeg - filteredRollDeg) * (1 - Math.exp(-cutoffHz * dt));

    const deltaDeg = (filteredRollDeg - tiltNeutralDeg) * state.tiltSensitivity;
    const mapped = mapTiltToSteering(deltaDeg);
    steerNorm = mapped.steerNorm;
    handlebarRad = mapped.handlebarRad;
    setTiltStatus('');
  } else if (motionPermissionState === 'insecure') {
    setTiltStatus('Tilt needs HTTPS');
  } else if (motionPermissionState === 'denied') {
    setTiltStatus('Tilt blocked');
  } else if (motionAttached && performance.now() - motionStartTime > 1500) {
    setTiltStatus('No tilt sensor');
  } else {
    setTiltStatus('');
  }

  return {
    left: Boolean(keys.KeyA || keys.ArrowLeft),
    right: Boolean(keys.KeyD || keys.ArrowRight),
    brake: Boolean(keys.KeyS || keys.ArrowDown || brakeHeld),
    jump: Boolean(keys.Space || hopHeld),
    boost: Boolean(keys.KeyE || keys.KeyB || boostHeld),
    steerAnalog: steerNorm,
    handlebarRad,
  };
}

// --- Stage Management ---
function applyStagePalette(stage) {
  const pal = stage.palette;
  skyMat.uniforms.topColor.value.setHex(pal.skyTop);
  skyMat.uniforms.midColor.value.setHex(pal.skyMid);
  skyMat.uniforms.horizonColor.value.setHex(pal.skyHorizon);
  sunLight.color.setHex(pal.sunColor);
  sunLight.intensity = pal.sunIntensity;
  hemiLight.color.setHex(pal.hemiSky);
  hemiLight.groundColor.setHex(pal.hemiGround);
  hemiLight.intensity = pal.hemiIntensity;
  trailScene.fog.color.setHex(pal.fogColor);
  trailScene.fog.density = pal.fogDensity;
  weather.setWeather(stage.weather);
  sunDisk.material.color.setHex(pal.sunColor);
  sunDisk.visible = stage.weather !== 'blizzard' && stage.theme !== 'jungle';
  document.body.classList.toggle('theme-jungle', stage.theme === 'jungle');
  particles.setRain(stage.theme === 'jungle');
}

function loadStageWorld(stageId) {
  currentStage = getStageById(stageId);
  state.selectedStage = currentStage.id;
  if (track) track.dispose();
  track = new WinterTrack(trailScene, currentStage);
  applyStagePalette(currentStage);
  physics.reset(state.warmth, currentStage.lives);
}

function startStage(stageId = state.selectedStage) {
  if (!motionAttached) enablePhoneTilt();
  else {
    neutralReady = false;
    neutralSamples = [];
  }
  audio.unlock();
  loadStageWorld(stageId);
  mode = 'playing';
  elapsedStage = 0;
  timeLeft = currentStage.timeLimit;
  stageScore = 0;
  comboMult = 1;
  comboTimer = 0;
  bestComboRun = 1;
  driftAcc = 0;

  el.pauseStage.textContent = `${currentStage.code} · ${currentStage.name}`;
  if (state.activeBuff) {
    el.hudBuffText.textContent = state.activeBuff.buffLabel;
    el.hudBuffChip.classList.remove('hidden');
  } else {
    el.hudBuffChip.classList.add('hidden');
  }
  lastLives = -1;
  lastSurfaceType = null;
  el.surfaceChip.classList.add('hidden');
  clearCountdown();
  paused = false;
  updateOverlays();
}

function renderStageSelector() {
  el.titleCoins.textContent = `${state.coins} ✦`;
  el.stageGrid.innerHTML = '';
  for (const st of STAGES) {
    const locked = st.id > state.unlockedStage;
    const stars = state.stageStars[st.id] || 0;
    const starStr = [0, 1, 2].map((i) => (i < stars ? '★' : '☆')).join('');
    const btn = document.createElement('button');
    btn.className = `stage-card ${locked ? 'locked' : ''}`;
    btn.disabled = locked;
    btn.style.setProperty('--stage-accent', st.palette.accentHex);
    btn.innerHTML = `
      <div>
        <div class="stage-card-top">
          <span style="color:${st.palette.accentHex}">${st.code}</span>
          <span class="stage-card-stars">${locked ? '🔒' : starStr}</span>
        </div>
        <h3>${st.name}</h3>
        <p>${st.tagline}</p>
      </div>
      <div class="stage-card-goal">
        <span>${st.goalLabel}</span>
        <span>${st.timeLimit}s</span>
      </div>
    `;
    if (!locked) {
      btn.addEventListener('click', () => startStage(st.id));
    }
    el.stageGrid.appendChild(btn);
  }
}

function getGoalProgress() {
  const ct = currentStage.challengeType;
  if (ct === 'gates') return { label: 'GATES', text: `${physics.gatesCollected} / ${currentStage.goalTarget}`, met: physics.gatesCollected >= currentStage.goalTarget };
  if (ct === 'dodge') return { label: 'DODGED', text: `${physics.hazardsDodged} / ${currentStage.goalTarget}`, met: physics.hazardsDodged >= currentStage.goalTarget };
  if (ct === 'airtime') return { label: 'AIR', text: `${physics.totalAirtime.toFixed(1)} / ${currentStage.goalTarget}s`, met: physics.totalAirtime >= currentStage.goalTarget };
  if (ct === 'storm') return { label: 'WARMTH', text: `${Math.round(physics.warmth)}%`, met: physics.warmth > 0 };
  return { label: 'SHIELDS', text: `${physics.lives} / ${physics.maxLives}`, met: physics.lives > 0 };
}

function finishStage(success, reason = '') {
  mode = 'summary';
  state.warmth = physics.warmth;
  const gp = getGoalProgress();
  const goalMet = success && gp.met;

  let stars = 0;
  let coinsEarned = 0;
  if (goalMet) {
    stars = 1;
    if (elapsedStage <= currentStage.starTimes[1]) stars = 2;
    if (elapsedStage <= currentStage.starTimes[2] && physics.lives >= currentStage.maxLives) stars = 3;
    const prev = state.stageStars[currentStage.id] || 0;
    state.stageStars[currentStage.id] = Math.max(prev, stars);
    if (currentStage.id < STAGES.length) {
      state.unlockedStage = Math.max(state.unlockedStage, currentStage.id + 1);
    }
    coinsEarned = currentStage.rewardCoins + stars * 40 + Math.round(stageScore * 0.05);
    state.coins += coinsEarned;
    state.activeBuff = null;
    audio.playFinishFanfare();
    el.finishEyebrow.textContent = 'STAGE CLEAR';
    el.finishEyebrow.style.color = '#a9e33d';
    el.finishReason.textContent = currentStage.id === STAGES.length ? 'Summit conquered! Relax by the fireplace.' : 'Challenge complete! Next stage unlocked.';
    el.btnFinishNext.classList.toggle('hidden', currentStage.id >= STAGES.length);
  } else {
    coinsEarned = Math.round(25 + stageScore * 0.02);
    state.coins += coinsEarned;
    audio.playStageFail();
    el.finishEyebrow.textContent = 'CHALLENGE FAILED';
    el.finishEyebrow.style.color = '#ff7266';
    el.finishReason.textContent = reason || (!gp.met ? `Missed goal: ${currentStage.goalLabel}` : 'Ran out of time!');
    el.btnFinishNext.classList.add('hidden');
  }
  saveState(state);

  el.finishRankTitle.textContent = `${currentStage.code} · ${currentStage.name}`;
  el.finishStars.textContent = [0, 1, 2].map((i) => (i < stars ? '★' : '☆')).join('');
  el.sumTime.textContent = `${elapsedStage.toFixed(1)}s`;
  el.sumGoal.textContent = gp.text;
  el.sumCombo.textContent = `x${bestComboRun}`;
  el.sumCoins.textContent = `+${coinsEarned} ✦`;
  updateOverlays();
}

function addCombo(points, label, boostGain = 9) {
  const stats = getBikeStats(state);
  comboMult = Math.min(8, comboMult + 1);
  bestComboRun = Math.max(bestComboRun, comboMult);
  comboTimer = stats.comboGrace;
  comboLabel = label;
  stageScore += Math.round(points * comboMult);
  physics.boost = Math.min(stats.boostCapacity, physics.boost + boostGain * stats.boostFillMult);
  audio.playComboChime(comboMult);
}

function toggleCamera() {
  state.cameraMode = state.cameraMode === 'first' ? 'third' : 'first';
  syncSettingsUI();
  saveState(state);
}

function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  syncSettingsUI();
}

function updateOverlays() {
  if (mode !== 'playing' && paused) {
    clearCountdown();
    paused = false;
    el.pauseOverlay.classList.remove('active');
    audio.setPaused(false);
  }
  el.titleOverlay.classList.toggle('active', mode === 'title');
  el.raceHud.classList.toggle('hidden', mode !== 'playing');
  el.finishOverlay.classList.toggle('active', mode === 'summary');
  el.lodgeOverlay.classList.toggle('active', mode === 'lodge');
  audio.setMode(mode === 'lodge' ? 'lodge' : 'trail');
  if (mode === 'title') renderStageSelector();
}

function openLodge(tab = 'cocoa') {
  audio.unlock();
  mode = 'lodge';
  state.warmth = Math.min(100, Math.max(state.warmth, physics.warmth));
  switchLodgeTab(tab);
  renderLodgeMeta();
  renderRecipes();
  renderUpgrades();
  updateOverlays();
}

function switchLodgeTab(tab) {
  document.getElementById('tab-cocoa').classList.toggle('active', tab === 'cocoa');
  document.getElementById('tab-upgrades').classList.toggle('active', tab === 'upgrades');
  document.getElementById('tab-audio').classList.toggle('active', tab === 'audio');
  document.getElementById('panel-cocoa').classList.toggle('hidden', tab !== 'cocoa');
  document.getElementById('panel-upgrades').classList.toggle('hidden', tab !== 'upgrades');
  document.getElementById('panel-audio').classList.toggle('hidden', tab !== 'audio');
}

function renderLodgeMeta() {
  el.lodgeCoins.textContent = `${state.coins} ✦`;
  el.lodgeWarmthFill.style.width = `${Math.round(state.warmth)}%`;
  el.lodgeWarmthNum.textContent = `${Math.round(state.warmth)}%`;
}

function renderRecipes() {
  el.recipeList.innerHTML = '';
  for (const r of COCOA_RECIPES) {
    const b = document.createElement('button');
    b.className = `recipe-btn ${selectedRecipe.id === r.id ? 'selected' : ''}`;
    b.innerHTML = `
      <span class="recipe-swatch" style="background:${r.liquidHex}; border-color:${r.accent}"></span>
      <span class="recipe-info"><strong>${r.name}</strong><small>${r.buffLabel}: ${r.buffDesc}</small></span>
    `;
    b.addEventListener('click', () => {
      selectedRecipe = r;
      lodge.setCocoaRecipe(r.liquidHex);
      audio.playUpgradeClick();
      renderRecipes();
      el.cocoaFeedback.textContent = `Switched mug roast to ${r.name}.`;
    });
    el.recipeList.appendChild(b);
  }
}

function syncCocoaButtons() {
  el.btnCocoaHeat.disabled = cocoaStage !== 0;
  el.btnCocoaWhisk.disabled = cocoaStage !== 1;
  el.btnCocoaMarsh.disabled = cocoaStage !== 2;
  el.btnCocoaWhip.disabled = cocoaStage !== 2;
  el.btnCocoaSip.disabled = cocoaStage !== 3;
  el.brewTempText.textContent = `${Math.round(cocoaTemp)}°F`;
  el.brewFill.style.width = `${Math.min(100, (cocoaStage / 3) * 100)}%`;
  lodge.setSteamLevel(0.2 + (cocoaStage / 3) * 0.78);
}

function renderUpgrades() {
  el.upgradesGrid.innerHTML = '';
  for (const def of UPGRADE_DEFS) {
    const lvl = state.upgrades[def.id] || 0;
    const cost = getUpgradeCost(def, lvl);
    const canBuy = cost !== null && state.coins >= cost;
    const pips = Array.from({ length: def.maxLevel }, (_, i) => `<span class="pip ${i < lvl ? 'filled' : ''}"></span>`).join('');
    const card = document.createElement('div');
    card.className = 'upgrade-card';
    card.innerHTML = `
      <div><h4>${def.name}</h4><p>${def.shortDesc}</p><div class="upgrade-pips">${pips}</div></div>
      <div class="upgrade-buy-row"><span>${def.effectLabel(lvl)}</span>
        <button class="btn ${cost === null ? 'btn-ghost' : canBuy ? 'btn-warm' : 'btn-ghost'} small" ${canBuy ? '' : 'disabled'}>${cost === null ? 'MAXED' : `${cost} ✦`}</button>
      </div>
    `;
    const btn = card.querySelector('button');
    if (canBuy) {
      btn.addEventListener('click', () => {
        state.coins -= cost;
        state.upgrades[def.id] = lvl + 1;
        audio.playUpgradeClick();
        saveState(state);
        renderLodgeMeta();
        renderUpgrades();
      });
    }
    el.upgradesGrid.appendChild(card);
  }
}

// --- UI Bindings ---
el.btnEnableTilt.addEventListener('click', enablePhoneTilt);
el.btnCalibrate.addEventListener('click', calibrateTilt);
document.getElementById('btn-open-lodge-title').addEventListener('click', () => openLodge('cocoa'));
document.getElementById('btn-finish-stages').addEventListener('click', () => { mode = 'title'; updateOverlays(); });
document.getElementById('btn-finish-lodge').addEventListener('click', () => openLodge('cocoa'));
document.getElementById('btn-finish-retry').addEventListener('click', () => startStage(currentStage.id));
el.btnFinishNext.addEventListener('click', () => startStage(Math.min(STAGES.length, currentStage.id + 1)));
document.getElementById('btn-lodge-stages').addEventListener('click', () => { mode = 'title'; updateOverlays(); });
document.getElementById('btn-lodge-ride').addEventListener('click', () => startStage(currentStage.id));

// --- Pause menu + settings ---
function syncSettingsUI() {
  el.segGfxAuto.classList.toggle('on', state.graphics === 'auto');
  el.segGfxHigh.classList.toggle('on', state.graphics === 'high');
  el.segGfxLow.classList.toggle('on', state.graphics === 'low');
  el.segCamFirst.classList.toggle('on', state.cameraMode === 'first');
  el.segCamThird.classList.toggle('on', state.cameraMode !== 'first');
  el.tglSound.setAttribute('aria-checked', String(!state.muted));
  el.tglVibe.setAttribute('aria-checked', String(Boolean(state.vibration)));
  el.tglInvert.setAttribute('aria-checked', String(Boolean(state.invertTilt)));
  el.sliderTiltPause.value = String(state.tiltSensitivity);
  el.chkInvertTilt.checked = state.invertTilt;
  el.sliderTiltSens.value = String(state.tiltSensitivity);
}

function clearCountdown() {
  for (const t of countdownTimers) clearTimeout(t);
  countdownTimers = [];
  el.countdown.classList.add('hidden');
  el.countdown.classList.remove('pop');
}

function showPauseCard(which) {
  el.pauseMain.classList.toggle('hidden', which !== 'main');
  el.pauseSettings.classList.toggle('hidden', which !== 'settings');
}

function pauseGame() {
  if (mode !== 'playing') return;
  clearCountdown();
  paused = true;
  brakeHeld = false;
  hopHeld = false;
  boostHeld = false;
  for (const b of [el.pedalBrake, el.btnHopMini, el.btnBoostMini, el.pedalLeft, el.pedalRight]) b.classList.remove('pressed');
  showPauseCard('main');
  syncSettingsUI();
  el.pauseOverlay.classList.add('active');
  el.pauseOverlay.setAttribute('aria-hidden', 'false');
  audio.setPaused(true);
}

function resumeGame() {
  if (!paused || mode !== 'playing') return;
  el.pauseOverlay.classList.remove('active');
  el.pauseOverlay.setAttribute('aria-hidden', 'true');
  audio.setPaused(false);
  clearCountdown();
  // 3-2-1 before the race continues (still paused while counting)
  let n = 3;
  const tick = () => {
    if (n === 0) {
      el.countdown.classList.add('hidden');
      el.countdown.classList.remove('pop');
      paused = false;
      return;
    }
    el.countdown.textContent = String(n);
    el.countdown.classList.remove('hidden', 'pop');
    void el.countdown.offsetWidth; // restart the CSS animation
    el.countdown.classList.add('pop');
    n -= 1;
    countdownTimers.push(setTimeout(tick, 800));
  };
  tick();
}

function leavePauseTo(action) {
  clearCountdown();
  paused = false;
  el.pauseOverlay.classList.remove('active');
  audio.setPaused(false);
  action();
}

el.btnPause.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pauseGame(); });
document.getElementById('btn-resume').addEventListener('click', resumeGame);
document.getElementById('btn-restart').addEventListener('click', () => leavePauseTo(() => startStage(currentStage.id)));
document.getElementById('btn-pause-settings').addEventListener('click', () => showPauseCard('settings'));
document.getElementById('btn-settings-back').addEventListener('click', () => showPauseCard('main'));
document.getElementById('btn-pause-stages').addEventListener('click', () => leavePauseTo(() => { mode = 'title'; updateOverlays(); }));
document.getElementById('btn-pause-lodge').addEventListener('click', () => leavePauseTo(() => openLodge('cocoa')));
function setGraphics(mode) {
  state.graphics = mode;
  gfxTier = mode === 'low' ? 0 : 2;
  gfxSlowMs = 0; gfxFrames = 0;
  saveState(state);
  applyGraphics();
  syncSettingsUI();
}
el.segGfxAuto.addEventListener('click', () => setGraphics('auto'));
el.segGfxHigh.addEventListener('click', () => setGraphics('high'));
el.segGfxLow.addEventListener('click', () => setGraphics('low'));
el.segCamFirst.addEventListener('click', () => { if (state.cameraMode !== 'first') toggleCamera(); });
el.segCamThird.addEventListener('click', () => { if (state.cameraMode === 'first') toggleCamera(); });
el.tglSound.addEventListener('click', toggleMute);
el.tglVibe.addEventListener('click', () => { state.vibration = !state.vibration; saveState(state); syncSettingsUI(); buzz(30); });
el.tglInvert.addEventListener('click', () => { state.invertTilt = !state.invertTilt; saveState(state); syncSettingsUI(); });
el.sliderTiltPause.addEventListener('input', () => { state.tiltSensitivity = Number(el.sliderTiltPause.value); saveState(state); syncSettingsUI(); });

// Auto-pause whenever the player leaves the game (tab switch, call, notification shade, app switch)
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('pagehide', pauseGame);
window.addEventListener('blur', pauseGame);

document.getElementById('tab-cocoa').addEventListener('click', () => switchLodgeTab('cocoa'));
document.getElementById('tab-upgrades').addEventListener('click', () => switchLodgeTab('upgrades'));
document.getElementById('tab-audio').addEventListener('click', () => switchLodgeTab('audio'));

el.btnCocoaHeat.addEventListener('click', () => { audio.playCocoaAction('heat'); cocoaStage = 1; cocoaTemp = 158; el.brewStatusText.textContent = 'Steaming hot! Whisk in cocoa.'; syncCocoaButtons(); });
el.btnCocoaWhisk.addEventListener('click', () => { audio.playCocoaAction('whisk'); cocoaStage = 2; cocoaTemp = 166; el.brewStatusText.textContent = 'Silky! Add a cozy topping.'; syncCocoaButtons(); });
const top = (type, label) => { audio.playCocoaAction('pour'); lodge.setTopping(type); cocoaStage = 3; el.brewStatusText.textContent = `Topped with ${label}!`; syncCocoaButtons(); };
el.btnCocoaMarsh.addEventListener('click', () => top('marshmallows', 'marshmallows'));
el.btnCocoaWhip.addEventListener('click', () => top('whipped', 'whipped cream'));
el.btnCocoaSip.addEventListener('click', () => {
  audio.playCocoaAction('sip');
  state.warmth = 100;
  state.coins += 35;
  state.activeBuff = { recipeId: selectedRecipe.id, buffLabel: selectedRecipe.buffLabel, chillMult: selectedRecipe.chillMult, gripBonus: selectedRecipe.gripBonus, boostFillBonus: selectedRecipe.boostFillBonus, comboGraceBonus: selectedRecipe.comboGraceBonus };
  saveState(state);
  renderLodgeMeta();
  cocoaStage = 0;
  cocoaTemp = 48;
  lodge.setTopping('none');
  el.brewStatusText.textContent = 'Ready to brew again';
  el.cocoaFeedback.textContent = `Warmth 100%! Buff active: ${selectedRecipe.buffLabel} (+35 ✦).`;
  syncCocoaButtons();
});

el.sliderTiltSens.value = String(state.tiltSensitivity);
el.chkInvertTilt.checked = state.invertTilt;
el.sliderMusic.value = String(state.musicVolume);
el.sliderSfx.value = String(state.sfxVolume);
el.sliderTiltSens.addEventListener('input', () => { state.tiltSensitivity = Number(el.sliderTiltSens.value); saveState(state); syncSettingsUI(); });
el.chkInvertTilt.addEventListener('change', () => { state.invertTilt = el.chkInvertTilt.checked; saveState(state); syncSettingsUI(); });
el.sliderMusic.addEventListener('input', () => { state.musicVolume = Number(el.sliderMusic.value); audio.setVolumes(state.musicVolume, state.sfxVolume); saveState(state); });
el.sliderSfx.addEventListener('input', () => { state.sfxVolume = Number(el.sliderSfx.value); audio.setVolumes(state.musicVolume, state.sfxVolume); saveState(state); });

// HUD scale: 1.0 at 390px wide, clamped 0.85 to 1.15 (the HUD uses CSS zoom: var(--u))
function updateHudScale() {
  const u = Math.min(1.15, Math.max(0.85, window.innerWidth / 390));
  document.documentElement.style.setProperty('--u', u.toFixed(3));
}
updateHudScale();
syncSettingsUI();

window.addEventListener('resize', () => {
  updateHudScale();
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  trailCamera.aspect = w / h;
  trailCamera.updateProjectionMatrix();
  lodge.resize(w, h);
});

// --- Main Loop ---
function updateCamera(bikeTransform, dt) {
  const { pos, baseYaw, pt } = bikeTransform;
  const spdAbs = Math.abs(physics.vForward);
  const targetFov = 74 + THREE.MathUtils.clamp((spdAbs - 8) * 0.55, 0, 14) + physics.pedalKick * 2.4 + (physics.boosting ? 6 : 0);
  trailCamera.fov += (targetFov - trailCamera.fov) * Math.min(1, dt * 8);
  trailCamera.updateProjectionMatrix();

  const sx = (Math.random() - 0.5) * physics.shake * 0.25;
  const sy = (Math.random() - 0.5) * physics.shake * 0.25;

  if (state.cameraMode === 'first' && mode === 'playing') {
    const eyeH = 1.48 - physics.forkComp * 0.16 - physics.brakeStrength * 0.05;
    trailCamera.position.set(pos.x + sx, pos.y + eyeH + sy, pos.z);
    trailCamera.rotation.order = 'YXZ';
    trailCamera.rotation.y = baseYaw - physics.yawSlip * 0.35;
    trailCamera.rotation.x = Math.atan(pt.slope) - 0.23 - physics.joltPitch * 0.38 - physics.brakeStrength * 0.03;
    trailCamera.rotation.z = -physics.leanAngle * 0.34;
  } else {
    const dist = mode === 'title' ? 5.8 : 4.8 + Math.min(1.0, spdAbs * 0.03);
    const height = mode === 'title' ? 2.25 : 2.3;
    trailCamera.position.lerp(new THREE.Vector3(pos.x - pt.tx * dist + sx, pos.y + height - pt.ty * dist * 0.25 + sy, pos.z - pt.tz * dist), mode === 'title' ? 0.1 : Math.min(1, dt * 10));
    trailCamera.lookAt(pos.x + pt.tx * 7.5, pos.y + 1.05 + pt.ty * 3, pos.z + pt.tz * 7.5);
  }
}

const DIAL_CIRC = 2 * Math.PI * 37; // speed-dial ring
const BOOST_CIRC = 2 * Math.PI * 25; // boost-button ring
const MAX_CADENCE_RPM = 138; // matches the cap in bikePhysics
let lastLives = -1;
let lastSurfaceType = null;
let surfaceChipTimer = null;
let livesKey = '';

function renderLives(lives, maxLives) {
  const key = `${lives}/${maxLives}`;
  if (key === livesKey) return;
  livesKey = key;
  el.hudLives.innerHTML = Array.from({ length: maxLives }, (_, i) =>
    `<svg class="ico ${i < lives ? 'full' : 'lost'}"><use href="#i-heart"/></svg>`).join('');
}

function updateHUD() {
  const gp = getGoalProgress();
  el.hudGoalLabel.textContent = gp.label;
  el.hudGoalVal.textContent = gp.text;

  renderLives(physics.lives, physics.maxLives);
  if (lastLives >= 0 && physics.lives < lastLives) {
    el.hudLives.classList.remove('hit');
    void el.hudLives.offsetWidth;
    el.hudLives.classList.add('hit');
  }
  lastLives = physics.lives;

  el.hudTimer.textContent = Math.max(0, timeLeft).toFixed(1);
  el.timerPill.classList.toggle('urgent', timeLeft <= 10);

  const stats = getBikeStats(state);
  const bPct = Math.min(100, (physics.boost / stats.boostCapacity) * 100);
  el.boostRing.style.strokeDashoffset = String(BOOST_CIRC * (1 - bPct / 100));
  el.btnBoostMini.classList.toggle('max', bPct >= 97);

  const pct = Math.min(100, Math.round((physics.s / (currentStage.length - 12)) * 100));
  el.hudProgressPct.textContent = `${pct}%`;
  el.hudProgressFill.style.width = `${pct}%`;
  el.hudProgressDot.style.left = `${pct}%`;

  el.hudSpeed.textContent = String(Math.round(physics.vForward * 3.6));
  const cadenceFrac = Math.max(0, Math.min(1, physics.cadenceRPM / MAX_CADENCE_RPM));
  el.dialRing.style.strokeDashoffset = String(DIAL_CIRC * (1 - cadenceFrac));

  // Surface chip: only appears briefly when the surface changes
  if (physics.surface.type !== lastSurfaceType) {
    const first = lastSurfaceType === null;
    lastSurfaceType = physics.surface.type;
    el.hudSurfaceLabel.textContent = physics.surface.label;
    el.hudSurfaceDot.style.background = SURFACE_COLORS[physics.surface.type] || '#dcebf7';
    if (!first) {
      el.surfaceChip.classList.remove('hidden', 'fade');
      void el.surfaceChip.offsetWidth;
      el.surfaceChip.classList.add('fade');
      clearTimeout(surfaceChipTimer);
      surfaceChipTimer = setTimeout(() => el.surfaceChip.classList.add('hidden'), 1800);
    }
  }

  el.hudStaminaFill.style.height = `${Math.round(physics.stamina)}%`;
  el.hudWarmthFill.style.height = `${Math.round(physics.warmth)}%`;
  el.staminaCol.classList.toggle('low', physics.stamina < 20);
  el.warmthCol.classList.toggle('low', physics.warmth < 20);

  // The pad that should be tapped next glows (last-tapped side is physics.pedalSide)
  const nextIsLeft = physics.pedalSide > 0;
  el.pedalLeft.classList.toggle('next', nextIsLeft);
  el.pedalRight.classList.toggle('next', !nextIsLeft);

  el.brakeVignette.style.boxShadow = `inset 0 0 95px rgba(226, 76, 68, ${(physics.brakeStrength * 0.48).toFixed(3)})`;
  el.tapHint.classList.toggle('hidden', Math.abs(physics.vForward) > 1.8 || physics.crashTimer > 0);
  el.crashBanner.classList.toggle('hidden', physics.crashTimer <= 0.05);

  if (comboTimer > 0 && comboMult > 1) {
    el.comboToast.classList.remove('hidden');
    el.comboMult.textContent = `x${comboMult}`;
    el.comboLabel.textContent = comboLabel;
    el.comboTimerFill.style.width = `${Math.max(0, (comboTimer / stats.comboGrace) * 100)}%`;
  } else {
    el.comboToast.classList.add('hidden');
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  const sdt = paused ? 0 : dt; // simulation time: frozen while paused
  lastTime = now;
  clockTime += sdt;

  weather.update(sdt, false);

  if (mode === 'lodge') {
    el.lensFlare.style.opacity = '0';
    el.brakeVignette.style.boxShadow = 'none';
    el.speedLines.style.boxShadow = 'none';
    el.frostVignette.style.boxShadow = 'inset 0 0 95px rgba(255, 130, 40, 0.12)';
    if (state.warmth < 100) {
      state.warmth = Math.min(100, state.warmth + dt * 2.5);
      el.lodgeWarmthFill.style.width = `${Math.round(state.warmth)}%`;
      el.lodgeWarmthNum.textContent = `${Math.round(state.warmth)}%`;
    }
    lodge.update(dt, clockTime);
    try { audio.update(dt, physics, weather.state, cocoaStage >= 1 ? 0.85 : 0.25); } catch {}
    renderer.render(lodge.scene, lodge.camera);
    return;
  }

  track.updateDynamicProps(sdt, clockTime);

  if (mode === 'playing' && !paused) {
    elapsedStage += dt;
    timeLeft = Math.max(0, timeLeft - dt);
    const stats = getBikeStats(state);
    physics.update(dt, readInput(dt), track, weather.state, stats, currentStage);

    if (timeLeft <= 0 && !physics.finished && !physics.failed) {
      physics.failed = true;
      finishStage(false, 'Time expired! Tap PEDAL faster next run.');
    }

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) comboMult = 1;
    }

    const evs = physics.consumeEvents();
    const bPos = track.toWorld(physics.s, physics.lat, 0.15);
    for (const ev of evs) {
      if (ev.type === 'pedalStroke') {
        audio.playPedalStroke(ev.gear, ev.side, physics.stamina);
        if (physics.vForward > 2) particles.emitBurst(bPos, 2, 0xd8e2ec, 0.8, 2.2, 0.35, 0.8);
      } else if (ev.type === 'gearShift') audio.playGearShift(ev.up);
      else if (ev.type === 'gate') {
        audio.playGate();
        addCombo(120, 'GATE CLEAR!', 16);
      } else if (ev.type === 'brazier') {
        audio.playBrazier();
        addCombo(100, '+30% WARMTH', 12);
      } else if (ev.type === 'stone') {
        audio.playStoneHit(ev.size, ev.speed);
        particles.emitStoneHit(bPos, ev.size);
      } else if (ev.type === 'damage') {
        audio.playDamage();
        comboMult = 1;
        comboTimer = 0;
        buzz([45, 30, 45]);
      } else if (ev.type === 'hop' || ev.type === 'rampLaunch') {
        audio.playJumpWhoosh();
        if (ev.type === 'rampLaunch') addCombo(90, 'BIG AIR!', 16);
      } else if (ev.type === 'landing') {
        audio.playLanding(ev.impact);
        particles.emitBurst(bPos, 12, 0xf0f6fc, 1.5, 4.8, 0.5, 1.8);
        if (!ev.sloppy && ev.airTime > 0.55) addCombo(Math.round(ev.airTime * 110), 'CLEAN AIR', 14);
      } else if (ev.type === 'nearMiss') addCombo(75, 'NEAR MISS', 10);
      else if (ev.type === 'driftTick') {
        driftAcc += ev.dt * ev.intensity;
        if (driftAcc > 0.5) { driftAcc = 0; addCombo(60, 'ICE DRIFT', 9); }
      } else if (ev.type === 'finish') finishStage(true);
      else if (ev.type === 'stageFail') finishStage(false, ev.reason);
    }

    updateHUD();
  }

  const bt = bikeVisuals.update(physics, track, mode === 'title' ? 'first' : state.cameraMode, clockTime);
  updateCamera(bt, dt);

  skyDome.position.copy(trailCamera.position);
  sunDisk.position.set(trailCamera.position.x + 120, trailCamera.position.y + 92, trailCamera.position.z - 420);
  sunDisk.lookAt(trailCamera.position);
  sunLight.position.set(bt.pos.x + 36, bt.pos.y + 42 * weather.state.sunElev + 16, bt.pos.z - 28);
  sunLight.target.position.copy(bt.pos);

  for (const b of track.sunbeams) b.material.opacity = weather.state.lensGlow * 0.22;
  el.lensFlare.style.opacity = String(weather.state.lensGlow * 0.65);
  const chillAmt = Math.max(0, 1 - physics.warmth / 55);
  el.frostVignette.style.boxShadow = `inset 0 0 ${70 + chillAmt * 85}px rgba(175, 224, 255, ${(chillAmt * 0.55).toFixed(3)})`;
  el.speedLines.style.boxShadow = `inset 0 0 110px rgba(255, 255, 255, ${(physics.boosting ? 0.48 : Math.max(0, (Math.abs(physics.vForward) - 21) / 18) * 0.28).toFixed(3)})`;

  const spdN = THREE.MathUtils.clamp((Math.abs(physics.vForward) - 14) / 16, 0, 1);
  el.motionStreaks.style.opacity = String(((physics.boosting ? 0.5 : 0) + spdN * 0.32).toFixed(3));
  if (mode === 'playing' && !paused && state.graphics === 'auto' && gfxTier > 0 && dt < 0.25) {
    gfxSlowMs += dt * 1000;
    if (++gfxFrames >= 120) {
      if (gfxSlowMs / gfxFrames > 26) { gfxTier--; applyGraphics(); }
      gfxSlowMs = 0; gfxFrames = 0;
    }
  }
  particles.update(sdt, clockTime, trailCamera.position, weather.state, bt.pos, physics);
  if (!paused) { try { audio.update(dt, physics, weather.state, 0); } catch {} }
  renderer.render(trailScene, trailCamera);
}

applyStagePalette(currentStage);
lodge.setCocoaRecipe(selectedRecipe.liquidHex);
syncCocoaButtons();
renderRecipes();
renderUpgrades();
renderLodgeMeta();
updateOverlays();
requestAnimationFrame(animate);
