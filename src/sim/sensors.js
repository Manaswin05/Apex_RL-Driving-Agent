import { clamp, normalizeAngle } from './vehiclePhysics.js';

export const RAY_ANGLES_DEG = [-84, -55, -32, -15, 0, 15, 32, 55, 84];
export const RAY_ANGLES_RAD = RAY_ANGLES_DEG.map((d) => (d * Math.PI) / 180);
export const MAX_RAY_DIST = 16.0;
export const OBS_DIM = 19;

/**
 * Computes ego-centric 19D neural network observation vector for a vehicle:
 * [0..8]  9 forward/side LIDAR ray distances to track barriers (normalized 0..1)
 * [9]     Nearest rival proximity (0 = far/none, 1 = touching)
 * [10]    Nearest rival relative lateral bearing sin (-1 right .. +1 left)
 * [11]    Nearest rival closing speed (normalized)
 * [12]    Forward speed (normalized)
 * [13]    Lateral drift speed (normalized)
 * [14]    Yaw rate (normalized)
 * [15]    Vehicle pitch sin (bridge / ramp inclination)
 * [16]    Airborne flag (0 grounded, 1 airborne)
 * [17]    Windshield near road heading offset (-1 right bend .. +1 left bend)
 * [18]    Windshield far road heading offset (-1 right bend .. +1 left bend)
 */
export function computeVehicleSensors(car, allCars, track) {
  const obs = new Float32Array(OBS_DIM);
  const rayDistances = new Array(RAY_ANGLES_RAD.length);
  const rayHitPoints = new Array(RAY_ANGLES_RAD.length);
  const originY = car.y + 0.14;
  const maxRayDist = track.maxRayDist ?? MAX_RAY_DIST;
  const maxSpeedRef = track.physicsConfig?.maxSpeed ?? 15.8;

  for (let i = 0; i < RAY_ANGLES_RAD.length; i++) {
    const angle = car.yaw + RAY_ANGLES_RAD[i];
    const dx = -Math.sin(angle);
    const dz = -Math.cos(angle);
    const dist = track.raycastBarriers(car.x, originY, car.z, dx, dz, maxRayDist);
    rayDistances[i] = dist;
    obs[i] = dist / maxRayDist;
    rayHitPoints[i] = {
      x: car.x + dx * dist,
      y: originY,
      z: car.z + dz * dist,
      hit: dist < maxRayDist - 0.05,
    };
  }

  const fx = -Math.sin(car.yaw);
  const fz = -Math.cos(car.yaw);
  const rx = Math.cos(car.yaw);
  const rz = -Math.sin(car.yaw);

  let bestDist = 8.0;
  let bestSin = 0;
  let bestClosing = 0;

  for (let i = 0; i < allCars.length; i++) {
    const other = allCars[i];
    if (other.id === car.id || other.crashed) continue;
    if (Math.abs(other.y - car.y) > 0.45) continue;
    const dx = other.x - car.x;
    const dz = other.z - car.z;
    const d = Math.hypot(dx, dz);
    if (d < bestDist && d > 1e-4) {
      const fwdDot = (dx * fx + dz * fz) / d;
      if (fwdDot > -0.35) {
        bestDist = d;
        const rightDot = (dx * rx + dz * rz) / d;
        bestSin = -rightDot;
        bestClosing = clamp((car.forwardSpeed - other.forwardSpeed) / maxSpeedRef, -1, 1);
      }
    }
  }

  obs[9] = bestDist < 8.0 ? 1.0 - bestDist / 8.0 : 0.0;
  obs[10] = bestSin;
  obs[11] = bestClosing;
  obs[12] = clamp(car.forwardSpeed / maxSpeedRef, -0.5, 1.2);
  obs[13] = clamp(car.lateralSpeed / 8.0, -1.0, 1.0);
  obs[14] = clamp(car.yawRate / 4.5, -1.0, 1.0);
  obs[15] = clamp(Math.sin(car.pitch) * 1.5, -1.0, 1.0);
  obs[16] = car.grounded ? 0.0 : 1.0;

  const nearLook = track.nearLookDist ?? 3.4;
  const farLook = track.farLookDist ?? 8.2;
  const nearPt = track.sampleAtS(car.trackS + nearLook);
  const farPt = track.sampleAtS(car.trackS + farLook);
  const nearYaw = Math.atan2(-(nearPt.x - car.x), -(nearPt.z - car.z));
  const farYaw = Math.atan2(-(farPt.x - car.x), -(farPt.z - car.z));
  obs[17] = normalizeAngle(nearYaw - car.yaw) / Math.PI;
  obs[18] = normalizeAngle(farYaw - car.yaw) / Math.PI;

  return {
    obs,
    rayDistances,
    rayHitPoints,
    nearestRivalDist: bestDist,
  };
}
