import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import {
  DEFAULT_BOT_MODEL,
  DEFAULT_CAR_MODEL,
  DEFAULT_TRACK_ID,
  getTrackConfig,
} from '../sim/trackGeometry.js';

function cloneMeshesWithTransform(nodesOrMeshes, transformMatrix, materialOverrideMap = null, opacityOverride = null) {
  const parts = [];
  const matCache = materialOverrideMap || new Map();

  const getMat = (origMat) => {
    if (opacityOverride === null) return origMat;
    if (Array.isArray(origMat)) return origMat.map((m) => getMat(m));
    if (!origMat) return origMat;
    if (matCache.has(origMat)) return matCache.get(origMat);
    const cloned = origMat.clone();
    cloned.transparent = true;
    cloned.opacity = opacityOverride;
    cloned.depthWrite = opacityOverride >= 0.85;
    matCache.set(origMat, cloned);
    return cloned;
  };

  const visitMesh = (obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const g = obj.geometry.clone();
    const mat = new THREE.Matrix4().multiplyMatrices(transformMatrix, obj.matrixWorld);
    g.applyMatrix4(mat);
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push({ geometry: g, material: getMat(obj.material) });
  };

  for (const item of nodesOrMeshes) {
    if (!item) continue;
    if (item.isMesh) {
      visitMesh(item);
    } else {
      item.traverse((c) => {
        if (c.isMesh) visitMesh(c);
      });
    }
  }
  return parts;
}

function computeLocalBounds(bodyParts) {
  const box = new THREE.Box3();
  for (const part of bodyParts) {
    part.geometry.computeBoundingBox();
    if (part.geometry.boundingBox) box.union(part.geometry.boundingBox);
  }
  if (box.isEmpty()) {
    return { halfW: 0.21, rearZ: 0.48, tailY: 0.16, exhaustY: 0.06 };
  }
  return {
    halfW: Math.max(0.14, 0.5 * (box.max.x - box.min.x)),
    rearZ: box.max.z,
    tailY: Math.max(0.10, box.min.y + 0.36 * (box.max.y - box.min.y)),
    exhaustY: Math.max(0.05, box.min.y + 0.04),
  };
}

/**
 * Extracts legacy low_poly_race_track.glb car template (body + 4 wheel hubs).
 */
function extractLegacyVehicleTemplate(sceneRoot, carNodeName, wheelNodeName) {
  sceneRoot.updateMatrixWorld(true);
  const carObj = sceneRoot.getObjectByName(carNodeName);
  const wheelObj = sceneRoot.getObjectByName(wheelNodeName);

  const findMesh = (node) => {
    let found = null;
    node?.traverse((c) => {
      if (!found && c.isMesh) found = c;
    });
    return found;
  };

  const carMesh = findMesh(carObj);
  const wheelMesh = findMesh(wheelObj);
  if (!carMesh || !wheelMesh) return null;

  carMesh.visible = false;
  wheelMesh.visible = false;

  wheelMesh.updateMatrixWorld(true);
  const wGeom = wheelMesh.geometry;
  const wPos = wGeom.attributes.position;
  const wMat = wheelMesh.matrixWorld;
  const tmp = new THREE.Vector3();

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < wPos.count; i++) {
    tmp.fromBufferAttribute(wPos, i).applyMatrix4(wMat);
    if (tmp.x < minX) minX = tmp.x;
    if (tmp.x > maxX) maxX = tmp.x;
    if (tmp.y < minY) minY = tmp.y;
    if (tmp.y > maxY) maxY = tmp.y;
    if (tmp.z < minZ) minZ = tmp.z;
    if (tmp.z > maxZ) maxZ = tmp.z;
  }

  const cx = 0.5 * (minX + maxX);
  const cz = 0.5 * (minZ + maxZ);
  const y0 = minY;

  carMesh.updateMatrixWorld(true);
  const bodyGeom = carMesh.geometry.clone();
  const invOrigin = new THREE.Matrix4().makeTranslation(-cx, -y0, -cz).multiply(carMesh.matrixWorld);
  bodyGeom.applyMatrix4(invOrigin);
  if (!bodyGeom.attributes.normal) bodyGeom.computeVertexNormals();

  const quadBuckets = {
    FL: { pos: [], norm: [], uv: [], sumX: 0, sumY: 0, sumZ: 0, cnt: 0 },
    FR: { pos: [], norm: [], uv: [], sumX: 0, sumY: 0, sumZ: 0, cnt: 0 },
    RL: { pos: [], norm: [], uv: [], sumX: 0, sumY: 0, sumZ: 0, cnt: 0 },
    RR: { pos: [], norm: [], uv: [], sumX: 0, sumY: 0, sumZ: 0, cnt: 0 },
  };

  const wNorm = wGeom.attributes.normal;
  const wUv = wGeom.attributes.uv;
  const wIdx = wGeom.index;
  const normalMat = new THREE.Matrix3().getNormalMatrix(wMat);
  const triCount = wIdx ? wIdx.count / 3 : wPos.count / 3;

  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), nVec = new THREE.Vector3();
  for (let t = 0; t < triCount; t++) {
    const i0 = wIdx ? wIdx.getX(t * 3) : t * 3;
    const i1 = wIdx ? wIdx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = wIdx ? wIdx.getX(t * 3 + 2) : t * 3 + 2;
    v0.fromBufferAttribute(wPos, i0).applyMatrix4(wMat);
    v1.fromBufferAttribute(wPos, i1).applyMatrix4(wMat);
    v2.fromBufferAttribute(wPos, i2).applyMatrix4(wMat);
    const key = ((v0.z + v1.z + v2.z) / 3 - cz < 0 ? 'F' : 'R') + ((v0.x + v1.x + v2.x) / 3 - cx < 0 ? 'L' : 'R');
    const b = quadBuckets[key];
    for (const item of [{ v: v0, idx: i0 }, { v: v1, idx: i1 }, { v: v2, idx: i2 }]) {
      const lx = item.v.x - cx, ly = item.v.y - y0, lz = item.v.z - cz;
      b.pos.push(lx, ly, lz);
      b.sumX += lx; b.sumY += ly; b.sumZ += lz; b.cnt++;
      if (wNorm) {
        nVec.fromBufferAttribute(wNorm, item.idx).applyMatrix3(normalMat).normalize();
        b.norm.push(nVec.x, nVec.y, nVec.z);
      }
      if (wUv) b.uv.push(wUv.getX(item.idx), wUv.getY(item.idx));
    }
  }

  const wheels = {};
  for (const [key, b] of Object.entries(quadBuckets)) {
    const hub = [b.sumX / Math.max(1, b.cnt), b.sumY / Math.max(1, b.cnt), b.sumZ / Math.max(1, b.cnt)];
    const centeredPos = new Float32Array(b.pos.length);
    for (let i = 0; i < b.pos.length; i += 3) {
      centeredPos[i] = b.pos[i] - hub[0];
      centeredPos[i + 1] = b.pos[i + 1] - hub[1];
      centeredPos[i + 2] = b.pos[i + 2] - hub[2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(centeredPos, 3));
    if (b.norm.length === b.pos.length) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.norm), 3));
    else g.computeVertexNormals();
    if (b.uv.length > 0) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
    wheels[key] = { hub, parts: [{ geometry: g, material: wheelMesh.material }], caliperParts: [] };
  }

  const bodyParts = [{ geometry: bodyGeom, material: carMesh.material }];
  return { id: carNodeName, bodyParts, wheels, bounds: computeLocalBounds(bodyParts), clonedMaterials: [] };
}

/**
 * Extracts assets/race_car_01.glb (+Z forward -> rotated Math.PI to -Z forward).
 * Separates rotating tires/rims/discs from non-spinning brake calipers on FL/FR/RL/RR.
 */
function extractRaceCar01Template(sceneRoot, targetScale = 0.215, opacityOverride = null) {
  sceneRoot.updateMatrixWorld(true);
  const bodyMeshes = [];
  const wheelMeshes = [];
  const caliperMeshes = [];

  sceneRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    let cur = obj;
    let chain = '';
    while (cur) {
      chain += ' ' + (cur.name || '').toLowerCase();
      cur = cur.parent;
    }
    if (chain.includes('caliper')) {
      caliperMeshes.push(obj);
    } else if (
      chain.includes('tire_') ||
      chain.includes('wheel_n3d') ||
      chain.includes('wheel_lr') ||
      chain.includes('wheel_rf') ||
      chain.includes('wheel_rr') ||
      chain.includes('brakedisc') ||
      chain.includes('valvestem') ||
      chain.includes('wheelnut') ||
      chain.includes('_hub_') ||
      chain.includes('_wheel_')
    ) {
      wheelMeshes.push(obj);
    } else {
      bodyMeshes.push(obj);
    }
  });

  // Identify the 4 tire clusters cleanly by name pattern
  const tireCenters = [];
  let minWheelY = Infinity;
  for (const tag of ['tire_lf', 'tire_rf', 'tire_lr', 'tire_rr']) {
    const tObj = sceneRoot.traverse((o) => o);
    void tObj;
    const matches = wheelMeshes.filter((m) => (m.name || '').toLowerCase().includes(tag) || (m.parent?.name || '').toLowerCase().includes(tag));
    const box = new THREE.Box3();
    for (const m of matches) box.expandByObject(m);
    if (!box.isEmpty()) {
      minWheelY = Math.min(minWheelY, box.min.y);
      tireCenters.push(box.getCenter(new THREE.Vector3()));
    }
  }
  if (!Number.isFinite(minWheelY)) minWheelY = -0.01;
  const midX = tireCenters.length ? tireCenters.reduce((s, c) => s + c.x, 0) / tireCenters.length : 0;
  const midZ = tireCenters.length ? tireCenters.reduce((s, c) => s + c.z, 0) / tireCenters.length : 0;

  // race_car_01 faces +Z in source GLB -> rotate Math.PI around Y to face -Z
  const mScale = new THREE.Matrix4().makeScale(targetScale, targetScale, targetScale);
  const mRot = new THREE.Matrix4().makeRotationY(Math.PI);
  const mTrans = new THREE.Matrix4().makeTranslation(-midX, -minWheelY, -midZ);
  const bodyMatrix = new THREE.Matrix4().multiplyMatrices(mScale, new THREE.Matrix4().multiplyMatrices(mRot, mTrans));

  const matMap = new Map();
  const bodyParts = cloneMeshesWithTransform(bodyMeshes, bodyMatrix, matMap, opacityOverride);

  // Transform the 4 tire centroids into canonical local -Z forward frame and assign FL, FR, RL, RR
  const localTires = tireCenters.map((c) => c.clone().applyMatrix4(bodyMatrix));
  localTires.sort((a, b) => a.z - b.z);
  const fronts = localTires.slice(0, 2).sort((a, b) => a.x - b.x);
  const rears = localTires.slice(2, 4).sort((a, b) => a.x - b.x);
  const hubs = {
    FL: fronts[0] || new THREE.Vector3(-0.17, 0.07, -0.28),
    FR: fronts[1] || new THREE.Vector3(0.17, 0.07, -0.28),
    RL: rears[0] || new THREE.Vector3(-0.17, 0.07, 0.28),
    RR: rears[1] || new THREE.Vector3(0.17, 0.07, 0.28),
  };

  const cornerBuckets = { FL: [], FR: [], RL: [], RR: [] };
  const caliperBuckets = { FL: [], FR: [], RL: [], RR: [] };
  const nearestCorner = (mesh) => {
    const pos = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).applyMatrix4(bodyMatrix);
    let bestKey = 'FL', bestD = Infinity;
    for (const [k, h] of Object.entries(hubs)) {
      const d = Math.hypot(pos.x - h.x, pos.z - h.z);
      if (d < bestD) { bestD = d; bestKey = k; }
    }
    return bestKey;
  };
  for (const m of wheelMeshes) cornerBuckets[nearestCorner(m)].push(m);
  for (const m of caliperMeshes) caliperBuckets[nearestCorner(m)].push(m);

  const wheels = {};
  for (const [k, h] of Object.entries(hubs)) {
    const wMat = new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z).multiply(bodyMatrix);
    wheels[k] = {
      hub: [h.x, h.y, h.z],
      parts: cloneMeshesWithTransform(cornerBuckets[k], wMat, matMap, opacityOverride),
      caliperParts: cloneMeshesWithTransform(caliperBuckets[k], wMat, matMap, opacityOverride),
    };
  }

  return {
    id: 'race_car_01',
    bodyParts,
    wheels,
    bounds: computeLocalBounds(bodyParts),
    clonedMaterials: [...matMap.values()],
  };
}

/**
 * Extracts assets/subaru_wrx_sti.glb (+X forward -> rotated +Math.PI/2 to -Z forward).
 * Separates WRX-body, spinning tires/rims/discs (FL, FR, RL, RR), and brake calipers,
 * applying translucent bot opacity so the main AI stays in focus.
 */
function extractSubaruBotTemplate(sceneRoot, targetScale = 0.215, opacityOverride = 0.30) {
  sceneRoot.updateMatrixWorld(true);
  const bodyMeshes = [];
  const wheelMeshes = [];
  const caliperMeshes = [];
  const tireGroups = [];

  sceneRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    let cur = obj;
    let chain = '';
    while (cur) {
      chain += ' ' + (cur.name || '').toLowerCase();
      cur = cur.parent;
    }
    if (chain.includes('wrx-body')) {
      bodyMeshes.push(obj);
    } else if (chain.includes('wheelbrake')) {
      caliperMeshes.push(obj);
    } else {
      wheelMeshes.push(obj);
      if ((obj.name || '').toLowerCase().includes('tire') || (obj.parent?.name || '').toLowerCase().includes('tire')) {
        tireGroups.push(obj);
      }
    }
  });

  // Group Tire meshes into the 4 wheel corners in world space before rotation
  const worldTires = [];
  let minWheelY = Infinity;
  for (const m of tireGroups) {
    const box = new THREE.Box3().setFromObject(m);
    if (box.isEmpty()) continue;
    minWheelY = Math.min(minWheelY, box.min.y);
    const c = box.getCenter(new THREE.Vector3());
    const existing = worldTires.find((t) => Math.hypot(t.x - c.x, t.z - c.z) < 0.45);
    if (!existing) worldTires.push(c);
  }
  if (!Number.isFinite(minWheelY)) minWheelY = -0.01;
  const midX = worldTires.length ? worldTires.reduce((s, c) => s + c.x, 0) / worldTires.length : 0;
  const midZ = worldTires.length ? worldTires.reduce((s, c) => s + c.z, 0) / worldTires.length : 0;

  // Subaru WRX STI faces +X in source GLB -> rotate +Math.PI/2 around Y to face -Z
  const mScale = new THREE.Matrix4().makeScale(targetScale, targetScale, targetScale);
  const mRot = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  const mTrans = new THREE.Matrix4().makeTranslation(-midX, -minWheelY, -midZ);
  const bodyMatrix = new THREE.Matrix4().multiplyMatrices(mScale, new THREE.Matrix4().multiplyMatrices(mRot, mTrans));

  const matMap = new Map();
  const bodyParts = cloneMeshesWithTransform(bodyMeshes, bodyMatrix, matMap, opacityOverride);

  const localTires = worldTires.map((c) => c.clone().applyMatrix4(bodyMatrix));
  localTires.sort((a, b) => a.z - b.z);
  const fronts = localTires.slice(0, 2).sort((a, b) => a.x - b.x);
  const rears = localTires.slice(2, 4).sort((a, b) => a.x - b.x);
  const hubs = {
    FL: fronts[0] || new THREE.Vector3(-0.17, 0.08, -0.31),
    FR: fronts[1] || new THREE.Vector3(0.17, 0.08, -0.31),
    RL: rears[0] || new THREE.Vector3(-0.17, 0.08, 0.28),
    RR: rears[1] || new THREE.Vector3(0.17, 0.08, 0.28),
  };

  const cornerBuckets = { FL: [], FR: [], RL: [], RR: [] };
  const caliperBuckets = { FL: [], FR: [], RL: [], RR: [] };
  const nearestCorner = (mesh) => {
    const pos = new THREE.Box3().setFromObject(mesh).getCenter(new THREE.Vector3()).applyMatrix4(bodyMatrix);
    let bestKey = 'FL', bestD = Infinity;
    for (const [k, h] of Object.entries(hubs)) {
      const d = Math.hypot(pos.x - h.x, pos.z - h.z);
      if (d < bestD) { bestD = d; bestKey = k; }
    }
    return bestKey;
  };
  for (const m of wheelMeshes) cornerBuckets[nearestCorner(m)].push(m);
  for (const m of caliperMeshes) caliperBuckets[nearestCorner(m)].push(m);

  const wheels = {};
  for (const [k, h] of Object.entries(hubs)) {
    const wMat = new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z).multiply(bodyMatrix);
    wheels[k] = {
      hub: [h.x, h.y, h.z],
      parts: cloneMeshesWithTransform(cornerBuckets[k], wMat, matMap, opacityOverride),
      caliperParts: cloneMeshesWithTransform(caliperBuckets[k], wMat, matMap, opacityOverride),
    };
  }

  return {
    id: 'subaru_wrx_sti',
    bodyParts,
    wheels,
    bounds: computeLocalBounds(bodyParts),
    clonedMaterials: [...matMap.values()],
  };
}

function VehicleRig({
  template,
  carRefGetter,
  isHero = false,
  isGhost = false,
  isTranslucentBot = false,
  ringRadius = [0.30, 0.38],
}) {
  const rootRef = useRef();
  const bodyGroupRef = useRef();
  const steerFLRef = useRef();
  const steerFRRef = useRef();
  const spinRefs = useRef({ FL: null, FR: null, RL: null, RR: null });
  const ringRef = useRef();
  const brakeLRef = useRef();
  const brakeRRef = useRef();
  const exhaustLRef = useRef();
  const exhaustRRef = useRef();
  const smokeLRef = useRef();
  const smokeRRef = useRef();

  const ghostMat = useMemo(() => {
    if (!isGhost) return null;
    return new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#0891b2',
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.22,
      roughness: 0.3,
      depthWrite: false,
    });
  }, [isGhost]);

  useFrame((state) => {
    const st = carRefGetter();
    const root = rootRef.current;
    if (!root || !st) return;

    root.visible = !(isGhost && (st.crashed || st.offTrack));
    root.position.set(st.x, st.y, st.z);
    root.rotation.set(0, st.yaw, 0);

    if (bodyGroupRef.current) {
      const squat = -st.suspensionCompression * 0.036;
      bodyGroupRef.current.position.y = squat;
      bodyGroupRef.current.rotation.set(st.pitch, 0, -st.roll);
    }

    if (steerFLRef.current) steerFLRef.current.rotation.y = st.steerAngle;
    if (steerFRRef.current) steerFRRef.current.rotation.y = st.steerAngle;

    for (const key of ['FL', 'FR', 'RL', 'RR']) {
      const g = spinRefs.current[key];
      if (g) g.rotation.x = -st.wheelSpin;
    }

    if (ringRef.current) {
      ringRef.current.material.color.set(st.crashed ? '#ef4444' : st.grounded ? '#22d3ee' : '#a855f7');
    }

    if (!isGhost) {
      const braking = st.brakeInput > 0.12 || st.crashed || st.finished;
      for (const bMesh of [brakeLRef.current, brakeRRef.current]) {
        if (!bMesh) continue;
        bMesh.material.opacity = braking ? (isTranslucentBot ? 0.55 : 0.96) : (isTranslucentBot ? 0.15 : 0.32);
        const bs = braking ? 1.35 : 0.85;
        bMesh.scale.set(bs, bs, 1);
      }

      const boosting = !isTranslucentBot && !st.crashed && !st.finished && st.throttleInput > 0.58 && st.forwardSpeed > 3.2;
      const pulse = 0.72 + 0.32 * Math.sin(state.clock.elapsedTime * 38 + (st.slot || 0));
      for (const exMesh of [exhaustLRef.current, exhaustRRef.current]) {
        if (!exMesh) continue;
        exMesh.visible = boosting;
        if (boosting) {
          exMesh.scale.set(0.85, 0.85, pulse * 1.4);
          exMesh.material.opacity = 0.75 * pulse;
        }
      }

      const drifting = !isTranslucentBot && !st.crashed && st.grounded && st.slipIntensity > 0.18;
      for (const smMesh of [smokeLRef.current, smokeRRef.current]) {
        if (!smMesh) continue;
        smMesh.visible = drifting;
        if (drifting) {
          const sScale = 0.75 + st.slipIntensity * 1.1 + 0.15 * Math.sin(state.clock.elapsedTime * 28);
          smMesh.scale.set(sScale, sScale, sScale);
          smMesh.material.opacity = Math.min(0.45, st.slipIntensity * 0.48);
        }
      }
    }
  });

  if (!template) return null;

  const bnd = template.bounds || { halfW: 0.21, rearZ: 0.48, tailY: 0.16, exhaustY: 0.06 };
  const rlHub = template.wheels.RL?.hub || [-0.17, 0.07, 0.28];
  const rrHub = template.wheels.RR?.hub || [0.17, 0.07, 0.28];
  const castShadows = !isGhost && !isTranslucentBot;

  const renderWheelGroup = (key, steerRef) => {
    const wData = template.wheels[key];
    if (!wData) return null;
    return (
      <group position={wData.hub} ref={steerRef}>
        <group ref={(el) => (spinRefs.current[key] = el)}>
          {wData.parts.map((part, i) => (
            <mesh
              key={`${key}_p${i}`}
              geometry={part.geometry}
              material={isGhost ? ghostMat : part.material}
              castShadow={castShadows}
            />
          ))}
        </group>
        {(wData.caliperParts || []).map((part, i) => (
          <mesh
            key={`${key}_cal${i}`}
            geometry={part.geometry}
            material={isGhost ? ghostMat : part.material}
          />
        ))}
      </group>
    );
  };

  return (
    <group ref={rootRef}>
      {isHero && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[ringRadius[0], ringRadius[1], 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}
      <group ref={bodyGroupRef}>
        {template.bodyParts.map((part, i) => (
          <mesh
            key={`body_p${i}`}
            geometry={part.geometry}
            material={isGhost ? ghostMat : part.material}
            castShadow={castShadows}
            receiveShadow={castShadows}
          />
        ))}
        {!isGhost && (
          <>
            <mesh ref={brakeLRef} position={[-bnd.halfW * 0.62, bnd.tailY, bnd.rearZ + 0.004]}>
              <boxGeometry args={[0.055, 0.028, 0.015]} />
              <meshBasicMaterial color="#ff2a3c" transparent opacity={0.35} />
            </mesh>
            <mesh ref={brakeRRef} position={[bnd.halfW * 0.62, bnd.tailY, bnd.rearZ + 0.004]}>
              <boxGeometry args={[0.055, 0.028, 0.015]} />
              <meshBasicMaterial color="#ff2a3c" transparent opacity={0.35} />
            </mesh>
            <mesh
              ref={exhaustLRef}
              position={[-bnd.halfW * 0.30, bnd.exhaustY, bnd.rearZ + 0.035]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.022, 0.09, 8]} />
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.75} />
            </mesh>
            <mesh
              ref={exhaustRRef}
              position={[bnd.halfW * 0.30, bnd.exhaustY, bnd.rearZ + 0.035]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.022, 0.09, 8]} />
              <meshBasicMaterial color="#22d3ee" transparent opacity={0.75} />
            </mesh>
          </>
        )}
      </group>
      {!isGhost && !isTranslucentBot && (
        <>
          <mesh ref={smokeLRef} position={[rlHub[0], 0.04, rlHub[2] + 0.09]} visible={false}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.3} depthWrite={false} />
          </mesh>
          <mesh ref={smokeRRef} position={[rrHub[0], 0.04, rrHub[2] + 0.09]} visible={false}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshBasicMaterial color="#e2e8f0" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        </>
      )}
      {renderWheelGroup('FL', steerFLRef)}
      {renderWheelGroup('FR', steerFRRef)}
      {renderWheelGroup('RL', null)}
      {renderWheelGroup('RR', null)}
    </group>
  );
}

function LidarVisualizer({ envRef, visible }) {
  const lineRef = useRef();
  const numRays = 9;

  const { geometry, posAttr, colAttr } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(numRays * 2 * 3);
    const colors = new Float32Array(numRays * 2 * 3);
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return {
      geometry: geom,
      posAttr: geom.attributes.position,
      colAttr: geom.attributes.color,
    };
  }, []);

  useFrame(() => {
    if (!lineRef.current) return;
    lineRef.current.visible = visible;
    if (!visible) return;
    const env = envRef.current;
    if (!env || !env.hero || !env.heroSensors) return;

    const h = env.hero;
    const hits = env.heroSensors.rayHitPoints;
    const oy = h.y + 0.19;

    for (let i = 0; i < numRays; i++) {
      const pt = hits[i];
      const dist = env.heroSensors.rayDistances[i];
      const vIdx = i * 2;
      posAttr.setXYZ(vIdx, h.x, oy, h.z);
      posAttr.setXYZ(vIdx + 1, pt.x, pt.y + 0.05, pt.z);

      let r = 0.13, g = 0.83, b = 0.93;
      if (dist < 2.2) {
        r = 0.94; g = 0.27; b = 0.27;
      } else if (dist < 5.0) {
        r = 0.96; g = 0.62; b = 0.04;
      }
      colAttr.setXYZ(vIdx, r, g, b);
      colAttr.setXYZ(vIdx + 1, r, g, b);
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  });

  return (
    <lineSegments ref={lineRef} geometry={geometry}>
      <lineBasicMaterial vertexColors transparent opacity={0.78} />
    </lineSegments>
  );
}

function JumpArcTrail({ envRef }) {
  const maxPts = 120;
  const lineRef = useRef();
  const pointsRef = useRef([]);
  const lastEpRef = useRef(0);

  const { geometry, posAttr } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(maxPts * 3);
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setDrawRange(0, 0);
    return { geometry: geom, posAttr: geom.attributes.position };
  }, []);

  useFrame(() => {
    const env = envRef.current;
    if (!env || !env.hero || !lineRef.current) return;
    if (!env.track?.hasJump) {
      lineRef.current.visible = false;
      return;
    }
    lineRef.current.visible = true;
    if (env.episodeNumber !== lastEpRef.current) {
      lastEpRef.current = env.episodeNumber;
      pointsRef.current = [];
      geometry.setDrawRange(0, 0);
    }

    const h = env.hero;
    if (!h.grounded || h.onTakeoffRamp || h.onLandingRamp) {
      const pts = pointsRef.current;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(h.x - last.x, h.y - last.y, h.z - last.z) > 0.18) {
        pts.push({ x: h.x, y: h.y + 0.12, z: h.z });
        if (pts.length > maxPts) pts.shift();
        for (let i = 0; i < pts.length; i++) {
          posAttr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z);
        }
        posAttr.needsUpdate = true;
        geometry.setDrawRange(0, pts.length);
      }
    }
  });

  return (
    <line ref={lineRef} geometry={geometry}>
      <lineBasicMaterial color="#a855f7" transparent opacity={0.9} linewidth={2} />
    </line>
  );
}

function CameraRig({ envRef, cameraMode, trackConfig }) {
  const { camera } = useThree();
  const camCfg = trackConfig.camera;
  const smoothPos = useRef(new THREE.Vector3(...camCfg.overviewPos));
  const smoothLook = useRef(new THREE.Vector3(...camCfg.overviewTarget));
  const orbitRef = useRef();
  const prevTrackRef = useRef(trackConfig.id);

  useEffect(() => {
    if (prevTrackRef.current !== trackConfig.id) {
      prevTrackRef.current = trackConfig.id;
      smoothPos.current.set(...trackConfig.camera.overviewPos);
      smoothLook.current.set(...trackConfig.camera.overviewTarget);
    }
  }, [trackConfig]);

  useFrame((state, delta) => {
    const env = envRef.current;
    if (!env || !env.hero) return;
    if (cameraMode === 'orbit') return;

    const h = env.hero;
    const fx = -Math.sin(h.yaw);
    const fz = -Math.cos(h.yaw);
    const dt = Math.min(delta, 0.05);

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (cameraMode === 'chase') {
      const distBack = (camCfg.chaseBack ?? 2.5) + Math.min(0.95, Math.abs(h.forwardSpeed) * 0.06);
      desiredPos.set(h.x - fx * distBack, h.y + (camCfg.chaseUp ?? 1.15), h.z - fz * distBack);
      desiredLook.set(h.x + fx * (camCfg.lookAhead ?? 2.2), h.y + 0.38, h.z + fz * (camCfg.lookAhead ?? 2.2));
    } else if (cameraMode === 'tv') {
      const ang = state.clock.elapsedTime * 0.18;
      const dist = trackConfig.id === 'japan' ? 6.5 : 4.8;
      desiredPos.set(h.x + Math.cos(ang) * dist, h.y + 2.8, h.z + Math.sin(ang) * dist);
      desiredLook.set(h.x + fx * 1.4, h.y + 0.35, h.z + fz * 1.4);
    } else if (cameraMode === 'hood') {
      desiredPos.set(h.x + fx * 0.14, h.y + 0.44, h.z + fz * 0.14);
      desiredLook.set(h.x + fx * 5.0, h.y + 0.28 + Math.sin(h.pitch) * 1.5, h.z + fz * 5.0);
    } else if (cameraMode === 'drone') {
      const t = state.clock.elapsedTime * 0.10;
      const [cx, , cz] = camCfg.overviewTarget;
      const radius = trackConfig.id === 'japan' ? 28 : 16;
      const height = trackConfig.id === 'japan' ? 22 : 16.5;
      desiredPos.set(
        h.x * 0.55 + cx * 0.45 + Math.sin(t) * radius,
        height,
        h.z * 0.55 + cz * 0.45 + Math.cos(t) * radius
      );
      desiredLook.set(h.x * 0.6 + cx * 0.4, 1.0, h.z * 0.6 + cz * 0.4);
    }

    const targetFov = cameraMode === 'chase' || cameraMode === 'hood' ? 48 + Math.min(7.5, Math.abs(h.forwardSpeed) * 0.48) : 48;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, 6 * dt);
      camera.updateProjectionMatrix();
    }

    const alpha = 1 - Math.exp(-9.0 * dt);
    smoothPos.current.lerp(desiredPos, alpha);
    smoothLook.current.lerp(desiredLook, alpha);
    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothLook.current);
  });

  return cameraMode === 'orbit' ? (
    <OrbitControls
      ref={orbitRef}
      target={camCfg.overviewTarget}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.03}
    />
  ) : null;
}

function RaceWorld({
  envRef,
  trackId,
  heroSlot,
  heroCarModel,
  botCarModel,
  botOpacity = 0.30,
  cameraMode,
  showRays,
  showGhosts,
  simSpeed,
  isPaused,
  onFrameTick,
}) {
  const trackConfig = useMemo(() => getTrackConfig(trackId), [trackId]);
  const trackGltf = useGLTF(trackConfig.glbUrl);
  const raceCarGltf = useGLTF('/assets/race_car_01.glb');
  const subaruGltf = useGLTF('/assets/subaru_wrx_sti.glb');
  const dirLightRef = useRef();

  const { trackGroup, heroTemplates, botTemplates, legacyTemplates } = useMemo(() => {
    const cloned = trackGltf.scene.clone(true);
    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      const matNames = Array.isArray(obj.material)
        ? obj.material.map((m) => (m?.name || '').toLowerCase())
        : [(obj.material?.name || '').toLowerCase()];
      const isSky = matNames.some((mn) => mn.includes('sky') || mn.includes('cloud') || mn.includes('bg'));
      const hasAlpha = matNames.some((mn) => mn.includes('leaf') || mn.includes('tree') || mn.includes('ad_'));
      if (hasAlpha && obj.material && !Array.isArray(obj.material)) {
        obj.material.alphaTest = 0.32;
      }
      obj.castShadow = !isSky;
      obj.receiveShadow = !isSky;
    });

    const legTmpls = {};
    if (trackConfig.id === 'stunt' && trackConfig.startingSlots) {
      for (const s of trackConfig.startingSlots) {
        legTmpls[s.slot] = extractLegacyVehicleTemplate(cloned, s.carName, s.wheelName);
      }
    }

    const scale = trackConfig.vehicleScale ?? 0.215;
    // Solid Main AI template(s)
    const heroes = {
      race_car_01: extractRaceCar01Template(raceCarGltf.scene, scale, null),
      subaru_wrx_sti: extractSubaruBotTemplate(subaruGltf.scene, scale, null),
    };
    // Translucent low-opacity Bot templates so user focus locks on Main AI
    const bots = {
      subaru_wrx_sti: extractSubaruBotTemplate(subaruGltf.scene, scale, botOpacity),
      race_car_01: extractRaceCar01Template(raceCarGltf.scene, scale, botOpacity),
    };

    return { trackGroup: cloned, heroTemplates: heroes, botTemplates: bots, legacyTemplates: legTmpls };
  }, [trackGltf, raceCarGltf, subaruGltf, trackConfig]);

  // Live update bot opacity without rebuilding geometry buffers
  useEffect(() => {
    for (const tmpl of Object.values(botTemplates)) {
      for (const mat of tmpl.clonedMaterials || []) {
        mat.opacity = botOpacity;
        mat.depthWrite = botOpacity >= 0.85;
      }
    }
  }, [botTemplates, botOpacity]);

  useEffect(() => {
    if (envRef.current?.track && trackGroup) {
      envRef.current.track.attachGLBScene(trackGroup, THREE);
    }
  }, [envRef, trackGroup]);

  useEffect(() => {
    if (dirLightRef.current) {
      const [tx, ty, tz] = trackConfig.camera.overviewTarget;
      dirLightRef.current.target.position.set(tx, ty, tz);
      dirLightRef.current.target.updateMatrixWorld();
    }
  }, [trackConfig]);

  const accumRef = useRef(0);
  useEffect(() => {
    accumRef.current = 0;
  }, [trackConfig.id]);

  useFrame((_, delta) => {
    const env = envRef.current;
    if (!env) return;
    if (!isPaused) {
      const clampedDelta = Math.min(delta, 0.05);
      accumRef.current += clampedDelta * simSpeed;
      const fixedDt = 1 / 60;
      let steps = 0;
      const maxStepsPerFrame = Math.min(60, Math.ceil(simSpeed * 3));
      while (accumRef.current >= fixedDt && steps < maxStepsPerFrame) {
        env.stepTick();
        accumRef.current -= fixedDt;
        steps++;
      }
    }
    onFrameTick();
  });

  const activeHeroSlot = heroSlot ?? envRef.current?.config?.heroSlot ?? 4;
  const activeHeroModel = heroCarModel || DEFAULT_CAR_MODEL;
  const activeBotModel = botCarModel || DEFAULT_BOT_MODEL;

  const heroTemplate =
    activeHeroModel === 'f1_legacy' && legacyTemplates[activeHeroSlot]
      ? legacyTemplates[activeHeroSlot]
      : heroTemplates[activeHeroModel] || heroTemplates.race_car_01;

  const slots = envRef.current?.track?.startingSlots || trackConfig.startingSlots || [];
  const rivalSlots = useMemo(() => {
    return slots
      .filter((s) => s.slot !== activeHeroSlot)
      .map((s, idx) => {
        const tmpl =
          activeBotModel === 'f1_legacy' && legacyTemplates[s.slot]
            ? legacyTemplates[s.slot]
            : botTemplates[activeBotModel] || botTemplates.subaru_wrx_sti;
        return { idx, slot: s.slot, template: tmpl };
      });
  }, [slots, activeHeroSlot, activeBotModel, botTemplates, legacyTemplates]);

  const ghostSlots = useMemo(() => [0, 1, 2, 3], []);
  const isJapan = trackConfig.id === 'japan';
  const ringRadius = isJapan ? [0.28, 0.36] : [0.40, 0.50];

  return (
    <>
      <color attach="background" args={['#0b1322']} />
      <fog attach="fog" args={['#0b1322', isJapan ? 78 : 36, isJapan ? 210 : 92]} />
      <ambientLight intensity={isJapan ? 0.90 : 0.76} />
      <hemisphereLight args={['#bae6fd', '#1e293b', 0.78]} />
      <directionalLight
        ref={dirLightRef}
        position={isJapan ? [82, 54, -22] : [18, 28, 16]}
        intensity={1.55}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={isJapan ? -58 : -26}
        shadow-camera-right={isJapan ? 58 : 26}
        shadow-camera-top={isJapan ? 42 : 26}
        shadow-camera-bottom={isJapan ? -42 : -26}
        shadow-camera-near={2}
        shadow-camera-far={isJapan ? 170 : 75}
      />

      <primitive object={trackGroup} />

      <VehicleRig
        template={heroTemplate}
        carRefGetter={() => envRef.current?.hero}
        isHero={true}
        ringRadius={ringRadius}
      />

      {rivalSlots.map((r) => (
        <VehicleRig
          key={`rival_${r.slot}_${trackConfig.id}_${activeBotModel}`}
          template={r.template}
          carRefGetter={() => envRef.current?.rivals?.[r.idx]}
          isTranslucentBot={activeBotModel !== 'f1_legacy'}
        />
      ))}

      {showGhosts &&
        ghostSlots.map((gIdx) => (
          <VehicleRig
            key={`ghost_${gIdx}_${trackConfig.id}`}
            template={heroTemplate}
            carRefGetter={() => envRef.current?.ghosts?.[gIdx]}
            isGhost={true}
          />
        ))}

      <LidarVisualizer envRef={envRef} visible={showRays} />
      <JumpArcTrail envRef={envRef} />
      <CameraRig envRef={envRef} cameraMode={cameraMode} trackConfig={trackConfig} />
    </>
  );
}

export function TrackCanvas({
  envRef,
  trackId = DEFAULT_TRACK_ID,
  heroSlot,
  heroCarModel = DEFAULT_CAR_MODEL,
  botCarModel = DEFAULT_BOT_MODEL,
  botOpacity = 0.30,
  cameraMode,
  showRays,
  showGhosts,
  simSpeed,
  isPaused,
  onFrameTick,
}) {
  const cfg = getTrackConfig(trackId);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: cfg.camera.overviewPos, fov: 48, near: 0.1, far: 360 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <React.Suspense fallback={null}>
        <RaceWorld
          envRef={envRef}
          trackId={trackId}
          heroSlot={heroSlot}
          heroCarModel={heroCarModel}
          botCarModel={botCarModel}
          botOpacity={botOpacity}
          cameraMode={cameraMode}
          showRays={showRays}
          showGhosts={showGhosts}
          simSpeed={simSpeed}
          isPaused={isPaused}
          onFrameTick={onFrameTick}
        />
      </React.Suspense>
    </Canvas>
  );
}

useGLTF.preload('/assets/kartrider_wkc_r07_japan.glb');
useGLTF.preload('/assets/race_car_01.glb');
useGLTF.preload('/assets/subaru_wrx_sti.glb');
