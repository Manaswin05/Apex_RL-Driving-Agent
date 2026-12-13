import { computeVehicleSensors } from './sensors.js';
import { DEFAULT_BOT_MODEL, DEFAULT_CAR_MODEL } from './trackGeometry.js';
import {
  clamp,
  createInitialVehicleState,
  normalizeAngle,
  resolveCarToCarCollisions,
  stepVehiclePhysics,
} from './vehiclePhysics.js';

const DIFFICULTY_SPEED_MULT = {
  casual: 0.72,
  pro: 0.87,
  champion: 0.98,
};

export class RaceEnvironment {
  constructor(track, agent, config = {}, onEpisodeEnd = null) {
    this.track = track;
    this.agent = agent;
    this.onEpisodeEnd = onEpisodeEnd;
    this.config = {
      heroSlot: config.heroSlot ?? 4,
      heroCarModel: config.heroCarModel ?? DEFAULT_CAR_MODEL,
      botCarModel: config.botCarModel ?? DEFAULT_BOT_MODEL,
      rivalDifficulty: config.rivalDifficulty ?? 'pro',
      numGhostLearners: config.numGhostLearners ?? 4,
      evalDeterministic: config.evalDeterministic ?? false,
    };

    this.episodeNumber = 1;
    this.simTime = 0;
    this.physicsStepCount = 0;
    this.fixedDt = 1 / 60;
    this.actionRepeat = 4;

    this.completedTrajectories = [];
    this.totalBufferedSteps = 0;
    this.ppoBatchSize = 768;
    this.lastEventBanner = null;
    this.rivalPersonalities = [];

    this.resetEpisode();
  }

  setOnEpisodeEnd(cb) {
    this.onEpisodeEnd = cb;
  }

  resetEpisode() {
    this.simTime = 0;
    this.physicsStepCount = 0;

    const slots = this.track.startingSlots;
    const heroSlotIdx = clamp(this.config.heroSlot - 1, 0, slots.length - 1);
    const heroSpawn = slots[heroSlotIdx];

    this.hero = createInitialVehicleState(
      'hero',
      heroSpawn.slot,
      heroSpawn.x,
      heroSpawn.y,
      heroSpawn.z,
      heroSpawn.yaw,
      this.track,
      this.config.heroCarModel || heroSpawn.carModelId
    );

    const botModel = this.config.botCarModel || DEFAULT_BOT_MODEL;

    this.rivals = [];
    this.rivalPersonalities = [];
    const baseMult = DIFFICULTY_SPEED_MULT[this.config.rivalDifficulty] ?? 0.87;
    const totalRivals = Math.max(1, slots.length - 1);
    let rIdx = 0;
    for (let i = 0; i < slots.length; i++) {
      if (i === heroSlotIdx) continue;
      const sp = slots[i];
      const car = createInitialVehicleState(
        `rival_${sp.slot}`,
        sp.slot,
        sp.x,
        sp.y,
        sp.z,
        sp.yaw,
        this.track,
        botModel
      );
      this.rivals.push(car);
      const centerNorm = (rIdx - (totalRivals - 1) * 0.5) / Math.max(1, totalRivals * 0.5);
      this.rivalPersonalities.push({
        speedScale: clamp(baseMult + centerNorm * 0.05, 0.65, 1.01),
        laneOffset: (rIdx % 2 === 0 ? -0.34 : 0.34),
      });
      rIdx++;
    }

    const allRaceCars = [this.hero, ...this.rivals];
    this.heroSensors = computeVehicleSensors(this.hero, allRaceCars, this.track);
    this.heroStream = this.createLearnerStream(this.hero, this.heroSensors);

    this.ghosts = [];
    this.ghostStreams = [];
    for (let g = 0; g < this.config.numGhostLearners; g++) {
      const sp = slots[(g + 1) % slots.length];
      const gCar = createInitialVehicleState(
        `ghost_${g}`,
        sp.slot,
        sp.x,
        sp.y,
        sp.z,
        sp.yaw,
        this.track,
        this.hero.carModelId
      );
      this.ghosts.push(gCar);
      const gSens = computeVehicleSensors(gCar, this.rivals, this.track);
      this.ghostStreams.push(this.createLearnerStream(gCar, gSens));
    }

    this.updateStandings();
  }

  createLearnerStream(car, initialSens) {
    return {
      car,
      transitions: [],
      epReward: 0,
      prevRank: car.rank,
      prevProgress: car.totalProgress,
      awardedLaunch: false,
      awardedLand: false,
      prevObs: initialSens.obs,
      prevRawAction: new Float32Array(2),
      prevLogProb: 0,
      prevValue: 0,
      lastInput: { steer: 0, throttle: 0, brake: 0 },
      hasPendingTransition: false,
    };
  }

  stepTick() {
    const dt = this.fixedDt;
    const isDecisionStep = this.physicsStepCount % this.actionRepeat === 0;
    const raceCars = [this.hero, ...this.rivals];
    const physCfg = this.track.physicsConfig;

    if (this.lastEventBanner) {
      this.lastEventBanner.ttl -= dt;
      if (this.lastEventBanner.ttl <= 0) this.lastEventBanner = null;
    }

    if (isDecisionStep) {
      this.heroSensors = computeVehicleSensors(this.hero, raceCars, this.track);
      this.commitPendingTransition(this.heroStream, this.heroSensors.obs, false);
      const act = this.agent.act(this.heroSensors.obs, this.config.evalDeterministic);
      this.heroStream.prevObs = this.heroSensors.obs;
      this.heroStream.prevRawAction = act.rawAction;
      this.heroStream.prevLogProb = act.logProb;
      this.heroStream.prevValue = act.value;
      this.heroStream.lastInput = { steer: act.steer, throttle: act.throttle, brake: act.brake };
      this.heroStream.hasPendingTransition = true;

      for (let g = 0; g < this.ghostStreams.length; g++) {
        const gs = this.ghostStreams[g];
        if (gs.car.crashed || gs.car.offTrack || gs.car.finished) continue;
        const sens = computeVehicleSensors(gs.car, this.rivals, this.track);
        this.commitPendingTransition(gs, sens.obs, false);
        const gAct = this.agent.act(sens.obs, this.config.evalDeterministic);
        gs.prevObs = sens.obs;
        gs.prevRawAction = gAct.rawAction;
        gs.prevLogProb = gAct.logProb;
        gs.prevValue = gAct.value;
        gs.lastInput = { steer: gAct.steer, throttle: gAct.throttle, brake: gAct.brake };
        gs.hasPendingTransition = true;
      }
    }

    stepVehiclePhysics(this.hero, this.heroStream.lastInput, this.track, dt, physCfg);
    for (let i = 0; i < this.rivals.length; i++) {
      const rCar = this.rivals[i];
      const rInput = this.computeRivalControl(rCar, i, raceCars);
      stepVehiclePhysics(rCar, rInput, this.track, dt, physCfg);
      if (!rCar.finished && rCar.lapProgress >= 1.0) {
        rCar.finished = true;
        rCar.finishTime = this.simTime;
      }
      if ((rCar.crashed || rCar.offTrack || rCar.stallTimer > 4.0) && !rCar.finished) {
        this.recoverRivalToTrack(rCar);
      }
    }
    resolveCarToCarCollisions(
      raceCars,
      physCfg.carCollisionRadius ?? 0.22,
      physCfg.carCrashImpulse ?? 0.65,
      physCfg.damageThreshold ?? 0.75
    );

    for (let g = 0; g < this.ghostStreams.length; g++) {
      const gs = this.ghostStreams[g];
      const gCar = gs.car;
      if (gCar.crashed || gCar.offTrack || gCar.finished) continue;
      stepVehiclePhysics(gCar, gs.lastInput, this.track, dt, physCfg);

      const ghostOutcome = this.evaluateTerminalState(gCar);
      if (ghostOutcome) {
        const termR = this.computeTerminalReward(gCar, ghostOutcome);
        this.finalizeGhostStream(gs, termR);
      }
    }

    this.simTime += dt;
    this.physicsStepCount++;
    this.updateStandings();

    const heroOutcome = this.evaluateTerminalState(this.hero);
    if (heroOutcome) {
      const termReward = this.computeTerminalReward(this.hero, heroOutcome);
      this.heroSensors = computeVehicleSensors(this.hero, raceCars, this.track);
      this.commitPendingTransition(this.heroStream, this.heroSensors.obs, true, termReward);

      if (!this.config.evalDeterministic) {
        this.pushCompletedTrajectory(this.heroStream.transitions, 0);
        for (const gs of this.ghostStreams) {
          if (gs.transitions.length > 8) {
            this.pushCompletedTrajectory(gs.transitions, gs.prevValue);
            gs.transitions = [];
          }
        }
        this.maybeTrainPPO();
      }

      const rec = {
        episode: this.episodeNumber,
        trackId: this.track.id,
        timestamp: Date.now(),
        outcome: heroOutcome,
        rank: this.hero.rank,
        totalReward: this.heroStream.epReward,
        lapProgress: clamp(this.hero.lapProgress, 0, 1),
        maxSpeed: this.hero.maxSpeedReached,
        durationSec: this.simTime,
        jumpAttempted: this.hero.launchedJump,
        jumpCleared: this.hero.landedJump,
        crashX: heroOutcome === 'CRASH' || heroOutcome === 'OFF_TRACK' ? this.hero.x : undefined,
        crashZ: heroOutcome === 'CRASH' || heroOutcome === 'OFF_TRACK' ? this.hero.z : undefined,
        actorLoss: this.agent.lastStats.actorLoss,
        criticLoss: this.agent.lastStats.criticLoss,
        entropy: this.agent.lastStats.entropy,
        policyUpdateCount: this.agent.updateCount,
        isEvalMode: this.config.evalDeterministic,
      };

      this.episodeNumber++;
      this.onEpisodeEnd?.(rec);
      this.resetEpisode();
      return true;
    }

    if (this.track.hasJump) {
      if (this.hero.launchedJump && !this.heroStream.awardedLaunch) {
        this.lastEventBanner = { text: 'AIRBORNE LAUNCH!', tone: 'good', ttl: 1.4 };
      } else if (this.hero.landedJump && !this.heroStream.awardedLand) {
        this.lastEventBanner = { text: 'JUMP CLEARED +35', tone: 'good', ttl: 1.8 };
      }
    }

    return false;
  }

  commitPendingTransition(stream, _nextObs, done, terminalReward = 0) {
    if (!stream.hasPendingTransition) return;

    const car = stream.car;
    let stepReward = 0;
    const maxSpeedRef = this.track.physicsConfig?.maxSpeed ?? 15.8;

    const dProg = car.totalProgress - stream.prevProgress;
    stream.prevProgress = car.totalProgress;
    // Scale progress reward cleanly for track length so per-step signal matches actor-critic returns
    const progScale = this.track.id === 'japan' ? 1.35 : 2.5;
    stepReward += dProg * progScale;

    if (car.grounded && car.forwardSpeed > 1.2) {
      stepReward += 0.06 * (car.forwardSpeed / maxSpeedRef);
      const proj = this.track.projectXZ(car.x, car.z, car.trackS, false, car.y);
      const centerRatio = clamp(1 - Math.abs(proj.lateralOffset) / proj.sample.halfWidth, 0, 1);
      stepReward += 0.03 * centerRatio;
    } else if (car.forwardSpeed < -0.2) {
      stepReward -= 0.18;
    }

    if (this.track.hasJump) {
      if (car.launchedJump && !stream.awardedLaunch) {
        stream.awardedLaunch = true;
        stepReward += 12.0;
      }
      if (car.landedJump && !stream.awardedLand) {
        stream.awardedLand = true;
        stepReward += 35.0;
      }
    }

    if (car.rank < stream.prevRank) {
      stepReward += 6.0 * (stream.prevRank - car.rank);
    } else if (car.rank > stream.prevRank) {
      stepReward -= 2.5 * (car.rank - stream.prevRank);
    }
    stream.prevRank = car.rank;

    if (car.lastImpactImpulse > 0.14 && !car.crashed) {
      // Strict penalty even for minor wall/car touches before reaching threshold
      stepReward -= 12.0 * Math.min(1.5, car.lastImpactImpulse);
    }

    stepReward += terminalReward;
    stream.epReward += stepReward;

    stream.transitions.push({
      obs: stream.prevObs,
      action: stream.prevRawAction,
      logProb: stream.prevLogProb,
      reward: stepReward,
      value: stream.prevValue,
      done,
    });
    stream.hasPendingTransition = false;
  }

  evaluateTerminalState(car) {
    if (car.crashed) return 'CRASH';
    if (car.offTrack) return 'OFF_TRACK';
    const maxSec = this.track.maxEpisodeSec ?? 54;
    if (car.stallTimer > 2.2 || car.totalProgress < -2.0 || this.simTime > maxSec) return 'STALL';
    if (car.lapProgress >= 1.0) {
      car.finished = true;
      car.finishTime = this.simTime;
      return car.rank === 1 ? 'WIN_1ST' : 'NOT_FIRST';
    }
    return null;
  }

  computeTerminalReward(car, outcome) {
    switch (outcome) {
      case 'CRASH':
        return -50.0;
      case 'OFF_TRACK':
        return -45.0;
      case 'STALL':
        return -30.0;
      case 'NOT_FIRST':
        return -35.0 - (car.rank - 2) * 5.0;
      case 'WIN_1ST':
        return 100.0 + Math.max(0, (this.track.maxEpisodeSec ?? 45) - 10 - this.simTime) * 1.5;
    }
  }

  finalizeGhostStream(gs, terminalReward) {
    const sens = computeVehicleSensors(gs.car, this.rivals, this.track);
    this.commitPendingTransition(gs, sens.obs, true, terminalReward);
    if (!this.config.evalDeterministic && gs.transitions.length > 0) {
      this.pushCompletedTrajectory(gs.transitions, 0);
      gs.transitions = [];
      this.maybeTrainPPO();
    }
  }

  pushCompletedTrajectory(transitions, bootstrapValue) {
    if (transitions.length === 0) return;
    this.completedTrajectories.push({ transitions, bootstrapValue });
    this.totalBufferedSteps += transitions.length;
  }

  maybeTrainPPO() {
    if (this.totalBufferedSteps >= this.ppoBatchSize) {
      this.agent.trainOnTrajectories(this.completedTrajectories);
      this.completedTrajectories = [];
      this.totalBufferedSteps = 0;
    }
  }

  flushTrainingBatch() {
    if (this.totalBufferedSteps >= 64) {
      this.agent.trainOnTrajectories(this.completedTrajectories);
      this.completedTrajectories = [];
      this.totalBufferedSteps = 0;
    }
  }

  computeRivalControl(car, idx, allCars) {
    const pers = this.rivalPersonalities[idx] ?? { speedScale: 0.85, laneOffset: 0 };
    const maxSpd = this.track.physicsConfig?.maxSpeed ?? 15.0;
    const midAhead = this.track.sampleAtS(car.trackS + 3.8);
    const farAhead = this.track.sampleAtS(car.trackS + 9.5);
    const curSmp = this.track.sampleAtS(car.trackS);
    const turnAngle = Math.max(
      Math.abs(normalizeAngle(Math.atan2(-midAhead.tx, -midAhead.tz) - Math.atan2(-curSmp.tx, -curSmp.tz))),
      Math.abs(normalizeAngle(Math.atan2(-farAhead.tx, -farAhead.tz) - Math.atan2(-curSmp.tx, -curSmp.tz)))
    );

    const lookDist = clamp(1.3 + car.forwardSpeed * 0.20 - turnAngle * 1.15, 1.25, 3.6);
    const ahead = this.track.sampleAtS(car.trackS + lookDist);

    let avoidOffset = pers.laneOffset;
    let leadBrakeMult = 1.0;
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);
    for (const other of allCars) {
      if (other.id === car.id || other.crashed) continue;
      if (Math.abs(other.y - car.y) > 0.45) continue;
      const dx = other.x - car.x;
      const dz = other.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.6 && d > 1e-4) {
        const fwd = dx * fx + dz * fz;
        const side = dx * rx + dz * rz;
        if (fwd > 0.2 && Math.abs(side) < 0.52) {
          leadBrakeMult = Math.min(leadBrakeMult, clamp(d / 2.0, 0.35, 1.0));
        }
        if (fwd > -0.25) {
          avoidOffset -= Math.sign(side || 1) * 0.42 * (1 - d / 2.6);
        }
      }
    }
    const safeOffsetLimit = Math.max(0.18, ahead.halfWidth - 0.45);
    avoidOffset = clamp(avoidOffset, -safeOffsetLimit, safeOffsetLimit);

    let onRampApproach = false;
    let isJumpSection = false;
    if (this.track.hasJump) {
      onRampApproach = car.x > 1.8 && car.x < 10.5 && car.z > 4.6 && car.z < 8.2 && car.trackS > 55 && car.trackS < 75;
      isJumpSection = ahead.isTakeoffRamp || ahead.isJumpGap || ahead.isLandingRamp || car.onTakeoffRamp || car.onLandingRamp || onRampApproach;
    }

    const laneShift = isJumpSection ? 0 : avoidOffset;
    const tx = ahead.x + ahead.nx * laneShift;
    const tz = onRampApproach ? 6.40 : ahead.z + ahead.nz * laneShift;
    const desiredYaw = Math.atan2(-(tx - car.x), -(tz - car.z));
    const yawErr = normalizeAngle(desiredYaw - car.yaw);
    const steer = clamp(yawErr * 1.7 - car.yawRate * 0.18, -1, 1);

    let targetSpeed = maxSpd * 0.94 * pers.speedScale;
    if (this.track.hasJump) {
      if (onRampApproach && Math.abs(car.z - 6.40) < 0.65 && Math.abs(yawErr) < 0.22) {
        targetSpeed = 11.4;
      } else if (car.onLandingRamp || (car.x < -7.0 && car.x > -13.0 && car.z > 4.5 && car.z < 8.2 && car.trackS > 75 && car.trackS < 88)) {
        targetSpeed = 5.6 * pers.speedScale;
      } else if (turnAngle > 0.4) {
        targetSpeed = clamp(5.5 * pers.speedScale, 4.4, 6.2);
      } else if (turnAngle > 0.18) {
        targetSpeed = clamp(7.8 * pers.speedScale, 5.6, 8.4);
      }
    } else {
      if (turnAngle > 0.55) {
        targetSpeed = clamp(5.6 * pers.speedScale, 4.5, 6.4);
      } else if (turnAngle > 0.30) {
        targetSpeed = clamp(8.2 * pers.speedScale, 6.4, 9.2);
      } else if (turnAngle > 0.14) {
        targetSpeed = clamp(11.0 * pers.speedScale, 8.4, 12.0);
      }
    }
    targetSpeed *= leadBrakeMult;

    const speedErr = targetSpeed - car.forwardSpeed;
    return {
      steer,
      throttle: speedErr > 0 ? clamp(speedErr * 0.65, 0.12, 1) : 0,
      brake: speedErr < -0.4 ? clamp(-speedErr * 0.65, 0, 1) : 0,
    };
  }

  recoverRivalToTrack(car) {
    const smp = this.track.sampleAtS(car.trackS);
    car.x = smp.x;
    car.y = smp.y + 0.04;
    car.z = smp.z;
    car.vx = smp.tx * 7.0;
    car.vy = 0;
    car.vz = smp.tz * 7.0;
    car.yaw = Math.atan2(-smp.tx, -smp.tz);
    car.yawRate = 0;
    car.crashed = false;
    car.offTrack = false;
    car.stallTimer = 0;
    car.damage = 0;
  }

  updateStandings() {
    const all = [this.hero, ...this.rivals];
    const sorted = [...all].sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime ?? 999) - (b.finishTime ?? 999);
      if (a.finished) return -1;
      if (b.finished) return 1;
      if (a.crashed !== b.crashed) return a.crashed ? 1 : -1;
      return b.totalProgress - a.totalProgress;
    });
    for (let i = 0; i < sorted.length; i++) {
      sorted[i].rank = i + 1;
    }
  }

  getSnapshot() {
    return {
      simTime: this.simTime,
      episode: this.episodeNumber,
      trackId: this.track.id,
      hero: { ...this.hero },
      rivals: this.rivals.map((r) => ({ ...r })),
      ghosts: this.ghosts.map((g) => ({ ...g })),
      heroSensors: this.heroSensors,
      heroInput: { ...this.heroStream.lastInput },
      heroStepReward:
        this.heroStream.transitions.length > 0
          ? this.heroStream.transitions[this.heroStream.transitions.length - 1].reward
          : 0,
      episodeReward: this.heroStream.epReward,
      lastEventBanner: this.lastEventBanner ? { ...this.lastEventBanner } : null,
    };
  }
}
