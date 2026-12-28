// Persistent game state, 5-stage challenge progression, stars, upgrades, tilt preferences, and hot cocoa recipes

export const UPGRADE_DEFS = [
  {
    id: 'tires',
    name: 'Studded Winter Tires',
    shortDesc: 'Ice & slush grip, faster carving response',
    maxLevel: 5,
    baseCost: 110,
    costScale: 1.6,
    effectLabel: (lvl) => `+${lvl * 14}% Grip`,
  },
  {
    id: 'brakes',
    name: 'Hydro Disc Brakes',
    shortDesc: 'Shorter stopping distance & air balance',
    maxLevel: 5,
    baseCost: 100,
    costScale: 1.55,
    effectLabel: (lvl) => `+${lvl * 18}% Brake`,
  },
  {
    id: 'suspension',
    name: 'Air Suspension Fork',
    shortDesc: 'Absorbs stone hits & harsh gap landings',
    maxLevel: 5,
    baseCost: 125,
    costScale: 1.65,
    effectLabel: (lvl) => `-${lvl * 14}% Jolt`,
  },
  {
    id: 'drivetrain',
    name: 'Aero Carbon Drive',
    shortDesc: 'Stronger tap-pedal surge & top speed',
    maxLevel: 5,
    baseCost: 135,
    costScale: 1.65,
    effectLabel: (lvl) => `+${lvl * 11}% Drive`,
  },
  {
    id: 'gloves',
    name: 'Heated Alpine Kit',
    shortDesc: 'Slower chill & faster stamina recovery',
    maxLevel: 5,
    baseCost: 95,
    costScale: 1.5,
    effectLabel: (lvl) => `-${lvl * 14}% Chill`,
  },
  {
    id: 'thermos',
    name: 'Insulated Thermos',
    shortDesc: 'Bigger boost tank & cocoa buff power',
    maxLevel: 5,
    baseCost: 120,
    costScale: 1.6,
    effectLabel: (lvl) => `+${lvl * 18}% Boost`,
  },
];

export const COCOA_RECIPES = [
  {
    id: 'alpine',
    name: 'Classic Alpine',
    liquidHex: '#4f2918',
    accent: '#e08b47',
    buffLabel: 'Warmth Shield',
    buffDesc: 'Slows cold chill by 40% next stage',
    chillMult: 0.6,
    gripBonus: 0.04,
    boostFillBonus: 1.0,
    comboGraceBonus: 0.5,
  },
  {
    id: 'peppermint',
    name: 'Peppermint Frost',
    liquidHex: '#5a3222',
    accent: '#7cd6cb',
    buffLabel: 'Edge Traction',
    buffDesc: '+18% ice & slush grip next stage',
    chillMult: 0.85,
    gripBonus: 0.18,
    boostFillBonus: 1.1,
    comboGraceBonus: 0.3,
  },
  {
    id: 'cinnamon',
    name: 'Spiced Cinnamon',
    liquidHex: '#5e2f16',
    accent: '#f0a448',
    buffLabel: 'Flow Multiplier',
    buffDesc: '+1.6s combo timer next stage',
    chillMult: 0.8,
    gripBonus: 0.06,
    boostFillBonus: 1.15,
    comboGraceBonus: 1.6,
  },
  {
    id: 'espresso',
    name: 'Dark Espresso Cocoa',
    liquidHex: '#2f170c',
    accent: '#c9884f',
    buffLabel: 'Turbo Charge',
    buffDesc: '+40% faster boost & stamina recovery',
    chillMult: 0.82,
    gripBonus: 0.05,
    boostFillBonus: 1.4,
    comboGraceBonus: 0.6,
  },
];

const SAVE_KEY = 'frostline_stages_save_v2';

export function createInitialState() {
  const defaults = {
    coins: 180,
    unlockedStage: 1, // Unlocks 1..5 as you clear challenges (or can jump into Stage 1 immediately!)
    selectedStage: 1,
    stageStars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    stageBestTime: {},
    cocoaBrewed: 0,
    warmth: 100,
    activeBuff: null,
    cameraMode: 'first',
    muted: false,
    vibration: true,
    graphics: 'auto',
    musicVolume: 0.45,
    sfxVolume: 0.82,
    tiltSensitivity: 1.0,
    invertTilt: false,
    upgrades: {
      tires: 0,
      brakes: 0,
      suspension: 0,
      drivetrain: 0,
      gloves: 0,
      thermos: 0,
    },
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...parsed,
        stageStars: { ...defaults.stageStars, ...(parsed.stageStars || {}) },
        upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function saveState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: state.coins,
      unlockedStage: state.unlockedStage,
      selectedStage: state.selectedStage,
      stageStars: state.stageStars,
      stageBestTime: state.stageBestTime,
      cocoaBrewed: state.cocoaBrewed,
      warmth: state.warmth,
      activeBuff: state.activeBuff,
      cameraMode: state.cameraMode,
      musicVolume: state.musicVolume,
      sfxVolume: state.sfxVolume,
      tiltSensitivity: state.tiltSensitivity,
      invertTilt: state.invertTilt,
      vibration: state.vibration,
      graphics: state.graphics,
      upgrades: state.upgrades,
    }));
  } catch {
    // ignore
  }
}

export function getUpgradeCost(def, level) {
  if (level >= def.maxLevel) return null;
  return Math.round(def.baseCost * Math.pow(def.costScale, level));
}

export function getBikeStats(state) {
  const u = state.upgrades;
  const buff = state.activeBuff;
  const thermosBonus = 1 + u.thermos * 0.12;

  return {
    gripMult: 1 + u.tires * 0.14 + (buff ? buff.gripBonus : 0),
    brakeMult: 1 + u.brakes * 0.18,
    joltResist: 1 - Math.min(0.7, u.suspension * 0.14),
    maxSpeed: 32 + u.drivetrain * 3.1,
    pedalAccel: 11.5 + u.drivetrain * 1.45,
    chillRateMult: (1 - u.gloves * 0.14) * (buff ? buff.chillMult : 1),
    staminaRecMult: 1 + u.gloves * 0.14 + (buff && buff.recipeId === 'espresso' ? 0.35 : 0),
    comboGrace: 3.6 + u.gloves * 0.45 + (buff ? buff.comboGraceBonus * thermosBonus : 0),
    boostCapacity: 100 * (1 + u.thermos * 0.18),
    boostFillMult: (1 + u.thermos * 0.08) * (buff ? buff.boostFillBonus : 1),
    boostPower: 15.5 + u.drivetrain * 1.1,
  };
}
