// Custom particle systems: dynamic snowfall/sleet, tire snow spray, pebble bursts, icy skid sparks, and breath vapor

import * as THREE from 'three';
import { createSoftGlowTexture } from './textures.js';

export class WinterParticles {
  constructor(scene) {
    this.scene = scene;
    this.sprayDensity = 1;
    this._buildSnow();
    this._buildSprayPool();
    this._buildRain();
    this.rainOn = false;
  }

  _buildRain() {
    this.rainCount = 700;
    this.rainPos = new Float32Array(this.rainCount * 6);
    this.rainBase = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainBase[i * 3] = (Math.random() - 0.5) * 40;
      this.rainBase[i * 3 + 1] = Math.random() * 22 - 4;
      this.rainBase[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xd6e6ee, transparent: true, opacity: 0.32, depthWrite: false })
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  setRain(on) {
    this.rainOn = on;
    this.rainLines.visible = on;
    this.snowPoints.visible = !on;
  }

  _buildSnow() {
    this.snowCount = 950;
    this.snowPositions = new Float32Array(this.snowCount * 3);
    this.snowSeeds = new Float32Array(this.snowCount);

    for (let i = 0; i < this.snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.snowPositions[i * 3 + 1] = Math.random() * 20 - 2;
      this.snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
      this.snowSeeds[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    const tex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(220,238,255,0.55)');
    this.snowMat = new THREE.PointsMaterial({
      map: tex,
      color: 0xffffff,
      size: 0.28,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.snowPoints = new THREE.Points(geo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  _buildSprayPool() {
    this.sprayCount = 420;
    this.sprayPositions = new Float32Array(this.sprayCount * 3);
    this.sprayColors = new Float32Array(this.sprayCount * 3);
    this.sprayVel = Array.from({ length: this.sprayCount }, () => new THREE.Vector3());
    this.sprayLife = new Float32Array(this.sprayCount);
    this.sprayCursor = 0;

    for (let i = 0; i < this.sprayCount; i++) {
      this.sprayPositions[i * 3 + 1] = -9999;
      this.sprayLife[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sprayPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.sprayColors, 3));

    const tex = createSoftGlowTexture('rgba(255,255,255,0.95)', 'rgba(225,236,248,0.45)');
    const mat = new THREE.PointsMaterial({
      map: tex,
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    this.sprayPoints = new THREE.Points(geo, mat);
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);
  }

  emitBurst(origin, count, colorHex, speedMin = 1.5, speedMax = 5.5, life = 0.65, upward = 2.4) {
    const col = new THREE.Color(colorHex);
    for (let k = 0; k < count; k++) {
      const i = this.sprayCursor;
      this.sprayCursor = (this.sprayCursor + 1) % this.sprayCount;
      this.sprayPositions[i * 3] = origin.x + (Math.random() - 0.5) * 0.35;
      this.sprayPositions[i * 3 + 1] = origin.y + 0.08 + Math.random() * 0.22;
      this.sprayPositions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.35;

      const sp = speedMin + Math.random() * (speedMax - speedMin);
      const ang = Math.random() * Math.PI * 2;
      this.sprayVel[i].set(Math.cos(ang) * sp, upward + Math.random() * 2.5, Math.sin(ang) * sp);
      this.sprayLife[i] = life * (0.65 + Math.random() * 0.55);

      this.sprayColors[i * 3] = col.r;
      this.sprayColors[i * 3 + 1] = col.g;
      this.sprayColors[i * 3 + 2] = col.b;
    }
  }

  emitStoneHit(origin, size) {
    if (size === 'pebble') {
      this.emitBurst(origin, 6, 0xbab2a6, 1.5, 4.0, 0.42, 1.8);
    } else if (size === 'rock') {
      this.emitBurst(origin, 14, 0xd4c8b8, 2.2, 6.2, 0.58, 2.8);
      this.emitBurst(origin, 4, 0xffd28a, 3.0, 6.5, 0.28, 2.2); // subtle stud spark!
    } else {
      this.emitBurst(origin, 22, 0xe8dfd4, 3.0, 8.2, 0.72, 3.5);
      this.emitBurst(origin, 8, 0xffb86c, 4.0, 8.8, 0.34, 2.8);
    }
  }

  update(dt, time, cameraPos, weatherState, bikePos, physics) {
    if (this.rainOn) {
      const n = Math.max(200, Math.floor(this.rainCount * Math.max(0.35, this.sprayDensity)));
      this.rainLines.geometry.setDrawRange(0, n * 2);
      for (let i = 0; i < n; i++) {
        let y = this.rainBase[i * 3 + 1] - 30 * dt;
        if (y < cameraPos.y - 6) y += 26;
        this.rainBase[i * 3 + 1] = y;
        let x = this.rainBase[i * 3];
        let z = this.rainBase[i * 3 + 2];
        while (x < cameraPos.x - 20) x += 40;
        while (x > cameraPos.x + 20) x -= 40;
        while (z < cameraPos.z - 20) z += 40;
        while (z > cameraPos.z + 20) z -= 40;
        this.rainBase[i * 3] = x;
        this.rainBase[i * 3 + 2] = z;
        const o = i * 6;
        this.rainPos[o] = x;
        this.rainPos[o + 1] = y;
        this.rainPos[o + 2] = z;
        this.rainPos[o + 3] = x + 0.04;
        this.rainPos[o + 4] = y + 0.75;
        this.rainPos[o + 5] = z;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
    // Snow/sleet field follows camera smoothly in world space
    const fallSpeed = 3.2 + weatherState.sleetFactor * 7.8 + weatherState.snowRate * 2.6;
    const activeCount = Math.floor(this.snowCount * THREE.MathUtils.clamp(weatherState.snowRate + 0.08, 0.12, 1.0));
    this.snowPoints.geometry.setDrawRange(0, activeCount);
    this.snowMat.size = THREE.MathUtils.lerp(0.28, 0.17, weatherState.sleetFactor);
    this.snowMat.opacity = 0.45 + weatherState.snowRate * 0.48;

    const posAttr = this.snowPoints.geometry.attributes.position;
    for (let i = 0; i < activeCount; i++) {
      const ix = i * 3;
      const seed = this.snowSeeds[i];
      let x = this.snowPositions[ix] + (weatherState.windX * 1.45 + Math.sin(time * 1.4 + seed) * 0.65) * dt;
      let y = this.snowPositions[ix + 1] - fallSpeed * dt;
      let z = this.snowPositions[ix + 2] + Math.cos(time * 0.9 + seed) * 0.35 * dt;

      // Wrap relative to camera cube
      if (y < cameraPos.y - 8) y = cameraPos.y + 14;
      if (y > cameraPos.y + 16) y = cameraPos.y - 6;
      while (x < cameraPos.x - 22) x += 44;
      while (x > cameraPos.x + 22) x -= 44;
      while (z < cameraPos.z - 22) z += 44;
      while (z > cameraPos.z + 22) z -= 44;

      this.snowPositions[ix] = x;
      this.snowPositions[ix + 1] = y;
      this.snowPositions[ix + 2] = z;
    }
    posAttr.needsUpdate = true;

    // Continuous snow/ice/gravel tire spray when skidding or ripping fast
    if (physics.grounded && (physics.skidIntensity > 0.25 || physics.vForward > 16)) {
      const emitChance = physics.skidIntensity * 0.95 + (physics.vForward > 18 ? 0.35 : 0);
      if (Math.random() < emitChance) {
        const colHex =
          physics.surface.type === 'ice'
            ? 0xaee6ff
            : physics.surface.type === 'mud'
              ? 0x6b4f38
              : physics.surface.type === 'gravel'
              ? 0xb5a898
              : physics.surface.type === 'asphalt'
                ? 0xd6dee6
                : 0xf2f7fc;
        this.emitBurst(bikePos, physics.skidIntensity > 0.5 ? 3 : 1, colHex, 0.9, 3.2, 0.48, 1.4);
      }
    }

    // Powder kicked up behind the rear wheel, scaled by speed (skipped on low graphics)
    if (this.sprayDensity > 0 && physics.grounded && physics.vForward > 9 && physics.surface.type !== 'asphalt') {
      this._powderAcc = (this._powderAcc || 0) + dt * (physics.vForward - 6) * 2.4 * this.sprayDensity;
      const n = Math.min(6, Math.floor(this._powderAcc));
      if (n > 0) {
        this._powderAcc -= n;
        this.emitBurst(bikePos, n, physics.surface.type === 'ice' ? 0xcdeeff : physics.surface.type === 'mud' ? 0x7a5b40 : 0xf6faff, 0.4, 1.6, 0.7, 1.1);
      }
    }

    // Update spray particles
    const sPos = this.sprayPoints.geometry.attributes.position;
    const sCol = this.sprayPoints.geometry.attributes.color;
    for (let i = 0; i < this.sprayCount; i++) {
      if (this.sprayLife[i] <= 0) {
        this.sprayPositions[i * 3 + 1] = -9999;
        continue;
      }
      this.sprayLife[i] -= dt;
      const ix = i * 3;
      this.sprayVel[i].y -= 7.8 * dt;
      this.sprayPositions[ix] += this.sprayVel[i].x * dt;
      this.sprayPositions[ix + 1] += this.sprayVel[i].y * dt;
      this.sprayPositions[ix + 2] += this.sprayVel[i].z * dt;
    }
    sPos.needsUpdate = true;
    sCol.needsUpdate = true;
  }
}
