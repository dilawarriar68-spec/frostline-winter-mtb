// Temple Run-style Wide-Trail Steering + Visceral Tap-to-Pedal Crank Physics + Hard Brake + 5-Stage Challenge Logic!
// - Tilt LEFT/RIGHT glides immediately and accurately across the wide trail (zero sluggish lag!)
// - Handlebars & front wheel VISIBLY rotate ±28° 1:1 with steering direction!
// - Every TAP of PEDAL delivers an unmistakable speed surge, crank kick, camera lunge & gear climb from 0 km/h!
// - Hold BRAKE delivers crisp heavy deceleration to 0 km/h, rear-wheel drift skid, reverse balance, and air pitch control!

import * as THREE from 'three';

// --- Tunable pedal numbers ---
const PEDAL_COOLDOWN_S = 0.09; // minimum time between strokes
const WEAK_STROKE_POWER = 0.4; // power multiplier when the same pad is tapped twice in a row

const GEAR_RATIOS = [0.46, 0.62, 0.78, 0.94, 1.08, 1.24];

export class BikePhysics {
  constructor() {
    this.reset();
  }

  reset(initialWarmth = 100, lives = 3) {
    this.s = 8;
    this.lat = 0;
    this.vForward = 0;
    this.vLat = 0;
    this.height = 0;
    this.vy = 0;
    this.grounded = true;
    this.airTime = 0;

    // Direct responsive steering + visible handlebar rotation
    this.steerInput = 0;
    this.steerAngle = 0; // HANDLEBAR visual angle (rad): negative = right, positive = left in Three.js Y-up
    this.leanAngle = 0;
    this.yawSlip = 0;
    this.pitchAngle = 0;
    this.airPitch = 0;

    // Suspension
    this.forkComp = 0;
    this.forkVel = 0;
    this.rearComp = 0;
    this.rearVel = 0;

    // Visceral tap-to-pedal crank state
    this.wheelAngle = 0;
    this.pedalPhase = 0;
    this.pedalPulse = 0;
    this.pedalKick = 0; // Instant visual lunge impulse for camera + bars!
    this.pedalSide = 1;
    this.tapTimes = [];
    this.cadenceRPM = 0;
    this.gear = 1;
    this.stamina = 100;
    this.exhausted = false;
    this.strokeCooldown = 0;
    this.pedaling = false;

    // Brake / crash / stage challenge metrics
    this.braking = false;
    this.drifting = false;
    this.brakeStrength = 0;
    this.skidIntensity = 0;
    this.crashTimer = 0;
    this.invulnTimer = 0;

    this.lives = lives;
    this.maxLives = lives;
    this.gatesCollected = 0;
    this.totalAirtime = 0;
    this.hazardsDodged = 0;

    this.boost = 0;
    this.boosting = false;
    this.warmth = initialWarmth;

    this.shake = 0;
    this.joltPitch = 0;
    this.surface = { type: 'snow', grip: 0.92, drag: 1.0, label: 'Packed Snow' };
    this.finished = false;
    this.failed = false;
    this.failReason = '';

    this._prevGroundH = 0;
    this._wasOnRamp = false;
    this._pendingEvents = [];
  }

  // Called on every distinct TAP of a pedal pad (side = -1 left, +1 right) or W / Up (no side = auto-alternate).
  // Returns false if ignored, otherwise { weak } where weak = the same side was tapped twice in a row.
  triggerPedalStroke(stats, side = 0) {
    if (this.finished || this.failed || this.crashTimer > 0.25) return false;
    if (this.strokeCooldown > 0) return false;

    const now = performance.now() / 1000;
    this.strokeCooldown = PEDAL_COOLDOWN_S; // Ultra-responsive crank rhythm!
    // pedalSide holds the side that was tapped LAST. Alternating = full power, repeating a side = weak stroke.
    const weak = side !== 0 && side === this.pedalSide;
    this.pedalSide = side !== 0 ? side : -this.pedalSide;
    this.pedalPulse = 1.0;
    this.pedalKick = 1.0;

    if (!weak) this.tapTimes.push(now); // only correct L-R alternation builds cadence
    while (this.tapTimes.length > 0 && now - this.tapTimes[0] > 2.2) {
      this.tapTimes.shift();
    }

    const warmthFactor = this.warmth < 25 ? THREE.MathUtils.lerp(0.8, 1.0, this.warmth / 25) : 1.0;
    const staminaFactor = this.exhausted ? 0.62 : THREE.MathUtils.lerp(0.82, 1.08, this.stamina / 100);
    const gearRatio = GEAR_RATIOS[this.gear - 1];

    // BIG, unmistakable acceleration burst so every single tap feels ALIVE!
    const punch = (3.4 + stats.pedalAccel * 0.25) * warmthFactor * staminaFactor;
    const headroom = Math.max(0.28, 1.0 - (this.vForward / (stats.maxSpeed * 1.1)) * 0.68);
    const dv = punch * (0.78 + gearRatio * 0.45) * headroom * (weak ? WEAK_STROKE_POWER : 1);

    if (this.grounded) {
      this.vForward = Math.min(stats.maxSpeed + 5, this.vForward + dv);
      this.rearVel += 2.6;
      this.joltPitch = -0.042; // Crisp front-end lunge lift on each pedal stroke!
      this.boost = Math.min(stats.boostCapacity, this.boost + 3.0 * stats.boostFillMult * (weak ? WEAK_STROKE_POWER : 1));
    }

    this.stamina = Math.max(0, this.stamina - (this.vForward > 18 ? 3.8 : 2.2));
    if (this.stamina <= 3) this.exhausted = true;

    this._pendingEvents.push({
      type: 'pedalStroke',
      side: this.pedalSide,
      gear: this.gear,
      cadence: this.cadenceRPM,
      speed: this.vForward,
      weak,
    });
    return { weak };
  }

  _takeDamage(reason, speedLossFactor = 0.52) {
    if (this.invulnTimer > 0 || this.failed || this.finished) return;
    this.lives = Math.max(0, this.lives - 1);
    this.invulnTimer = 1.25;
    this.crashTimer = 0.55;
    this.vForward *= speedLossFactor;
    this.shake = Math.max(this.shake, 0.72);
    this.joltPitch = Math.max(this.joltPitch, 0.16);
    this._pendingEvents.push({ type: 'damage', reason, livesLeft: this.lives });
    if (this.lives <= 0) {
      this.failed = true;
      this.failReason = reason;
      this._pendingEvents.push({ type: 'stageFail', reason });
    }
  }

  consumeEvents() {
    if (!this._pendingEvents.length) return [];
    const evs = this._pendingEvents;
    this._pendingEvents = [];
    return evs;
  }

  update(dt, input, track, weatherState, stats, stage) {
    if (this.finished || this.failed) {
      this.vForward = Math.max(0, this.vForward - dt * 14);
      this.s += this.vForward * dt;
      this.wheelAngle += (this.vForward / 0.36) * dt;
      this.steerAngle *= 1 - dt * 5;
      this.leanAngle *= 1 - dt * 5;
      this.yawSlip *= 1 - dt * 6;
      this.skidIntensity = 0;
      this.braking = false;
      this.drifting = false;
      return;
    }

    const nowSec = performance.now() / 1000;
    if (this.strokeCooldown > 0) this.strokeCooldown = Math.max(0, this.strokeCooldown - dt);
    if (this.crashTimer > 0) this.crashTimer = Math.max(0, this.crashTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    while (this.tapTimes.length > 0 && nowSec - this.tapTimes[0] > 2.0) {
      this.tapTimes.shift();
    }
    const targetRPM = this.tapTimes.length >= 2 ? Math.min(138, (this.tapTimes.length / 2.0) * 30) : (this.pedalPulse > 0.2 ? 32 : 0);
    this.cadenceRPM += (targetRPM - this.cadenceRPM) * Math.min(1, dt * 8);
    this.pedalPulse = Math.max(0, this.pedalPulse - dt * 2.9);
    this.pedalKick = Math.max(0, this.pedalKick - dt * 5.2);
    this.pedaling = this.pedalPulse > 0.14;

    const recRate = (this.pedalPulse < 0.1 ? 18 : 5) * stats.staminaRecMult;
    this.stamina = Math.min(100, this.stamina + dt * recRate);
    if (this.exhausted && this.stamina >= 30) this.exhausted = false;

    const prevGear = this.gear;
    const desiredGear = THREE.MathUtils.clamp(Math.floor((Math.max(0, this.vForward) * 3.6) / 14) + 1, 1, 6);
    if (desiredGear !== this.gear && Math.abs(this.vForward) > 1.5) {
      this.gear = desiredGear;
      this._pendingEvents.push({ type: 'gearShift', gear: this.gear, up: this.gear > prevGear });
    }

    const sample = track.sampleAt(this.s);
    const groundSurface = track.getSurfaceAt(this.s, this.lat, weatherState.iceBoost);
    this.surface = groundSurface;

    // --- 1. EXACT 1:1 COMFORT-ZONE PHONE-TO-HANDLEBAR STEERING ---
    // When phone motion provides handlebarRad directly, handlebar matches phone angle 1:1 (±34° comfort lock)!
    // Desktop keyboard fallback uses the exact same ±34° curve.
    const maxBarRad = THREE.MathUtils.degToRad(34);
    const keySteer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const rawSteer = keySteer !== 0
      ? THREE.MathUtils.clamp(keySteer, -1, 1)
      : THREE.MathUtils.clamp(input.steerAnalog || 0, -1, 1);

    // Fast adaptive tracking: super smooth when holding straight, ultra-crisp (~30ms) on quick dodges!
    const steerDelta = Math.abs(rawSteer - this.steerInput);
    const trackRate = THREE.MathUtils.lerp(18, 34, Math.min(1, steerDelta / 0.35));
    this.steerInput += (rawSteer - this.steerInput) * (1 - Math.exp(-trackRate * dt));

    // Exact 1:1 handlebar angle: tilt RIGHT (+angle) => negative Y rot (turns RIGHT in camera view!)
    const targetBarRad = (keySteer === 0 && typeof input.handlebarRad === 'number')
      ? THREE.MathUtils.clamp(input.handlebarRad, -maxBarRad, maxBarRad)
      : -this.steerInput * maxBarRad;
    this.steerAngle += (targetBarRad - this.steerAngle) * (1 - Math.exp(-26 * dt));

    // Natural bike lean follows steering smoothly (gentle for tiny tilt, athletic bank for sharp turns)
    const targetLean = this.steerInput * THREE.MathUtils.degToRad(24);
    this.leanAngle += (targetLean - this.leanAngle) * (1 - Math.exp(-16 * dt));

    this.braking = Boolean(input.brake);
    this.drifting = Boolean(input.brake && Math.abs(this.steerInput) > 0.25 && this.vForward > 6.5);

    if (input.boost && this.boost > 8 && !this.braking && this.crashTimer <= 0) {
      this.boosting = true;
      this.boost = Math.max(0, this.boost - dt * 36);
    } else {
      this.boosting = false;
    }

    // Warmth drain (harsher in Stage 5 Whiteout Summit!)
    const chillMult = stage.challengeType === 'storm' ? 1.55 : 0.65;
    const chillSpeed = (0.5 + Math.abs(this.vForward) * 0.024) * weatherState.chillRate * stats.chillRateMult * chillMult;
    this.warmth = Math.max(0, this.warmth - dt * chillSpeed);
    if (stage.challengeType === 'storm' && this.warmth <= 0) {
      this.failed = true;
      this.failReason = 'Frozen in the blizzard — warm up at the Lodge!';
      this._pendingEvents.push({ type: 'stageFail', reason: this.failReason });
      return;
    }

    // --- 2. LONGITUDINAL FORCES (Standstill start, crisp heavy BRAKE, real uphill resistance!) ---
    const slopeAccel = Math.sin(Math.atan(-sample.slope)) * 9.81 * 0.9;
    let driveAccel = 0;

    if (this.grounded) {
      if (this.boosting) driveAccel += stats.boostPower * 1.25;

      const rollingBase = 0.72 * groundSurface.drag;
      if (Math.abs(this.vForward) > 0.08) {
        driveAccel -= Math.sign(this.vForward) * rollingBase * (0.45 + Math.abs(this.vForward) * 0.048);
      }

      const targetBrake = input.brake ? 1.0 : 0;
      this.brakeStrength += (targetBrake - this.brakeStrength) * Math.min(1, dt * 16);
      const surfaceGrip = Math.min(1.4, groundSurface.grip * weatherState.gripFactor * stats.gripMult);

      if (this.brakeStrength > 0.02) {
        if (this.vForward > 0.35) {
          // Strong, unmistakable braking bite!
          const decel = 23.5 * stats.brakeMult * this.brakeStrength * Math.max(0.45, Math.min(1.35, surfaceGrip));
          driveAccel -= decel;
        } else {
          // Crisp slow reverse balance when stopped!
          driveAccel -= 5.8 * this.brakeStrength;
        }
      }
    } else {
      this.brakeStrength *= 1 - dt * 5;
      if (input.brake) this.airPitch += dt * 2.1;
      if (this.pedalPulse > 0.4) this.airPitch -= dt * 1.8;
      this.airPitch = THREE.MathUtils.clamp(this.airPitch, -0.5, 0.58);
    }

    const aeroDrag = 0.0108 * weatherState.dragFactor * this.vForward * Math.abs(this.vForward);
    this.vForward += (slopeAccel + driveAccel - aeroDrag) * dt;

    if (this.grounded && !input.brake && this.pedalPulse < 0.08 && Math.abs(this.vForward) < 0.3 && Math.abs(slopeAccel) < 0.85) {
      this.vForward *= 0.8;
    }

    const capSpeed = stats.maxSpeed + (this.boosting ? 10 : 0);
    this.vForward = THREE.MathUtils.clamp(this.vForward, -4.0, capSpeed);

    if (this.pedalPulse > 0.02) {
      this.pedalPhase += this.pedalPulse * 10.5 * dt;
    }

    // --- 3. DIRECT TEMPLE RUN-LIKE WIDE-TRAIL CARVING ---
    const speedAbs = Math.abs(this.vForward);
    const effectiveGrip = THREE.MathUtils.clamp(
      groundSurface.grip * weatherState.gripFactor * stats.gripMult,
      0.28,
      1.35
    );

    if (this.grounded) {
      // Proportional lateral carving matched to wrist comfort zone:
      // Tiny tilt (5°) => ~1.5 m/s gentle drift; Medium (18°) => ~5.8 m/s gate carve; Full (34°) => ~12.4 m/s dodge!
      const moveAuthority = Math.min(1.0, 0.46 + speedAbs / 11);
      const maxLatSpeed = 12.6 * moveAuthority;
      const windPush = stage.challengeType === 'storm' ? weatherState.windX * 0.42 : weatherState.windX * 0.14;
      const targetVLat = this.steerInput * maxLatSpeed + windPush;

      // Crisp tracking on snow/gravel/asphalt; realistic icy slip on Black Ice!
      const latResp = groundSurface.type === 'ice' ? 4.8 * effectiveGrip : 13.5;
      this.vLat += (targetVLat - this.vLat) * (1 - Math.exp(-latResp * dt));

      const slipTarget = groundSurface.type === 'ice'
        ? this.steerInput * Math.min(0.42, (1 - effectiveGrip * 0.5) * 0.65)
        : this.drifting
          ? this.steerInput * 0.34
          : 0;
      this.yawSlip += (slipTarget - this.yawSlip) * Math.min(1, dt * 8.5);

      const brakeSkid = this.brakeStrength * (speedAbs > 2.5 ? 1.0 : 0);
      const iceSkid = groundSurface.type === 'ice' && Math.abs(this.steerInput) > 0.18 ? 0.8 : 0;
      this.skidIntensity += (THREE.MathUtils.clamp(Math.max(brakeSkid, iceSkid), 0, 1) - this.skidIntensity) * Math.min(1, dt * 12);

      if (this.skidIntensity > 0.5 && Math.abs(this.yawSlip) > 0.14 && speedAbs > 8) {
        this._pendingEvents.push({ type: 'driftTick', intensity: this.skidIntensity, dt });
      }
    } else {
      this.vLat += this.steerInput * 6.5 * dt;
      this.skidIntensity *= 1 - dt * 10;
      this.yawSlip *= 1 - dt * 5;
    }

    this.s = Math.max(2, this.s + this.vForward * dt);
    this.lat += this.vLat * dt;

    // Pure frictionless invisible wall at left/right trail edges:
    // ZERO speed drain, ZERO gum sticking, ZERO bounce jitter — slides smoothly straight along the corner!
    const maxLat = stage.trackWidth * 0.5 - 0.35;
    if (this.lat > maxLat) {
      this.lat = maxLat;
      if (this.vLat > 0) this.vLat = 0;
    } else if (this.lat < -maxLat) {
      this.lat = -maxLat;
      if (this.vLat < 0) this.vLat = 0;
    }

    // --- 4. VERTICAL PHYSICS, RAMPS, BROKEN GAP BRIDGES & AIRTIME ---
    const groundH = track.getGroundHeight(this.s, this.lat);
    const rampH = track.getRampHeightAt(this.s, this.lat);
    const onRamp = rampH > 0.04;
    const overGap = track.isOverGap(this.s);

    if (this.grounded) {
      if (input.jump && speedAbs > 3.5 && this.crashTimer <= 0) {
        this.grounded = false;
        this.vy = 5.8 + Math.min(2.0, speedAbs * 0.05);
        this.forkComp = 0.08;
        this.airTime = 0;
        this.airPitch = 0.08;
        this._pendingEvents.push({ type: 'hop' });
      } else if (this._wasOnRamp && !onRamp && this.vForward > 3.5) {
        this.grounded = false;
        const launchAngle = Math.max(0.28, Math.min(0.5, rampH * 0.28 + 0.18));
        this.vy = Math.max(6.2, Math.sin(launchAngle) * this.vForward * 0.72 + 2.8);
        this.airTime = 0;
        this.airPitch = 0.14;
        this._pendingEvents.push({ type: 'rampLaunch', speed: this.vForward });
      } else if (overGap) {
        this.grounded = false;
        this.vy = -1.2;
        this.airTime = 0;
      } else {
        this.height = groundH;
        const gd = groundH - this._prevGroundH;
        if (Math.abs(gd) > 0.015) {
          this.forkVel += THREE.MathUtils.clamp(gd * 14, -1.8, 2.4) * stats.joltResist;
        }
      }
    } else {
      this.airTime += dt;
      this.vy -= 17.0 * dt;
      this.height += this.vy * dt;

      if (overGap && this.height < groundH - 1.6) {
        // Dropped into broken bridge gap -> reset onto far deck & lose 1 shield!
        this.s += 10;
        this.height = track.getGroundHeight(this.s, this.lat);
        this.grounded = true;
        this.vy = 0;
        this._takeDamage('Fell short of the bridge gap!', 0.45);
      } else if (!overGap && this.height <= groundH) {
        const impactSpeed = Math.abs(this.vy);
        this.height = groundH;
        this.grounded = true;
        this.vy = 0;

        const badPitch = Math.abs(this.airPitch - Math.atan(sample.slope)) > 0.36;
        if (badPitch && impactSpeed > 6.0) {
          this._takeDamage('Rough nose-first landing!', 0.58);
        } else if (this.airTime > 0.35) {
          this.totalAirtime += this.airTime;
        }

        const compImp = THREE.MathUtils.clamp(impactSpeed * 0.18, 0.05, 0.24) * stats.joltResist;
        this.forkVel += compImp * 15;
        this.rearVel += compImp * 12;
        this.shake = Math.max(this.shake, THREE.MathUtils.clamp(impactSpeed * 0.05 * stats.joltResist, 0.14, 0.68));
        this.joltPitch = Math.max(this.joltPitch, 0.11 * stats.joltResist);
        this._pendingEvents.push({ type: 'landing', impact: impactSpeed, airTime: this.airTime, sloppy: badPitch });
        this.airTime = 0;
        this.airPitch = 0;
      }
    }
    this._wasOnRamp = onRamp;
    this._prevGroundH = groundH;

    // --- 5. GOLDEN GATES, WARMTH BRAZIERS, ROLLING BOULDERS & STONES ---
    for (const gate of track.gates) {
      if (!gate.passed && Math.abs(this.s - gate.s) < 2.2) {
        if (Math.abs(this.lat - gate.lat) < gate.halfW) {
          gate.passed = true;
          this.gatesCollected++;
          gate.mesh.visible = false;
          this._pendingEvents.push({ type: 'gate' });
        }
      }
    }

    for (const bz of track.braziers) {
      if (!bz.used && Math.abs(this.s - bz.s) < 3.4 && Math.abs(this.lat - bz.lat) < 3.2) {
        bz.used = true;
        this.warmth = Math.min(100, this.warmth + 30);
        this._pendingEvents.push({ type: 'brazier' });
      }
    }

    // Dynamic rolling boulders (Stages 3 & 5!)
    if (this.grounded) {
      for (const rb of track.rollingBoulders) {
        const ds = rb.s - this.s;
        if (Math.abs(ds) < 1.35 && Math.abs(rb.lat - this.lat) < rb.radius + 0.32) {
          this._takeDamage('Hit by a rolling canyon boulder!', 0.42);
        } else if (!rb.dodged && ds < -1.0 && ds > -3.0 && Math.abs(rb.lat - this.lat) < 3.4) {
          rb.dodged = true;
          this.hazardsDodged++;
          this._pendingEvents.push({ type: 'nearMiss', size: 'boulder' });
        }
      }

      for (const st of track.stones) {
        if (st.hitCooldown > 0) st.hitCooldown -= dt;
        const ds = st.s - this.s;
        if (ds < -2.2 || ds > 2.2) continue;
        const dLat = Math.abs(st.lat - this.lat);

        if (dLat < st.radius && Math.abs(ds) < st.radius * 1.1 && st.hitCooldown <= 0) {
          st.hitCooldown = 0.65;
          const sr = Math.min(1.5, Math.max(0.4, speedAbs / 16));
          if (st.size === 'pebble') {
            this.forkVel += 1.7 * sr * stats.joltResist;
            this.shake = Math.max(this.shake, 0.1 * sr * stats.joltResist);
            this._pendingEvents.push({ type: 'stone', size: 'pebble', speed: speedAbs });
          } else if (st.size === 'rock') {
            this.forkVel += 3.5 * sr * stats.joltResist;
            this.vLat += Math.sign(this.lat - st.lat || 1) * 2.1 * stats.joltResist;
            this.vForward *= 1 - 0.12 * stats.joltResist;
            this.shake = Math.max(this.shake, 0.34 * sr * stats.joltResist);
            this.joltPitch = Math.max(this.joltPitch, 0.08 * stats.joltResist);
            this._pendingEvents.push({ type: 'stone', size: 'rock', speed: speedAbs });
          } else {
            this._pendingEvents.push({ type: 'stone', size: 'boulder', speed: speedAbs });
            this._takeDamage('Crashed into a trail boulder!', 0.45);
          }
        } else if (!st.nearMissAwarded && (st.size === 'rock' || st.size === 'boulder') && ds < 0 && ds > -1.5 && dLat >= st.radius && dLat < st.radius + 1.1 && speedAbs > 9) {
          st.nearMissAwarded = true;
          this.hazardsDodged++;
          this._pendingEvents.push({ type: 'nearMiss', size: st.size });
        }
      }
    }

    // Check finish!
    if (this.s >= stage.length - 12 && !this.finished) {
      this.finished = true;
      this._pendingEvents.push({ type: 'finish' });
    }

    // Suspension & pitch
    const brakeDive = this.brakeStrength * 0.11;
    this.forkVel += ((brakeDive - this.forkComp) * 155 - this.forkVel * 18) * dt;
    this.forkComp = THREE.MathUtils.clamp(this.forkComp + this.forkVel * dt, -0.02, 0.21);

    const squat = this.boosting ? 0.065 : this.pedalKick * 0.048;
    this.rearVel += ((squat - this.rearComp) * 130 - this.rearVel * 16) * dt;
    this.rearComp = THREE.MathUtils.clamp(this.rearComp + this.rearVel * dt, -0.02, 0.18);

    const targetPitch = this.grounded
      ? Math.atan(sample.slope) - this.brakeStrength * 0.075 + this.pedalKick * 0.032 + (this.boosting ? 0.055 : 0) - this.forkComp * 0.35
      : this.airPitch;
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, dt * 10);
    this.joltPitch *= Math.max(0, 1 - dt * 10);

    this.wheelAngle += (this.vForward / 0.36) * dt;
    this.shake = Math.max(0, this.shake - dt * 1.9);
  }
}
