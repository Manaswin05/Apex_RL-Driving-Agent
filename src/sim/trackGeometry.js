/**
 * Exact 6 car starting slots from assets/low_poly_race_track.glb.
 * Cars face North (-Z, yaw = 0 where forward = (-sin(yaw), 0, -cos(yaw))).
 */
export const GLB_STARTING_SLOTS = [
  { slot: 1, carName: 'car 1_0', wheelName: 'wheel car_6', x: -0.43, y: 0.61, z: 6.15, yaw: 0, colorHex: '#22d3ee', label: 'P1 (Pole L)' },
  { slot: 2, carName: 'car 2_3', wheelName: 'wheel car.001_7', x: 0.56, y: 0.61, z: 7.78, yaw: 0, colorHex: '#f97316', label: 'P2 (Row 1 R)' },
  { slot: 3, carName: 'car 3_1', wheelName: 'wheel car.002_8', x: -0.43, y: 0.61, z: 9.26, yaw: 0, colorHex: '#ef4444', label: 'P3 (Row 2 L)' },
  { slot: 4, carName: 'car 4_2', wheelName: 'wheel car.003_9', x: 0.56, y: 0.61, z: 10.84, yaw: 0, colorHex: '#eab308', label: 'P4 (Row 2 R)' },
  { slot: 5, carName: 'car 5_4', wheelName: 'wheel car.004_10', x: -0.44, y: 0.61, z: 12.27, yaw: 0, colorHex: '#a855f7', label: 'P5 (Row 3 L)' },
  { slot: 6, carName: 'car 6_5', wheelName: 'wheel car.005_11', x: 0.57, y: 0.61, z: 13.89, yaw: 0, colorHex: '#10b981', label: 'P6 (Row 3 R)' },
];

const RAW_WAYPOINTS = [
  { x: 0.09, y: 0.60, z: 4.61, halfWidth: 1.32, tag: 'finish' },
  { x: 0.09, y: 0.60, z: 1.00, halfWidth: 1.32 },
  { x: 0.09, y: 0.90, z: -1.00, halfWidth: 1.32 },
  { x: 0.09, y: 1.50, z: -3.20, halfWidth: 1.32 },
  { x: 0.09, y: 1.85, z: -5.50, halfWidth: 1.32 },
  { x: 0.09, y: 1.55, z: -8.00, halfWidth: 1.32 },
  { x: 0.09, y: 0.90, z: -10.50, halfWidth: 1.32 },
  { x: 0.09, y: 0.59, z: -12.50, halfWidth: 1.32 },
  { x: 0.09, y: 0.59, z: -17.01, halfWidth: 1.34 },
  { x: 0.72, y: 0.61, z: -18.75, halfWidth: 1.38 },
  { x: 2.63, y: 0.61, z: -19.54, halfWidth: 1.40 },
  { x: 4.54, y: 0.61, z: -18.75, halfWidth: 1.38 },
  { x: 5.16, y: 0.59, z: -17.01, halfWidth: 1.34 },
  { x: 5.16, y: 0.59, z: -13.75, halfWidth: 1.34 },
  { x: 5.85, y: 0.61, z: -12.05, halfWidth: 1.38 },
  { x: 7.50, y: 0.61, z: -11.35, halfWidth: 1.38 },
  { x: 10.97, y: 0.61, z: -11.21, halfWidth: 1.34 },
  { x: 12.65, y: 0.61, z: -10.48, halfWidth: 1.38 },
  { x: 13.48, y: 0.60, z: -8.68, halfWidth: 1.34 },
  { x: 14.08, y: 0.59, z: -5.20, halfWidth: 1.34 },
  { x: 12.95, y: 0.59, z: -0.50, halfWidth: 1.34 },
  { x: 13.50, y: 0.59, z: 3.87, halfWidth: 1.34 },
  { x: 12.75, y: 0.61, z: 5.60, halfWidth: 1.38 },
  { x: 10.97, y: 0.60, z: 6.40, halfWidth: 1.34 },
  { x: 7.50, y: 0.59, z: 6.40, halfWidth: 1.32, tag: 'takeoff_ramp' },
  { x: 4.50, y: 0.59, z: 6.40, halfWidth: 1.32, tag: 'takeoff_ramp' },
  { x: 2.08, y: 1.66, z: 6.40, halfWidth: 1.32, tag: 'takeoff_lip' },
  { x: -2.40, y: 2.25, z: 6.40, halfWidth: 1.45, tag: 'jump_gap' },
  { x: -6.88, y: 1.69, z: 6.40, halfWidth: 1.35, tag: 'landing_lip' },
  { x: -9.22, y: 0.62, z: 6.40, halfWidth: 1.32, tag: 'landing_ramp' },
  { x: -12.88, y: 0.62, z: 6.40, halfWidth: 1.34 },
  { x: -14.65, y: 0.63, z: 5.68, halfWidth: 1.38 },
  { x: -15.41, y: 0.63, z: 3.87, halfWidth: 1.40 },
  { x: -14.65, y: 0.63, z: 2.08, halfWidth: 1.38 },
  { x: -12.88, y: 0.61, z: 1.35, halfWidth: 1.34 },
  { x: -7.50, y: 0.61, z: 1.35, halfWidth: 1.34 },
  { x: -5.72, y: 0.63, z: 2.08, halfWidth: 1.38 },
  { x: -4.97, y: 0.61, z: 3.87, halfWidth: 1.34 },
  { x: -4.97, y: 0.61, z: 9.00, halfWidth: 1.32 },
  { x: -4.97, y: 0.61, z: 14.23, halfWidth: 1.34 },
  { x: -4.23, y: 0.63, z: 16.00, halfWidth: 1.38 },
  { x: -2.44, y: 0.63, z: 16.76, halfWidth: 1.40 },
  { x: -0.65, y: 0.63, z: 16.00, halfWidth: 1.38 },
  { x: 0.09, y: 0.61, z: 14.23, halfWidth: 1.32 },
  { x: 0.09, y: 0.61, z: 9.50, halfWidth: 1.32 },
];

const GRID_MIN = -26;
const GRID_SIZE = 28; // 28 * 2.0 = 56 span (-26 .. +30)
const CELL_SZ = 2.0;

function cellIdx(v) {
  const idx = Math.floor((v - GRID_MIN) / CELL_SZ);
  return idx < 0 ? 0 : idx >= GRID_SIZE ? GRID_SIZE - 1 : idx;
}

/**
 * Closed-loop track circuit representation with arc-length LUT,
 * O(1) spatial hash grids for barriers, spline projection, and GLB mesh ground collision.
 */
export class RaceTrack {
  constructor() {
    this.samples = [];
    this.barriers = [];
    this.gridCellSize = 1.5;
    this.triGrid = new Map();
    this.useTriangles = false;

    // Fast flat spatial grids for O(1) raycasting & ground queries
    this.barrierBuckets = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => []);
    this.sampleBuckets = Array.from({ length: GRID_SIZE * GRID_SIZE }, () => []);

    const n = RAW_WAYPOINTS.length;
    const denseRaw = [];
    const subSteps = 10;

    for (let i = 0; i < n; i++) {
      const p0 = RAW_WAYPOINTS[(i - 1 + n) % n];
      const p1 = RAW_WAYPOINTS[i];
      const p2 = RAW_WAYPOINTS[(i + 1) % n];
      const p3 = RAW_WAYPOINTS[(i + 2) % n];

      const linearSeg =
        p1.tag === 'takeoff_lip' ||
        p1.tag === 'jump_gap' ||
        p2.tag === 'jump_gap' ||
        p1.tag === 'takeoff_ramp';

      for (let step = 0; step < subSteps; step++) {
        const t = step / subSteps;
        let x, y, z;
        if (linearSeg) {
          x = p1.x + (p2.x - p1.x) * t;
          y = p1.y + (p2.y - p1.y) * t;
          z = p1.z + (p2.z - p1.z) * t;
        } else {
          const t2 = t * t;
          const t3 = t2 * t;
          const cm = (a, b, c, d) =>
            0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
          x = cm(p0.x, p1.x, p2.x, p3.x);
          y = p1.y + (p2.y - p1.y) * t;
          z = cm(p0.z, p1.z, p2.z, p3.z);
        }
        const hw1 = p1.halfWidth ?? 1.34;
        const hw2 = p2.halfWidth ?? 1.34;
        const isJumpGap =
          (p1.tag === 'takeoff_lip' && t > 0.05) ||
          (p1.tag === 'jump_gap' && p2.tag === 'landing_lip' && t < 0.95);
        const isTakeoff = p1.tag === 'takeoff_ramp' || p1.tag === 'takeoff_lip' || p2.tag === 'takeoff_lip';
        const isLanding = p1.tag === 'landing_lip' || p1.tag === 'landing_ramp' || p2.tag === 'landing_lip';
        denseRaw.push({
          x,
          y,
          z,
          halfWidth: hw1 + (hw2 - hw1) * t,
          isJumpGap,
          isTakeoff,
          isLanding,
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
        isJumpGap: curr.isJumpGap,
        isTakeoffRamp: curr.isTakeoff,
        isLandingRamp: curr.isLanding,
      };
      this.samples.push(smp);

      if (!smp.isJumpGap && !smp.isTakeoffRamp && !smp.isLandingRamp) {
        const cx = cellIdx(smp.x);
        const cz = cellIdx(smp.z);
        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const gx = cx + ox;
            const gz = cz + oz;
            if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
              this.sampleBuckets[gz * GRID_SIZE + gx].push(smp);
            }
          }
        }
      }
    }
    const last = denseRaw[len - 1];
    const first = denseRaw[0];
    this.totalLength = cumS + Math.hypot(first.x - last.x, first.z - last.z);

    const takeoffIdx = this.samples.findIndex((smp) => smp.isJumpGap);
    const landIdx = this.samples.findIndex((smp, idx) => idx > takeoffIdx && !smp.isJumpGap);
    this.jumpTakeoffS = takeoffIdx >= 0 ? this.samples[takeoffIdx].s : 70;
    this.jumpLandingS = landIdx >= 0 ? this.samples[landIdx].s : 78;

    this.buildBoundaryBarriers();
  }

  buildBoundaryBarriers() {
    const n = this.samples.length;
    const wallMargin = 0.08;
    const addBarrier = (b) => {
      const id = this.barriers.length;
      b.id = id;
      this.barriers.push(b);
      const gx0 = cellIdx(Math.min(b.x1, b.x2) - 0.35);
      const gx1 = cellIdx(Math.max(b.x1, b.x2) + 0.35);
      const gz0 = cellIdx(Math.min(b.z1, b.z2) - 0.35);
      const gz1 = cellIdx(Math.max(b.z1, b.z2) + 0.35);
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          this.barrierBuckets[gz * GRID_SIZE + gx].push(b);
        }
      }
    };

    for (let i = 0; i < n; i += 2) {
      const a = this.samples[i];
      const b = this.samples[(i + 2) % n];
      if (a.isJumpGap || b.isJumpGap) continue;

      const avgY = 0.5 * (a.y + b.y);
      const minY = avgY - 0.15;
      const maxY = avgY + 0.55;
      const aw = a.halfWidth + wallMargin;
      const bw = b.halfWidth + wallMargin;

      addBarrier({
        x1: a.x - a.nx * aw,
        z1: a.z - a.nz * aw,
        x2: b.x - b.nx * bw,
        z2: b.z - b.nz * bw,
        minY,
        maxY,
        kind: avgY > 0.9 ? 'bridge_rail' : 'fence',
      });
      addBarrier({
        x1: a.x + a.nx * aw,
        z1: a.z + a.nz * aw,
        x2: b.x + b.nx * bw,
        z2: b.z + b.nz * bw,
        minY,
        maxY,
        kind: avgY > 0.9 ? 'bridge_rail' : 'fence',
      });
    }

    addBarrier({ x1: -1.75, z1: 3.85, x2: -1.45, z2: 4.15, minY: 0.4, maxY: 2.9, kind: 'pillar' });
    addBarrier({ x1: 1.62, z1: 3.85, x2: 1.95, z2: 4.15, minY: 0.4, maxY: 2.9, kind: 'pillar' });
  }

  /**
   * Returns barrier segments near (x, z) in O(1) using the spatial hash grid.
   */
  getNearbyBarriers(x, z) {
    const cx = cellIdx(x);
    const cz = cellIdx(z);
    return this.barrierBuckets[cz * GRID_SIZE + cx];
  }

  attachGLBScene(root, THREE) {
    root.updateMatrixWorld(true);
    this.triGrid.clear();
    const roadMeshKeywords = ['bridge', 'springboard', 'road', 'crooked'];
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
      const isRoad = roadMeshKeywords.some((kw) => parentName.includes(kw));
      if (!isRoad) return;

      const surfaceType = parentName.includes('springboard') ? 'ramp' : 'road';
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
        if (parentName.includes('bridge') && Math.max(vA.y, vB.y, vC.y) > 1.92) continue;

        const tri = {
          ax: vA.x, ay: vA.y, az: vA.z,
          bx: vB.x, by: vB.y, bz: vB.z,
          cx: vC.x, cy: vC.y, cz: vC.z,
          nx: norm.x, ny: norm.y, nz: norm.z,
          minX: Math.min(vA.x, vB.x, vC.x),
          maxX: Math.max(vA.x, vB.x, vC.x),
          minZ: Math.min(vA.z, vB.z, vC.z),
          maxZ: Math.max(vA.z, vB.z, vC.z),
          surfaceType,
        };
        this.insertTriIntoGrid(tri);
        count++;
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

  sampleGround(x, refY, z, maxStepUp = 0.35) {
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
          if (yHit === null) continue;
          if (yHit <= refY + maxStepUp && yHit > bestY) {
            bestY = yHit;
            bestTri = t;
          }
        }
        if (bestTri) {
          return {
            hit: true,
            y: bestY,
            nx: bestTri.nx,
            ny: bestTri.ny,
            nz: bestTri.nz,
            surfaceType: bestTri.surfaceType,
          };
        }
      }
    }
    return this.sampleAnalyticGround(x, refY, z, maxStepUp);
  }

  sampleAnalyticGround(x, refY, z, maxStepUp = 0.35) {
    if (x >= 2.05 && x <= 10.98 && z >= 4.80 && z <= 7.99) {
      let y = 0.59;
      let nx = 0;
      let ny = 1;
      if (x < 4.5) {
        const u = (4.5 - x) / (4.5 - 2.08);
        y = 0.59 + 1.074 * (u * u);
        const dyDx = (-2 * 1.074 * u) / (4.5 - 2.08);
        const inv = 1 / Math.hypot(dyDx, 1);
        nx = -dyDx * inv;
        ny = inv;
      }
      if (y <= refY + maxStepUp) {
        return { hit: true, y, nx, ny, nz: 0, surfaceType: 'ramp' };
      }
    }

    if (x >= -9.23 && x <= -6.86 && z >= 4.80 && z <= 7.99) {
      const u = Math.max(0, (x - -9.22) / (-6.88 - -9.22));
      const y = 0.62 + 1.074 * (u * u);
      const dyDx = (2 * 1.074 * u) / (-6.88 - -9.22);
      const inv = 1 / Math.hypot(dyDx, 1);
      if (y <= refY + maxStepUp) {
        return { hit: true, y, nx: -dyDx * inv, ny: inv, nz: 0, surfaceType: 'ramp' };
      }
    }

    if (x >= -12.90 && x <= -9.20 && z >= 4.80 && z <= 7.99) {
      if (0.62 <= refY + maxStepUp) {
        return { hit: true, y: 0.62, nx: 0, ny: 1, nz: 0, surfaceType: 'road' };
      }
    }

    if (x >= -1.49 && x <= 1.68 && z >= -17.01 && z <= 14.23) {
      let y = 0.60;
      let nz = 0;
      let ny = 1;
      if (z >= -11.5 && z <= 0.5) {
        const u = (z - -5.5) / 6.0;
        const c = Math.cos(u * Math.PI * 0.5);
        y = 0.59 + 1.26 * c * c;
        const dyDz = 1.26 * 2 * c * -Math.sin(u * Math.PI * 0.5) * ((Math.PI * 0.5) / 6.0);
        const inv = 1 / Math.hypot(dyDz, 1);
        nz = -dyDz * inv;
        ny = inv;
      }
      if (y <= refY + maxStepUp) {
        return { hit: true, y, nx: 0, ny, nz, surfaceType: 'road' };
      }
    }

    // Fast O(1) bucket check against road corridor spline
    const bucket = this.sampleBuckets[cellIdx(z) * GRID_SIZE + cellIdx(x)];
    if (bucket.length > 0) {
      let bestSmp = null;
      let bestD2 = Infinity;
      for (let i = 0; i < bucket.length; i++) {
        const smp = bucket[i];
        const dx = x - smp.x;
        const dz = z - smp.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestSmp = smp;
        }
      }
      if (bestSmp) {
        const lat = Math.abs((x - bestSmp.x) * bestSmp.nx + (z - bestSmp.z) * bestSmp.nz);
        const lon = Math.abs((x - bestSmp.x) * bestSmp.tx + (z - bestSmp.z) * bestSmp.tz);
        if (lat <= bestSmp.halfWidth + 0.25 && lon <= 0.65 && bestSmp.y <= refY + maxStepUp) {
          return { hit: true, y: bestSmp.y, nx: 0, ny: 1, nz: 0, surfaceType: 'road' };
        }
      }
    }

    const earthY = Math.abs(x) < 3.5 && z > -9 && z < -2 ? 0.12 : 0.53;
    if (earthY <= refY + maxStepUp) {
      return { hit: true, y: earthY, nx: 0, ny: 1, nz: 0, surfaceType: 'earth' };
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
      isJumpGap: t < 0.5 ? a.isJumpGap : b.isJumpGap,
      isTakeoffRamp: a.isTakeoffRamp || b.isTakeoffRamp,
      isLandingRamp: a.isLandingRamp || b.isLandingRamp,
    };
  }

  projectXZ(x, z, hintS, ignoreJumpGap = false, refY = undefined) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const n = this.samples.length;

    if (hintS !== undefined) {
      const hintWrapped = ((hintS % this.totalLength) + this.totalLength) % this.totalLength;
      const approxIdx = Math.floor((hintWrapped / this.totalLength) * n) % n;
      const windowRadius = 42;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (approxIdx + offset + n) % n;
        const smp = this.samples[idx];
        if (ignoreJumpGap && smp.isJumpGap) continue;
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = refY !== undefined ? (smp.y - refY) * 2.5 : 0;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    } else {
      for (let i = 0; i < n; i++) {
        const smp = this.samples[i];
        if (ignoreJumpGap && smp.isJumpGap) continue;
        const dx = x - smp.x;
        const dz = z - smp.z;
        const dy = refY !== undefined ? (smp.y - refY) * 2.5 : 0;
        const d2 = dx * dx + dz * dz + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }

    const smp = this.samples[bestIdx];
    const lateralOffset = (x - smp.x) * smp.nx + (z - smp.z) * smp.nz;
    return { sample: smp, lateralOffset, distSq: bestDistSq };
  }

  /**
   * Fast 2D DDA grid raycast against track barriers along (dx, dz) up to maxDist.
   */
  raycastBarriers(ox, oy, oz, dx, dz, maxDist) {
    let closest = maxDist;
    // Step along ray in 1.5-unit chunks touching neighboring grid cells
    const seen = new Set();
    const steps = Math.ceil(maxDist / 1.5);
    for (let s = 0; s <= steps; s++) {
      const d = Math.min(maxDist, s * 1.5);
      if (d > closest) break;
      const cx = cellIdx(ox + dx * d);
      const cz = cellIdx(oz + dz * d);
      const bucket = this.barrierBuckets[cz * GRID_SIZE + cx];
      for (let i = 0; i < bucket.length; i++) {
        const b = bucket[i];
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        if (oy > b.maxY + 0.15 || oy + 0.4 < b.minY) continue;
        const hitT = raySegmentIntersect2D(ox, oz, dx, dz, b.x1, b.z1, b.x2, b.z2);
        if (hitT !== null && hitT < closest) {
          closest = hitT;
        }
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
  const eps = -0.002;
  if (u >= eps && v >= eps && u + v <= 1.004) {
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
