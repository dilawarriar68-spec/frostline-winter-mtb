// Realistic AI rival cyclists using CapsuleGeometry limbs, enduro helmets, reflective goggles,
// full bike frames, and competitive alpine racing speed so players must tap-pedal hard to win!

import * as THREE from 'three';
import { TRACK_LENGTH } from './track.js';

const RIVAL_DEFS = [
  { name: 'BlazingF', color: 0xb52b24, helmet: 0xd9b13a, baseSpeed: 22.8, lane: -1.9 },
  { name: 'Take4W', color: 0x206da3, helmet: 0xe6edf5, baseSpeed: 21.4, lane: 1.7 },
  { name: 'FireDog', color: 0xc2631f, helmet: 0x1d2128, baseSpeed: 20.1, lane: -0.6 },
  { name: 'AlpineJ', color: 0x2e7a56, helmet: 0xd97d4d, baseSpeed: 18.8, lane: 2.5 },
  { name: 'Steel', color: 0x4b5563, helmet: 0xb82e3d, baseSpeed: 17.6, lane: -2.8 },
];

export class RivalsManager {
  constructor(scene) {
    this.scene = scene;
    this.rivals = RIVAL_DEFS.map((def, idx) => this._createRival(def, idx));
  }

  _makeBadgeSprite(text, accentHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(12, 18, 28, 0.78)';
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#' + accentHex.toString(16).padStart(6, '0');
    ctx.beginPath();
    ctx.roundRect(18, 16, 40, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.rank || '1', 38, 33);
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(text.name, 70, 33);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(2.35, 0.58, 1);
    spr.position.set(0, 2.22, 0);
    return { spr, canvas: c, ctx, tex, accentHex, name: text.name, lastRank: '' };
  }

  _createRival(def, idx) {
    const g = new THREE.Group();
    const jerseyMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.72, metalness: 0.08 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.45, metalness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.88 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: def.helmet, roughness: 0.25, metalness: 0.28 });

    const wheels = [];
    for (const wz of [-0.56, 0.54]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.052, 8, 20), carbonMat);
      w.rotation.y = Math.PI / 2;
      w.position.set(0, 0.36, wz);
      w.castShadow = true;
      g.add(w);
      wheels.push(w);
    }

    // Frame triangle
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), jerseyMat);
    topBar.rotation.x = Math.PI / 2 - 0.14;
    topBar.position.set(0, 0.82, -0.04);
    g.add(topBar);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.32, 8, 12), jerseyMat);
    torso.position.set(0, 1.24, 0.08);
    torso.rotation.x = 0.62;
    torso.scale.set(1.08, 1, 0.78);
    torso.castShadow = true;
    g.add(torso);

    const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.44, 6, 10), pantsMat);
    const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.44, 6, 10), pantsMat);
    leftLeg.position.set(-0.13, 0.72, 0.12);
    rightLeg.position.set(0.13, 0.72, 0.12);
    g.add(leftLeg, rightLeg);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), helmetMat);
    head.position.set(0, 1.54, -0.08);
    head.scale.set(0.95, 1.02, 1.12);
    head.castShadow = true;
    g.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.13), carbonMat);
    visor.position.set(0, 1.61, -0.18);
    g.add(visor);

    const badge = this._makeBadgeSprite({ name: def.name, rank: String(idx + 1) }, def.color);
    g.add(badge.spr);
    this.scene.add(g);

    return {
      ...def,
      group: g,
      wheels,
      leftLeg,
      rightLeg,
      badge,
      s: 12 + idx * 6.5,
      lat: def.lane,
      vForward: 0,
      phase: idx * 1.4,
      overtaken: false,
      heightOffset: 0,
      vy: 0,
      wasOnRamp: false,
    };
  }

  reset() {
    this.rivals.forEach((r, idx) => {
      r.s = 12 + idx * 6.5;
      r.lat = r.lane;
      r.vForward = 0; // Start from standstill together!
      r.overtaken = false;
      r.heightOffset = 0;
      r.vy = 0;
      r.wasOnRamp = false;
    });
  }

  _refreshBadge(r, rank) {
    const label = String(rank);
    if (r.badge.lastRank === label) return;
    r.badge.lastRank = label;
    const { ctx, tex, accentHex, name } = r.badge;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(12, 18, 28, 0.78)';
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#' + accentHex.toString(16).padStart(6, '0');
    ctx.beginPath();
    ctx.roundRect(18, 16, 40, 32, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 38, 33);
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(name, 70, 33);
    tex.needsUpdate = true;
  }

  update(dt, time, playerS, track) {
    let overtakes = 0;
    for (const r of this.rivals) {
      r.phase += dt * 1.15;
      const gap = playerS - r.s;
      const band = THREE.MathUtils.clamp(gap * 0.06, -3.2, 5.8);
      const targetSpeed = Math.min(30, r.baseSpeed + band + Math.sin(r.phase * 0.7) * 1.8);
      r.vForward += (targetSpeed - r.vForward) * dt * (dt === 0 ? 0 : 0.85);
      r.s = Math.min(TRACK_LENGTH - 6, r.s + r.vForward * dt);

      const targetLat = THREE.MathUtils.clamp(r.lane + Math.sin(r.phase * 0.58) * 1.65, -3.6, 3.6);
      r.lat += (targetLat - r.lat) * dt * 1.5;

      const rampH = track.getRampHeightAt(r.s, r.lat);
      const onRamp = rampH > 0.05;
      if (r.wasOnRamp && !onRamp && r.heightOffset <= 0.1) r.vy = 6.2;
      r.wasOnRamp = onRamp;
      if (r.heightOffset > 0 || r.vy > 0) {
        r.vy -= 16 * dt;
        r.heightOffset += r.vy * dt;
        if (r.heightOffset < 0) {
          r.heightOffset = 0;
          r.vy = 0;
        }
      }

      const pt = track.sampleAt(r.s);
      const gY = track.getGroundHeight(r.s, r.lat);
      const pos = track.toWorld(r.s, r.lat, 0);
      pos.y = gY + r.heightOffset;
      r.group.position.copy(pos);
      const yaw = Math.atan2(-pt.tx, -pt.tz);
      r.group.rotation.set(Math.atan(pt.slope), yaw, -(targetLat - r.lat) * 0.18);

      for (const w of r.wheels) w.rotation.x -= (r.vForward / 0.36) * dt;
      const cad = r.phase * 6.5;
      r.leftLeg.position.y = 0.7 + Math.sin(cad) * 0.1;
      r.rightLeg.position.y = 0.7 + Math.sin(cad + Math.PI) * 0.1;

      if (!r.overtaken && playerS > r.s + 1.5 && r.s > 25) {
        r.overtaken = true;
        overtakes++;
      } else if (r.overtaken && playerS < r.s - 3) {
        r.overtaken = false;
      }
    }

    const standings = [
      { name: 'YOU', s: playerS, isPlayer: true, color: 0x3ec6e8 },
      ...this.rivals.map((r) => ({ name: r.name, s: r.s, isPlayer: false, color: r.color, ref: r })),
    ].sort((a, b) => b.s - a.s);

    standings.forEach((entry, i) => {
      entry.rank = i + 1;
      if (entry.ref) this._refreshBadge(entry.ref, entry.rank);
    });

    return { standings, playerRank: standings.find((e) => e.isPlayer).rank, overtakes };
  }
}
