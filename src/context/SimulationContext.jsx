import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PPOAgent } from '@/sim/ppoAgent.js';
import { RaceEnvironment } from '@/sim/raceEnv.js';
import { DEFAULT_BOT_MODEL, DEFAULT_CAR_MODEL, RaceTrack } from '@/sim/trackGeometry.js';
import { trainingStore } from '@/store/trainingStore.js';
import { getTrainingStage } from '@/lib/rlUtils.js';

const SimulationContext = createContext(null);

export function SimulationProvider({ children }) {
  const track = useMemo(() => new RaceTrack(), []);
  const agentRef = useRef(new PPOAgent(2026));
  const envRef = useRef(null);

  const [heroCarModel, setHeroCarModel] = useState(() => trainingStore.config.heroCarModel || DEFAULT_CAR_MODEL);
  const [botCarModel, setBotCarModel] = useState(() => trainingStore.config.botCarModel || DEFAULT_BOT_MODEL);
  const [botOpacity, setBotOpacity] = useState(() => trainingStore.config.botOpacity ?? 0.3);
  const [heroSlot, setHeroSlot] = useState(() => trainingStore.config.heroSlot ?? 4);
  const [rivalDifficulty, setRivalDifficulty] = useState(() => trainingStore.config.rivalDifficulty ?? 'pro');
  const [showGhosts, setShowGhosts] = useState(() => (trainingStore.config.numGhostLearners ?? 4) > 0);
  const [showRays, setShowRays] = useState(true);

  const [isPaused, setIsPaused] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);
  const [cameraMode, setCameraMode] = useState('chase');
  const [evalMode, setEvalMode] = useState(false);

  const [episodes, setEpisodes] = useState(() => trainingStore.episodes);
  const [checkpoints, setCheckpoints] = useState(() => trainingStore.checkpoints);
  const [snap, setSnap] = useState(null);
  const [inspection, setInspection] = useState(null);
  const [turboProgress, setTurboProgress] = useState(null);
  const [outcomeBanner, setOutcomeBanner] = useState(null);
  const [updateCount, setUpdateCount] = useState(0);

  const syncSnapshotNow = useCallback(() => {
    const env = envRef.current;
    if (!env) return;
    const s = env.getSnapshot();
    setSnap(s);
    if (s.heroSensors?.obs) {
      setInspection(agentRef.current.inspect(s.heroSensors.obs));
    }
    setUpdateCount(agentRef.current.updateCount);
  }, []);

  const onEpisodeCompleted = useCallback((rec) => {
    trainingStore.recordEpisode(rec, agentRef.current.serialize(), true);
    setUpdateCount(agentRef.current.updateCount);
    const bannerMap = {
      WIN_1ST: { text: '1st Place Victory (+100)', tone: 'good' },
      NOT_FIRST: { text: `Finished P${rec.rank} · Not 1st (-35)`, tone: 'warn' },
      CRASH: { text: 'Crash Failure (-50)', tone: 'bad' },
      OFF_TRACK: { text: 'Off-Track Failure (-45)', tone: 'bad' },
      STALL: { text: 'Stall / Timeout (-30)', tone: 'bad' },
    };
    const msg = bannerMap[rec.outcome];
    if (msg) setOutcomeBanner({ ...msg, key: rec.episode });
  }, []);

  if (!envRef.current) {
    if (trainingStore.latestAgent && trainingStore.episodes.length > 0) {
      agentRef.current.deserialize(trainingStore.latestAgent);
    }
    envRef.current = new RaceEnvironment(
      track,
      agentRef.current,
      {
        heroSlot,
        heroCarModel,
        botCarModel,
        rivalDifficulty,
        numGhostLearners: showGhosts ? 4 : 0,
        evalDeterministic: false,
      },
      onEpisodeCompleted
    );
    if (trainingStore.episodes.length > 0) {
      envRef.current.episodeNumber = trainingStore.episodes.length + 1;
      envRef.current.resetEpisode();
    }
  }

  useEffect(() => {
    syncSnapshotNow();
    const unsub = trainingStore.subscribe(() => {
      setEpisodes([...trainingStore.episodes]);
      setCheckpoints({ ...trainingStore.checkpoints });
    });
    trainingStore.hydrateFromServer(true).then((data) => {
      if (data?.config) {
        if (data.config.heroCarModel) setHeroCarModel(data.config.heroCarModel);
        if (data.config.botCarModel) setBotCarModel(data.config.botCarModel);
        if (typeof data.config.botOpacity === 'number') setBotOpacity(data.config.botOpacity);
        if (typeof data.config.heroSlot === 'number') setHeroSlot(data.config.heroSlot);
        if (data.config.rivalDifficulty) setRivalDifficulty(data.config.rivalDifficulty);
        if (typeof data.config.numGhostLearners === 'number') setShowGhosts(data.config.numGhostLearners > 0);
      }
      const eps = data?.episodes || [];
      if (data?.latest_agent && eps.length > 0 && envRef.current) {
        agentRef.current.deserialize(data.latest_agent);
        envRef.current.episodeNumber = eps.length + 1;
        envRef.current.resetEpisode();
        syncSnapshotNow();
      }
    });
    return unsub;
  }, [syncSnapshotNow]);

  useEffect(() => {
    if (!outcomeBanner) return;
    const t = setTimeout(() => setOutcomeBanner(null), 2800);
    return () => clearTimeout(t);
  }, [outcomeBanner]);

  useEffect(() => {
    const env = envRef.current;
    if (!env) return;
    const targetGhosts = showGhosts ? 4 : 0;
    const needsReset =
      env.config.heroSlot !== heroSlot ||
      env.config.heroCarModel !== heroCarModel ||
      env.config.botCarModel !== botCarModel ||
      env.config.rivalDifficulty !== rivalDifficulty ||
      env.config.numGhostLearners !== targetGhosts;

    env.config.heroSlot = heroSlot;
    env.config.heroCarModel = heroCarModel;
    env.config.botCarModel = botCarModel;
    env.config.rivalDifficulty = rivalDifficulty;
    env.config.numGhostLearners = targetGhosts;
    env.config.evalDeterministic = evalMode;

    trainingStore.config = {
      heroCarModel,
      botCarModel,
      botOpacity,
      heroSlot,
      rivalDifficulty,
      numGhostLearners: targetGhosts,
    };
    trainingStore.saveLocalCache();

    if (needsReset) {
      env.resetEpisode();
      syncSnapshotNow();
    }
  }, [heroCarModel, botCarModel, botOpacity, heroSlot, rivalDifficulty, showGhosts, evalMode, syncSnapshotNow]);

  const lastHudSyncRef = useRef(0);
  const handleFrameTick = useCallback(() => {
    const now = performance.now();
    if (now - lastHudSyncRef.current < 65) return;
    lastHudSyncRef.current = now;
    syncSnapshotNow();
  }, [syncSnapshotNow]);

  const restartEpisode = useCallback(() => {
    if (!envRef.current) return;
    envRef.current.resetEpisode();
    syncSnapshotNow();
  }, [syncSnapshotNow]);

  const stepInspectionTicks = useCallback(
    (ticks = 8) => {
      const env = envRef.current;
      if (!env || turboProgress !== null) return;
      for (let i = 0; i < ticks; i++) {
        env.stepTick();
      }
      syncSnapshotNow();
    },
    [syncSnapshotNow, turboProgress]
  );

  const runTurboEpisodes = useCallback(
    (count) => {
      const env = envRef.current;
      if (!env || turboProgress !== null) return;
      setIsPaused(true);
      let done = 0;
      let batchWins = 0;
      let batchRewardSum = 0;
      let batchBestProg = 0;

      setTurboProgress({
        done: 0,
        total: count,
        wins: 0,
        avgReward: 0,
        bestProgress: 0,
      });

      const prevEval = env.config.evalDeterministic;
      env.config.evalDeterministic = false;

      const origCb = env.onEpisodeEnd;
      env.setOnEpisodeEnd((rec) => {
        done++;
        if (rec.outcome === 'WIN_1ST') batchWins++;
        batchRewardSum += rec.totalReward;
        batchBestProg = Math.max(batchBestProg, rec.lapProgress);
        trainingStore.recordEpisode(rec, agentRef.current.serialize(), false);
      });

      function pump() {
        const sliceStart = performance.now();
        while (done < count && performance.now() - sliceStart < 18) {
          env.stepTick();
        }
        setTurboProgress({
          done,
          total: count,
          wins: batchWins,
          avgReward: done > 0 ? batchRewardSum / done : 0,
          bestProgress: batchBestProg,
        });
        syncSnapshotNow();
        if (done < count) {
          requestAnimationFrame(pump);
        } else {
          env.flushTrainingBatch();
          env.config.evalDeterministic = prevEval;
          env.setOnEpisodeEnd(origCb);
          trainingStore.flushServer(trainingStore.checkpoints);
          setTurboProgress(null);
          setIsPaused(false);
          syncSnapshotNow();
          setOutcomeBanner({
            text: `Batch complete: ${count} eps · ${batchWins} win${batchWins === 1 ? '' : 's'}`,
            tone: batchWins > 0 ? 'good' : 'warn',
            key: Date.now(),
          });
        }
      }
      requestAnimationFrame(pump);
    },
    [turboProgress, syncSnapshotNow]
  );

  const loadCheckpoint = useCallback(
    (key) => {
      const ck = trainingStore.checkpoints[key];
      if (!ck || !envRef.current) return false;
      agentRef.current.deserialize(ck);
      setEvalMode(true);
      envRef.current.config.evalDeterministic = true;
      envRef.current.resetEpisode();
      syncSnapshotNow();
      setOutcomeBanner({ text: `Loaded checkpoint: ${key.replace('_', ' ')}`, tone: 'good', key: Date.now() });
      return true;
    },
    [syncSnapshotNow]
  );

  const resetBrain = useCallback(async () => {
    if (!envRef.current) return;
    const fresh = new PPOAgent(Date.now() & 0xfffffff);
    agentRef.current = fresh;
    envRef.current.agent = fresh;
    envRef.current.episodeNumber = 1;
    envRef.current.completedTrajectories = [];
    envRef.current.totalBufferedSteps = 0;
    setEvalMode(false);
    envRef.current.config.evalDeterministic = false;
    envRef.current.resetEpisode();
    await trainingStore.resetAll();
    syncSnapshotNow();
    setOutcomeBanner({ text: 'Brain reset · Starting at Episode 1', tone: 'warn', key: Date.now() });
  }, [syncSnapshotNow]);

  const stage = useMemo(() => getTrainingStage(episodes, updateCount), [episodes, updateCount]);

  const value = {
    track,
    agentRef,
    envRef,
    episodes,
    checkpoints,
    snap,
    inspection,
    updateCount,
    stage,
    heroCarModel,
    setHeroCarModel,
    botCarModel,
    setBotCarModel,
    botOpacity,
    setBotOpacity,
    heroSlot,
    setHeroSlot,
    rivalDifficulty,
    setRivalDifficulty,
    showGhosts,
    setShowGhosts,
    showRays,
    setShowRays,
    isPaused,
    setIsPaused,
    simSpeed,
    setSimSpeed,
    cameraMode,
    setCameraMode,
    evalMode,
    setEvalMode,
    turboProgress,
    outcomeBanner,
    handleFrameTick,
    restartEpisode,
    stepInspectionTicks,
    runTurboEpisodes,
    loadCheckpoint,
    resetBrain,
    syncFromServer: () => trainingStore.hydrateFromServer(false),
    clearLogs: resetBrain,
  };

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}

export function useSimulation() {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used within a SimulationProvider');
  return ctx;
}
