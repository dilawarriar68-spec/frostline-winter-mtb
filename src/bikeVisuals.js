// Hero-Quality Alpine Rider & MTB Visuals (surpassing Hill Climb Racing character quality!)
// - 1st-Person: Quilted jacket sleeves, stitched leather gloves with moving brake fingers, braided cables,
//   mechanically unified headtube/stem/crown steering, Kashima-gold stanchions & 3D knobby studded front tire!
// - 3rd-Person: Full expressive alpine cyclist with quilted puffer parka, trail backpack with straps,
//   fluttering dual-tail striped wool scarf, sculpted face/gaiter/ear contours, vented enduro helmet + visor +
//   sky-reflecting amber ski goggles, true 2-segment IK pedaling legs & winter trail boots on real spinning cranks,
//   2-segment articulated arms gripping steering handlebars, and dynamic crouch/stand/brake-back/turn-lean posture!

import * as THREE from 'three';
import {
  createTireTreadTextures,
  createPufferJacketTextures,
  createGloveLeatherTextures,
  createScarfTexture,
} from './textures.js';

export class BikeVisuals {
  constructor(scene) {
    this.scene = scene;
    this.tireTex = createTireTreadTextures();
    this.jacketTex = createPufferJacketTextures('#d14122', '#6e1d0d');
    this.sleeveTex = createPufferJacketTextures('#24384f', '#121d2b');
    this.gloveTex = createGloveLeatherTextures();
    this.scarfTex = createScarfTexture();

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this._buildFirstPersonCockpit();
    this._buildThirdPersonBikeAndHeroRider();
  }

  _buildFirstPersonCockpit() {
    this.fpGroup = new THREE.Group();

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x9e1f1b, roughness: 0.24, metalness: 0.58 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.36, metalness: 0.42 });
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.26, metalness: 0.85 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.16, metalness: 0.94 });
    const stanchionMat = new THREE.MeshStandardMaterial({ color: 0xc9a252, roughness: 0.18, metalness: 0.92 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.92, metalness: 0.04 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.65, metalness: 0.2 });

    const sleeveMat = new THREE.MeshStandardMaterial({
      map: this.sleeveTex.map,
      bumpMap: this.sleeveTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.78,
      metalness: 0.06,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      map: this.gloveTex.map,
      bumpMap: this.gloveTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.55,
      metalness: 0.14,
    });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0xc94f28, roughness: 0.68, metalness: 0.08 });
    const tireMat = new THREE.MeshStandardMaterial({
      map: this.tireTex.map,
      bumpMap: this.tireTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.08,
    });

    this.fpFrame = new THREE.Group();
    this.fpGroup.add(this.fpFrame);

    // Sculpted red MTB top tube with racing pinstripe
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.031, 0.82, 16), frameMat);
    topTube.rotation.x = Math.PI * 0.43;
    topTube.position.set(0, -0.35, -0.18);
    this.fpFrame.add(topTube);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.013, 0.004, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xedf3f8, roughness: 0.35, metalness: 0.15 })
    );
    stripe.rotation.x = -0.22;
    stripe.position.set(0, -0.319, -0.24);
    this.fpFrame.add(stripe);

    // Headtube collar centered cleanly ON the steering axis (no floating offset!)
    const headTube = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.11, 16), carbonMat);
    headTube.position.set(0, -0.22, -0.49);
    this.fpFrame.add(headTube);

    // Steering pivot aligned directly over the headtube axis!
    this.fpSteerPivot = new THREE.Group();
    this.fpSteerPivot.position.set(0, -0.18, -0.49);
    this.fpFrame.add(this.fpSteerPivot);

    // Steerer cap & CNC machined stem
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.034, 0.095), alloyMat);
    stem.position.set(0, 0.022, -0.02);
    this.fpSteerPivot.add(stem);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.016, 16), frameMat);
    topCap.position.set(0, 0.041, 0.018);
    this.fpSteerPivot.add(topCap);

    // Curved carbon MTB riser bar
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 0.045, 0.062),
      new THREE.Vector3(-0.28, 0.036, 0.014),
      new THREE.Vector3(-0.11, 0.016, -0.028),
      new THREE.Vector3(0, 0.012, -0.038),
      new THREE.Vector3(0.11, 0.016, -0.028),
      new THREE.Vector3(0.28, 0.036, 0.014),
      new THREE.Vector3(0.42, 0.045, 0.062),
    ]);
    this.fpSteerPivot.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 36, 0.016, 14, false), carbonMat));

    // GPS trail computer
    const compBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.011, 0.068), carbonMat);
    compBody.position.set(0, 0.044, -0.06);
    compBody.rotation.x = 0.52;
    this.fpSteerPivot.add(compBody);
    const compScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.044, 0.054),
      new THREE.MeshBasicMaterial({ color: 0x2c9ec0 })
    );
    compScreen.position.set(0, 0.050, -0.06);
    compScreen.rotation.x = -Math.PI * 0.5 + 0.52;
    this.fpSteerPivot.add(compScreen);

    this.fpLeftLever = new THREE.Group();
    this.fpRightLever = new THREE.Group();
    this.fpBrakeFingers = [];

    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.145, 16), gripMat);
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * -0.18;
      grip.position.set(side * 0.35, 0.041, 0.04);
      this.fpSteerPivot.add(grip);

      for (const off of [-0.068, 0.068]) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16), frameMat);
        ring.rotation.z = Math.PI / 2;
        ring.rotation.y = side * -0.18;
        ring.position.set(side * 0.35 + off * Math.cos(0.18), 0.041, 0.04 + side * off * Math.sin(0.18));
        this.fpSteerPivot.add(ring);
      }

      const master = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.062), alloyMat);
      master.position.set(side * 0.222, 0.054, -0.016);
      master.rotation.y = side * -0.15;
      this.fpSteerPivot.add(master);

      const resBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12), chromeMat);
      resBolt.position.set(side * 0.222, 0.068, -0.024);
      this.fpSteerPivot.add(resBolt);

      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.2, 0.045, -0.045),
        new THREE.Vector3(side * 0.14, 0.015, -0.12),
        new THREE.Vector3(side * 0.06, -0.08, -0.14),
        new THREE.Vector3(side * 0.03, -0.19, -0.08),
      ]);
      this.fpSteerPivot.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 18, 0.0042, 6, false), cableMat));

      const leverPivot = side < 0 ? this.fpLeftLever : this.fpRightLever;
      leverPivot.position.set(side * 0.238, 0.046, -0.044);
      const leverCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.055, 0, -0.018),
        new THREE.Vector3(side * 0.112, -0.003, -0.038),
      ]);
      leverPivot.add(new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 12, 0.0065, 8, false), chromeMat));
      this.fpSteerPivot.add(leverPivot);

      // Quilted jacket arm -> Velcro cuff -> stitched padded winter leather glove -> curved fingers!
      const gripPos = new THREE.Vector3(side * 0.34, 0.044, 0.042);
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.54, -0.27, 0.5),
        new THREE.Vector3(side * 0.44, -0.11, 0.29),
        new THREE.Vector3(side * 0.365, 0.012, 0.115),
        new THREE.Vector3(side * 0.345, 0.044, 0.055),
      ]);
      this.fpSteerPivot.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 22, 0.043, 14, false), sleeveMat));

      // Layered cuff & Velcro strap
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.013, 10, 18), cuffMat);
      cuff.position.set(side * 0.362, 0.018, 0.105);
      cuff.rotation.set(0.32, side * -0.22, 0);
      this.fpSteerPivot.add(cuff);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), leatherMat);
      palm.scale.set(1.25, 0.8, 1.16);
      palm.position.set(gripPos.x, gripPos.y + 0.012, gripPos.z + 0.01);
      palm.rotation.y = side * -0.18;
      this.fpSteerPivot.add(palm);

      const knuckle = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.068, 6, 10), cuffMat);
      knuckle.rotation.z = Math.PI / 2;
      knuckle.rotation.y = side * -0.18;
      knuckle.position.set(gripPos.x, gripPos.y + 0.032, gripPos.z - 0.012);
      this.fpSteerPivot.add(knuckle);

      for (let f = 0; f < 4; f++) {
        const fx = gripPos.x + side * (-0.032 + f * 0.021);
        const fCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(fx, gripPos.y + 0.022, gripPos.z - 0.012),
          new THREE.Vector3(fx, gripPos.y + 0.008, gripPos.z - 0.044),
          new THREE.Vector3(fx, gripPos.y - 0.018, gripPos.z - 0.03),
        ]);
        const fm = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 8, 0.0108, 8, false), leatherMat);
        this.fpSteerPivot.add(fm);
        if (f === 0) this.fpBrakeFingers.push({ mesh: fm, side });
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.038, 6, 8), leatherMat);
      thumb.rotation.set(0.3, 0, side * 0.85);
      thumb.position.set(gripPos.x - side * 0.052, gripPos.y - 0.004, gripPos.z + 0.006);
      this.fpSteerPivot.add(thumb);
    }

    // CNC Dual Suspension Fork Crown & Kashima-gold stanchions
    const upperCrown = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.026, 0.052), alloyMat);
    upperCrown.position.set(0, -0.052, -0.075);
    this.fpSteerPivot.add(upperCrown);

    for (const side of [-1, 1]) {
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 14), stanchionMat);
      stanchion.rotation.x = 0.44;
      stanchion.position.set(side * 0.074, -0.14, -0.13);
      this.fpSteerPivot.add(stanchion);

      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), frameMat);
      dial.position.set(side * 0.074, -0.038, -0.072);
      this.fpSteerPivot.add(dial);
    }

    this.fpForkLowers = new THREE.Group();
    this.fpForkLowers.position.set(0, -0.22, -0.26);
    this.fpSteerPivot.add(this.fpForkLowers);

    for (const side of [-1, 1]) {
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.26, 14), frameMat);
      lower.rotation.x = 0.44;
      lower.position.set(side * 0.074, 0.02, 0.02);
      this.fpForkLowers.add(lower);
    }

    const fender = new THREE.Mesh(
      new THREE.CylinderGeometry(0.365, 0.365, 0.092, 18, 1, true, Math.PI * 0.22, Math.PI * 0.34),
      carbonMat
    );
    fender.rotation.z = Math.PI / 2;
    fender.position.set(0, -0.06, -0.18);
    this.fpForkLowers.add(fender);

    this.fpFrontWheel = new THREE.Group();
    this.fpFrontWheel.position.set(0, -0.06, -0.2);
    const tireMesh = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.048, 14, 36), tireMat);
    tireMesh.rotation.y = Math.PI / 2;
    this.fpFrontWheel.add(tireMesh);

    const lugGeo = new THREE.BoxGeometry(0.026, 0.016, 0.028);
    const lugMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.9 });
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, lugMat);
      lug.position.set((i % 2 === 0 ? -0.018 : 0.018), Math.cos(ang) * 0.37, Math.sin(ang) * 0.37);
      lug.rotation.x = ang;
      this.fpFrontWheel.add(lug);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.278, 0.015, 10, 32), carbonMat);
    rim.rotation.y = Math.PI / 2;
    this.fpFrontWheel.add(rim);

    const spokeGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 0.55, 6);
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Mesh(spokeGeo, chromeMat);
      sp.rotation.x = (i / 12) * Math.PI;
      this.fpFrontWheel.add(sp);
    }
    this.fpForkLowers.add(this.fpFrontWheel);
  }

  _buildThirdPersonBikeAndHeroRider() {
    this.tpGroup = new THREE.Group();
    this.root.add(this.tpGroup);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xa8221d, roughness: 0.24, metalness: 0.58 });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.38, metalness: 0.55 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.18, metalness: 0.95 });
    const tireMat = new THREE.MeshStandardMaterial({
      map: this.tireTex.map,
      bumpMap: this.tireTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.9,
    });

    // Hero Rider rich layered materials!
    const parkaMat = new THREE.MeshStandardMaterial({
      map: this.jacketTex.map,
      bumpMap: this.jacketTex.bumpMap,
      bumpScale: 0.032,
      roughness: 0.68,
      metalness: 0.08,
    });
    const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x222933, roughness: 0.72, metalness: 0.1 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x27313d, roughness: 0.86 });
    const kneePadMat = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.45, metalness: 0.25 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.82 });
    const bootSoleMat = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.95 });
    const gloveMat = new THREE.MeshStandardMaterial({
      map: this.gloveTex.map,
      bumpMap: this.gloveTex.bumpMap,
      bumpScale: 0.015,
      roughness: 0.58,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b593, roughness: 0.68 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.9 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1f2b38, roughness: 0.24, metalness: 0.32 });
    const helmetStripeMat = new THREE.MeshStandardMaterial({ color: 0xe86b2c, roughness: 0.25, metalness: 0.2 });
    const goggleFrameMat = new THREE.MeshStandardMaterial({ color: 0xe88a2e, roughness: 0.32 });
    const goggleLensMat = new THREE.MeshStandardMaterial({ color: 0x4fc7ed, metalness: 0.96, roughness: 0.06 });
    const scarfMat = new THREE.MeshStandardMaterial({ map: this.scarfTex, roughness: 0.94, side: THREE.DoubleSide });
    const packMat = new THREE.MeshStandardMaterial({ color: 0x2c3642, roughness: 0.8 });

    // --- Wheels & Disc Brake Rotors ---
    const makeWheel = () => {
      const wg = new THREE.Group();
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.058, 12, 26), tireMat);
      t.rotation.y = Math.PI / 2;
      t.castShadow = true;
      wg.add(t);
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.017, 8, 22), carbonMat);
      r.rotation.y = Math.PI / 2;
      wg.add(r);
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.008, 16), rotorMat);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = -0.055;
      wg.add(rotor);
      const sGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.6, 5);
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(sGeo, rotorMat);
        sp.rotation.x = (i / 8) * Math.PI;
        wg.add(sp);
      }
      return wg;
    };

    this.tpRearWheel = makeWheel();
    this.tpRearWheel.position.set(0, 0.38, 0.56);
    this.tpGroup.add(this.tpRearWheel);

    // Steering front fork pivot in 3rd-person too!
    this.tpSteerPivot = new THREE.Group();
    this.tpSteerPivot.position.set(0, 0.88, -0.44);
    this.tpGroup.add(this.tpSteerPivot);

    this.tpFrontWheel = makeWheel();
    this.tpFrontWheel.position.set(0, -0.5, -0.14);
    this.tpSteerPivot.add(this.tpFrontWheel);

    const addTube = (parent, p1, p2, rad, mat) => {
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...p1), new THREE.Vector3(...p2)), 1, rad, 10, false), mat);
      m.castShadow = true;
      parent.add(m);
    };

    // Steering fork & handlebars inside tpSteerPivot!
    addTube(this.tpSteerPivot, [-0.075, 0.02, 0.01], [-0.075, -0.5, -0.14], 0.022, carbonMat);
    addTube(this.tpSteerPivot, [0.075, 0.02, 0.01], [0.075, -0.5, -0.14], 0.022, carbonMat);
    addTube(this.tpSteerPivot, [-0.39, 0.14, 0.04], [0.39, 0.14, 0.04], 0.019, carbonMat);
    // Grips
    for (const s of [-1, 1]) {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 10), frameMat);
      g.rotation.z = Math.PI / 2;
      g.position.set(s * 0.35, 0.14, 0.04);
      this.tpSteerPivot.add(g);
    }

    // Main diamond frame & saddle
    addTube(this.tpGroup, [0, 0.88, -0.44], [0, 0.78, 0.25], 0.029, frameMat);
    addTube(this.tpGroup, [0, 0.84, -0.44], [0, 0.39, 0.08], 0.034, frameMat);
    addTube(this.tpGroup, [0, 0.39, 0.08], [0, 0.96, 0.31], 0.026, carbonMat);
    addTube(this.tpGroup, [0, 0.39, 0.08], [-0.07, 0.38, 0.56], 0.017, frameMat);
    addTube(this.tpGroup, [0, 0.39, 0.08], [0.07, 0.38, 0.56], 0.017, frameMat);
    addTube(this.tpGroup, [0, 0.76, 0.24], [-0.07, 0.38, 0.56], 0.015, frameMat);
    addTube(this.tpGroup, [0, 0.76, 0.24], [0.07, 0.38, 0.56], 0.015, frameMat);
    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 10), carbonMat);
    saddle.rotation.x = Math.PI / 2;
    saddle.position.set(0, 0.99, 0.31);
    this.tpGroup.add(saddle);

    // Real Spinning Crankset & Pedals at bottom bracket (0, 0.39, 0.08)
    this.tpCrank = new THREE.Group();
    this.tpCrank.position.set(0, 0.39, 0.08);
    this.tpGroup.add(this.tpCrank);
    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.014, 16), rotorMat);
    chainring.rotation.z = Math.PI / 2;
    chainring.position.x = 0.068;
    this.tpCrank.add(chainring);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.19, 0.03), carbonMat);
      arm.position.set(s * 0.095, s * 0.085, 0);
      this.tpCrank.add(arm);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.095), alloyMatForPedal());
      ped.position.set(s * 0.145, s * 0.17, 0);
      this.tpCrank.add(ped);
    }

    function alloyMatForPedal() {
      return new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.35, metalness: 0.8 });
    }

    // --- HERO ALPINE RIDER (Pelvis -> Spine -> Quilted Parka -> Backpack -> Scarf -> Helmet Head -> 2-Bone IK Legs & Arms!) ---
    this.tpRiderRoot = new THREE.Group();
    this.tpRiderRoot.position.set(0, 1.0, 0.28);
    this.tpGroup.add(this.tpRiderRoot);

    // Padded hips / snow pants waist
    const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.12, 8, 12), pantsMat);
    hips.rotation.z = Math.PI / 2;
    hips.scale.set(1, 1, 0.92);
    hips.castShadow = true;
    this.tpRiderRoot.add(hips);

    // Torso pivot (leans dynamically into turns, crouches on boost, pulls back on brake!)
    this.tpTorso = new THREE.Group();
    this.tpTorso.position.set(0, 0.08, -0.02);
    this.tpRiderRoot.add(this.tpTorso);

    // Quilted puffer parka torso
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.175, 0.3, 10, 16), parkaMat);
    chest.position.set(0, 0.24, -0.14);
    chest.rotation.x = 0.56;
    chest.scale.set(1.16, 1.0, 0.82);
    chest.castShadow = true;
    this.tpTorso.add(chest);

    // Dark shoulder reinforcement yoke
    const yoke = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.18, 8, 14), shoulderMat);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(0, 0.42, -0.22);
    yoke.scale.set(0.85, 1.0, 0.72);
    yoke.castShadow = true;
    this.tpTorso.add(yoke);

    // White front zipper line
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.38, 0.02), new THREE.MeshBasicMaterial({ color: 0xeaf0f6 }));
    zip.position.set(0, 0.25, -0.29);
    zip.rotation.x = 0.56;
    this.tpTorso.add(zip);

    // Fleece high neck collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.1, 14), shoulderMat);
    collar.position.set(0, 0.49, -0.27);
    collar.rotation.x = 0.42;
    this.tpTorso.add(collar);

    // Detailed Alpine Trail Backpack + shoulder straps + reflector strip!
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.36, 0.135), packMat);
    pack.position.set(0, 0.31, 0.03);
    pack.rotation.x = 0.56;
    pack.castShadow = true;
    this.tpTorso.add(pack);
    const packTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.14, 6, 10), shoulderMat);
    packTop.rotation.z = Math.PI / 2;
    packTop.position.set(0, 0.46, -0.05);
    this.tpTorso.add(packTop);
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.015), new THREE.MeshBasicMaterial({ color: 0xffc857 }));
    refl.position.set(0, 0.22, 0.14);
    refl.rotation.x = 0.56;
    this.tpTorso.add(refl);

    // Fluttering Dual-Tail Striped Winter Scarf!
    this.tpScarfTailA = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.52, 1, 6), scarfMat);
    this.tpScarfTailA.position.set(-0.06, 0.47, 0.16);
    this.tpScarfTailA.rotation.x = 1.15;
    this.tpTorso.add(this.tpScarfTailA);
    this.tpScarfTailB = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.42, 1, 5), scarfMat);
    this.tpScarfTailB.position.set(0.07, 0.45, 0.14);
    this.tpScarfTailB.rotation.x = 1.1;
    this.tpTorso.add(this.tpScarfTailB);

    // Sculpted Head Pivot (turns subtly into turns!)
    this.tpHead = new THREE.Group();
    this.tpHead.position.set(0, 0.56, -0.32);
    this.tpTorso.add(this.tpHead);

    // Warm face + jaw + knit gaiter
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), skinMat);
    face.scale.set(0.95, 1.04, 1.0);
    this.tpHead.add(face);
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.122, 0.095, 14), scarfMat);
    gaiter.position.set(0, -0.055, 0.005);
    this.tpHead.add(gaiter);
    // Hair tuft peeking at back edge of helmet
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
    hair.position.set(0, 0.01, 0.055);
    hair.scale.set(0.95, 0.72, 0.85);
    this.tpHead.add(hair);

    // Vented Matte Enduro MTB Helmet + racing stripe + visor
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.146, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), helmetMat);
    helmet.position.set(0, 0.025, 0.01);
    helmet.scale.set(0.98, 1.02, 1.15);
    helmet.castShadow = true;
    this.tpHead.add(helmet);
    const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.28), helmetStripeMat);
    hStripe.position.set(0, 0.11, 0.01);
    this.tpHead.add(hStripe);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.024, 0.15), helmetStripeMat);
    visor.position.set(0, 0.088, -0.14);
    visor.rotation.x = 0.24;
    this.tpHead.add(visor);

    // Glossy Sky-Reflecting Ski Goggles + amber frame + strap
    const gStrap = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 8, 22), goggleFrameMat);
    gStrap.rotation.x = Math.PI / 2;
    gStrap.position.set(0, 0.02, 0.01);
    this.tpHead.add(gStrap);
    const gLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.125, 0.078, 16, 1, true, -0.88, 1.76),
      goggleLensMat
    );
    gLens.position.set(0, 0.025, -0.022);
    gLens.rotation.y = Math.PI;
    this.tpHead.add(gLens);

    // Articulated 2-Segment Arms + Cuffed Gloves gripping steering handlebars!
    this.tpArms = [];
    for (const side of [-1, 1]) {
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.24, 8, 10), parkaMat);
      upper.castShadow = true;
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 8, 10), shoulderMat);
      fore.castShadow = true;
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), gloveMat);
      this.tpGroup.add(upper, fore, glove);
      this.tpArms.push({ side, upper, fore, glove });
    }

    // Articulated 2-Segment IK Legs + Knee Pads + Winter Trail Boots!
    this.tpLegs = [];
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.3, 8, 12), pantsMat);
      thigh.castShadow = true;
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), kneePadMat);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.3, 8, 12), pantsMat);
      shin.castShadow = true;
      const boot = new THREE.Group();
      const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.095, 0.21), bootMat);
      bBody.position.set(0, 0.04, -0.04);
      const bSole = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.028, 0.22), bootSoleMat);
      bSole.position.set(0, -0.005, -0.04);
      boot.add(bBody, bSole);
      this.tpGroup.add(thigh, knee, shin, boot);
      this.tpLegs.push({ side, thigh, knee, shin, boot });
    }
  }

  _placeLimb(mesh, pStart, pEnd) {
    const mid = pStart.clone().add(pEnd).multiplyScalar(0.5);
    const dir = pEnd.clone().sub(pStart);
    const len = dir.length();
    mesh.position.copy(mid);
    if (len > 0.001) {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
  }

  attachFirstPersonToCamera(camera) {
    camera.add(this.fpGroup);
  }

  update(physics, track, cameraMode, time) {
    const groundY = track.getGroundHeight(physics.s, physics.lat);
    const pos = track.toWorld(physics.s, physics.lat, 0);
    const pt = track.sampleAt(physics.s);
    pos.y = groundY + (physics.height - groundY);

    const baseYaw = Math.atan2(-pt.tx, -pt.tz);
    this.root.position.copy(pos);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = baseYaw - physics.yawSlip * 0.85;
    this.root.rotation.x = physics.pitchAngle - physics.joltPitch * 0.6;
    this.root.rotation.z = -physics.leanAngle;

    const isFirst = cameraMode === 'first';
    this.fpGroup.visible = isFirst;
    this.tpGroup.visible = !isFirst;

    if (isFirst) {
      const spdAbs = Math.abs(physics.vForward);
      const vibFreq = 18 + spdAbs * 1.1;
      const vibAmp = physics.grounded
        ? (spdAbs > 0.5 ? 0.0012 : 0.0) + physics.shake * 0.018 + (physics.surface.type === 'gravel' && spdAbs > 2 ? 0.0026 : 0)
        : 0.0005;

      const strokeSway = physics.pedalKick * physics.pedalSide * 0.055;
      const strokeDip = Math.sin(physics.pedalKick * Math.PI) * 0.026;
      const crashWobble = physics.crashTimer > 0 ? Math.sin(time * 28) * 0.06 * physics.crashTimer : 0;

      this.fpGroup.position.set(
        Math.sin(time * vibFreq * 0.7) * vibAmp + strokeSway * 0.65,
        0.048 - strokeDip - physics.forkComp * 0.22 + Math.cos(time * vibFreq) * vibAmp,
        -0.11 + (physics.boosting ? 0.03 : 0) + physics.pedalKick * 0.024 - physics.brakeStrength * 0.045
      );
      this.fpGroup.rotation.set(
        physics.joltPitch * 0.5 - physics.brakeStrength * 0.075 + physics.pedalKick * 0.035 + 0.03,
        -physics.yawSlip * 0.22,
        -physics.leanAngle * 0.3 + strokeSway * 1.6 + crashWobble
      );

      this.fpSteerPivot.rotation.y = physics.steerAngle;
      this.fpForkLowers.position.y = -0.22 + physics.forkComp * 0.62;
      this.fpForkLowers.position.z = -0.26 + physics.forkComp * 0.26;
      this.fpFrontWheel.rotation.x = -physics.wheelAngle;

      const squeeze = physics.brakeStrength * 0.52;
      this.fpLeftLever.rotation.y = -squeeze;
      this.fpRightLever.rotation.y = squeeze * (physics.drifting ? 1.2 : 1.0);
      // Shift index fingers subtly toward levers when braking!
      for (const bf of this.fpBrakeFingers) {
        bf.mesh.rotation.x = physics.brakeStrength * 0.25;
      }
    } else {
      // Animate spinning wheels, crankset, steering fork & expressive Hero Rider!
      this.tpFrontWheel.rotation.x = -physics.wheelAngle;
      this.tpRearWheel.rotation.x = -physics.wheelAngle;
      this.tpSteerPivot.rotation.y = physics.steerAngle * 0.75;
      this.tpCrank.rotation.x = -physics.pedalPhase;

      // Dynamic rider body weight shift:
      // Stand slightly up while pumping pedals, tuck low boosting, lean back braking!
      const standLift = physics.pedalPulse * 0.09 + (physics.grounded ? 0 : 0.08);
      const backShift = physics.brakeStrength * 0.14 - (physics.boosting ? 0.08 : 0);
      this.tpRiderRoot.position.set(
        physics.steerInput * 0.05,
        1.0 + standLift,
        0.28 + backShift
      );
      this.tpTorso.rotation.set(
        physics.boosting ? 0.22 : physics.brakeStrength * -0.24 + physics.pedalKick * 0.06,
        0,
        -physics.leanAngle * 0.34 + physics.pedalKick * physics.pedalSide * 0.08
      );
      // Head turns toward corner you are carving!
      this.tpHead.rotation.y = -physics.steerInput * 0.28;

      // Fluttering scarf tails react dynamically to speed & wind!
      const flutter = Math.min(1.4, 0.35 + Math.abs(physics.vForward) * 0.05);
      this.tpScarfTailA.rotation.x = 1.05 + Math.sin(time * (9 + flutter * 8)) * 0.18 * flutter;
      this.tpScarfTailA.rotation.z = Math.cos(time * 7) * 0.2 + physics.steerInput * 0.35;
      this.tpScarfTailB.rotation.x = 1.0 + Math.cos(time * (11 + flutter * 7)) * 0.2 * flutter;
      this.tpScarfTailB.rotation.z = Math.sin(time * 8) * 0.22 + physics.steerInput * 0.3;

      // 2-Segment IK Arms connecting shoulders straight onto the steering handlebar grips!
      this.tpGroup.updateMatrixWorld(true);
      for (const a of this.tpArms) {
        const shoulderLocal = new THREE.Vector3(a.side * 0.22, 0.42, -0.22).applyMatrix4(this.tpTorso.matrix);
        shoulderLocal.add(this.tpRiderRoot.position);
        const gripLocal = new THREE.Vector3(a.side * 0.34, 0.14, 0.04).applyMatrix4(this.tpSteerPivot.matrix);
        const elbow = shoulderLocal.clone().lerp(gripLocal, 0.52);
        elbow.x += a.side * 0.07;
        elbow.y -= 0.06;
        this._placeLimb(a.upper, shoulderLocal, elbow);
        this._placeLimb(a.fore, elbow, gripLocal);
        a.glove.position.copy(gripLocal);
      }

      // 2-Segment IK Legs connecting hips straight onto the spinning pedals!
      for (const lg of this.tpLegs) {
        const hip = new THREE.Vector3(lg.side * 0.12, this.tpRiderRoot.position.y - 0.04, this.tpRiderRoot.position.z);
        const phase = physics.pedalPhase + (lg.side > 0 ? 0 : Math.PI);
        const foot = new THREE.Vector3(
          lg.side * 0.15,
          0.39 + Math.sin(phase) * 0.17,
          0.08 + Math.cos(phase) * 0.17
        );
        // Simple geometric forward-knee bend
        const knee = hip.clone().lerp(foot, 0.48);
        knee.z -= 0.16;
        knee.y += 0.06;
        knee.x += lg.side * 0.025;
        this._placeLimb(lg.thigh, hip, knee);
        lg.knee.position.copy(knee);
        this._placeLimb(lg.shin, knee, foot);
        lg.boot.position.copy(foot);
      }
    }

    return { pos, baseYaw, pt };
  }
}
