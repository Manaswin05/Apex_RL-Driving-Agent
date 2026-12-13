import { TRACK_CONFIGS } from './trackGeometry.js';

export const DEFAULT_PHYSICS_CONFIG = TRACK_CONFIGS.japan.physicsConfig;

export function createInitialVehicleState(id, slot, x, y, z, yaw, track, carModelId = 'race_car_01') {
  const proj = track.projectXZ(x, z, undefined, true, y);
  return {
    id,
    slot,
    carModelId,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    pitchRate: 0,
    rollRate: 0,
    steerAngle: 0,
    wheelSpin: 0,
    grounded: true,
    airborneTime: 0,
    airbornePeakY: y,
    onTakeoffRamp: false,
    onLandingRamp: false,
    launchedJump: false,
    landedJump: false,
    forwardSpeed: 0,
    lateralSpeed: 0,
    slipIntensity: 0,
    suspensionCompression: 0,
    throttleInput: 0,
    brakeInput: 0,
    lastImpactImpulse: 0,
    damage: 0,
    crashed: false,
    offTrack: false,
    trackS: proj.s ?? proj.sample.s,
    totalProgress: 0,
    lapProgress: 0,
    lapCount: 0,
    finished: false,
    finishTime: null,
    rank: slot,
    stallTimer: 0,
    maxSpeedReached: 0,
  };
}

export function stepVehiclePhysics(car, input, track, dt, cfg = track.physicsConfig || DEFAULT_PHYSICS_CONFIG) {
  const maxStepUp = cfg.maxStepUp ?? 0.35;
  const carRadius = cfg.carRadius ?? 0.25;
  const wheelRadius = cfg.wheelRadius ?? 0.08;
  const offTrackMargin = cfg.offTrackMargin ?? 0.25;
  const crashImpactSpeed = cfg.crashImpactSpeed ?? 0.58;
  const damageThreshold = cfg.damageThreshold ?? 0.75;

  if (car.crashed || car.finished) {
    car.vx *= Math.max(0, 1 - 4.5 * dt);
    car.vz *= Math.max(0, 1 - 4.5 * dt);
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    const hit = track.sampleGround(car.x, car.y + 0.1, car.z, maxStepUp);
    if (hit.hit && car.y > hit.y) {
      car.vy -= cfg.gravity * dt;
      car.y += car.vy * dt;
      if (car.y <= hit.y) {
        car.y = hit.y;
        car.vy = 0;
      }
    }
    car.forwardSpeed = Math.hypot(car.vx, car.vz);
    return;
  }

  car.lastImpactImpulse = 0;

  const targetSteer = clamp(input.steer, -1, 1) * cfg.maxSteerAngle;
  car.steerAngle += (targetSteer - car.steerAngle) * Math.min(1, 16.0 * dt);

  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  car.throttleInput = throttle;
  car.brakeInput = brake;

  const fx = -Math.sin(car.yaw);
  const fz = -Math.cos(car.yaw);
  const rx = Math.cos(car.yaw);
  const rz = -Math.sin(car.yaw);

  const vFwd = car.vx * fx + car.vz * fz;
  const vLat = car.vx * rx + car.vz * rz;
  car.forwardSpeed = vFwd;
  car.lateralSpeed = vLat;
  const speed = Math.hypot(car.vx, car.vz);
  if (speed > car.maxSpeedReached) car.maxSpeedReached = speed;

  const lf = cfg.wheelbase * 0.5;
  const lr = cfg.wheelbase * 0.5;
  const hw = cfg.halfTrack;

  const flHit = track.sampleGround(car.x + fx * lf - rx * hw, car.y + 0.08, car.z + fz * lf - rz * hw, maxStepUp);
  const frHit = track.sampleGround(car.x + fx * lf + rx * hw, car.y + 0.08, car.z + fz * lf + rz * hw, maxStepUp);
  const rlHit = track.sampleGround(car.x - fx * lr - rx * hw, car.y + 0.08, car.z - fz * lr - rz * hw, maxStepUp);
  const rrHit = track.sampleGround(car.x - fx * lr + rx * hw, car.y + 0.08, car.z - fz * lr + rz * hw, maxStepUp);
  const centerHit = track.sampleGround(car.x, car.y + 0.08, car.z, maxStepUp);

  const frontY = 0.5 * (flHit.y + frHit.y);
  const rearY = 0.5 * (rlHit.y + rrHit.y);
  const leftY = 0.5 * (flHit.y + rlHit.y);
  const rightY = 0.5 * (frHit.y + rrHit.y);
  const groundY = centerHit.hit
    ? Math.max(centerHit.y, 0.25 * (flHit.y + frHit.y + rlHit.y + rrHit.y))
    : -10;

  if (track.hasJump) {
    car.onTakeoffRamp =
      centerHit.surfaceType === 'ramp' && car.x > 1.8 && car.x < 11.2 && car.z > 4.6 && car.z < 8.2;
    car.onLandingRamp =
      centerHit.surfaceType === 'ramp' && car.x < -6.6 && car.x > -9.5 && car.z > 4.6 && car.z < 8.2;
  } else {
    car.onTakeoffRamp = false;
    car.onLandingRamp = false;
  }

  const wasGrounded = car.grounded;
  car.grounded = centerHit.hit && car.y <= groundY + 0.14 && car.vy <= 2.5 + Math.max(0, vFwd) * 0.9;

  if (wasGrounded && !car.grounded) {
    car.airborneTime = 0;
    car.airbornePeakY = car.y;
    if (track.hasJump && car.x <= 3.5 && car.x >= 1.4 && car.z >= 4.4 && car.z <= 8.4) {
      car.launchedJump = true;
    }
  }

  let longAccel = 0;
  let latAccel = 0;
  let yawAccel = 0;

  if (car.grounded) {
    const pen = groundY - car.y;
    if (pen > 0) {
      car.y = groundY;
      car.suspensionCompression = clamp(car.suspensionCompression + pen * 4.5, 0, 1);
    } else {
      car.y = groundY;
    }

    const wheelPitch = Math.atan2(frontY - rearY, cfg.wheelbase);
    const normalPitch = Math.asin(clamp(-(centerHit.nx * fx + centerHit.nz * fz), -0.82, 0.82));
    const frontOverhang = flHit.y < centerHit.y - 0.25 || frHit.y < centerHit.y - 0.25;
    const targetPitch = frontOverhang || centerHit.surfaceType === 'ramp' ? normalPitch : wheelPitch;
    const targetRoll =
      Math.abs(leftY - rightY) < 0.35 ? Math.atan2(leftY - rightY, cfg.halfTrack * 2) : 0;

    if (!wasGrounded && car.airborneTime > 0.15) {
      const impactVy = Math.abs(car.vy);
      car.suspensionCompression = clamp(impactVy / 8.0, 0.15, 1.0);
      if (track.hasJump && car.launchedJump && !car.landedJump) {
        if (car.x <= -6.6 && car.x >= -15.6 && car.z >= 4.2 && car.z <= 8.6 && centerHit.surfaceType !== 'earth') {
          car.landedJump = true;
        } else if (car.x > -6.6 && car.x < 2.2) {
          car.crashed = true;
          car.lastImpactImpulse = 10;
        }
      }
    }
    car.airborneTime = 0;
    car.vy = vFwd * Math.sin(targetPitch);

    const baseWeight = cfg.mass * cfg.gravity;
    const downforce = cfg.aeroDownforceCoeff * speed * speed;
    const totalNormal = Math.max(0.2 * baseWeight, (baseWeight + downforce) * Math.cos(targetPitch));
    const prevLongAccel = (throttle * cfg.maxEngineForce - brake * cfg.maxBrakeForce) / cfg.mass;
    const dWLong = (cfg.mass * prevLongAccel * cfg.cgHeight) / cfg.wheelbase;
    const nf = clamp(0.5 * totalNormal - dWLong, 0.15 * totalNormal, 0.85 * totalNormal);
    const nr = clamp(0.5 * totalNormal + dWLong, 0.15 * totalNormal, 0.85 * totalNormal);

    let driveForce = 0;
    if (throttle > 0.01) {
      const speedRatio = clamp(vFwd / cfg.maxSpeed, 0, 1.15);
      const torqueCurve = Math.max(0, 1 - Math.pow(speedRatio, 2.1));
      driveForce += throttle * cfg.maxEngineForce * torqueCurve;
    }
    if (brake > 0.01) {
      if (vFwd > 0.35) {
        driveForce -= brake * cfg.maxBrakeForce;
      } else if (vFwd > -3.0) {
        driveForce -= brake * cfg.maxEngineForce * 0.42;
      }
    }

    const dragForce = cfg.aeroDragCoeff * vFwd * Math.abs(vFwd);
    const rollRes = cfg.rollingResistance * Math.sign(vFwd) * (Math.abs(vFwd) > 0.05 ? 1 : 0);
    const slopeGravityForce = -cfg.mass * cfg.gravity * Math.sin(targetPitch);

    const d = car.steerAngle;
    const cosD = Math.cos(d);
    const sinD = Math.sin(d);

    const vfCarRight = vLat - car.yawRate * lf;
    const vrCarRight = vLat + car.yawRate * lr;

    const vfWheelRight = vfCarRight * cosD + vFwd * sinD;
    const vfWheelFwd = -vfCarRight * sinD + vFwd * cosD;

    const alphaFront =
      Math.abs(vFwd) > 0.25 || Math.abs(vLat) > 0.25
        ? Math.atan2(vfWheelRight, Math.max(0.65, Math.abs(vfWheelFwd)))
        : 0;
    const alphaRear =
      Math.abs(vFwd) > 0.25 || Math.abs(vLat) > 0.25
        ? Math.atan2(vrCarRight, Math.max(0.65, Math.abs(vFwd)))
        : 0;

    const maxLatF = cfg.tireGripMu * nf;
    const maxLatR = cfg.tireGripMu * nr;
    const fwFront = -maxLatF * Math.tanh(cfg.cornerStiffnessF * alphaFront);
    let fwRear = -maxLatR * Math.tanh(cfg.cornerStiffnessR * alphaRear);

    const fxCapRear = Math.max(200, maxLatR);
    const clampedDrive = clamp(driveForce, -fxCapRear, fxCapRear);
    const latRemainFactor = Math.sqrt(Math.max(0.18, 1 - Math.pow(clampedDrive / fxCapRear, 2)));
    fwRear *= latRemainFactor;

    const fyFrontRight = fwFront * cosD;
    const fxFrontSteeringDrag = fwFront * sinD;

    const totalFx = clampedDrive - dragForce - rollRes + slopeGravityForce + fxFrontSteeringDrag;
    const totalFy = fyFrontRight + fwRear;
    const yawTorque = -lf * fyFrontRight + lr * fwRear;
    const inertiaYaw = cfg.mass * 0.24;

    longAccel = totalFx / cfg.mass;
    latAccel = totalFy / cfg.mass;
    yawAccel = yawTorque / inertiaYaw;

    if (Math.abs(vFwd) < 0.8) {
      latAccel -= vLat * 8.5;
      yawAccel -= car.yawRate * 8.0;
    }

    const slipMag = Math.max(Math.abs(alphaFront), Math.abs(alphaRear));
    car.slipIntensity = clamp((slipMag - 0.16) / 0.45, 0, 1) * clamp(speed / 3.5, 0, 1);

    const newVFwd = vFwd + longAccel * dt;
    const newVLat = vLat + latAccel * dt;
    car.yawRate = clamp(car.yawRate + yawAccel * dt, -5.5, 5.5);
    car.yaw = normalizeAngle(car.yaw + car.yawRate * dt);

    const nfx = -Math.sin(car.yaw);
    const nfz = -Math.cos(car.yaw);
    const nrx = Math.cos(car.yaw);
    const nrz = -Math.sin(car.yaw);

    car.vx = nfx * newVFwd + nrx * newVLat;
    car.vz = nfz * newVFwd + nrz * newVLat;

    const dynPitch = clamp(-longAccel * 0.012, -0.1, 0.1);
    const dynRoll = clamp(latAccel * 0.015, -0.14, 0.14);
    car.pitch += (targetPitch + dynPitch - car.pitch) * Math.min(1, 14 * dt);
    car.roll += (targetRoll + dynRoll - car.roll) * Math.min(1, 14 * dt);
  } else {
    car.airborneTime += dt;
    car.slipIntensity = 0;
    car.vy -= cfg.gravity * dt;
    car.vx *= Math.max(0, 1 - 0.03 * dt);
    car.vz *= Math.max(0, 1 - 0.03 * dt);
    car.yawRate *= Math.max(0, 1 - 2.5 * dt);
    car.yaw = normalizeAngle(car.yaw + car.yawRate * dt);

    const horizV = Math.max(0.5, Math.hypot(car.vx, car.vz));
    const flightPitch = clamp(Math.atan2(car.vy, horizV), -0.65, 0.75);
    car.pitch += (flightPitch - car.pitch) * Math.min(1, 4.5 * dt);
    car.roll *= Math.max(0, 1 - 3.0 * dt);
    car.y += car.vy * dt;
    if (car.y > car.airbornePeakY) car.airbornePeakY = car.y;

    const postHit = track.sampleGround(car.x, car.y + 0.08, car.z, maxStepUp);
    if (postHit.hit && car.y <= postHit.y) {
      const impactVy = Math.abs(car.vy);
      car.y = postHit.y;
      car.vy = 0;
      car.grounded = true;
      car.suspensionCompression = clamp(impactVy / 7.5, 0.2, 1.0);
      if (track.hasJump && car.launchedJump && !car.landedJump) {
        if (car.x <= -6.6 && car.x >= -15.6 && car.z >= 4.2 && car.z <= 8.6 && postHit.surfaceType !== 'earth') {
          car.landedJump = true;
        } else if (car.x > -6.6 && car.x < 2.2) {
          car.crashed = true;
          car.lastImpactImpulse = 10;
        }
      }
    }
  }

  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.wheelSpin += (vFwd / wheelRadius) * dt;
  car.suspensionCompression *= Math.max(0, 1 - 6.0 * dt);

  resolveBarrierCollisions(car, track, carRadius, crashImpactSpeed, damageThreshold);

  const prevS = car.trackS;
  const proj = track.projectXZ(car.x, car.z, prevS, false, car.y);
  car.trackS = proj.s ?? proj.sample.s;

  let ds = car.trackS - prevS;
  if (ds < -track.totalLength * 0.5) ds += track.totalLength;
  if (ds > track.totalLength * 0.5) ds -= track.totalLength;
  car.totalProgress += ds;
  car.lapProgress = car.totalProgress / track.totalLength;

  if (car.grounded && !proj.sample.isJumpGap && !car.onTakeoffRamp) {
    const absLat = Math.abs(proj.lateralOffset);
    const curHit = track.sampleGround(car.x, car.y + 0.10, car.z, maxStepUp);
    const actuallyOnGround = curHit.hit && car.y <= curHit.y + 0.16;
    if (actuallyOnGround && (absLat > proj.sample.halfWidth + offTrackMargin || curHit.surfaceType === 'earth')) {
      car.offTrack = true;
    }
  }

  if (ds < 0.008) {
    car.stallTimer += dt;
  } else {
    car.stallTimer = Math.max(0, car.stallTimer - dt * 2);
  }
}

function resolveBarrierCollisions(car, track, carRadius = 0.22, crashImpactSpeed = 0.58, damageThreshold = 0.75) {
  const barriers = track.getNearbyBarriers(car.x, car.z);
  for (let i = 0; i < barriers.length; i++) {
    const b = barriers[i];
    if (car.y > b.maxY + 0.06 || car.y + 0.28 < b.minY) continue;

    const abx = b.x2 - b.x1;
    const abz = b.z2 - b.z1;
    const abLenSq = abx * abx + abz * abz;
    const t = abLenSq > 1e-8 ? clamp(((car.x - b.x1) * abx + (car.z - b.z1) * abz) / abLenSq, 0, 1) : 0;
    const cx = b.x1 + abx * t;
    const cz = b.z1 + abz * t;
    const dx = car.x - cx;
    const dz = car.z - cz;
    const dist = Math.hypot(dx, dz);

    if (dist < carRadius && dist > 1e-6) {
      const nx = dx / dist;
      const nz = dz / dist;
      const overlap = carRadius - dist;
      car.x += nx * overlap;
      car.z += nz * overlap;

      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0) {
        const impact = -vn;
        car.lastImpactImpulse = Math.max(car.lastImpactImpulse, impact);
        const restitution = 0.42;
        car.vx -= (1 + restitution) * vn * nx;
        car.vz -= (1 + restitution) * vn * nz;
        car.vx *= 0.78;
        car.vz *= 0.78;
        // Rigid-body rotational deflection kick + suspension jolt on solid barrier hit
        const rx = Math.cos(car.yaw);
        const rz = -Math.sin(car.yaw);
        car.yawRate = clamp(car.yawRate - (rx * nx + rz * nz) * impact * 2.2, -5.5, 5.5);
        car.suspensionCompression = Math.max(car.suspensionCompression, clamp(impact * 0.9, 0.2, 1.0));
        if (impact > 0.14) {
          car.damage += impact;
        }
        if (impact > crashImpactSpeed || car.damage >= damageThreshold) {
          car.crashed = true;
        }
      }
    }
  }
}

export function resolveCarToCarCollisions(cars, carRadius = 0.22, carCrashImpulse = 0.65, damageThreshold = 0.75) {
  const minDist = carRadius * 2;
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    if (a.crashed || a.finished) continue;
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      if (b.crashed || b.finished) continue;
      if (Math.abs(a.y - b.y) > 0.40) continue;

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 1e-6) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = 0.5 * (minDist - dist);
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;
        if (velAlongNormal < 0) {
          const restitution = 0.55;
          const impulse = -(1 + restitution) * velAlongNormal * 0.5;
          a.vx -= impulse * nx;
          a.vz -= impulse * nz;
          b.vx += impulse * nx;
          b.vz += impulse * nz;
          a.lastImpactImpulse = Math.max(a.lastImpactImpulse, impulse);
          b.lastImpactImpulse = Math.max(b.lastImpactImpulse, impulse);
          // Solid angular spin impulse & shock compression on car-to-car collision
          const arx = Math.cos(a.yaw), arz = -Math.sin(a.yaw);
          const brx = Math.cos(b.yaw), brz = -Math.sin(b.yaw);
          a.yawRate = clamp(a.yawRate + (arx * nx + arz * nz) * impulse * 1.8, -5.5, 5.5);
          b.yawRate = clamp(b.yawRate - (brx * nx + brz * nz) * impulse * 1.8, -5.5, 5.5);
          a.suspensionCompression = Math.max(a.suspensionCompression, clamp(impulse * 0.8, 0.15, 1.0));
          b.suspensionCompression = Math.max(b.suspensionCompression, clamp(impulse * 0.8, 0.15, 1.0));

          if (impulse > 0.16) {
            a.damage += impulse;
            b.damage += impulse;
          }
          if (impulse > carCrashImpulse || a.damage >= damageThreshold || b.damage >= damageThreshold) {
            if (impulse > carCrashImpulse || a.damage >= damageThreshold) a.crashed = true;
            if (impulse > carCrashImpulse || b.damage >= damageThreshold) b.crashed = true;
          }
        }
      }
    }
  }
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function normalizeAngle(a) {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}
