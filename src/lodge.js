// Real-time 3D Cozy Alpine Lodge with roaring flickering fireplace, rising embers,
// frost-rimmed snowy window, timber cabin interior, and live steaming Hot Cocoa Brewing Station!

import * as THREE from 'three';
import {
  createCabinLogTexture,
  createHearthStoneTexture,
  createSoftGlowTexture,
} from './textures.js';

export class CozyLodgeScene {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x160f0c);
    this.scene.fog = new THREE.FogExp2(0x1b120e, 0.045);

    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 40);
    this.camera.position.set(0.0, 1.55, 3.85);
    this.camera.lookAt(0.0, 1.05, -1.2);

    this.steamLevel = 0.35;
    this.cocoaHex = 0x4f2918;
    this.toppingType = 'none'; // 'none' | 'marshmallows' | 'whipped'

    this._buildRoom();
    this._buildFireplace();
    this._buildWindow();
    this._buildCocoaStation();
    this._buildEmbersAndSteam();
  }

  _buildRoom() {
    const logTex = createCabinLogTexture();
    const stoneTex = createHearthStoneTexture();

    const wallMat = new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.88 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.84 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x7b2d24, roughness: 0.96 });

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 0.3), wallMat);
    backWall.position.set(0, 2.4, -2.5);
    this.scene.add(backWall);

    // Side walls
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 9), wallMat);
      sw.position.set(side * 4.5, 2.4, 1.5);
      this.scene.add(sw);
    }

    // Timber floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 1.5);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Cozy alpine wool rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 2.6), rugMat);
    rug.position.set(-0.2, 0.02, 0.5);
    this.scene.add(rug);

    // Stone chimney hearth backdrop
    this.stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92 });
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.6, 0.95), this.stoneMat);
    chimney.position.set(-1.35, 2.25, -2.05);
    this.scene.add(chimney);

    // Mantel beam
    const mantel = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.18, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x4b2a17, roughness: 0.72 })
    );
    mantel.position.set(-1.35, 1.82, -1.95);
    this.scene.add(mantel);

    // Subtle hanging fairy lights across mantel for cozy vibe!
    const fairyGeo = new THREE.SphereGeometry(0.035, 8, 8);
    const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffd592 });
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bulb = new THREE.Mesh(fairyGeo, fairyMat);
      bulb.position.set(-2.7 + t * 2.7, 1.72 - Math.sin(t * Math.PI) * 0.14, -1.36);
      this.scene.add(bulb);
    }

    // Soft cool moonlight coming from window side + warm fire key light
    const amb = new THREE.HemisphereLight(0x6c8bb0, 0x3b2012, 0.65);
    this.scene.add(amb);

    this.fireLight = new THREE.PointLight(0xff8c36, 26, 16, 1.35);
    this.fireLight.position.set(-1.35, 0.95, -1.25);
    this.scene.add(this.fireLight);

    this.fireGlowFill = new THREE.PointLight(0xff5e1c, 10, 9, 1.5);
    this.fireGlowFill.position.set(-1.1, 0.55, -0.5);
    this.scene.add(this.fireGlowFill);

    const windowLight = new THREE.PointLight(0x8bbde8, 6.5, 12, 1.4);
    windowLight.position.set(2.15, 1.9, -1.5);
    this.scene.add(windowLight);
  }

  _buildFireplace() {
    // Dark recessed firebox opening (thin back panel so logs & flames sit cleanly in front!)
    const firebox = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 1.32, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x0d0604 })
    );
    firebox.position.set(-1.35, 0.78, -1.54);
    this.scene.add(firebox);

    // Subtle stone arch side columns framing the firebox
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.32, 0.36), this.stoneMat);
      col.position.set(-1.35 + side * 0.92, 0.78, -1.42);
      this.scene.add(col);
    }

    // Hearth base slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 1.55), this.stoneMat);
    slab.position.set(-1.35, 0.07, -1.4);
    this.scene.add(slab);

    // Stacked firewood logs with glowing embers right in the firebox opening!
    const logMat = new THREE.MeshStandardMaterial({ color: 0x3b2012, roughness: 0.95 });
    const emberLogMat = new THREE.MeshBasicMaterial({ color: 0xff5a18 });
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.15, 10), logMat);
    log1.rotation.z = Math.PI / 2 + 0.08;
    log1.position.set(-1.35, 0.34, -1.32);
    this.scene.add(log1);

    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.95, 10), logMat);
    log2.rotation.set(0.25, 0.35, Math.PI / 2 - 0.18);
    log2.position.set(-1.3, 0.44, -1.26);
    this.scene.add(log2);

    const coals = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.36), emberLogMat);
    coals.position.set(-1.35, 0.24, -1.32);
    this.scene.add(coals);

    // Layered additive flame sprites for luscious roaring cozy flickering fire!
    const flameTex = createSoftGlowTexture('rgba(255,250,195,1)', 'rgba(255,112,24,0.8)');
    this.flames = [];
    for (let i = 0; i < 8; i++) {
      const isCore = i < 3;
      const mat = new THREE.SpriteMaterial({
        map: flameTex,
        color: isCore ? 0xffe885 : i < 6 ? 0xff8826 : 0xff4c18,
        transparent: true,
        opacity: isCore ? 0.95 : 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(mat);
      spr.position.set(
        -1.35 + (i - 3.5) * 0.14,
        (isCore ? 0.68 : 0.82) + (i % 2) * 0.14,
        -1.26 + (i % 3) * 0.04
      );
      spr.scale.set(isCore ? 0.65 : 0.72, isCore ? 1.15 : 1.38, 1);
      this.scene.add(spr);
      this.flames.push({ spr, baseX: spr.position.x, baseY: spr.position.y, phase: i * 1.15 });
    }
  }

  _buildWindow() {
    // Frost-rimmed alpine window on right side showing winter night snow falling outside!
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x4b2b18, roughness: 0.78 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x1a3350 });

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.55), glassMat);
    pane.position.set(2.15, 2.05, -2.32);
    this.scene.add(pane);

    // Glowing distant moon/alpine reflection
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 16),
      new THREE.MeshBasicMaterial({ color: 0xdcebf9 })
    );
    moon.position.set(2.55, 2.42, -2.3);
    this.scene.add(moon);

    // Window cross mullions
    for (const [x, y, w, h] of [
      [2.15, 2.84, 2.08, 0.12],
      [2.15, 1.26, 2.08, 0.12],
      [1.18, 2.05, 0.12, 1.65],
      [3.12, 2.05, 0.12, 1.65],
      [2.15, 2.05, 0.06, 1.55],
      [2.15, 2.05, 1.9, 0.06],
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), frameMat);
      m.position.set(x, y, -2.28);
      this.scene.add(m);
    }

    // Window snowflakes drifting outside
    this.winSnowCount = 70;
    this.winSnowPos = new Float32Array(this.winSnowCount * 3);
    for (let i = 0; i < this.winSnowCount; i++) {
      this.winSnowPos[i * 3] = 1.25 + Math.random() * 1.8;
      this.winSnowPos[i * 3 + 1] = 1.3 + Math.random() * 1.5;
      this.winSnowPos[i * 3 + 2] = -2.29;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.winSnowPos, 3));
    this.winSnow = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: 0xe6f2ff, size: 0.055, transparent: true, opacity: 0.8 })
    );
    this.scene.add(this.winSnow);
  }

  _buildCocoaStation() {
    // Cozy foreground timber table on the LEFT holding the steaming cocoa mug & copper kettle!
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x5c3720, roughness: 0.68 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.11, 1.05), tableMat);
    tableTop.position.set(-1.12, 0.68, 1.05);
    this.scene.add(tableTop);

    // Ceramic mug (warm cream stoneware with rich cocoa liquid)
    this.mugGroup = new THREE.Group();
    this.mugGroup.position.set(-0.92, 0.9, 1.15);
    const mugMat = new THREE.MeshStandardMaterial({ color: 0xf4eadc, roughness: 0.24, metalness: 0.04 });
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.34, 24, 1, true), mugMat);
    this.mugGroup.add(mugBody);
    const mugInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.145, 0.32, 20),
      new THREE.MeshStandardMaterial({ color: 0x2b1b12, roughness: 0.6 })
    );
    mugInner.position.y = -0.015;
    this.mugGroup.add(mugInner);

    // Handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.025, 10, 18, Math.PI), mugMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.16, 0.01, 0);
    this.mugGroup.add(handle);

    // Hot cocoa liquid disk (updates color with recipe!)
    this.cocoaLiquidMat = new THREE.MeshStandardMaterial({
      color: this.cocoaHex,
      roughness: 0.14,
      metalness: 0.08,
    });
    this.cocoaLiquid = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), this.cocoaLiquidMat);
    this.cocoaLiquid.rotation.x = -Math.PI / 2;
    this.cocoaLiquid.position.y = 0.155;
    this.mugGroup.add(this.cocoaLiquid);

    // Toppings group (marshmallows / whipped cream)
    this.toppingGroup = new THREE.Group();
    this.toppingGroup.position.y = 0.162;
    this.mugGroup.add(this.toppingGroup);

    // Mini copper kettle beside mug
    const kettleMat = new THREE.MeshStandardMaterial({ color: 0xc27542, roughness: 0.22, metalness: 0.85 });
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), kettleMat);
    kettle.scale.set(1, 0.82, 1);
    kettle.position.set(-1.46, 0.9, 1.0);
    this.scene.add(kettle);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.044, 0.22, 10), kettleMat);
    spout.position.set(-1.26, 0.97, 1.06);
    spout.rotation.z = -0.82;
    this.scene.add(spout);

    this.scene.add(this.mugGroup);
  }

  setCocoaRecipe(hexString) {
    this.cocoaHex = new THREE.Color(hexString);
    this.cocoaLiquidMat.color.copy(this.cocoaHex);
  }

  setTopping(type) {
    this.toppingType = type;
    while (this.toppingGroup.children.length) {
      this.toppingGroup.remove(this.toppingGroup.children[0]);
    }
    if (type === 'marshmallows') {
      const mMat = new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.9 });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const r = i === 0 ? 0 : 0.068;
        const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), mMat);
        mm.position.set(Math.cos(ang) * r, 0.014, Math.sin(ang) * r);
        mm.rotation.set((Math.random() - 0.5) * 0.3, Math.random(), (Math.random() - 0.5) * 0.3);
        this.toppingGroup.add(mm);
      }
    } else if (type === 'whipped') {
      const wMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.8 });
      const swirl = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 14), wMat);
      swirl.position.y = 0.06;
      this.toppingGroup.add(swirl);
      const cin = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xa14e22 })
      );
      cin.position.y = 0.12;
      this.toppingGroup.add(cin);
    }
  }

  setSteamLevel(level) {
    this.steamLevel = THREE.MathUtils.clamp(level, 0.08, 1.0);
  }

  _buildEmbersAndSteam() {
    // Rising hearth sparks
    this.emberCount = 45;
    this.emberPos = new Float32Array(this.emberCount * 3);
    this.emberSpeed = new Float32Array(this.emberCount);
    for (let i = 0; i < this.emberCount; i++) {
      this.emberPos[i * 3] = -1.35 + (Math.random() - 0.5) * 0.9;
      this.emberPos[i * 3 + 1] = 0.35 + Math.random() * 1.6;
      this.emberPos[i * 3 + 2] = -1.45 + (Math.random() - 0.5) * 0.3;
      this.emberSpeed[i] = 0.45 + Math.random() * 0.85;
    }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.embers = new THREE.Points(
      eg,
      new THREE.PointsMaterial({
        map: createSoftGlowTexture('rgba(255,220,120,1)', 'rgba(255,100,20,0.4)'),
        size: 0.085,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.embers);

    // Rising silky hot cocoa steam curls
    this.steamCount = 26;
    this.steamPos = new Float32Array(this.steamCount * 3);
    this.steamAge = new Float32Array(this.steamCount);
    for (let i = 0; i < this.steamCount; i++) {
      this.steamAge[i] = Math.random();
      this.steamPos[i * 3] = 0.75;
      this.steamPos[i * 3 + 1] = 1.12;
      this.steamPos[i * 3 + 2] = 1.2;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.steamPos, 3));
    this.steamMat = new THREE.PointsMaterial({
      map: createSoftGlowTexture('rgba(255,248,240,0.55)', 'rgba(255,240,225,0.18)'),
      size: 0.32,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.steamPoints = new THREE.Points(sg, this.steamMat);
    this.scene.add(this.steamPoints);
  }

  update(dt, time) {
    // Organic cozy fireplace flicker
    const flicker =
      Math.sin(time * 9.5) * 2.2 +
      Math.sin(time * 15.3) * 1.4 +
      Math.sin(time * 4.1) * 2.5;
    this.fireLight.intensity = 25 + flicker;
    this.fireGlowFill.intensity = 9.5 + flicker * 0.45;

    // Gentle camera breathing sway while relaxing by the fire
    this.camera.position.x = 0.15 + Math.sin(time * 0.28) * 0.12;
    this.camera.position.y = 1.62 + Math.sin(time * 0.45) * 0.035;
    this.camera.lookAt(-0.18, 1.05, -0.85);

    // Dance flames
    for (const f of this.flames) {
      const wave = Math.sin(time * 10 + f.phase);
      f.spr.position.x = f.baseX + wave * 0.055;
      f.spr.position.y = f.baseY + Math.cos(time * 13 + f.phase) * 0.075;
      f.spr.scale.set(0.62 + wave * 0.09, 1.12 + Math.abs(Math.sin(time * 8 + f.phase)) * 0.38, 1);
    }

    // Rise hearth embers
    const ea = this.embers.geometry.attributes.position;
    for (let i = 0; i < this.emberCount; i++) {
      const ix = i * 3;
      this.emberPos[ix] += Math.sin(time * 3 + i) * 0.18 * dt;
      this.emberPos[ix + 1] += this.emberSpeed[i] * dt;
      if (this.emberPos[ix + 1] > 2.05) {
        this.emberPos[ix] = -1.35 + (Math.random() - 0.5) * 0.95;
        this.emberPos[ix + 1] = 0.38;
      }
    }
    ea.needsUpdate = true;

    // Curl hot cocoa steam
    const sa = this.steamPoints.geometry.attributes.position;
    this.steamMat.opacity = 0.2 + this.steamLevel * 0.55;
    for (let i = 0; i < this.steamCount; i++) {
      this.steamAge[i] = (this.steamAge[i] + dt * (0.35 + this.steamLevel * 0.35)) % 1;
      const a = this.steamAge[i];
      const ix = i * 3;
      this.steamPos[ix] = -0.92 + Math.sin(time * 2.2 + i) * 0.08 * a;
      this.steamPos[ix + 1] = 1.07 + a * (0.55 + this.steamLevel * 0.55);
      this.steamPos[ix + 2] = 1.15 + Math.cos(time * 1.8 + i) * 0.05 * a;
    }
    sa.needsUpdate = true;

    // Snowfall outside frost window
    const wa = this.winSnow.geometry.attributes.position;
    for (let i = 0; i < this.winSnowCount; i++) {
      const ix = i * 3;
      this.winSnowPos[ix] += Math.sin(time + i) * 0.08 * dt - 0.12 * dt;
      this.winSnowPos[ix + 1] -= 0.45 * dt;
      if (this.winSnowPos[ix + 1] < 1.28) this.winSnowPos[ix + 1] = 2.8;
      if (this.winSnowPos[ix] < 1.2) this.winSnowPos[ix] = 3.05;
    }
    wa.needsUpdate = true;
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
