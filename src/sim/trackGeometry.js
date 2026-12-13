/**
 * WKC Japan Circuit closed-loop track geometry, spatial hash collision grids,
 * spline projection (overpass-aware), and GLB triangle ground collision.
 */

export const CAR_MODELS = [
  { id: 'race_car_01', name: 'Race Car 01 (Main AI)', colorHex: '#22d3ee' },
  { id: 'subaru_wrx_sti', name: 'Subaru WRX STI (Bot)', colorHex: '#3b82f6' },
];

export const DEFAULT_CAR_MODEL = 'race_car_01';
export const DEFAULT_BOT_MODEL = 'subaru_wrx_sti';

// Snapped directly from assets/kartrider_wkc_r07_japan.glb road surface triangles.
// At the start straight (Z=-71..-53), the circuit splits around central divider wall ([128]);
// waypoints [44]..[47] stay centered on the wider Left Starting Grid track (wkc_road15).
const JAPAN_WAYPOINTS = [
  { x: 89.20, y: 0.88, z: -49.45, halfWidth: 2.95, tag: 'finish' },
  { x: 94.18, y: 0.80, z: -45.77, halfWidth: 2.10 },
  { x: 93.36, y: 0.75, z: -40.61, halfWidth: 2.10 },
  { x: 90.29, y: 0.71, z: -38.07, halfWidth: 2.05 },
  { x: 85.42, y: 0.65, z: -38.32, halfWidth: 1.95 },
  { x: 81.36, y: 0.62, z: -42.41, halfWidth: 1.90 },
  { x: 78.61, y: 0.62, z: -47.30, halfWidth: 1.70 },
  { x: 74.90, y: 0.62, z: -52.47, halfWidth: 2.25 },
  { x: 72.11, y: 0.62, z: -58.14, halfWidth: 1.85 },
  { x: 69.78, y: 0.62, z: -63.72, halfWidth: 1.75 },
  { x: 67.50, y: 0.62, z: -66.50, halfWidth: 2.25 },
  { x: 63.84, y: 0.62, z: -64.72, halfWidth: 1.95 },
  { x: 64.05, y: 0.52, z: -58.51, halfWidth: 1.18 },
  { x: 64.10, y: 0.39, z: -52.52, halfWidth: 1.20 },
  { x: 63.55, y: 0.30, z: -46.44, halfWidth: 1.50 },
  { x: 57.51, y: 0.29, z: -45.90, halfWidth: 1.20 },
  { x: 50.50, y: 0.29, z: -45.90, halfWidth: 1.20 },
  { x: 44.27, y: 0.29, z: -46.11, halfWidth: 1.45 },
  { x: 40.31, y: 0.29, z: -51.09, halfWidth: 1.20 },
  { x: 37.64, y: 0.29, z: -57.33, halfWidth: 1.20 },
  { x: 35.01, y: 0.30, z: -63.43, halfWidth: 1.20 },
  { x: 34.39, y: 0.29, z: -68.55, halfWidth: 1.70 },
  { x: 32.56, y: 0.29, z: -73.08, halfWidth: 1.70 },
  { x: 26.99, y: 0.35, z: -73.90, halfWidth: 1.60 },
  { x: 20.00, y: 0.61, z: -73.65, halfWidth: 1.38 },
  { x: 12.48, y: 0.74, z: -73.95, halfWidth: 1.65 },
  { x: 5.95, y: 0.74, z: -72.89, halfWidth: 1.70 },
  { x: 4.65, y: 0.74, z: -69.52, halfWidth: 1.65 },
  { x: 6.72, y: 0.74, z: -66.32, halfWidth: 1.60 },
  { x: 13.01, y: 0.88, z: -65.85, halfWidth: 1.65 },
  { x: 20.97, y: 0.97, z: -64.75, halfWidth: 1.75 },
  { x: 29.03, y: 0.97, z: -65.30, halfWidth: 1.70 },
  { x: 36.03, y: 0.97, z: -65.30, halfWidth: 1.22 },
  { x: 41.52, y: 0.97, z: -64.05, halfWidth: 1.65 },
  { x: 45.25, y: 0.97, z: -60.48, halfWidth: 1.80 },
  { x: 49.32, y: 0.97, z: -57.33, halfWidth: 1.70 },
  { x: 53.18, y: 0.97, z: -58.31, halfWidth: 1.70 },
  { x: 55.05, y: 0.97, z: -61.54, halfWidth: 1.65 },
  { x: 55.00, y: 0.97, z: -67.99, halfWidth: 1.22 },
  { x: 54.70, y: 0.97, z: -75.00, halfWidth: 1.70 },
  { x: 55.26, y: 0.97, z: -79.68, halfWidth: 1.90 },
  { x: 59.54, y: 0.97, z: -81.25, halfWidth: 2.25 },
  { x: 65.33, y: 0.97, z: -80.37, halfWidth: 2.55 },
  { x: 71.80, y: 0.97, z: -78.20, halfWidth: 2.40 },
  { x: 74.40, y: 0.97, z: -71.20, halfWidth: 1.95 },
  { x: 77.70, y: 0.97, z: -65.00, halfWidth: 1.90 },
  { x: 81.50, y: 0.97, z: -59.00, halfWidth: 1.90 },
  { x: 85.00, y: 0.94, z: -53.50, halfWidth: 1.95 },
];

export const TRACK_CONFIG = {
  id: 'japan',
  name: 'WKC Japan Circuit',
  glbUrl: '/assets/kartrider_wkc_r07_japan.glb',
  waypoints: JAPAN_WAYPOINTS,
  subSteps: 8,
  gridBounds: { minX: -4, maxX: 104, minZ: -92, maxZ: -28, cellSize: 2.0 },
  viewBox: { minX: 1, minZ: -85, width: 97, height: 52 },
  maxStepUp: 0.22,
  wallMargin: 0.12,
  barrierMinYOffset: -0.12,
  barrierMaxYOffset: 0.42,
  maxEpisodeSec: 54,
  maxRayDist: 16.0,
  nearLookDist: 3.6,
  farLookDist: 8.8,
  vehicleScale: 0.215,
  physicsConfig: {
    gravity: 11.4,
    mass: 1220,
    maxEngineForce: 21800,
    maxBrakeForce: 23500,
    maxSpeed: 15.8,
    maxSteerAngle: 0.44,
    wheelbase: 0.58,
    halfTrack: 0.195,
    cgHeight: 0.20,
    aeroDragCoeff: 22.0,
    aeroDownforceCoeff: 30.0,
    rollingResistance: 115.0,
    tireGripMu: 2.25,
    cornerStiffnessF: 6.5,
    cornerStiffnessR: 7.1,
    carRadius: 0.22,
    carCollisionRadius: 0.22,
    wheelRadius: 0.074,
    crashImpactSpeed: 0.58,
    carCrashImpulse: 0.65,
    damageThreshold: 0.75,
    offTrackMargin: 0.25,
    maxStepUp: 0.22,
  },
  camera: {
    chaseBack: 2.4,
    chaseUp: 1.05,
    lookAhead: 1.8,
    overviewPos: [50, 56, -12],
    overviewTarget: [50, 0.7, -60],
  },
};

export class RaceTrack {
  constructor() {
    const cfg = TRACK_CONFIG;
    this.config = cfg;
    this.id = cfg.id;
    this.name = cfg.name;
    this.physicsConfig = cfg.physicsConfig;
    this.maxEpisodeSec = cfg.maxEpisodeSec;
    this.maxRayDist = cfg.maxRayDist;
    this.nearLookDist = cfg.nearLookDist;
    this.farLookDist = cfg.farLookDist;

    this.gridBounds = cfg.gridBounds;
    this.cellSz = cfg.gridBounds.cellSize;
    this.gridW = Math.ceil((cfg.gridBounds.maxX - cfg.gridBounds.minX) / this.cellSz);
    this.gridH = Math.ceil((cfg.gridBounds.maxZ - cfg.gridBounds.minZ) / this.cellSz);

    this.samples = [];
    this.barriers = [];
    this.gridCellSize = 1.5;
    this.triGrid = new Map();
    this.useTriangles = false;

    this.barrierBuckets = Array.from({ length: this.gridW * this.gridH }, () => []);
    this.sampleBuckets = Array.from({ length: this.gridW * this.gridH }, () => []);

    const waypoints = cfg.waypoints;
    const n = waypoints.length;
    const denseRaw = [];
    const subSteps = cfg.subSteps;

    for (let i = 0; i < n; i++) {
      const p0 = waypoints[(i - 1 + n) % n];
      const p1 = waypoints[i];
      const p2 = waypoints[(i + 1) % n];
      const p3 = waypoints[(i + 2) % n];

      for (let step = 0; step < subSteps; step++) {
        const t = step / subSteps;
        const t2 = t * t;
        const t3 = t2 * t;
        const cm = (a, b, c, d) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        const hw1 = p1.halfWidth ?? 1.5;
        const hw2 = p2.halfWidth ?? 1.5;
        denseRaw.push({
          x: cm(p0.x, p1.x, p2.x, p3.x),
          y: p1.y + (p2.y - p1.y) * t,
          z: cm(p0.z, p1.z, p2.z, p3.z),
          halfWidth: hw1 + (hw2 - hw1) * t,
        });
      }
    }

    let cumS = 0;
    const len = denseRaw.length;
    for (let i = 0; i < len; i++) {
      const curr = denseRaw[i];
      const next = denseRaw[(i + 1) % len];
      const prev = denseRaw[(i - 1 + len) % len];
      if (i > 0) cumS += Math.hypot(curr.x - prev.x, curr.z - prev.z);
      const dx = next.x - prev.x;
      const dz = next.z - prev.z;
      const d = Math.hypot(dx, dz) || 1;
      const tx = dx / d;
      const tz = dz / d;
      const smp = {
        idx: i,
        s: cumS,
        x: curr.x,
        y: curr.y,
        z: curr.z,
        tx,
        tz,
        nx: -tz,
        nz: tx,
        halfWidth: curr.halfWidth,
      };
      this.samples.push(smp);

      const cx = this.cellX(smp.x);
      const cz = this.cellZ(smp.z);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const gx = cx + ox;
          const gz = cz + oz;
          if (gx >= 0 && gx < this.gridW && gz >= 0 && gz < this.gridH) {
            this.sampleBuckets[gz * this.gridW + gx].push(smp);
          }
        }
      }
    }
    const last = denseRaw[len - 1];
    const first = denseRaw[0];
    this.totalLength = cumS + Math.hypot(first.x - last.x, first.z - last.z);

    this.startingSlots = this.generateGridSlots();
    this.buildBoundaryBarriers();
  }

  cellX(x) {
    const idx = Math.floor((x - this.gridBounds.minX) / this.cellSz);
    return !Number.isFinite(idx) || idx < 0 ? 0 : idx >= this.gridW ? this.gridW - 1 : idx;
  }

  cellZ(z) {
    const idx = Math.floor((z - this.gridBounds.minZ) / this.cellSz);
    return !Number.isFinite(idx) || idx < 0 ? 0 : idx >= this.gridH ? this.gridH - 1 : idx;
  }

  generateGridSlots() {
    const slots = [];
    for (let i = 0; i < 6; i++) {
      const backDist = 3.8 + i * 2.55;
      const sideSign = i % 2 === 0 ? -1 : 1;
      const latOff = sideSign * 0.66;
      const rowNum = Math.floor(i / 2) + 1;
      const sideLbl = sideSign < 0 ? 'L' : 'R';
      const smp = this.sampleAtS(this.totalLength - backDist);
      slots.push({
        slot: i + 1,
        carModelId: i === 3 ? DEFAULT_CAR_MODEL : DEFAULT_BOT_MODEL,
        x: Number((smp.x + smp.nx * latOff).toFixed(2)),
        y: Number(smp.y.toFixed(2)),
        z: Number((smp.z + smp.nz * latOff).toFixed(2)),
        yaw: Math.atan2(-smp.tx, -smp.tz),
        colorHex: i === 3 ? '#22d3ee' : '#3b82f6',
        label: i === 0 ? 'P1 (Pole L)' : `P${i + 1} (Row ${rowNum} ${sideLbl})`,
      });
    }
    return slots;
  }

  buildBoundaryBarriers() {
    const n = this.samples.length;
    const wallMargin = this.config.wallMargin;
    const minOff = this.config.barrierMinYOffset;
    const maxOff = this.config.barrierMaxYOffset;

    const addBarrier = (b) => {
      b.id = this.barriers.length;
      this.barriers.push(b);
      const gx0 = this.cellX(Math.min(b.x1, b.x2) - 0.35);
      const gx1 = this.cellX(Math.max(b.x1, b.x2) + 0.35);
      const gz0 = this.cellZ(Math.min(b.z1, b.z2) - 0.35);
      const gz1 = this.cellZ(Math.max(b.z1, b.z2) + 0.35);
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          this.barrierBuckets[gz * this.gridW + gx].push(b);
        }
      }
    };

    for (let i = 0; i < n; i += 2) {
      const a = this.samples[i];
      const b = this.samples[(i + 2) % n];
      const avgY = 0.5 * (a.y + b.y);
      const minY = avgY + minOff;
      const maxY = avgY + maxOff;
      const aw = a.halfWidth + wallMargin;
      const bw = b.halfWidth + wallMargin;

      addBarrier({ x1: a.x - a.nx * aw, z1: a.z - a.nz * aw, x2: b.x - b.nx * bw, z2: b.z - b.nz * bw, minY, maxY });
      addBarrier({ x1: a.x + a.nx * aw, z1: a.z + a.nz * aw, x2: b.x + b.nx * bw, z2: b.z + b.nz * bw, minY, maxY });
    }

    // Physical divider fence separating Left starting grid (wkc_road15) and Right bypass lane
    addBarrier({ x1: 76.44, z1: -71.29, x2: 87.95, z2: -52.82, minY: 0.75, maxY: 1.85 });
  }

  getNearbyBarriers(x, z) {
    return this.barrierBuckets[this.cellZ(z) * this.gridW + this.cellX(x)];
  }

  attachGLBScene(root, THREE) {
    root.updateMatrixWorld(true);
    this.triGrid.clear();
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const norm = new THREE.Vector3();

    let count = 0;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const parentName = (obj.parent?.name || obj.name || '').toLowerCase();
      const matNames = Array.isArray(obj.material)
        ? obj.material.map((m) => (m?.name || '').toLowerCase())
        : [(obj.material?.name || '').toLowerCase()];

      const isRoad = matNames.some((mn) => mn.includes('road')) || parentName.includes('road');
      const isEarth = !isRoad && matNames.some((mn) => mn.includes('tilegrass'));
      if (!isRoad && !isEarth) return;

      const surfaceType = isEarth ? 'earth' : 'road';
      const geom = obj.geometry;
      const pos = geom?.attributes?.position;
      if (!pos) return;
      const idx = geom.index;
      const wm = obj.matrixWorld;

      const triCount = idx ? idx.count / 3 : pos.count / 3;
      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        vA.fromBufferAttribute(pos, i0).applyMatrix4(wm);
        vB.fromBufferAttribute(pos, i1).applyMatrix4(wm);
        vC.fromBufferAttribute(pos, i2).applyMatrix4(wm);

        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        norm.crossVectors(e1, e2);
        const len = norm.length();
        if (len < 1e-6) continue;
        norm.divideScalar(len);
        if (norm.y < 0.45) continue;

        if (isRoad) {
          const cxTri = (vA.x + vB.x + vC.x) / 3;
          const cyTri = (vA.y + vB.y + vC.y) / 3;
          const czTri = (vA.z + vB.z + vC.z) / 3;
          if (this.projectXZ(cxTri, czTri, undefined, cyTri).distSq > 25.0) continue;
          count++;
        }

        this.insertTriIntoGrid({
          ax: vA.x, ay: vA.y, az: vA.z,
          bx: vB.x, by: vB.y, bz: vB.z,
          cx: vC.x, cy: vC.y, cz: vC.z,
          nx: norm.x, ny: norm.y, nz: norm.z,
          minX: Math.min(vA.x, vB.x, vC.x),
          maxX: Math.max(vA.x, vB.x, vC.x),
          minZ: Math.min(vA.z, vB.z, vC.z),
          maxZ: Math.max(vA.z, vB.z, vC.z),
          surfaceType,
        });
      }
    });

    this.useTriangles = count > 50;
  }

  insertTriIntoGrid(tri) {
    const gx0 = Math.floor(tri.minX / this.gridCellSize);
    const gx1 = Math.floor(tri.maxX / this.gridCellSize);
    const gz0 = Math.floor(tri.minZ / this.gridCellSize);
    const gz1 = Math.floor(tri.maxZ / this.gridCellSize);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        let list = this.triGrid.get(key);
        if (!list) {
          list = [];
          this.triGrid.set(key, list);
        }
        list.push(tri);
      }
    }
  }

  sampleGround(x, refY, z, maxStepUp = this.config.maxStepUp) {
    if (this.useTriangles) {
      const gx = Math.floor(x / this.gridCellSize);
      const gz = Math.floor(z / this.gridCellSize);
      const list = this.triGrid.get(`${gx},${gz}`);
      if (list && list.length > 0) {
        let bestY = -Infinity;
        let bestTri = null;
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
          const yHit = intersectTriVertical(x, z, t);
          if (yHit !== null && yHit <= refY + maxStepUp && yHit > bestY) {
            bestY = yHit;
            bestTri = t;
          }
        }
        if (bestTri) {
          return { hit: true, y: bestY, nx: bestTri.nx, ny: bestTri.ny, nz: bestTri.nz, surfaceType: bestTri.surfaceType };
        }
      }
    }
    return this.sampleAnalyticGround(x, refY, z, maxStepUp);
  }

  sampleAnalyticGround(x, refY, z, maxStepUp = this.config.maxStepUp) {
    const bucket = this.sampleBuckets[this.cellZ(z) * this.gridW + this.cellX(x)];
    if (bucket.length > 0) {
      let bestSmp = null;
      let bestScore = Infinity;
      for (let i = 0; i < bucket.length; i++) {
        const smp = bucket[i];
        if (smp.y > refY + maxStepUp) continue;
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = (smp.y - refY) * 2.8;
        const score = dx * dx + dz * dz + dy * dy;
        if (score < bestScore) {
          bestScore = score;
          bestSmp = smp;
        }
      }
      if (bestSmp) {
        const lat = Math.abs((x - bestSmp.x) * bestSmp.nx + (z - bestSmp.z) * bestSmp.nz);
        const lon = Math.abs((x - bestSmp.x) * bestSmp.tx + (z - bestSmp.z) * bestSmp.tz);
        if (lat <= bestSmp.halfWidth + 0.16 && lon <= 0.95) {
          return { hit: true, y: bestSmp.y, nx: 0, ny: 1, nz: 0, surfaceType: 'road' };
        }
        if (lat <= bestSmp.halfWidth + 1.2 && lon <= 1.2) {
          return { hit: true, y: bestSmp.y, nx: 0, ny: 1, nz: 0, surfaceType: 'earth' };
        }
      }
    }

    if (0.25 <= refY + maxStepUp) {
      return { hit: true, y: 0.25, nx: 0, ny: 1, nz: 0, surfaceType: 'earth' };
    }
    return { hit: false, y: -10, nx: 0, ny: 1, nz: 0, surfaceType: 'none' };
  }

  sampleAtS(s) {
    const wrapped = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    let lo = 0;
    let hi = this.samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.samples[mid].s <= wrapped) lo = mid;
      else hi = mid - 1;
    }
    const a = this.samples[lo];
    const b = this.samples[(lo + 1) % this.samples.length];
    const segLen = lo === this.samples.length - 1 ? this.totalLength - a.s : b.s - a.s;
    const t = segLen > 1e-5 ? (wrapped - a.s) / segLen : 0;
    const tx = a.tx + (b.tx - a.tx) * t;
    const tz = a.tz + (b.tz - a.tz) * t;
    const td = Math.hypot(tx, tz) || 1;
    const utx = tx / td;
    const utz = tz / td;
    return {
      s: wrapped,
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      tx: utx,
      tz: utz,
      nx: -utz,
      nz: utx,
      halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
    };
  }

  projectXZ(x, z, hintS, refY = undefined) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const n = this.samples.length;

    if (hintS !== undefined && n > 0) {
      const hintWrapped = ((hintS % this.totalLength) + this.totalLength) % this.totalLength;
      let lo = 0;
      let hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (this.samples[mid].s <= hintWrapped) lo = mid;
        else hi = mid - 1;
      }
      const windowRadius = 20;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (lo + offset + n) % n;
        const smp = this.samples[idx];
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = refY !== undefined ? (smp.y - refY) * 2.8 : 0;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    } else {
      for (let i = 0; i < n; i++) {
        const smp = this.samples[i];
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = refY !== undefined ? (smp.y - refY) * 2.8 : 0;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const smp = this.samples[bestIdx];
    const lateralOffset = (x - smp.x) * smp.nx + (z - smp.z) * smp.nz;
    const along = (x - smp.x) * smp.tx + (z - smp.z) * smp.tz;
    const contS = (((smp.s + along) % this.totalLength) + this.totalLength) % this.totalLength;
    return { sample: smp, s: contS, lateralOffset, distSq: bestDistSq };
  }

  raycastBarriers(ox, oy, oz, dx, dz, maxDist) {
    let closest = maxDist;
    const seen = new Set();
    const steps = Math.ceil(maxDist / 1.5);
    for (let s = 0; s <= steps; s++) {
      const d = Math.min(maxDist, s * 1.5);
      if (d > closest) break;
      const bucket = this.barrierBuckets[this.cellZ(oz + dz * d) * this.gridW + this.cellX(ox + dx * d)];
      for (let i = 0; i < bucket.length; i++) {
        const b = bucket[i];
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        if (oy > b.maxY + 0.08 || oy + 0.24 < b.minY) continue;
        const hitT = raySegmentIntersect2D(ox, oz, dx, dz, b.x1, b.z1, b.x2, b.z2);
        if (hitT !== null && hitT < closest) closest = hitT;
      }
    }
    return closest;
  }
}

function intersectTriVertical(x, z, t) {
  const v0x = t.cx - t.ax;
  const v0z = t.cz - t.az;
  const v1x = t.bx - t.ax;
  const v1z = t.bz - t.az;
  const v2x = x - t.ax;
  const v2z = z - t.az;

  const dot00 = v0x * v0x + v0z * v0z;
  const dot01 = v0x * v1x + v0z * v1z;
  const dot02 = v0x * v2x + v0z * v2z;
  const dot11 = v1x * v1x + v1z * v1z;
  const dot12 = v1x * v2x + v1z * v2z;

  const denom = dot00 * dot11 - dot01 * dot01;
  if (Math.abs(denom) < 1e-10) return null;
  const inv = 1 / denom;
  const u = (dot11 * dot02 - dot01 * dot12) * inv;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  if (u >= -0.002 && v >= -0.002 && u + v <= 1.004) {
    return t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay);
  }
  return null;
}

export function raySegmentIntersect2D(ox, oz, dx, dz, x1, z1, x2, z2) {
  const sx = x2 - x1;
  const sz = z2 - z1;
  const denom = dx * sz - dz * sx;
  if (Math.abs(denom) < 1e-8) return null;
  const qpx = x1 - ox;
  const qpz = z1 - oz;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * dz - qpz * dx) / denom;
  if (t >= 0 && u >= 0 && u <= 1) return t;
  return null;
}
