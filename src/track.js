// Stage-aware 3D alpine world generator for all 5 unique challenge stages:
// - Broad panoramic snow-capped alpine mountain range (custom slope-blended shader!)
// - Clean wind-swept snow / amber canyon / cracked asphalt roads (zero polka dots!)
// - Wooden edge reflector stakes & snow fences for thrilling speed sensation
// - Unique stage props: Golden Gates, Black Ice Hairpins, Rolling Boulders, Timber Gap Bridges, Warmth Braziers!

import * as THREE from 'three';
import {
  createSnowTrailTextures,
  createCanyonTrailTextures,
  createAsphaltTrailTextures,
  createIcePatchTexture,
  createRampTexture,
  createGroundSnowTextures,
  createRockTextures,
  createPineBoughTexture,
  createBarkTexture,
  createBarrierTexture,
  createSoftGlowTexture,
  createSunbeamTexture,
  createMudTrailTextures,
  createJungleFloorTextures,
  createJungleLeafTexture,
  createFernTexture,
} from './textures.js';

const SEGMENTS_PER_STAGE = 220;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roughenGeometry(geo, amp, seed) {
  const rng = seededRand(seed);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = (Math.sin(x * 0.25 + seed) * Math.cos(z * 0.25 + y * 0.18) + (rng() - 0.5) * 0.7) * amp;
    pos.setXYZ(i, x + n * 0.8, y + n * 0.35, z + n * 0.8);
  }
  geo.computeVertexNormals();
  return geo;
}

export class WinterTrack {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.length = stage.length;
    this.width = stage.trackWidth;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.samples = [];
    this.stones = [];
    this.icePatches = [];
    this.ramps = [];
    this.gaps = []; // { sStart, sEnd } broken bridges on Stage 4!
    this.gates = []; // { s, lat, halfW, passed, mesh }
    this.braziers = []; // { s, lat, used, glow }
    this.rollingBoulders = []; // { s, lat, baseLat, amp, speed, phase, radius, mesh, dodged }
    this.lanternGlows = [];
    this.sunbeams = [];
    this.isJungle = stage.theme === 'jungle';
    this.fireflies = null;
    this.mist = [];

    this._buildSamples();
    this._buildRibbonAndTerrain();
    this._buildEdgeStakesAndFences();
    this._buildRampsAndGaps();
    this._buildIcePatches();
    this._buildStonesAndRollingBoulders();
    this._buildGatesAndBraziers();
    this._buildRealisticForestAndMountainRange();
    this._buildSunbeams();
    this._buildFinishLodge();
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  _centerX(s) {
    const id = this.stage.id;
    const amp = this.stage.curveAmp;
    return (
      Math.sin(s * (0.0085 + id * 0.0008)) * amp +
      Math.sin(s * 0.022 + id * 1.4) * (amp * 0.36)
    );
  }

  _centerY(s) {
    const t = s / this.length;
    const base = s * this.stage.slopeBase;
    const roll =
      Math.sin(s * 0.024 + this.stage.id) * this.stage.rollerAmp +
      Math.cos(s * 0.011) * (this.stage.rollerAmp * 0.52);
    const env = Math.sin(Math.min(1, t * 7) * (Math.PI / 2));
    return base + roll * env * (t < 0.94 ? 1 : (1 - t) / 0.06);
  }

  _buildSamples() {
    for (let i = 0; i <= SEGMENTS_PER_STAGE; i++) {
      const s = (i / SEGMENTS_PER_STAGE) * this.length;
      this.samples.push({
        s,
        x: this._centerX(s),
        y: this._centerY(s),
        z: -s,
        tx: 0,
        ty: 0,
        tz: -1,
        rx: 1,
        rz: 0,
        slope: this.stage.slopeBase,
        curvature: 0,
        bank: 0,
      });
    }
    for (let i = 0; i <= SEGMENTS_PER_STAGE; i++) {
      const p = this.samples[Math.max(0, i - 1)];
      const n = this.samples[Math.min(SEGMENTS_PER_STAGE, i + 1)];
      const dx = n.x - p.x;
      const dy = n.y - p.y;
      const dz = n.z - p.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      const horiz = Math.hypot(dx, dz) || 1;
      const cur = this.samples[i];
      cur.tx = dx / len;
      cur.ty = dy / len;
      cur.tz = dz / len;
      cur.rx = -dz / horiz;
      cur.rz = dx / horiz;
      cur.slope = dy / horiz;
    }
    for (let i = 1; i < SEGMENTS_PER_STAGE; i++) {
      const p = this.samples[i - 1];
      const n = this.samples[i + 1];
      const curv = (n.tx - p.tx) / ((n.s - p.s) || 1);
      this.samples[i].curvature = curv;
      this.samples[i].bank = THREE.MathUtils.clamp(-curv * 14, -0.14, 0.14);
    }
  }

  sampleAt(s) {
    const clamped = THREE.MathUtils.clamp(s, 0, this.length);
    const f = (clamped / this.length) * SEGMENTS_PER_STAGE;
    const i0 = Math.min(SEGMENTS_PER_STAGE - 1, Math.floor(f));
    const a = this.samples[i0];
    const b = this.samples[i0 + 1];
    const t = f - i0;
    return {
      s: clamped,
      x: THREE.MathUtils.lerp(a.x, b.x, t),
      y: THREE.MathUtils.lerp(a.y, b.y, t),
      z: THREE.MathUtils.lerp(a.z, b.z, t),
      tx: THREE.MathUtils.lerp(a.tx, b.tx, t),
      ty: THREE.MathUtils.lerp(a.ty, b.ty, t),
      tz: THREE.MathUtils.lerp(a.tz, b.tz, t),
      rx: THREE.MathUtils.lerp(a.rx, b.rx, t),
      rz: THREE.MathUtils.lerp(a.rz, b.rz, t),
      slope: THREE.MathUtils.lerp(a.slope, b.slope, t),
      curvature: THREE.MathUtils.lerp(a.curvature, b.curvature, t),
      bank: THREE.MathUtils.lerp(a.bank, b.bank, t),
    };
  }

  toWorld(s, lat, hOff = 0) {
    const pt = this.sampleAt(s);
    return new THREE.Vector3(pt.x + pt.rx * lat, pt.y + lat * pt.bank + hOff, pt.z + pt.rz * lat);
  }

  isOverGap(s) {
    return this.gaps.some((g) => s > g.sStart && s < g.sEnd);
  }

  getRampHeightAt(s, lat) {
    for (const r of this.ramps) {
      if (s >= r.sStart && s <= r.sEnd && Math.abs(lat - r.lat) <= r.halfW) {
        return r.height * Math.pow((s - r.sStart) / (r.sEnd - r.sStart), 1.35);
      }
    }
    return 0;
  }

  getGroundHeight(s, lat) {
    const pt = this.sampleAt(s);
    const crown = Math.cos((lat / (this.width * 0.5)) * 0.65) * 0.08;
    const micro = Math.sin(s * 0.44 + lat * 0.5) * 0.045;
    const off = Math.max(0, Math.abs(lat) - this.width * 0.5);
    const bank = off > 0 ? Math.min(2.6, off * 0.4) : 0;
    return pt.y + lat * pt.bank + crown + micro + this.getRampHeightAt(s, lat) + bank;
  }

  getSurfaceAt(s, lat, weatherIceBoost = 0) {
    for (const r of this.ramps) {
      if (s >= r.sStart && s <= r.sEnd && Math.abs(lat - r.lat) <= r.halfW) {
        return { type: 'wood', grip: 1.12, drag: 0.88, label: 'Timber Ramp' };
      }
    }
    if (Math.abs(lat) > this.width * 0.5 + 0.05) {
      return { type: 'powder', grip: 0.72, drag: 1.28, label: this.isJungle ? 'Jungle Floor' : 'Soft Snow' };
    }
    for (const p of this.icePatches) {
      if (s >= p.sStart && s <= p.sEnd && Math.abs(lat - p.lat) <= p.halfW) {
        return { type: 'ice', grip: 0.32 - weatherIceBoost * 0.05, drag: 0.74, label: 'Black Ice' };
      }
    }
    const base = this.stage.palette.roadBase;
    if (base === 'asphalt-park') return { type: 'asphalt', grip: 1.2, drag: 0.78, label: 'Park Tarmac' };
    if (base === 'canyon') return { type: 'gravel', grip: 0.96, drag: 1.0, label: 'Canyon Scree' };
    if (base === 'mud') return { type: 'mud', grip: 0.9 - weatherIceBoost * 0.1, drag: 1.02, label: 'Wet Clay' };
    if (base === 'ice-mix') return { type: 'ice', grip: 0.58, drag: 0.82, label: 'Glazed Trail' };
    return { type: 'snow', grip: 0.94 - weatherIceBoost * 0.12, drag: 0.98, label: 'Packed Snow' };
  }

  _buildRibbonAndTerrain() {
    const pal = this.stage.palette;
    const roadTex =
      pal.roadBase === 'canyon'
        ? createCanyonTrailTextures()
        : pal.roadBase === 'asphalt-park'
          ? createAsphaltTrailTextures()
          : pal.roadBase === 'mud'
            ? createMudTrailTextures()
            : createSnowTrailTextures();
    const gndTex = this.isJungle ? createJungleFloorTextures() : createGroundSnowTextures();

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      bumpMap: roadTex.bumpMap,
      bumpScale: 0.09,
      roughness: pal.roadBase === 'ice-mix' ? 0.34 : pal.roadBase === 'asphalt-park' ? 0.52 : pal.roadBase === 'mud' ? 0.5 : 0.84,
      metalness: pal.roadBase === 'ice-mix' ? 0.25 : 0.06,
      color: pal.roadBase === 'ice-mix' ? 0xc2d8eb : 0xffffff,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: gndTex.map,
      bumpMap: gndTex.bumpMap,
      bumpScale: 0.18,
      roughness: 0.92,
      color: pal.snowTint,
    });

    const halfW = this.width * 0.5;
    const pos = [], uvs = [], idx = [];
    let vIdx = 0;
    for (let i = 0; i < SEGMENTS_PER_STAGE; i++) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (this.isOverGap((a.s + b.s) * 0.5)) continue;
      const bA = halfW * a.bank;
      const bB = halfW * b.bank;
      pos.push(
        a.x - a.rx * halfW, a.y - bA, a.z - a.rz * halfW,
        a.x + a.rx * halfW, a.y + bA, a.z + a.rz * halfW,
        b.x - b.rx * halfW, b.y - bB, b.z - b.rz * halfW,
        b.x + b.rx * halfW, b.y + bB, b.z + b.rz * halfW
      );
      uvs.push(0, a.s / 13, 1, a.s / 13, 0, b.s / 13, 1, b.s / 13);
      idx.push(vIdx, vIdx + 1, vIdx + 2, vIdx + 1, vIdx + 3, vIdx + 2);
      vIdx += 4;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(idx);
    rGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(rGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    // Smoothly curving sculpted valley flanks blending into trail edges!
    const sPos = [], sUvs = [], sIdx = [];
    let sV = 0;
    for (const sign of [-1, 1]) {
      const d0 = halfW - 0.1;
      const d1 = halfW + 12;
      const d2 = halfW + 72;
      for (let i = 0; i < SEGMENTS_PER_STAGE; i++) {
        const a = this.samples[i];
        const b = this.samples[i + 1];
        const pt = (s, d) => {
          const wob = Math.sin(s.s * 0.045 + sign * 2.2) * (d > 16 ? 7.5 : 1.0);
          const climb = d <= d0 + 0.3
            ? sign * d0 * s.bank - 0.03
            : sign * d0 * s.bank + Math.pow((d - d0) * 0.16, 1.38) * 1.65 + wob;
          return [s.x + s.rx * sign * d, s.y + climb, s.z + s.rz * sign * d];
        };
        sPos.push(...pt(a, d0), ...pt(a, d1), ...pt(a, d2), ...pt(b, d0), ...pt(b, d1), ...pt(b, d2));
        const va = a.s / 28, vb = b.s / 28;
        sUvs.push(0, va, 0.35, va, 1, va, 0, vb, 0.35, vb, 1, vb);
        if (sign > 0) sIdx.push(sV, sV + 1, sV + 3, sV + 1, sV + 4, sV + 3, sV + 1, sV + 2, sV + 4, sV + 2, sV + 5, sV + 4);
        else sIdx.push(sV + 1, sV, sV + 3, sV + 4, sV + 1, sV + 3, sV + 2, sV + 1, sV + 4, sV + 5, sV + 2, sV + 4);
        sV += 6;
      }
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
    sGeo.setIndex(sIdx);
    sGeo.computeVertexNormals();
    const flankMesh = new THREE.Mesh(sGeo, sideMat);
    flankMesh.receiveShadow = true;
    this.group.add(flankMesh);
  }

  _buildEdgeStakesAndFences() {
    // Crisp trail-edge wooden marker stakes with reflective bands -> HUGE boost to speed & steering readability!
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.35, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });
    const reflMat = new THREE.MeshBasicMaterial({ color: this.stage.palette.accentHex });
    const reflGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.24, 6);

    const posts = [];
    for (let s = 18; s < this.length - 18; s += 16) {
      if (this.isOverGap(s)) continue;
      for (const side of [-1, 1]) {
        posts.push(this.toWorld(s, side * (this.width * 0.5 + 0.15), 0.65));
      }
    }
    const imPosts = new THREE.InstancedMesh(postGeo, postMat, posts.length);
    const imRefl = new THREE.InstancedMesh(reflGeo, reflMat, posts.length);
    const dummy = new THREE.Object3D();
    posts.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.updateMatrix();
      imPosts.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, p.y + 0.42, p.z);
      dummy.updateMatrix();
      imRefl.setMatrixAt(i, dummy.matrix);
    });
    imPosts.instanceMatrix.needsUpdate = true;
    imRefl.instanceMatrix.needsUpdate = true;
    this.group.add(imPosts, imRefl);

    // Warning chevron barriers on sharp curves
    const bTex = createBarrierTexture();
    const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.6 });
    const bGeo = new THREE.BoxGeometry(2.6, 0.78, 0.12);
    for (let i = 10; i < SEGMENTS_PER_STAGE - 14; i += 4) {
      const pt = this.samples[i];
      if (Math.abs(pt.curvature) < 0.005) continue;
      const outer = pt.curvature > 0 ? -1 : 1;
      const pos = this.toWorld(pt.s, outer * (this.width * 0.5 + 0.55), 0.85);
      const board = new THREE.Mesh(bGeo, bMat);
      board.position.copy(pos);
      board.rotation.y = Math.atan2(pt.tx, pt.tz) + Math.PI * 0.5;
      this.group.add(board);
    }
  }

  _buildRampsAndGaps() {
    const rTex = createRampTexture();
    const deckMat = new THREE.MeshStandardMaterial({ map: rTex, roughness: 0.7 });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x452614, roughness: 0.92 });
    const count = this.stage.rampCount;
    const spacing = (this.length - 160) / Math.max(1, count);

    for (let k = 0; k < count; k++) {
      const sStart = 115 + k * spacing;
      const len = 12.5;
      const lat = k % 3 === 0 ? 0 : (k % 2 === 0 ? -1.4 : 1.4);
      const halfW = this.stage.gapBridges ? 3.2 : 2.35;
      const height = this.stage.gapBridges ? 2.4 : 1.95;
      this.ramps.push({ sStart, sEnd: sStart + len, lat, halfW, height });

      if (this.stage.gapBridges) {
        this.gaps.push({ sStart: sStart + len + 0.5, sEnd: sStart + len + 9.5 });
      }

      const segs = 10;
      const pos = [], uvs = [], idx = [], sPos = [], sIdx = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const sc = sStart + u * len;
        const lift = height * Math.pow(u, 1.35);
        const pL = this.toWorld(sc, lat - halfW, lift + 0.04);
        const pR = this.toWorld(sc, lat + halfW, lift + 0.04);
        const gL = this.toWorld(sc, lat - halfW, -0.2);
        const gR = this.toWorld(sc, lat + halfW, -0.2);
        pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        uvs.push(0, u, 1, u);
        sPos.push(pL.x, pL.y, pL.z, gL.x, gL.y, gL.z, pR.x, pR.y, pR.z, gR.x, gR.y, gR.z);
        if (i < segs) {
          const b = i * 2, sb = i * 4;
          idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          sIdx.push(sb, sb + 4, sb + 1, sb + 1, sb + 4, sb + 5, sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, deckMat);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);

      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      sg.setIndex(sIdx);
      sg.computeVertexNormals();
      this.group.add(new THREE.Mesh(sg, sideMat));
    }
  }

  _buildIcePatches() {
    if (this.stage.iceFreq <= 0) return;
    const tex = createIcePatchTexture();
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      roughness: 0.08,
      metalness: 0.45,
      depthWrite: false,
    });
    const rng = seededRand(2044 + this.stage.id * 91);
    const step = 110 / Math.max(0.2, this.stage.iceFreq);
    for (let s = 60; s < this.length - 65; s += step) {
      if (this.isOverGap(s) || this.ramps.some((r) => s > r.sStart - 10 && s < r.sEnd + 16)) continue;
      const len = 16 + rng() * 16;
      const halfW = 2.0 + rng() * 1.6;
      const lat = (rng() - 0.5) * 4.4;
      this.icePatches.push({ sStart: s, sEnd: s + len, lat, halfW });
      const p0 = this.toWorld(s, lat - halfW, 0.05);
      const p1 = this.toWorld(s, lat + halfW, 0.05);
      const p2 = this.toWorld(s + len, lat - halfW, 0.05);
      const p3 = this.toWorld(s + len, lat + halfW, 0.05);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      this.group.add(new THREE.Mesh(g, mat));
    }
  }

  _buildStonesAndRollingBoulders() {
    const rng = seededRand(6188 + this.stage.id * 73);
    const rockTex = createRockTextures();
    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.14,
      color: this.stage.palette.cliffRock,
      roughness: 0.9,
    });

    const pGeo = roughenGeometry(new THREE.IcosahedronGeometry(0.11, 1), 0.025, 11);
    const rGeo = roughenGeometry(new THREE.IcosahedronGeometry(0.28, 1), 0.07, 44);
    const bGeo = roughenGeometry(new THREE.IcosahedronGeometry(0.62, 2), 0.15, 88);

    const pebbles = [], rocks = [], boulders = [];
    const step = 11 / Math.max(0.3, this.stage.rockDensity);
    for (let s = 42; s < this.length - 55; s += step) {
      if (this.isOverGap(s) || this.ramps.some((r) => s > r.sStart - 6 && s < r.sEnd + 10)) continue;
      const roll = rng();
      if (roll < 0.46) {
        const lat = (rng() - 0.5) * (this.width - 1.6);
        const pos = this.toWorld(s, lat, 0.035);
        pebbles.push({ pos, scale: 0.75 + rng() * 0.65, rot: rng() * Math.PI });
        this.stones.push({ s, lat, radius: 0.36, size: 'pebble', hitCooldown: 0, nearMissAwarded: false });
      } else if (roll < 1 - this.stage.boulderFreq) {
        const lat = (rng() - 0.5) * (this.width - 2.0);
        const pos = this.toWorld(s, lat, 0.13);
        rocks.push({ pos, scale: 0.85 + rng() * 0.5, rot: rng() * Math.PI });
        this.stones.push({ s, lat, radius: 0.56, size: 'rock', hitCooldown: 0, nearMissAwarded: false });
      } else {
        const lat = (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * (this.width * 0.5 - 2.0));
        const pos = this.toWorld(s, lat, 0.28);
        boulders.push({ pos, scale: 0.85 + rng() * 0.42, rot: rng() * Math.PI });
        this.stones.push({ s, lat, radius: 0.84, size: 'boulder', hitCooldown: 0, nearMissAwarded: false });
      }
    }

    const place = (geo, list, flatY, cast = false) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, rockMat, list.length);
      const dummy = new THREE.Object3D();
      list.forEach((d, i) => {
        dummy.position.copy(d.pos);
        dummy.rotation.set(d.rot * 0.4, d.rot, d.rot * 0.2);
        dummy.scale.set(d.scale * 1.15, d.scale * flatY, d.scale);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = cast;
      im.receiveShadow = true;
      this.group.add(im);
    };
    place(pGeo, pebbles, 0.52, false);
    place(rGeo, rocks, 0.65, true);
    place(bGeo, boulders, 0.8, true);

    // Dynamic rolling canyon boulders sweeping left-right across trail (Stages 3 & 5!)
    if (this.stage.rollingBoulders) {
      const count = this.stage.id === 3 ? 9 : 6;
      for (let i = 0; i < count; i++) {
        const s = 90 + (i / count) * (this.length - 160);
        const mesh = new THREE.Mesh(bGeo, rockMat);
        mesh.scale.setScalar(1.22);
        mesh.castShadow = true;
        this.group.add(mesh);
        this.rollingBoulders.push({
          s,
          lat: 0,
          amp: this.width * 0.36,
          speed: 0.9 + (i % 3) * 0.32,
          phase: i * 1.35,
          radius: 0.86,
          mesh,
          dodged: false,
        });
      }
    }
  }

  _buildGatesAndBraziers() {
    // Golden glowing Challenge Gates positioned left/center/right for crisp Temple Run weaving!
    if (this.stage.gateCount > 0) {
      const ringMat = new THREE.MeshStandardMaterial({
        color: this.stage.palette.accentHex,
        emissive: this.stage.palette.accentHex,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.7,
      });
      const step = (this.length - 110) / this.stage.gateCount;
      for (let i = 0; i < this.stage.gateCount; i++) {
        const s = 68 + i * step;
        if (this.isOverGap(s)) continue;
        const laneOptions = [-this.width * 0.27, 0, this.width * 0.27];
        const lat = laneOptions[(i + this.stage.id) % 3];
        const pos = this.toWorld(s, lat, 1.35);
        const pt = this.sampleAt(s);
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 10, 26), ringMat);
        mesh.position.copy(pos);
        mesh.rotation.y = Math.atan2(pt.tx, pt.tz);
        this.group.add(mesh);
        this.gates.push({ s, lat, halfW: 1.95, passed: false, mesh });
      }
    }

    // Glowing Warmth Braziers (Stage 2 twilight flares & Stage 5 storm warmth stations!)
    if (this.stage.brazierCount > 0) {
      const bowlMat = new THREE.MeshStandardMaterial({ color: 0x262423, roughness: 0.7, metalness: 0.65 });
      const glowTex = createSoftGlowTexture('rgba(255,235,165,1)', 'rgba(255,115,28,0.6)');
      const step = (this.length - 130) / this.stage.brazierCount;
      for (let i = 0; i < this.stage.brazierCount; i++) {
        const s = 88 + i * step;
        const lat = (i % 2 === 0 ? -1 : 1) * (this.width * 0.24);
        const pos = this.toWorld(s, lat, 0.15);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.36, 0.65, 8), bowlMat);
        bowl.position.set(pos.x, pos.y + 0.32, pos.z);
        this.group.add(bowl);

        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: glowTex, color: 0xff9b38, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        glow.scale.set(3.2, 3.2, 1);
        glow.position.set(pos.x, pos.y + 1.25, pos.z);
        this.group.add(glow);
        this.lanternGlows.push(glow);
        this.braziers.push({ s, lat, used: false, glow });
      }
    }
  }

  _buildRealisticForestAndMountainRange() {
    if (this.isJungle) { this._buildJungle(); return; }
    const rng = seededRand(9011 + this.stage.id * 41);
    const barkTex = createBarkTexture();
    const boughTex = createPineBoughTexture();
    const rockTex = createRockTextures();

    const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.96 });
    const boughMat = new THREE.MeshStandardMaterial({
      map: boughTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.92,
      color: this.stage.id === 3 ? 0xc2b8a8 : 0xffffff,
    });

    const trees = [];
    for (let s = 10; s < this.length + 35; s += 10.5) {
      for (const side of [-1, 1]) {
        const lat = side * (this.width * 0.5 + 3.2 + rng() * 22);
        const pos = this.toWorld(s + (rng() - 0.5) * 6.5, lat, 0);
        const off = Math.max(0, Math.abs(lat) - this.width * 0.5);
        pos.y += Math.pow(off * 0.16, 1.38) * 1.65 - 0.55;
        trees.push({ pos, scale: 0.9 + rng() * 1.2, rot: rng() * Math.PI * 2 });
      }
    }
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.34, 4.6, 6), trunkMat, trees.length);
    const planeGeo = new THREE.PlaneGeometry(6.0, 10.0);
    const cardsA = new THREE.InstancedMesh(planeGeo, boughMat, trees.length);
    const cardsB = new THREE.InstancedMesh(planeGeo, boughMat, trees.length);
    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      const s = t.scale;
      dummy.position.set(t.pos.x, t.pos.y + 2.0 * s, t.pos.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.pos.x, t.pos.y + 5.8 * s, t.pos.z);
      dummy.updateMatrix();
      cardsA.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, t.rot + Math.PI / 2, 0);
      dummy.updateMatrix();
      cardsB.setMatrixAt(i, dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    trunks.castShadow = true;
    this.group.add(trunks);
    for (const im of [cardsA, cardsB]) {
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      this.group.add(im);
    }

    // Broad PANORAMIC SNOW-CAPPED ALPINE MOUNTAIN RANGE (slope-blended granite rock + sunlit snow caps!)
    const mtnMat = new THREE.MeshStandardMaterial({
      map: rockTex.map,
      bumpMap: rockTex.bumpMap,
      bumpScale: 0.4,
      color: this.stage.palette.cliffRock,
      roughness: 0.92,
      flatShading: false,
    });
    mtnMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWorldNorm;`
      ).replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWorldNorm;`
      ).replace(
        '#include <color_fragment>',
        `#include <color_fragment>\nfloat snowAmt = smoothstep(0.42, 0.72, vWorldNorm.y);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.93, 0.98), snowAmt * 0.85);`
      );
    };

    const endPt = this.sampleAt(this.length);
    const broadPeakGeo = roughenGeometry(new THREE.ConeGeometry(135, 165, 14, 5), 14, 71);
    for (let i = 0; i < 12; i++) {
      const ang = ((i / 11) - 0.5) * Math.PI * 1.1;
      const dist = 330 + (i % 2) * 80;
      const m = new THREE.Mesh(broadPeakGeo, mtnMat);
      m.position.set(
        endPt.x + Math.sin(ang) * dist,
        endPt.y + 42 + (rng() - 0.5) * 35,
        endPt.z - Math.cos(ang) * dist + 140
      );
      m.scale.set(1.25 + rng() * 0.55, 0.75 + rng() * 0.55, 0.95 + rng() * 0.4);
      m.rotation.y = rng() * Math.PI;
      this.group.add(m);
    }
  }

  // ---------- Jungle stage: dense canopy, ferns, puddles, fireflies, lanterns, mist ----------
  _buildJungle() {
    const rng = seededRand(4407);
    const barkTex = createBarkTexture();
    const leafTex = createJungleLeafTexture();
    const fernTex = createFernTexture();
    const halfW = this.width * 0.5;
    const dummy = new THREE.Object3D();

    // Tall trunks
    const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, color: 0x8a7860, roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
    const trees = [];
    for (let s = 6; s < this.length + 30; s += 6.5) {
      for (const side of [-1, 1]) {
        const lat = side * (halfW + 2.6 + rng() * 26);
        const pos = this.toWorld(s + (rng() - 0.5) * 5, lat, 0);
        const off = Math.max(0, Math.abs(lat) - halfW);
        pos.y += Math.pow(off * 0.12, 1.3) * 1.4 - 0.4;
        trees.push({ pos, h: 9 + rng() * 7, r: 0.3 + rng() * 0.28, rot: rng() * Math.PI * 2 });
      }
    }
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1.0, 1, 7), trunkMat, trees.length);
    const crownGeo = new THREE.PlaneGeometry(11, 8);
    const crownA = new THREE.InstancedMesh(crownGeo, leafMat, trees.length);
    const crownB = new THREE.InstancedMesh(crownGeo, leafMat, trees.length);
    const lowGeo = new THREE.PlaneGeometry(6.5, 5);
    const lowA = new THREE.InstancedMesh(lowGeo, leafMat, trees.length);
    const lowB = new THREE.InstancedMesh(lowGeo, leafMat, trees.length);
    trees.forEach((t, i) => {
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.r, t.h, t.r);
      dummy.position.set(t.pos.x, t.pos.y + t.h * 0.5, t.pos.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(t.pos.x, t.pos.y + t.h + 1.2, t.pos.z);
      dummy.rotation.set(-0.35, t.rot, 0);
      dummy.updateMatrix();
      crownA.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(-0.35, t.rot + Math.PI / 2, 0);
      dummy.updateMatrix();
      crownB.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.pos.x, t.pos.y + t.h * 0.55, t.pos.z);
      dummy.rotation.set(-0.5, t.rot + 0.7, 0);
      dummy.updateMatrix();
      lowA.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(-0.5, t.rot + 0.7 + Math.PI / 2, 0);
      dummy.updateMatrix();
      lowB.setMatrixAt(i, dummy.matrix);
    });
    trunks.castShadow = true;
    for (const im of [trunks, crownA, crownB, lowA, lowB]) {
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      this.group.add(im);
    }

    // Ferns and bushes hugging the trail
    const fernMat = new THREE.MeshStandardMaterial({ map: fernTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
    const ferns = [];
    for (let s = 4; s < this.length + 10; s += 2.3) {
      for (const side of [-1, 1]) {
        if (rng() < 0.18) continue;
        const lat = side * (halfW + 0.5 + rng() * 7);
        const p = this.toWorld(s + rng() * 2, lat, 0);
        ferns.push({ p, sc: 0.9 + rng() * 1.5, rot: rng() * Math.PI });
      }
    }
    const fernGeo = new THREE.PlaneGeometry(2.6, 2.6);
    const fernA = new THREE.InstancedMesh(fernGeo, fernMat, ferns.length);
    const fernB = new THREE.InstancedMesh(fernGeo, fernMat, ferns.length);
    ferns.forEach((f, i) => {
      dummy.scale.set(f.sc, f.sc, f.sc);
      dummy.position.set(f.p.x, f.p.y + 1.15 * f.sc - 0.1, f.p.z);
      dummy.rotation.set(0, f.rot, 0);
      dummy.updateMatrix();
      fernA.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, f.rot + Math.PI / 2, 0);
      dummy.updateMatrix();
      fernB.setMatrixAt(i, dummy.matrix);
    });
    for (const im of [fernA, fernB]) {
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      this.group.add(im);
    }

    // Hanging vines
    const vineMat = new THREE.MeshStandardMaterial({ color: 0x2f5a26, roughness: 0.9 });
    const vineCount = 110;
    const vines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.05, 1, 5), vineMat, vineCount);
    for (let i = 0; i < vineCount; i++) {
      const s = 12 + rng() * (this.length - 20);
      const side = rng() < 0.5 ? -1 : 1;
      const p = this.toWorld(s, side * (halfW + 0.8 + rng() * 5), 0);
      const h = 3.5 + rng() * 4.5;
      dummy.scale.set(1, h, 1);
      dummy.position.set(p.x, p.y + 8.5 - h * 0.5, p.z);
      dummy.rotation.set((rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.12);
      dummy.updateMatrix();
      vines.setMatrixAt(i, dummy.matrix);
    }
    vines.instanceMatrix.needsUpdate = true;
    vines.frustumCulled = false;
    this.group.add(vines);

    // Misty green hills far away
    const hillMat = new THREE.MeshStandardMaterial({ color: this.stage.palette.cliffRock, roughness: 1 });
    const hillGeo = roughenGeometry(new THREE.ConeGeometry(120, 120, 12, 4), 12, 33);
    const endPt = this.sampleAt(this.length);
    for (let i = 0; i < 9; i++) {
      const ang = ((i / 8) - 0.5) * Math.PI * 1.0;
      const m = new THREE.Mesh(hillGeo, hillMat);
      m.position.set(endPt.x + Math.sin(ang) * 340, endPt.y + 10 + rng() * 25, endPt.z - Math.cos(ang) * 340 + 150);
      m.scale.set(1.2 + rng() * 0.6, 0.7 + rng() * 0.5, 1.0 + rng() * 0.4);
      this.group.add(m);
    }

    // Puddles: glossy near-mirror ellipses that reflect the sky (env map) as a cheap stand-in for planar reflection
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x30443c,
      roughness: 0.03,
      metalness: 0.0,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const puddleGeo = new THREE.CircleGeometry(1, 20);
    puddleGeo.rotateX(-Math.PI / 2);
    for (let s = 30; s < this.length - 30; s += 22 + rng() * 14) {
      const lat = (rng() - 0.5) * halfW * 1.2;
      const pt = this.sampleAt(s);
      const p = this.toWorld(s, lat, 0.07);
      const m = new THREE.Mesh(puddleGeo, puddleMat);
      m.position.copy(p);
      m.rotation.order = 'YXZ';
      m.rotation.y = Math.atan2(-pt.tx, -pt.tz);
      m.rotation.x = Math.atan(pt.slope);
      m.scale.set(1.2 + rng() * 1.4, 1, 1.8 + rng() * 2.4);
      this.group.add(m);
    }

    // Glowing lanterns on posts (the emissive "bloom" look): additive sprites, no post-processing needed
    const glowTex = createSoftGlowTexture('rgba(255,236,170,1)', 'rgba(255,170,70,0.4)');
    const postGeo = new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0 });
    for (let s = 36; s < this.length - 20; s += 48) {
      const side = (Math.floor(s / 48) % 2) * 2 - 1;
      const p = this.toWorld(s, side * (halfW + 0.35), 0);
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(p.x, p.y + 1.1, p.z);
      this.group.add(post);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lampMat);
      lamp.position.set(p.x, p.y + 2.3, p.z);
      this.group.add(lamp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.copy(lamp.position);
      glow.scale.set(3, 3, 1);
      this.group.add(glow);
      this.lanternGlows.push(glow);
    }

    // Fireflies
    const ffCount = 150;
    const ffPos = new Float32Array(ffCount * 3);
    this._ffBase = new Float32Array(ffCount * 3);
    this._ffPhase = new Float32Array(ffCount);
    for (let i = 0; i < ffCount; i++) {
      const s = 8 + rng() * (this.length - 10);
      const side = rng() < 0.5 ? -1 : 1;
      const p = this.toWorld(s, side * (halfW * 0.2 + rng() * (halfW + 5)), 0);
      this._ffBase[i * 3] = p.x;
      this._ffBase[i * 3 + 1] = p.y + 0.6 + rng() * 3.2;
      this._ffBase[i * 3 + 2] = p.z;
      this._ffPhase[i] = rng() * 6.28;
      ffPos.set(this._ffBase.subarray(i * 3, i * 3 + 3), i * 3);
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflies = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowTexture('rgba(220,255,150,1)', 'rgba(150,230,80,0.4)'),
        size: 0.34,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.fireflies.frustumCulled = false;
    this.group.add(this.fireflies);

    // Low drifting mist banks (volumetric fog stand-in)
    const mistTex = createSoftGlowTexture('rgba(235,245,238,0.55)', 'rgba(200,222,208,0.22)');
    for (let s = 10; s < this.length; s += 26) {
      const p = this.toWorld(s, (rng() - 0.5) * 12, 1.3 + rng() * 1.6);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, opacity: 0.2 + rng() * 0.12, depthWrite: false, fog: true }));
      sp.position.copy(p);
      sp.scale.set(22 + rng() * 14, 8 + rng() * 4, 1);
      sp.userData.baseX = p.x;
      sp.userData.phase = rng() * 6.28;
      this.group.add(sp);
      this.mist.push(sp);
    }
  }

  _buildSunbeams() {
    const beamTex = createSunbeamTexture();
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: this.stage.palette.sunColor,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.PlaneGeometry(16, 56);
    for (let s = 110; s < this.length - 100; s += this.isJungle ? 64 : 210) {
      const p = this.toWorld(s, this.isJungle ? (s % 128 < 64 ? -9 : 10) : 11, 16);
      const b = new THREE.Mesh(beamGeo, beamMat);
      b.position.copy(p);
      b.rotation.set(0.18, -0.35, 0.52);
      this.group.add(b);
      this.sunbeams.push(b);
    }
  }

  _buildFinishLodge() {
    const end = this.sampleAt(this.length);
    const lodge = new THREE.Group();
    lodge.position.set(end.x + 8.5, end.y, end.z - 12);
    lodge.rotation.y = -0.35;
    const body = new THREE.Mesh(new THREE.BoxGeometry(11, 5.4, 8.5), new THREE.MeshStandardMaterial({ color: 0x52311c, roughness: 0.88 }));
    body.position.y = 2.7;
    lodge.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.4, 4), new THREE.MeshStandardMaterial({ color: this.isJungle ? 0x4a6a3a : 0xe6eff7, roughness: 0.9 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.5;
    lodge.add(roof);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffba5c });
    for (const wx of [-2.8, 0, 2.8]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 0.16), winMat);
      win.position.set(wx, 2.8, 4.28);
      lodge.add(win);
    }
    const beacon = new THREE.PointLight(0xffa442, 58, 55, 1.3);
    beacon.position.set(0, 3.8, 6);
    lodge.add(beacon);

    // Glowing finish arch right across the trail
    const pL = this.toWorld(this.length - 12, -(this.width * 0.5 + 0.8), 0);
    const pR = this.toWorld(this.length - 12, this.width * 0.5 + 0.8, 0);
    const archMat = new THREE.MeshStandardMaterial({ color: 0xcc3428, emissive: 0x52120d, roughness: 0.5 });
    for (const p of [pL, pR]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 5.4, 8), archMat);
      post.position.set(p.x, p.y + 2.7, p.z);
      this.group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(pL.distanceTo(pR), 1.0, 0.26), archMat);
    bar.position.copy(pL).lerp(pR, 0.5);
    bar.position.y += 4.8;
    bar.lookAt(pR.x, bar.position.y, pR.z);
    bar.rotateY(Math.PI / 2);
    this.group.add(bar);
    this.group.add(lodge);
  }

  updateDynamicProps(dt, time) {
    // Animate rolling canyon boulders sweeping cleanly across the trail!
    for (const rb of this.rollingBoulders) {
      rb.lat = Math.sin(time * rb.speed + rb.phase) * rb.amp;
      const pos = this.toWorld(rb.s, rb.lat, 0.45);
      rb.mesh.position.copy(pos);
      rb.mesh.rotation.z -= Math.cos(time * rb.speed + rb.phase) * rb.speed * dt * 2.4;
      rb.mesh.rotation.x += dt * 1.1;
    }
    // Gently pulse golden challenge gates
    for (let i = 0; i < this.gates.length; i++) {
      if (this.gates[i].passed) continue;
      const s = 1.0 + Math.sin(time * 4 + i) * 0.04;
      this.gates[i].mesh.scale.set(s, s, s);
    }
    if (this.fireflies) {
      const pa = this.fireflies.geometry.attributes.position;
      for (let i = 0; i < this._ffPhase.length; i++) {
        const ph = this._ffPhase[i];
        pa.array[i * 3] = this._ffBase[i * 3] + Math.sin(time * 0.6 + ph) * 0.9;
        pa.array[i * 3 + 1] = this._ffBase[i * 3 + 1] + Math.sin(time * 0.9 + ph * 1.7) * 0.5;
        pa.array[i * 3 + 2] = this._ffBase[i * 3 + 2] + Math.cos(time * 0.5 + ph) * 0.9;
      }
      pa.needsUpdate = true;
      this.fireflies.material.opacity = 0.65 + Math.sin(time * 2.2) * 0.25;
    }
    for (const m of this.mist) m.position.x = m.userData.baseX + Math.sin(time * 0.12 + m.userData.phase) * 3;
    // Pulse glowing lanterns / braziers
    for (let i = 0; i < this.lanternGlows.length; i++) {
      const s = 3.0 + Math.sin(time * 5 + i) * 0.35;
      this.lanternGlows[i].scale.set(s, s, 1);
    }
  }

  resetRunFlags() {
    for (const st of this.stones) {
      st.hitCooldown = 0;
      st.nearMissAwarded = false;
    }
    for (const g of this.gates) {
      g.passed = false;
      g.mesh.visible = true;
    }
    for (const b of this.braziers) b.used = false;
    for (const rb of this.rollingBoulders) rb.dodged = false;
  }
}
