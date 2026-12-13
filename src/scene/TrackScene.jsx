import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { GLB_STARTING_SLOTS } from '../sim/trackGeometry.js';

const CAR_TEMPLATE_NAMES = GLB_STARTING_SLOTS.map((s) => ({
  slot: s.slot,
  carName: s.carName,
  wheelName: s.wheelName,
  colorHex: s.colorHex,
}));

/**
 * Splits a merged 4-wheel GLB mesh into 4 independent centered wheel geometries (FL, FR, RL, RR)
 * preserving positions, normals, and palette UVs so each wheel spins & steers accurately.
 */
function extractVehicleTemplate(sceneRoot, carNodeName, wheelNodeName) {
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
    wheels[key] = { geometry: g, hub };
  }

  return {
    bodyGeometry: bodyGeom,
    bodyMaterial: carMesh.material,
    wheelMaterial: wheelMesh.material,
    wheels,
  };
}

function VehicleRig({ template, carRefGetter, isHero = false, isGhost = false }) {
  const rootRef = useRef();
  const bodyGroupRef = useRef();
  const steerFLRef = useRef();
  const steerFRRef = useRef();
  const spinRefs = useRef({ FL: null, FR: null, RL: null, RR: null });
  const ringRef = useRef();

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

  useFrame(() => {
    const st = carRefGetter();
    const root = rootRef.current;
    if (!root || !st) return;

    root.visible = !(isGhost && (st.crashed || st.offTrack));
    root.position.set(st.x, st.y, st.z);
    root.rotation.set(0, st.yaw, 0);

    if (bodyGroupRef.current) {
      const squat = -st.suspensionCompression * 0.045;
      bodyGroupRef.current.position.y = squat;
      bodyGroupRef.current.rotation.set(st.pitch, 0, -st.roll);
    }

    if (steerFLRef.current) steerFLRef.current.rotation.y = st.steerAngle;
    if (steerFRRef.current) steerFRRef.current.rotation.y = st.steerAngle;

    for (const key of ['FL', 'FR', 'RL', 'RR']) {
      const m = spinRefs.current[key];
      if (m) m.rotation.x = -st.wheelSpin;
    }

    if (ringRef.current) {
      ringRef.current.material.color.set(st.crashed ? '#ef4444' : st.grounded ? '#22d3ee' : '#a855f7');
    }
  });

  if (!template) return null;

  const bMat = isGhost ? ghostMat : template.bodyMaterial;
  const wMat = isGhost ? ghostMat : template.wheelMaterial;

  return (
    <group ref={rootRef}>
      {isHero && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.42, 0.52, 32]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      )}
      <group ref={bodyGroupRef}>
        <mesh
          geometry={template.bodyGeometry}
          material={bMat}
          castShadow={!isGhost}
          receiveShadow={!isGhost}
        />
      </group>
      <group position={template.wheels.FL.hub} ref={steerFLRef}>
        <mesh
          ref={(el) => (spinRefs.current.FL = el)}
          geometry={template.wheels.FL.geometry}
          material={wMat}
          castShadow={!isGhost}
        />
      </group>
      <group position={template.wheels.FR.hub} ref={steerFRRef}>
        <mesh
          ref={(el) => (spinRefs.current.FR = el)}
          geometry={template.wheels.FR.geometry}
          material={wMat}
          castShadow={!isGhost}
        />
      </group>
      <group position={template.wheels.RL.hub}>
        <mesh
          ref={(el) => (spinRefs.current.RL = el)}
          geometry={template.wheels.RL.geometry}
          material={wMat}
          castShadow={!isGhost}
        />
      </group>
      <group position={template.wheels.RR.hub}>
        <mesh
          ref={(el) => (spinRefs.current.RR = el)}
          geometry={template.wheels.RR.geometry}
          material={wMat}
          castShadow={!isGhost}
        />
      </group>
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
    const oy = h.y + 0.22;

    for (let i = 0; i < numRays; i++) {
      const pt = hits[i];
      const dist = env.heroSensors.rayDistances[i];
      const vIdx = i * 2;
      posAttr.setXYZ(vIdx, h.x, oy, h.z);
      posAttr.setXYZ(vIdx + 1, pt.x, pt.y + 0.06, pt.z);

      let r = 0.13, g = 0.83, b = 0.93;
      if (dist < 2.2) {
        r = 0.94; g = 0.27; b = 0.27;
      } else if (dist < 4.8) {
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

function CameraRig({ envRef, cameraMode }) {
  const { camera } = useThree();
  const smoothPos = useRef(new THREE.Vector3(0, 8, 18));
  const smoothLook = useRef(new THREE.Vector3(0, 0.8, 4));
  const orbitRef = useRef();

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
      const distBack = 3.5 + Math.min(1.1, Math.abs(h.forwardSpeed) * 0.08);
      desiredPos.set(h.x - fx * distBack, h.y + 1.65, h.z - fz * distBack);
      desiredLook.set(h.x + fx * 3.2, h.y + 0.45, h.z + fz * 3.2);
    } else if (cameraMode === 'hood') {
      desiredPos.set(h.x + fx * 0.15, h.y + 0.62, h.z + fz * 0.15);
      desiredLook.set(h.x + fx * 5.0, h.y + 0.35 + Math.sin(h.pitch) * 1.5, h.z + fz * 5.0);
    } else if (cameraMode === 'drone') {
      const t = state.clock.elapsedTime * 0.12;
      desiredPos.set(h.x * 0.45 + Math.sin(t) * 16, 16.5, h.z * 0.45 + Math.cos(t) * 16);
      desiredLook.set(h.x * 0.5, 1.0, h.z * 0.5);
    }

    const alpha = 1 - Math.exp(-8.5 * dt);
    smoothPos.current.lerp(desiredPos, alpha);
    smoothLook.current.lerp(desiredLook, alpha);
    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothLook.current);
  });

  return cameraMode === 'orbit' ? (
    <OrbitControls ref={orbitRef} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2 - 0.04} />
  ) : null;
}

function RaceWorld({ envRef, heroSlot, cameraMode, showRays, showGhosts, simSpeed, isPaused, onFrameTick }) {
  const gltf = useGLTF('/assets/low_poly_race_track.glb');

  const { trackGroup, templates } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    const tmpls = {};
    for (const def of CAR_TEMPLATE_NAMES) {
      tmpls[def.slot] = extractVehicleTemplate(cloned, def.carName, def.wheelName);
    }

    return { trackGroup: cloned, templates: tmpls };
  }, [gltf]);

  useEffect(() => {
    if (envRef.current?.track && trackGroup) {
      envRef.current.track.attachGLBScene(trackGroup, THREE);
    }
  }, [envRef, trackGroup]);

  const accumRef = useRef(0);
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
  const heroTemplate = templates[activeHeroSlot] || templates[1];

  const rivalSlots = useMemo(() => {
    return GLB_STARTING_SLOTS.filter((s) => s.slot !== activeHeroSlot).map((s, idx) => ({
      idx,
      slot: s.slot,
      template: templates[s.slot],
    }));
  }, [activeHeroSlot, templates]);

  const ghostSlots = useMemo(() => [0, 1, 2, 3, 4], []);

  return (
    <>
      <color attach="background" args={['#0b1322']} />
      <fog attach="fog" args={['#0b1322', 36, 92]} />
      <ambientLight intensity={0.72} />
      <hemisphereLight args={['#93c5fd', '#1e293b', 0.65]} />
      <directionalLight
        position={[18, 28, 16]}
        intensity={1.55}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-26}
        shadow-camera-right={26}
        shadow-camera-top={26}
        shadow-camera-bottom={-26}
        shadow-camera-near={2}
        shadow-camera-far={75}
      />

      <primitive object={trackGroup} />

      <VehicleRig
        template={heroTemplate}
        carRefGetter={() => envRef.current?.hero}
        isHero={true}
      />

      {rivalSlots.map((r) => (
        <VehicleRig
          key={`rival_${r.slot}`}
          template={r.template}
          carRefGetter={() => envRef.current?.rivals?.[r.idx]}
        />
      ))}

      {showGhosts &&
        ghostSlots.map((gIdx) => (
          <VehicleRig
            key={`ghost_${gIdx}`}
            template={heroTemplate}
            carRefGetter={() => envRef.current?.ghosts?.[gIdx]}
            isGhost={true}
          />
        ))}

      <LidarVisualizer envRef={envRef} visible={showRays} />
      <JumpArcTrail envRef={envRef} />
      <CameraRig envRef={envRef} cameraMode={cameraMode} />
    </>
  );
}

export function TrackCanvas({ envRef, heroSlot, cameraMode, showRays, showGhosts, simSpeed, isPaused, onFrameTick }) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 8, 18], fov: 48, near: 0.1, far: 180 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <React.Suspense fallback={null}>
        <RaceWorld
          envRef={envRef}
          heroSlot={heroSlot}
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

useGLTF.preload('/assets/low_poly_race_track.glb');
