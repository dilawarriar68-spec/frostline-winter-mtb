// Clean photorealistic procedural PBR textures (ZERO polka-dot spots!)
// Directional wind-swept snow, carved soil/tire ruts, canyon dirt scree, cracked alpine asphalt,
// stratified granite rock, bark, alpha-cutout pine boughs, and volumetric sunbeams.

import * as THREE from 'three';

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function configureRepeat(tex, rx = 1, ry = 1, isColor = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Smooth directional value noise streaks (no blotchy polka dots!)
function paintTrackTexture(baseStops, streakRgb, rutRgb, grainAlpha, seed) {
  const size = 512;
  const colC = makeCanvas(size, size);
  const colCtx = colC.getContext('2d');
  const bumpC = makeCanvas(size, size);
  const bumpCtx = bumpC.getContext('2d');
  const rng = seededRand(seed);

  const grad = colCtx.createLinearGradient(0, 0, size, 0);
  for (const [pos, col] of baseStops) grad.addColorStop(pos, col);
  colCtx.fillStyle = grad;
  colCtx.fillRect(0, 0, size, size);

  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, size, size);

  // Fine lengthwise wind-scoured snow & soil grain streaks (creates thrilling sense of speed!)
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 2 + rng() * 14;
    const h = 36 + rng() * 140;
    const light = rng() < 0.5;
    colCtx.fillStyle = light
      ? `rgba(240, 246, 252, ${0.035 + rng() * 0.06})`
      : `rgba(${streakRgb}, ${0.04 + rng() * 0.08})`;
    colCtx.fillRect(x, y, w, h);
    bumpCtx.fillStyle = light ? 'rgba(165,165,165,0.14)' : 'rgba(92,92,92,0.14)';
    bumpCtx.fillRect(x, y, w, h);
  }

  // Softly carved crisp parallel MTB tire ruts running down the track
  const ruts = [110, 148, 206, 256, 306, 364, 402];
  for (const rx of ruts) {
    const lw = 5 + rng() * 6;
    colCtx.strokeStyle = `rgba(${rutRgb}, 0.24)`;
    colCtx.lineWidth = lw;
    bumpCtx.strokeStyle = 'rgba(42,42,42,0.45)';
    bumpCtx.lineWidth = lw + 2;

    for (const ctx of [colCtx, bumpCtx]) {
      ctx.beginPath();
      for (let y = 0; y <= size; y += 16) {
        const wob = Math.sin(y * 0.0245 + rx * 0.11) * 4.5;
        if (y === 0) ctx.moveTo(rx + wob, y);
        else ctx.lineTo(rx + wob, y);
      }
      ctx.stroke();
    }
    // Slight sunlit rim beside each rut
    colCtx.strokeStyle = 'rgba(255,255,255,0.11)';
    colCtx.lineWidth = 2;
    colCtx.beginPath();
    for (let y = 0; y <= size; y += 16) {
      const wob = Math.sin(y * 0.0245 + rx * 0.11) * 4.5 + lw * 0.6;
      if (y === 0) colCtx.moveTo(rx + wob, y);
      else colCtx.lineTo(rx + wob, y);
    }
    colCtx.stroke();
  }

  // Ultra-fine crisp mineral sand/snow micro-grain (1px — never blotchy circles!)
  for (let i = 0; i < 6000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const b = rng() < 0.55 ? 235 : 58;
    colCtx.fillStyle = `rgba(${b},${b},${b},${grainAlpha})`;
    colCtx.fillRect(x, y, 1.5, 2.5);
    bumpCtx.fillStyle = `rgba(${b},${b},${b},0.18)`;
    bumpCtx.fillRect(x, y, 1.5, 2.5);
  }

  // Subtle soft snowbanks fading cleanly at very outer edges so trail joins terrain seamlessly
  for (const side of [0, 1]) {
    const sg = colCtx.createLinearGradient(side === 0 ? 0 : size, 0, side === 0 ? 78 : size - 78, 0);
    sg.addColorStop(0, 'rgba(225,235,244,0.92)');
    sg.addColorStop(0.55, 'rgba(218,229,240,0.35)');
    sg.addColorStop(1, 'rgba(218,229,240,0)');
    colCtx.fillStyle = sg;
    colCtx.fillRect(side === 0 ? 0 : size - 80, 0, 80, size);
  }

  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 1, 1, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 1, 1, false),
  };
}

export function createSnowTrailTextures() {
  return paintTrackTexture(
    [
      [0.0, '#dae5ef'],
      [0.14, '#c4d2df'],
      [0.26, '#8f98a2'],
      [0.5, '#adb7c2'],
      [0.74, '#8f98a2'],
      [0.86, '#c4d2df'],
      [1.0, '#dae5ef'],
    ],
    '78, 84, 92',
    '60, 68, 78',
    0.16,
    4021
  );
}

export function createCanyonTrailTextures() {
  return paintTrackTexture(
    [
      [0.0, '#a8846a'],
      [0.15, '#8c6951'],
      [0.28, '#b08460'],
      [0.5, '#c2936c'],
      [0.72, '#a87c58'],
      [0.85, '#8c6951'],
      [1.0, '#a8846a'],
    ],
    '78, 48, 32',
    '62, 38, 22',
    0.18,
    7322
  );
}

export function createAsphaltTrailTextures() {
  const size = 512;
  const colC = makeCanvas(size, size);
  const colCtx = colC.getContext('2d');
  const bumpC = makeCanvas(size, size);
  const bumpCtx = bumpC.getContext('2d');
  const rng = seededRand(8812);

  colCtx.fillStyle = '#2d333b';
  colCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#7c7c7c';
  bumpCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const g = Math.floor(34 + rng() * 52);
    colCtx.fillStyle = `rgba(${g},${g + 2},${g + 6},0.38)`;
    colCtx.fillRect(x, y, 2, 2);
    const b = Math.floor(92 + rng() * 98);
    bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
    bumpCtx.fillRect(x, y, 2, 2);
  }

  for (const side of [0, 1]) {
    const sg = colCtx.createLinearGradient(side === 0 ? 0 : size, 0, side === 0 ? 84 : size - 84, 0);
    sg.addColorStop(0, 'rgba(220,232,244,0.9)');
    sg.addColorStop(0.55, 'rgba(205,218,232,0.3)');
    sg.addColorStop(1, 'rgba(205,218,232,0)');
    colCtx.fillStyle = sg;
    colCtx.fillRect(side === 0 ? 0 : size - 86, 0, 86, size);
  }

  colCtx.fillStyle = 'rgba(232,238,244,0.68)';
  colCtx.fillRect(58, 0, 8, size);
  colCtx.fillRect(size - 66, 0, 8, size);
  colCtx.fillStyle = '#e5a428';
  colCtx.fillRect(243, 0, 8, size);
  colCtx.fillRect(261, 0, 8, size);

  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 1, 1, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 1, 1, false),
  };
}

export function createRockTextures() {
  const size = 256;
  const colC = makeCanvas(size, size);
  const colCtx = colC.getContext('2d');
  const bumpC = makeCanvas(size, size);
  const bumpCtx = bumpC.getContext('2d');
  const rng = seededRand(5509);

  colCtx.fillStyle = '#626870';
  colCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    const shade = Math.floor(78 + Math.sin(y * 0.085) * 20 + (rng() - 0.5) * 26);
    colCtx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade - 2})`;
    colCtx.fillRect(0, y, size, 6);
    bumpCtx.fillStyle = `rgb(${shade + 28},${shade + 28},${shade + 28})`;
    bumpCtx.fillRect(0, y, size, 5);
  }
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 2 + rng() * 14;
    const h = 2 + rng() * 8;
    const shade = rng() < 0.14 ? 212 : Math.floor(42 + rng() * 84);
    colCtx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.26)`;
    colCtx.fillRect(x, y, w, h);
    bumpCtx.fillStyle = rng() < 0.5 ? 'rgba(215,215,215,0.24)' : 'rgba(42,42,42,0.28)';
    bumpCtx.fillRect(x, y, w, h);
  }
  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 2, 2, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 2, 2, false),
  };
}

export function createPineBoughTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(7129);
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = '#332216';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.lineTo(128, 18);
  ctx.stroke();

  for (let i = 0; i < 460; i++) {
    const t = Math.pow(rng(), 0.78);
    const y = 24 + t * 214;
    const maxSpan = 18 + t * 106;
    const side = rng() < 0.5 ? -1 : 1;
    const len = maxSpan * (0.45 + rng() * 0.62);
    const angle = side * (0.58 + rng() * 0.65);
    const x2 = 128 + Math.sin(angle) * len;
    const y2 = y + Math.cos(angle) * len * 0.35 + 6;

    const gVal = Math.floor(40 + rng() * 44);
    ctx.strokeStyle = `rgb(${Math.floor(gVal * 0.42)}, ${gVal}, ${Math.floor(gVal * 0.56)})`;
    ctx.lineWidth = 2.6 + rng() * 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(128 + side * (rng() * 8), y);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (rng() < 0.32 + (1 - t) * 0.14) {
      ctx.strokeStyle = `rgba(228, 238, 248, ${0.44 + rng() * 0.42})`;
      ctx.lineWidth = 1.6 + rng() * 2.2;
      ctx.beginPath();
      ctx.moveTo(128 + side * (4 + rng() * 14), y - 2);
      ctx.lineTo(x2 - side * (4 + rng() * 12), y2 - 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createIcePatchTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(9903);
  ctx.fillStyle = '#5da4ca';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = `rgba(235,248,255,${0.14 + rng() * 0.3})`;
    ctx.lineWidth = 1 + rng() * 2.5;
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 95, y + (rng() - 0.5) * 95);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-in';
  const rad = ctx.createRadialGradient(128, 128, 24, 128, 128, 124);
  rad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rad.addColorStop(0.7, 'rgba(255,255,255,0.75)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRampTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(3114);
  ctx.fillStyle = '#734224';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 22) {
    const shade = Math.floor((rng() - 0.5) * 32);
    ctx.fillStyle = `rgb(${120 + shade}, ${68 + shade * 0.6}, ${36 + shade * 0.4})`;
    ctx.fillRect(0, y, 256, 20);
    ctx.fillStyle = 'rgba(25,12,6,0.35)';
    ctx.fillRect(0, y + 6, 256, 1.5);
    ctx.fillRect(0, y + 20, 256, 2);
  }
  ctx.fillStyle = 'rgba(235,240,245,0.88)';
  ctx.fillRect(10, 0, 12, 256);
  ctx.fillRect(234, 0, 12, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [88, 192]) {
    ctx.beginPath();
    ctx.moveTo(64, cy + 28);
    ctx.lineTo(128, cy - 28);
    ctx.lineTo(192, cy + 28);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTireTreadTextures() {
  const colC = makeCanvas(128, 256);
  const ctx = colC.getContext('2d');
  const bumpC = makeCanvas(128, 256);
  const bCtx = bumpC.getContext('2d');
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 128, 256);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 22) {
    ctx.fillStyle = '#252930';
    ctx.fillRect(46, y + 2, 16, 12);
    ctx.fillRect(66, y + 8, 16, 12);
    ctx.fillRect(10, y + 4, 24, 10);
    ctx.fillRect(94, y + 4, 24, 10);
    bCtx.fillStyle = '#f0f0f0';
    bCtx.fillRect(46, y + 2, 16, 12);
    bCtx.fillRect(66, y + 8, 16, 12);
    bCtx.fillRect(10, y + 4, 24, 10);
    bCtx.fillRect(94, y + 4, 24, 10);
    ctx.fillStyle = '#c8d6e2';
    ctx.fillRect(16, y + 8, 4, 3);
    ctx.fillRect(108, y + 8, 4, 3);
  }
  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 1, 8, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 1, 8, false),
  };
}

export function createGroundSnowTextures() {
  const colC = makeCanvas(256, 256);
  const ctx = colC.getContext('2d');
  const bumpC = makeCanvas(256, 256);
  const bCtx = bumpC.getContext('2d');
  const rng = seededRand(1140);
  ctx.fillStyle = '#d3dee8';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  // Subtle wind-drifted snow ripples (no polka dots!)
  for (let i = 0; i < 160; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const w = 36 + rng() * 90;
    const h = 4 + rng() * 12;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(248,252,255,0.16)' : 'rgba(155,175,198,0.14)';
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = rng() < 0.5 ? 'rgba(180,180,180,0.16)' : 'rgba(85,85,85,0.16)';
    bCtx.fillRect(x, y, w, h);
  }
  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 14, 14, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 14, 14, false),
  };
}

export function createBarkTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(3381);
  ctx.fillStyle = '#3c281b';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 220; i++) {
    const x = rng() * 128;
    const y = rng() * 256;
    const h = 18 + rng() * 48;
    const s = Math.floor(38 + rng() * 42);
    ctx.fillStyle = `rgb(${s + 16},${s + 4},${s - 8})`;
    ctx.fillRect(x, y, 2 + rng() * 4, h);
  }
  return configureRepeat(new THREE.CanvasTexture(c), 1, 2, true);
}

export function createCabinLogTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(7721);
  const lh = 256 / 6;
  for (let i = 0; i < 6; i++) {
    const y = i * lh;
    const g = ctx.createLinearGradient(0, y, 0, y + lh);
    g.addColorStop(0, '#361f12');
    g.addColorStop(0.28, '#6e4226');
    g.addColorStop(0.58, '#5a351e');
    g.addColorStop(1, '#241209');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 512, lh);
    for (let j = 0; j < 26; j++) {
      ctx.strokeStyle = `rgba(26,12,5,${0.14 + rng() * 0.2})`;
      ctx.lineWidth = 1 + rng() * 1.6;
      const gy = y + 4 + rng() * (lh - 8);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (rng() - 0.5) * 6, 340, gy + (rng() - 0.5) * 6, 512, gy);
      ctx.stroke();
    }
  }
  return configureRepeat(new THREE.CanvasTexture(c), 2, 2, true);
}

export function createHearthStoneTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(5052);
  ctx.fillStyle = '#33312f';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 6; row++) {
    const y = row * 43;
    let x = row % 2 === 0 ? -10 : -35;
    while (x < 260) {
      const w = 44 + rng() * 34;
      const shade = Math.floor(62 + rng() * 44);
      ctx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 4})`;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, w - 6, 37, 6);
      ctx.fill();
      x += w;
    }
  }
  return configureRepeat(new THREE.CanvasTexture(c), 2, 2, true);
}

export function createSoftGlowTexture(inner = 'rgba(255,215,150,1)', mid = 'rgba(255,140,60,0.45)') {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createBarrierTexture() {
  const c = makeCanvas(256, 96);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cf3224';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#eceef0';
  for (let x = -40; x < 300; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x - 6, 96);
    ctx.lineTo(x - 32, 96);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#5c140e';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunbeamTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,235,190,0.42)');
  g.addColorStop(0.55, 'rgba(255,220,165,0.14)');
  g.addColorStop(1, 'rgba(255,215,155,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'destination-in';
  const side = ctx.createLinearGradient(0, 0, 128, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.5, 'rgba(255,255,255,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(c);
}

// Quilted alpine puffer jacket fabric (albedo + bump) for hero rider & 1st-person sleeves!
export function createPufferJacketTextures(baseHex = '#cf4323', seamHex = '#6e1d0d') {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const b = makeCanvas(256, 256);
  const bCtx = b.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  const bands = 6;
  const bh = 256 / bands;
  for (let i = 0; i < bands; i++) {
    const y = i * bh;
    const g = ctx.createLinearGradient(0, y, 0, y + bh);
    g.addColorStop(0, 'rgba(0,0,0,0.28)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.85, 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.36)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, bh);
    ctx.fillStyle = seamHex;
    ctx.fillRect(0, y + bh - 2, 256, 2);

    const bg = bCtx.createLinearGradient(0, y, 0, y + bh);
    bg.addColorStop(0, '#1e1e1e');
    bg.addColorStop(0.35, '#efefef');
    bg.addColorStop(0.65, '#efefef');
    bg.addColorStop(1, '#1a1a1a');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, y, 256, bh);
  }

  // Subtle woven ripstop micro-grid
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < 256; x += 8) ctx.fillRect(x, 0, 1, 256);
  for (let y = 0; y < 256; y += 8) ctx.fillRect(0, y, 256, 1);

  return {
    map: configureRepeat(new THREE.CanvasTexture(c), 1, 1.5, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(b), 1, 1.5, false),
  };
}

// Stitched winter leather glove texture
export function createGloveLeatherTextures() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext('2d');
  const b = makeCanvas(128, 128);
  const bCtx = b.getContext('2d');
  const rng = seededRand(8211);
  ctx.fillStyle = '#22262c';
  ctx.fillRect(0, 0, 128, 128);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 650; i++) {
    const x = rng() * 128;
    const y = rng() * 128;
    const s = 26 + Math.floor(rng() * 24);
    ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 95 + Math.floor(rng() * 65);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(235,120,65,0.72)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 64);
  ctx.lineTo(118, 64);
  ctx.stroke();
  return {
    map: configureRepeat(new THREE.CanvasTexture(c), 1, 1, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(b), 1, 1, false),
  };
}

// Cozy striped alpine knit scarf texture
export function createScarfTexture() {
  const c = makeCanvas(128, 256);
  const ctx = c.getContext('2d');
  const stripes = [
    ['#d94b2b', 42],
    ['#f5e8cf', 16],
    ['#2b4d6e', 26],
    ['#f5e8cf', 14],
    ['#e89c3a', 26],
  ];
  let y = 0;
  while (y < 256) {
    for (const [col, h] of stripes) {
      ctx.fillStyle = col;
      ctx.fillRect(0, y, 128, h);
      y += h;
      if (y >= 256) break;
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 128; i += 6) ctx.fillRect(i, 0, 2, 256);
  return configureRepeat(new THREE.CanvasTexture(c), 1, 1, true);
}


// ---------- Jungle stage textures (all procedural, no external files) ----------

export function createMudTrailTextures() {
  return paintTrackTexture(
    [
      [0.0, '#4a3322'],
      [0.14, '#5b3f2b'],
      [0.26, '#352417'],
      [0.5, '#4d3624'],
      [0.74, '#352417'],
      [0.86, '#5b3f2b'],
      [1.0, '#4a3322'],
    ],
    '30, 20, 12',
    '20, 14, 9',
    0.2,
    5101
  );
}

export function createJungleFloorTextures() {
  const size = 512;
  const colC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const cc = colC.getContext('2d');
  const bc = bumpC.getContext('2d');
  const rng = seededRand(6203);
  cc.fillStyle = '#2f4a22';
  cc.fillRect(0, 0, size, size);
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, size, size);
  const greens = ['#3d5f2a', '#274019', '#4f7a34', '#5a4630', '#34502a'];
  for (let i = 0; i < 1400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    cc.fillStyle = greens[Math.floor(rng() * greens.length)];
    cc.globalAlpha = 0.25 + rng() * 0.4;
    cc.beginPath();
    cc.ellipse(x, y, 3 + rng() * 9, 2 + rng() * 5, rng() * Math.PI, 0, Math.PI * 2);
    cc.fill();
    bc.fillStyle = rng() < 0.5 ? 'rgba(170,170,170,0.2)' : 'rgba(90,90,90,0.2)';
    bc.beginPath();
    bc.ellipse(x, y, 3 + rng() * 8, 2 + rng() * 4, rng() * Math.PI, 0, Math.PI * 2);
    bc.fill();
  }
  cc.globalAlpha = 1;
  for (let i = 0; i < 2600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    cc.strokeStyle = rng() < 0.6 ? 'rgba(96,150,60,0.55)' : 'rgba(30,52,22,0.6)';
    cc.lineWidth = 1;
    cc.beginPath();
    cc.moveTo(x, y);
    cc.lineTo(x + (rng() - 0.5) * 6, y - 4 - rng() * 9);
    cc.stroke();
  }
  return {
    map: configureRepeat(new THREE.CanvasTexture(colC), 14, 14, true),
    bumpMap: configureRepeat(new THREE.CanvasTexture(bumpC), 14, 14, false),
  };
}

// Dense broadleaf canopy cluster with alpha cut-out edge
export function createJungleLeafTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(7717);
  const greens = ['#1f4d1c', '#2c6a24', '#3a8530', '#4c9a3a', '#16391a', '#5aa83e'];
  for (let i = 0; i < 260; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 104;
    const x = 128 + Math.cos(a) * r;
    const y = 128 + Math.sin(a) * r * 0.82;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI * 2);
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 + rng() * 11, 3.5 + rng() * 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Fern fronds radiating from the bottom centre
export function createFernTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const rng = seededRand(8123);
  for (let f = 0; f < 9; f++) {
    const ang = -Math.PI / 2 + (f - 4) * 0.34 + (rng() - 0.5) * 0.12;
    const len = 150 + rng() * 80;
    const hue = ['#2f7a2a', '#3f9234', '#287024', '#4aa23a'][f % 4];
    ctx.strokeStyle = hue;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    const ex = 128 + Math.cos(ang) * len;
    const ey = 250 + Math.sin(ang) * len;
    ctx.quadraticCurveTo(128 + Math.cos(ang) * len * 0.4, 250 + Math.sin(ang) * len * 0.7 - 20, ex, ey + 14);
    ctx.stroke();
    for (let k = 1; k < 16; k++) {
      const t = k / 16;
      const px = 128 + (ex - 128) * t;
      const py = 250 + (ey + 14 - 250) * t - Math.sin(t * Math.PI) * 18;
      const w = (1 - t) * 34 + 5;
      ctx.fillStyle = hue;
      ctx.beginPath();
      ctx.ellipse(px, py, w, 3.2, ang + 1.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, py, w, 3.2, ang - 1.0 + Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
