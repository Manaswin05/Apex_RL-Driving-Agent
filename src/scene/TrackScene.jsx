import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import {
  CAR_PACK_MODELS,
  DEFAULT_CAR_MODEL,
  DEFAULT_TRACK_ID,
  getTrackConfig,
} from '../sim/trackGeometry.js';

/**
 * Splits a merged 4-wheel GLB mesh (low_poly_race_track.glb) into body + 4 independent
 * centered wheel parts (FL, FR, RL, RR) normalized to face -Z with y_min = 0.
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

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = wIdx ? wIdx.getX(t * 3) : t * 3;
    const i1 = wIdx ? wIdx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = wIdx ? wIdx.getX(t * 3 + 2) : t * 3 + 2;

    v0.fromBufferAttribute(wPos, i0).applyMatrix4(wMat);
    v1.fromBufferAttribute(wPos, i1).applyMatrix4(wMat);
    v2.fromBufferAttribute(wPos, i2).applyMatrix4(wMat);

    const triCx = (v0.x + v1.x + v2.x) / 3 - cx;
    const triCz = (v0.z + v1.z + v2.z) / 3 - cz;
    const key = (triCz < 0 ? 'F' : 'R') + (triCx < 0 ? 'L' : 'R');
    const b = quadBuckets[key];

    const verts = [
      { v: v0, idx: i0 },
      { v: v1, idx: i1 },
      { v: v2, idx: i2 },
    ];
    for (const item of verts) {
      const lx = item.v.x - cx;
      const ly = item.v.y - y0;
      const lz = item.v.z - cz;
      b.pos.push(lx, ly, lz);
      b.sumX += lx;
      b.sumY += ly;
      b.sumZ += lz;
      b.cnt++;

      if (wNorm) {
        nVec.fromBufferAttribute(wNorm, item.idx).applyMatrix3(normalMat).normalize();
        b.norm.push(nVec.x, nVec.y, nVec.z);
      }
      if (wUv) {
        b.uv.push(wUv.getX(item.idx), wUv.getY(item.idx));
      }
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
    if (b.norm.length === b.pos.length) {
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.norm), 3));
    } else {
      g.computeVertexNormals();
    }
    if (b.uv.length > 0) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
    }
    wheels[key] = { hub, parts: [{ geometry: g, material: wheelMesh.material }] };
  }

  return {
    id: carNodeName,
    bodyParts: [{ geometry: bodyGeom, material: carMesh.material }],
    wheels,
  };
}

/**
 * Extracts all 10 multi-material animated passenger vehicles from generic_passenger_car_pack.glb.
 * Groups each body node with its 4 nearest independent wheel pivots (bypassing duplicate GLTF names),
 * aligns radially-inward forward axis to local -Z, grounds wheel bottoms to y = 0, and scales to track.
 */
function extractCarPackTemplates(carPackScene, targetScale = 0.22) {
  carPackScene.updateMatrixWorld(true);
  const rootGroup = carPackScene.getObjectByName('RootNode') || carPackScene.children[0] || carPackScene;

  const bodyNodes = [];
  const wheelNodes = [];

  for (const child of rootGroup.children) {
    const low = (child.name || '').toLowerCase();
    const box = new THREE.Box3().setFromObject(child);
    if (box.isEmpty()) continue;
    const center = box.getCenter(new THREE.Vector3());
    if (low.includes('body')) {
      bodyNodes.push({ node: child, lowName: low, box, center });
    } else if (low.includes('wheel')) {
      wheelNodes.push({ node: child, lowName: low, box, center });
    }
  }

  const cloneTransformedParts = (rootNode, transformMatrix) => {
    const parts = [];
    rootNode.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry) return;
      const g = obj.geometry.clone();
      const mat = new THREE.Matrix4().multiplyMatrices(transformMatrix, obj.matrixWorld);
      g.applyMatrix4(mat);
      if (!g.attributes.normal) g.computeVertexNormals();
      parts.push({ geometry: g, material: obj.material });
    });
    return parts;
  };

  const templates = {};
  for (const spec of CAR_PACK_MODELS) {
    const bEntry = bodyNodes.find((b) => b.lowName.includes(spec.bodyMatch));
    if (!bEntry) continue;

    // Pair body with its 4 nearest wheel nodes in XZ
    const myWheels = [...wheelNodes]
      .sort(
        (a, b) =>
          Math.hypot(a.center.x - bEntry.center.x, a.center.z - bEntry.center.z) -
          Math.hypot(b.center.x - bEntry.center.x, b.center.z - bEntry.center.z)
      )
      .slice(0, 4);
    if (myWheels.length < 4) continue;

    const midX = myWheels.reduce((s, w) => s + w.center.x, 0) / 4;
    const midZ = myWheels.reduce((s, w) => s + w.center.z, 0) / 4;
    const minWheelY = Math.min(...myWheels.map((w) => w.box.min.y));

    // All 10 turntable cars face radially inward toward (0,0,0)
    const fLen = Math.hypot(-midX, -midZ) || 1;
    const fx = -midX / fLen;
    const fz = -midZ / fLen;
    const rotY = Math.atan2(fx, -fz);

    const mScale = new THREE.Matrix4().makeScale(targetScale, targetScale, targetScale);
    const mRot = new THREE.Matrix4().makeRotationY(rotY);
    const mTrans = new THREE.Matrix4().makeTranslation(-midX, -minWheelY, -midZ);
    const bodyMatrix = new THREE.Matrix4().multiplyMatrices(mScale, new THREE.Matrix4().multiplyMatrices(mRot, mTrans));

    const bodyParts = cloneTransformedParts(bEntry.node, bodyMatrix);
    const localBox = new THREE.Box3();
    for (const part of bodyParts) {
      part.geometry.computeBoundingBox();
      if (part.geometry.boundingBox) localBox.union(part.geometry.boundingBox);
    }
    const halfW = Math.max(0.14, 0.5 * (localBox.max.x - localBox.min.x));
    const rearZ = localBox.max.z;
    const tailY = Math.max(0.10, localBox.min.y + 0.38 * (localBox.max.y - localBox.min.y));
    const exhaustY = Math.max(0.05, localBox.min.y + 0.04);

    const transformedWheels = myWheels.map((w) => {
      const localHub = w.center.clone().applyMatrix4(bodyMatrix);
      return { w, localHub };
    });

    // Sort front (-Z) vs rear (+Z), left (-X) vs right (+X)
    transformedWheels.sort((a, b) => a.localHub.z - b.localHub.z);
    const fronts = transformedWheels.slice(0, 2).sort((a, b) => a.localHub.x - b.localHub.x);
    const rears = transformedWheels.slice(2, 4).sort((a, b) => a.localHub.x - b.localHub.x);
    const slotPairs = [
      ['FL', fronts[0]],
      ['FR', fronts[1]],
      ['RL', rears[0]],
      ['RR', rears[1]],
    ];

    const wheels = {};
    for (const [key, item] of slotPairs) {
      const { localHub, w } = item;
      const wMat = new THREE.Matrix4()
        .makeTranslation(-localHub.x, -localHub.y, -localHub.z)
        .multiply(bodyMatrix);
      wheels[key] = {
        hub: [localHub.x, localHub.y, localHub.z],
        parts: cloneTransformedParts(w.node, wMat),
      };
    }

    templates[spec.id] = {
      id: spec.id,
      bodyParts,
      wheels,
      bounds: { halfW, rearZ, tailY, exhaustY },
    };
  }

  return templates;
}

function VehicleRig({ template, carRefGetter, isHero = false, isGhost = false, ringRadius = [0.32, 0.40] }) {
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
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.28,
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
      const squat = -st.suspensionCompression * 0.038;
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
        bMesh.material.opacity = braking ? 0.96 : 0.32;
        const bs = braking ? 1.35 : 0.85;
        bMesh.scale.set(bs, bs, 1);
      }

      const boosting = !st.crashed && !st.finished && st.throttleInput > 0.58 && st.forwardSpeed > 3.2;
      const pulse = 0.72 + 0.32 * Math.sin(state.clock.elapsedTime * 38 + (st.slot || 0));
      for (const exMesh of [exhaustLRef.current, exhaustRRef.current]) {
        if (!exMesh) continue;
        exMesh.visible = boosting;
        if (boosting) {
          exMesh.scale.set(0.85, 0.85, pulse * 1.4);
          exMesh.material.opacity = 0.75 * pulse;
        }
      }

      const drifting = !st.crashed && st.grounded && st.slipIntensity > 0.18;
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

  const bnd = template.bounds || { halfW: 0.18, rearZ: 0.44, tailY: 0.14, exhaustY: 0.06 };
  const rlHub = template.wheels.RL?.hub || [-0.16, 0.07, 0.28];
  const rrHub = template.wheels.RR?.hub || [0.16, 0.07, 0.28];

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
              castShadow={!isGhost}
            />
          ))}
        </group>
      </group>
    );
  };

  return (
    <group ref={rootRef}>
      {isHero && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[ringRadius[0], ringRadius[1], 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>
      )}
      <group ref={bodyGroupRef}>
        {template.bodyParts.map((part, i) => (
          <mesh
            key={`body_p${i}`}
            geometry={part.geometry}
            material={isGhost ? ghostMat : part.material}
            castShadow={!isGhost}
            receiveShadow={!isGhost}
          />
        ))}
        {!isGhost && (
          <>
            <mesh ref={brakeLRef} position={[-bnd.halfW * 0.62, bnd.tailY, bnd.rearZ + 0.004]}>
              <boxGeometry args={[0.06, 0.032, 0.015]} />
              <meshBasicMaterial color="#ff2a3c" transparent opacity={0.35} />
            </mesh>
            <mesh ref={brakeRRef} position={[bnd.halfW * 0.62, bnd.tailY, bnd.rearZ + 0.004]}>
              <boxGeometry args={[0.06, 0.032, 0.015]} />
              <meshBasicMaterial color="#ff2a3c" transparent opacity={0.35} />
            </mesh>
            <mesh
              ref={exhaustLRef}
              position={[-bnd.halfW * 0.30, bnd.exhaustY, bnd.rearZ + 0.035]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.022, 0.09, 8]} />
              <meshBasicMaterial color={isHero ? '#22d3ee' : '#f97316'} transparent opacity={0.7} />
            </mesh>
            <mesh
              ref={exhaustRRef}
              position={[bnd.halfW * 0.30, bnd.exhaustY, bnd.rearZ + 0.035]}
              rotation={[Math.PI / 2, 0, 0]}
              visible={false}
            >
              <coneGeometry args={[0.022, 0.09, 8]} />
              <meshBasicMaterial color={isHero ? '#22d3ee' : '#f97316'} transparent opacity={0.7} />
            </mesh>
          </>
        )}
      </group>
      {!isGhost && (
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
  cameraMode,
  showRays,
  showGhosts,
  simSpeed,
  isPaused,
  onFrameTick,
}) {
  const trackConfig = useMemo(() => getTrackConfig(trackId), [trackId]);
  const trackGltf = useGLTF(trackConfig.glbUrl);
  const carPackGltf = useGLTF('/assets/generic_passenger_car_pack.glb');
  const dirLightRef = useRef();

  const { trackGroup, packTemplates, legacyTemplates } = useMemo(() => {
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

    const packTmpls = extractCarPackTemplates(carPackGltf.scene, trackConfig.vehicleScale ?? 0.22);
    return { trackGroup: cloned, packTemplates: packTmpls, legacyTemplates: legTmpls };
  }, [trackGltf, carPackGltf, trackConfig]);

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
  const heroTemplate =
    activeHeroModel === 'f1_legacy' && legacyTemplates[activeHeroSlot]
      ? legacyTemplates[activeHeroSlot]
      : packTemplates[activeHeroModel] || packTemplates.sport || Object.values(packTemplates)[0];

  const slots = envRef.current?.track?.startingSlots || trackConfig.startingSlots || [];
  const allPackIds = useMemo(
    () => CAR_PACK_MODELS.map((m) => m.id).filter((m) => m !== activeHeroModel),
    [activeHeroModel]
  );
  const rivalSlots = useMemo(() => {
    const fallbackPool = Object.values(packTemplates);
    return slots
      .filter((s) => s.slot !== activeHeroSlot)
      .map((s, idx) => {
        const modelId = allPackIds[idx % allPackIds.length];
        const tmpl =
          activeHeroModel === 'f1_legacy' && legacyTemplates[s.slot]
            ? legacyTemplates[s.slot]
            : packTemplates[modelId] || fallbackPool[idx % Math.max(1, fallbackPool.length)];
        return { idx, slot: s.slot, modelId, template: tmpl };
      });
  }, [slots, activeHeroSlot, activeHeroModel, packTemplates, legacyTemplates, allPackIds]);

  const ghostSlots = useMemo(() => [0, 1, 2, 3, 4], []);
  const isJapan = trackConfig.id === 'japan';
  const ringRadius = isJapan ? [0.28, 0.36] : [0.40, 0.50];

  return (
    <>
      <color attach="background" args={['#0b1322']} />
      <fog attach="fog" args={['#0b1322', isJapan ? 78 : 36, isJapan ? 210 : 92]} />
      <ambientLight intensity={isJapan ? 0.85 : 0.72} />
      <hemisphereLight args={['#bae6fd', '#1e293b', 0.72]} />
      <directionalLight
        ref={dirLightRef}
        position={isJapan ? [82, 54, -22] : [18, 28, 16]}
        intensity={1.45}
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
          key={`rival_${r.slot}_${trackConfig.id}`}
          template={r.template}
          carRefGetter={() => envRef.current?.rivals?.[r.idx]}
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
useGLTF.preload('/assets/generic_passenger_car_pack.glb');
