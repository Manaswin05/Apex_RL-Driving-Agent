import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Camera,
  Cpu,
  Eye,
  FastForward,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { PPOAgent } from '../sim/ppoAgent.js';
import { RaceEnvironment } from '../sim/raceEnv.js';
import {
  CAR_PACK_MODELS,
  DEFAULT_BOT_MODEL,
  DEFAULT_CAR_MODEL,
  DEFAULT_TRACK_ID,
  RaceTrack,
} from '../sim/trackGeometry.js';
import { TrackCanvas } from '../scene/TrackScene.jsx';
import { trainingStore } from '../store/trainingStore.js';

function getTrainingStage(episodes, agentUpdates, hasJump) {
  if (episodes.length === 0 || agentUpdates < 2) {
    return { label: 'Stage 0 · Clueless Random', color: '#94a3b8' };
  }
  const wins = episodes.filter((e) => e.outcome === 'WIN_1ST').length;
  const jumps = episodes.filter((e) => e.jumpCleared).length;
  const finishes = episodes.filter((e) => e.outcome === 'WIN_1ST' || e.outcome === 'NOT_FIRST').length;
  const bestProg = Math.max(...episodes.map((e) => e.lapProgress));
  if (wins >= 1) return { label: 'Stage 4 · Race Champion', color: '#10b981' };
  if (hasJump) {
    if (jumps >= 1) return { label: 'Stage 3 · Jump Certified', color: '#22d3ee' };
    if (bestProg >= 0.48) return { label: 'Stage 2 · Ramp Hunter', color: '#a855f7' };
  } else {
    if (finishes >= 1) return { label: 'Stage 3 · Full-Lap Finisher', color: '#22d3ee' };
    if (bestProg >= 0.40) return { label: 'Stage 2 · Apex Racer', color: '#a855f7' };
  }
  return { label: 'Stage 1 · Corner Learning', color: '#f59e0b' };
}

function NeuralNetWidget({ inspection }) {
  if (!inspection) return null;
  const inSample = [
    inspection.input[0],
    inspection.input[2],
    inspection.input[4],
    inspection.input[6],
    inspection.input[8],
    inspection.input[9],
    inspection.input[12],
    inspection.input[15],
    inspection.input[17],
    inspection.input[18],
  ];
  const h1Sample = inspection.hidden1.slice(0, 8);
  const h2Sample = inspection.hidden2.slice(0, 8);
  const outVals = inspection.outputMean;

  const nodeColor = (v) => {
    const c = Math.max(-1, Math.min(1, v));
    if (c >= 0) return `rgba(34, 211, 238, ${0.2 + 0.8 * c})`;
    return `rgba(249, 115, 22, ${0.2 + 0.8 * -c})`;
  };

  const layerX = [24, 96, 168, 240];
  const getYs = (count, height = 132) => {
    const gap = height / (count + 1);
    return Array.from({ length: count }, (_, i) => gap * (i + 1));
  };
  const yIn = getYs(inSample.length);
  const yH1 = getYs(h1Sample.length);
  const yH2 = getYs(h2Sample.length);
  const yOut = getYs(2);

  return (
    <div className="glass-panel">
      <div className="panel-header">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Cpu size={13} color="#22d3ee" /> Live PPO Actor-Critic
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', color: '#22d3ee' }}>
          V(s)={inspection.valueEstimate.toFixed(1)}
        </span>
      </div>
      <svg width="100%" viewBox="0 0 270 132" style={{ display: 'block' }}>
        {yIn.map((yi, i) =>
          yH1.map((yj, j) =>
            (i + j) % 2 === 0 ? (
              <line
                key={`e1_${i}_${j}`}
                x1={layerX[0]}
                y1={yi}
                x2={layerX[1]}
                y2={yj}
                stroke="rgba(148,163,184,0.12)"
                strokeWidth="0.8"
              />
            ) : null
          )
        )}
        {yH1.map((yi, i) =>
          yH2.map((yj, j) =>
            (i + j) % 2 === 0 ? (
              <line
                key={`e2_${i}_${j}`}
                x1={layerX[1]}
                y1={yi}
                x2={layerX[2]}
                y2={yj}
                stroke="rgba(148,163,184,0.12)"
                strokeWidth="0.8"
              />
            ) : null
          )
        )}
        {yH2.map((yi, i) =>
          yOut.map((yj, j) => (
            <line
              key={`e3_${i}_${j}`}
              x1={layerX[2]}
              y1={yi}
              x2={layerX[3]}
              y2={yj}
              stroke="rgba(34,211,238,0.22)"
              strokeWidth="0.9"
            />
          ))
        )}

        {inSample.map((v, i) => (
          <circle
            key={`in_${i}`}
            cx={layerX[0]}
            cy={yIn[i]}
            r="3.6"
            fill={nodeColor(v)}
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="0.6"
          />
        ))}
        {h1Sample.map((v, i) => (
          <circle
            key={`h1_${i}`}
            cx={layerX[1]}
            cy={yH1[i]}
            r="4"
            fill={nodeColor(v)}
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="0.6"
          />
        ))}
        {h2Sample.map((v, i) => (
          <circle
            key={`h2_${i}`}
            cx={layerX[2]}
            cy={yH2[i]}
            r="4"
            fill={nodeColor(v)}
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="0.6"
          />
        ))}
        {outVals.map((v, i) => (
          <g key={`out_${i}`}>
            <circle cx={layerX[3]} cy={yOut[i]} r="6.5" fill={nodeColor(v)} stroke="#fff" strokeWidth="1" />
            <text x={layerX[3] - 2} y={yOut[i] - 11} fill="#94a3b8" fontSize="7.5" textAnchor="middle">
              {i === 0 ? 'STEER' : 'PEDAL'}
            </text>
          </g>
        ))}
      </svg>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '0.68rem',
          color: 'var(--text-muted)',
          marginTop: 4,
          fontFamily: 'var(--font-mono)',
        }}
      >
        <span>19 Sensors</span>
        <span>48 → 48 Tanh</span>
        <span>
          σ=[{inspection.outputStd[0].toFixed(2)}, {inspection.outputStd[1].toFixed(2)}]
        </span>
      </div>
    </div>
  );
}

function MinimapWidget({ track, hero, rivals, crashes }) {
  const pathData = useMemo(() => {
    const pts = track.samples.filter((_, idx) => idx % 3 === 0);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(' ') + ' Z';
  }, [track]);

  const jumpPath = useMemo(() => {
    if (!track.hasJump) return '';
    const pts = track.samples.filter((s) => s.isJumpGap || s.isTakeoffRamp);
    if (pts.length < 2) return '';
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(' ');
  }, [track]);

  const vb = track.config.viewBox;
  const sc = vb.width / 41;
  const s0 = track.samples[0];
  const flW = s0 ? s0.halfWidth : 1.5;

  return (
    <div className="glass-panel">
      <div className="panel-header">
        <span>Circuit Radar</span>
        <span style={{ color: track.hasJump ? '#a855f7' : '#22d3ee', fontSize: '0.66rem' }}>
          {track.hasJump ? '● Jump Ramp' : '● Full-Grip GP'}
        </span>
      </div>
      <svg viewBox={`${vb.minX} ${vb.minZ} ${vb.width} ${vb.height}`} style={{ width: '100%', height: 148, display: 'block' }}>
        <path d={pathData} fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth={2.4 * sc} strokeLinejoin="round" />
        <path d={pathData} fill="none" stroke="rgba(226,232,240,0.65)" strokeWidth={0.6 * sc} strokeLinejoin="round" />
        {jumpPath && <path d={jumpPath} fill="none" stroke="#a855f7" strokeWidth={1.4 * sc} strokeDasharray={`${1.1 * sc} ${0.8 * sc}`} />}
        {s0 && (
          <line
            x1={s0.x - s0.nx * flW}
            y1={s0.z - s0.nz * flW}
            x2={s0.x + s0.nx * flW}
            y2={s0.z + s0.nz * flW}
            stroke="#10b981"
            strokeWidth={0.95 * sc}
          />
        )}
        {track.id === 'japan' && (
          <line x1="76.44" y1="-71.29" x2="87.95" y2="-52.82" stroke="#f59e0b" strokeWidth={0.65 * sc} strokeDasharray={`${1.2 * sc} ${0.7 * sc}`} />
        )}
        {crashes.slice(-25).map((c, idx) => (
          <circle key={`cr_${idx}`} cx={c.x} cy={c.z} r={0.55 * sc} fill="rgba(239,68,68,0.55)" />
        ))}
        {rivals.map((r) => (
          <circle key={r.id} cx={r.x} cy={r.z} r={0.85 * sc} fill="#f97316" stroke="#06090f" strokeWidth={0.3 * sc} />
        ))}
        {hero && <circle cx={hero.x} cy={hero.z} r={1.15 * sc} fill="#22d3ee" stroke="#ffffff" strokeWidth={0.45 * sc} />}
      </svg>
    </div>
  );
}

export function SimulationPage() {
  const [trackId, setTrackId] = useState(() => trainingStore.config.trackId || DEFAULT_TRACK_ID);
  const [heroCarModel, setHeroCarModel] = useState(() => trainingStore.config.heroCarModel || DEFAULT_CAR_MODEL);
  const [botCarModel, setBotCarModel] = useState(() => trainingStore.config.botCarModel || DEFAULT_BOT_MODEL);
  const [botOpacity, setBotOpacity] = useState(() => trainingStore.config.botOpacity ?? 0.30);
  const track = useMemo(() => new RaceTrack(trackId), [trackId]);
  const agentRef = useRef(new PPOAgent(2026));
  const envRef = useRef(null);

  const [episodes, setEpisodes] = useState(() => trainingStore.episodes);
  const [checkpoints, setCheckpoints] = useState(() => trainingStore.checkpoints);
  const [snap, setSnap] = useState(null);
  const [inspection, setInspection] = useState(null);

  const [isPaused, setIsPaused] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);
  const [cameraMode, setCameraMode] = useState('chase');
  const [showRays, setShowRays] = useState(true);
  const [showGhosts, setShowGhosts] = useState(true);
  const [heroSlot, setHeroSlot] = useState(() => trainingStore.config.heroSlot ?? 4);
  const [rivalDifficulty, setRivalDifficulty] = useState(() => trainingStore.config.rivalDifficulty ?? 'pro');
  const [evalMode, setEvalMode] = useState(false);
  const [turboProgress, setTurboProgress] = useState(null);
  const [outcomeBanner, setOutcomeBanner] = useState(null);

  const onEpisodeCompleted = useCallback((rec) => {
    trainingStore.recordEpisode(rec, agentRef.current.serialize(), true);
    const bannerMap = {
      WIN_1ST: { text: '1ST PLACE VICTORY! (+100)', tone: 'good' },
      NOT_FIRST: { text: `FINISHED P${rec.rank} · NOT 1ST PENALTY (-35)`, tone: 'warn' },
      CRASH: { text: 'CRASH FAILURE (-50 PENALTY)', tone: 'bad' },
      OFF_TRACK: { text: 'OFF-TRACK FAILURE (-45 PENALTY)', tone: 'bad' },
      STALL: { text: 'STALL / TIMEOUT (-30 PENALTY)', tone: 'bad' },
    };
    const msg = bannerMap[rec.outcome];
    if (msg) setOutcomeBanner({ ...msg, key: rec.episode });
  }, []);

  if (!envRef.current) {
    envRef.current = new RaceEnvironment(
      track,
      agentRef.current,
      {
        heroSlot,
        heroCarModel,
        botCarModel,
        rivalDifficulty,
        numGhostLearners: 4,
        evalDeterministic: false,
      },
      onEpisodeCompleted
    );
  }

  useEffect(() => {
    const unsub = trainingStore.subscribe(() => {
      setEpisodes([...trainingStore.episodes]);
      setCheckpoints({ ...trainingStore.checkpoints });
    });
    trainingStore.hydrateFromServer(true).then((data) => {
      const hasSameTrack = data?.config?.trackId === envRef.current?.track?.id;
      const trackEps = (data?.episodes || []).filter((e) => (e.trackId || 'stunt') === envRef.current?.track?.id);
      if (data?.latest_agent && hasSameTrack && trackEps.length > 0 && envRef.current) {
        agentRef.current.deserialize(data.latest_agent);
        envRef.current.episodeNumber = trackEps.length + 1;
        envRef.current.resetEpisode();
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!outcomeBanner) return;
    const t = setTimeout(() => setOutcomeBanner(null), 2600);
    return () => clearTimeout(t);
  }, [outcomeBanner]);

  const handleTrackChange = useCallback(
    (newTrackId) => {
      const nextTrack = new RaceTrack(newTrackId);
      const nextCar = newTrackId !== 'stunt' && heroCarModel === 'f1_legacy' ? DEFAULT_CAR_MODEL : heroCarModel;
      const nextBot = newTrackId !== 'stunt' && botCarModel === 'f1_legacy' ? DEFAULT_BOT_MODEL : botCarModel;
      setTrackId(newTrackId);
      if (nextCar !== heroCarModel) setHeroCarModel(nextCar);
      if (nextBot !== botCarModel) setBotCarModel(nextBot);
      const nextEnv = new RaceEnvironment(
        nextTrack,
        agentRef.current,
        {
          heroSlot,
          heroCarModel: nextCar,
          botCarModel: nextBot,
          rivalDifficulty,
          numGhostLearners: showGhosts ? 4 : 0,
          evalDeterministic: evalMode,
        },
        onEpisodeCompleted
      );
      nextEnv.episodeNumber = episodes.length + 1;
      envRef.current = nextEnv;
      trainingStore.config = {
        ...trainingStore.config,
        trackId: newTrackId,
        heroCarModel: nextCar,
        botCarModel: nextBot,
        botOpacity,
      };
      setSnap(nextEnv.getSnapshot());
      setOutcomeBanner({ text: `LOADED CIRCUIT: ${nextTrack.name.toUpperCase()}`, tone: 'good', key: Date.now() });
    },
    [heroSlot, heroCarModel, botCarModel, botOpacity, rivalDifficulty, showGhosts, evalMode, episodes.length, onEpisodeCompleted]
  );

  useEffect(() => {
    const env = envRef.current;
    if (!env) return;
    const needsReset =
      env.config.heroSlot !== heroSlot ||
      env.config.heroCarModel !== heroCarModel ||
      env.config.botCarModel !== botCarModel ||
      env.config.rivalDifficulty !== rivalDifficulty ||
      env.config.numGhostLearners !== (showGhosts ? 4 : 0);
    env.config.heroSlot = heroSlot;
    env.config.heroCarModel = heroCarModel;
    env.config.botCarModel = botCarModel;
    env.config.rivalDifficulty = rivalDifficulty;
    env.config.numGhostLearners = showGhosts ? 4 : 0;
    env.config.evalDeterministic = evalMode;
    trainingStore.config = {
      trackId,
      heroCarModel,
      botCarModel,
      botOpacity,
      heroSlot,
      rivalDifficulty,
      numGhostLearners: env.config.numGhostLearners,
    };
    if (needsReset) env.resetEpisode();
  }, [trackId, heroCarModel, botCarModel, botOpacity, heroSlot, rivalDifficulty, showGhosts, evalMode]);

  const lastHudSyncRef = useRef(0);
  const handleFrameTick = useCallback(() => {
    const now = performance.now();
    if (now - lastHudSyncRef.current < 65) return;
    lastHudSyncRef.current = now;
    const env = envRef.current;
    if (!env) return;
    const s = env.getSnapshot();
    setSnap(s);
    if (s.heroSensors?.obs) {
      setInspection(agentRef.current.inspect(s.heroSensors.obs));
    }
  }, []);

  const runTurboEpisodes = useCallback(
    (count) => {
      const env = envRef.current;
      if (!env || turboProgress !== null) return;
      setIsPaused(true);
      let done = 0;
      setTurboProgress({ done: 0, total: count });

      const prevEval = env.config.evalDeterministic;
      env.config.evalDeterministic = false;

      const origCb = env.onEpisodeEnd;
      env.setOnEpisodeEnd((rec) => {
        done++;
        trainingStore.recordEpisode(rec, agentRef.current.serialize(), false);
      });

      function pump() {
        const sliceStart = performance.now();
        while (done < count && performance.now() - sliceStart < 18) {
          env.stepTick();
        }
        setTurboProgress({ done, total: count });
        if (done < count) {
          requestAnimationFrame(pump);
        } else {
          env.flushTrainingBatch();
          env.config.evalDeterministic = prevEval;
          env.setOnEpisodeEnd(origCb);
          trainingStore.flushServer(trainingStore.checkpoints);
          setTurboProgress(null);
          setIsPaused(false);
          setSnap(env.getSnapshot());
        }
      }
      requestAnimationFrame(pump);
    },
    [turboProgress]
  );

  const handleLoadCheckpoint = useCallback((key) => {
    const ck = trainingStore.checkpoints[key];
    if (!ck || !envRef.current) return;
    agentRef.current.deserialize(ck);
    setEvalMode(true);
    envRef.current.config.evalDeterministic = true;
    envRef.current.resetEpisode();
    setOutcomeBanner({ text: `LOADED CHECKPOINT: ${key.toUpperCase()}`, tone: 'good', key: Date.now() });
  }, []);

  const handleResetBrain = useCallback(async () => {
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
    setOutcomeBanner({ text: 'BRAIN RESET · CLUELESS EPISODE 1', tone: 'warn', key: Date.now() });
  }, []);

  const hero = snap?.hero;
  const rivals = snap?.rivals || [];
  const standings = useMemo(() => {
    if (!hero) return [];
    return [hero, ...rivals].sort((a, b) => a.rank - b.rank);
  }, [hero, rivals]);

  const trackEpisodes = useMemo(
    () => episodes.filter((e) => (e.trackId || 'stunt') === trackId),
    [episodes, trackId]
  );

  const crashMarkers = useMemo(
    () => trackEpisodes.filter((e) => e.crashX !== undefined).map((e) => ({ x: e.crashX, z: e.crashZ })),
    [trackEpisodes]
  );

  const stage = getTrainingStage(trackEpisodes, agentRef.current.updateCount, track.hasJump);
  const winsCount = trackEpisodes.filter((e) => e.outcome === 'WIN_1ST').length;
  const speedKmh = hero ? Math.round(Math.abs(hero.forwardSpeed) * 16.5) : 0;

  const activeBanner = outcomeBanner || snap?.lastEventBanner;
  const bannerStyle = activeBanner
    ? activeBanner.tone === 'good'
      ? { background: 'rgba(16,185,129,0.22)', border: '1px solid #10b981', color: '#6ee7b7' }
      : activeBanner.tone === 'warn'
      ? { background: 'rgba(245,158,11,0.22)', border: '1px solid #f59e0b', color: '#fcd34d' }
      : { background: 'rgba(239,68,68,0.25)', border: '1px solid #ef4444', color: '#fca5a5' }
    : null;

  return (
    <div className="sim-shell">
      <div className="canvas-layer">
        <TrackCanvas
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
          isPaused={isPaused || turboProgress !== null}
          onFrameTick={handleFrameTick}
        />
      </div>

      <header className="hud-topbar">
        <div className="brand-group">
          <div className="brand-logo">
            <span className="brand-dot" />
            APEX-RL
          </div>
          <nav className="nav-pills">
            <Link to="/" className="nav-pill active">
              <Flag size={14} /> 3D Simulation
            </Link>
            <Link to="/dashboard" className="nav-pill">
              <BarChart3 size={14} /> Analytics Dashboard
              <span
                style={{
                  background: 'rgba(34,211,238,0.18)',
                  color: '#22d3ee',
                  padding: '1px 6px',
                  borderRadius: 99,
                  fontSize: '0.7rem',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {episodes.length}
              </span>
            </Link>
          </nav>
        </div>

        <div className="topbar-metrics">
          <div className="metric-chip">
            <span className="lbl">Episode</span>
            <span className="val">#{snap?.episode ?? episodes.length + 1}</span>
          </div>
          <div className="metric-chip">
            <span className="lbl">PPO Updates</span>
            <span className="val">{agentRef.current.updateCount}</span>
          </div>
          <div className="metric-chip">
            <span className="lbl">Position</span>
            <span className="val" style={{ color: hero?.rank === 1 ? '#10b981' : '#22d3ee' }}>
              P{hero?.rank ?? heroSlot} / {standings.length || track.startingSlots.length}
            </span>
          </div>
          <div className="metric-chip">
            <span className="lbl">Ep Reward</span>
            <span className="val" style={{ color: (snap?.episodeReward ?? 0) >= 0 ? '#10b981' : '#f87171' }}>
              {(snap?.episodeReward ?? 0).toFixed(1)}
            </span>
          </div>
          <div className="metric-chip">
            <span className="lbl">1st Wins</span>
            <span className="val" style={{ color: '#10b981' }}>
              {winsCount}
            </span>
          </div>
          <span className="stage-badge" style={{ color: stage.color, background: `${stage.color}1a` }}>
            {stage.label}
          </span>
        </div>
      </header>

      {activeBanner && (
        <div className="event-toast" style={bannerStyle}>
          {activeBanner.text}
        </div>
      )}

      <aside className="hud-left-col">
        <div className="glass-panel">
          <div className="panel-header">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Zap size={13} color="#22d3ee" /> Training Studio
            </span>
            <span style={{ color: evalMode ? '#10b981' : '#a855f7', fontSize: '0.68rem' }}>
              {evalMode ? 'EVAL MODE' : 'RL TRAINING'}
            </span>
          </div>

          <div className="btn-row">
            <button className="btn primary" onClick={() => setIsPaused((p) => !p)}>
              {isPaused ? <Play size={13} /> : <Pause size={13} />}
              {isPaused ? 'Resume' : 'Pause'}
            </button>
            <button className="btn" onClick={() => envRef.current?.resetEpisode()}>
              <RotateCcw size={13} /> Restart Ep
            </button>
            <button
              className={`btn ${evalMode ? 'active-opt' : ''}`}
              onClick={() => setEvalMode((e) => !e)}
              title="Toggle deterministic greedy policy vs stochastic RL exploration"
            >
              {evalMode ? 'Greedy Eval' : 'Explore RL'}
            </button>
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="field-lbl">Simulation Speed</span>
            <div className="btn-row">
              {[1, 2, 5, 12].map((spd) => (
                <button
                  key={spd}
                  className={`btn ${simSpeed === spd ? 'active-opt' : ''}`}
                  style={{ flex: 1, padding: '5px 0' }}
                  onClick={() => setSimSpeed(spd)}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="field-lbl">Turbo Headless Training</span>
            <div className="btn-row">
              <button
                className="btn accent"
                style={{ flex: 1 }}
                disabled={turboProgress !== null}
                onClick={() => runTurboEpisodes(10)}
              >
                <FastForward size={13} /> +10 Ep
              </button>
              <button
                className="btn accent"
                style={{ flex: 1 }}
                disabled={turboProgress !== null}
                onClick={() => runTurboEpisodes(30)}
              >
                <FastForward size={13} /> +30 Ep
              </button>
            </div>
            {turboProgress && (
              <div style={{ marginTop: 7 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                    color: '#d8b4fe',
                    marginBottom: 3,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <span>Training RL Batch...</span>
                  <span>
                    {turboProgress.done}/{turboProgress.total}
                  </span>
                </div>
                <div className="bar-meter" style={{ width: '100%' }}>
                  <div
                    className="bar-fill"
                    style={{ width: `${(turboProgress.done / turboProgress.total) * 100}%`, background: '#a855f7' }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="control-grid">
            <div>
              <label className="field-lbl">Track Circuit</label>
              <select className="dark-select" value={trackId} onChange={(e) => handleTrackChange(e.target.value)}>
                <option value="japan">WKC Japan Circuit</option>
                <option value="stunt">Stunt Jump Track (Legacy)</option>
              </select>
            </div>
            <div>
              <label className="field-lbl">Main AI Car</label>
              <select className="dark-select" value={heroCarModel} onChange={(e) => setHeroCarModel(e.target.value)}>
                {CAR_PACK_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
                {trackId === 'stunt' && <option value="f1_legacy">Legacy Low-Poly F1</option>}
              </select>
            </div>
          </div>

          <div className="control-grid">
            <div>
              <label className="field-lbl">Bot Cars (Translucent)</label>
              <select className="dark-select" value={botCarModel} onChange={(e) => setBotCarModel(e.target.value)}>
                <option value="subaru_wrx_sti">Subaru WRX STI</option>
                <option value="race_car_01">Race Car 01 (Ghost)</option>
                {trackId === 'stunt' && <option value="f1_legacy">Legacy Low-Poly F1</option>}
              </select>
            </div>
            <div>
              <label className="field-lbl" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Bot Opacity</span>
                <span style={{ color: '#22d3ee', fontFamily: 'var(--font-mono)' }}>{Math.round(botOpacity * 100)}%</span>
              </label>
              <input
                type="range"
                min="0.15"
                max="0.85"
                step="0.05"
                value={botOpacity}
                onChange={(e) => setBotOpacity(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#22d3ee', marginTop: 6 }}
              />
            </div>
          </div>

          <div className="control-grid">
            <div>
              <label className="field-lbl">Start Grid Slot</label>
              <select className="dark-select" value={heroSlot} onChange={(e) => setHeroSlot(Number(e.target.value))}>
                {track.startingSlots.map((s) => (
                  <option key={s.slot} value={s.slot}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-lbl">Rival Pace</label>
              <select
                className="dark-select"
                value={rivalDifficulty}
                onChange={(e) => setRivalDifficulty(e.target.value)}
              >
                <option value="casual">Casual (72%)</option>
                <option value="pro">Pro (87%)</option>
                <option value="champion">Champion (98%)</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <span className="field-lbl">Camera & Sensors</span>
            <div className="btn-row">
              {[
                ['chase', 'Chase'],
                ['tv', 'TV Cam'],
                ['hood', 'Hood'],
                ['drone', 'Drone'],
                ['orbit', 'Orbit'],
              ].map(([m, lbl]) => (
                <button
                  key={m}
                  className={`btn ${cameraMode === m ? 'active-opt' : ''}`}
                  style={{ flex: 1, padding: '5px 4px', fontSize: '0.72rem' }}
                  onClick={() => setCameraMode(m)}
                >
                  <Camera size={11} /> {lbl}
                </button>
              ))}
            </div>
            <div className="btn-row" style={{ marginTop: 6 }}>
              <button className={`btn ${showRays ? 'active-opt' : ''}`} style={{ flex: 1 }} onClick={() => setShowRays((v) => !v)}>
                <Eye size={12} /> LIDAR Rays
              </button>
              <button className={`btn ${showGhosts ? 'active-opt' : ''}`} style={{ flex: 1 }} onClick={() => setShowGhosts((v) => !v)}>
                <Activity size={12} /> 4x Ghosts
              </button>
            </div>
          </div>
        </div>

        <div className="glass-panel">
          <div className="panel-header">
            <span>Policy Snapshots</span>
            <button className="btn danger" style={{ padding: '3px 8px', fontSize: '0.68rem' }} onClick={handleResetBrain}>
              <Trash2 size={11} /> Reset Brain
            </button>
          </div>
          <div className="btn-row">
            {[
              ['ep1_clueless', 'Ep 1 Clueless'],
              [track.hasJump ? 'first_jump' : 'first_lap', track.hasJump ? '1st Jump' : '1st Full Lap'],
              ['first_win', '1st Win'],
              ['best_policy', 'Best Policy'],
            ].map(([k, lbl]) => (
              <button
                key={k}
                className="btn"
                disabled={!checkpoints[k]}
                onClick={() => handleLoadCheckpoint(k)}
                style={{ flex: '1 1 45%', fontSize: '0.71rem' }}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <aside className="hud-right-col">
        <div className="glass-panel">
          <div className="panel-header">
            <span>Race Leaderboard</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
              {(snap?.simTime ?? 0).toFixed(1)}s
            </span>
          </div>
          <div className="standings-list" style={{ maxHeight: 220, overflowY: 'auto' }}>
            {standings.map((car) => {
              const isHero = car.id === 'hero';
              const pct = Math.max(0, Math.min(100, Math.round(car.lapProgress * 100)));
              const modelLabel =
                car.carModelId === 'race_car_01'
                  ? 'RaceCar 01'
                  : car.carModelId === 'subaru_wrx_sti'
                  ? 'Subaru Bot'
                  : `F1 #${car.slot}`;
              return (
                <div key={car.id} className={`standing-row ${isHero ? 'hero-row' : ''}`}>
                  <span style={{ width: 26, fontWeight: 700, color: car.rank === 1 ? '#10b981' : '#94a3b8' }}>
                    P{car.rank}
                  </span>
                  <span style={{ flex: 1, fontWeight: isHero ? 700 : 500, color: isHero ? '#22d3ee' : '#e2e8f0' }}>
                    {isHero ? `MAIN AI (${modelLabel})` : `${modelLabel} · #${car.slot}`}
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      color: !car.grounded ? '#a855f7' : car.crashed ? '#ef4444' : '#94a3b8',
                    }}
                  >
                    {car.crashed ? 'CRASH' : !car.grounded ? 'AIR' : `${pct}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <MinimapWidget track={track} hero={hero} rivals={rivals} crashes={crashMarkers} />

        <NeuralNetWidget inspection={inspection} />
      </aside>

      <div className="speed-gauge">
        <div style={{ textAlign: 'center' }}>
          <div className="speed-num">{speedKmh}</div>
          <div className="speed-unit">km/h · {(hero?.forwardSpeed ?? 0).toFixed(1)} u/s</div>
        </div>
        <div style={{ height: 34, width: 1, background: 'var(--border-subtle)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.68rem' }}>
            <span style={{ width: 46, color: '#34d399' }}>THROT</span>
            <div className="bar-meter">
              <div className="bar-fill" style={{ width: `${(snap?.heroInput?.throttle ?? 0) * 100}%`, background: '#10b981' }} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.68rem' }}>
            <span style={{ width: 46, color: '#f87171' }}>BRAKE</span>
            <div className="bar-meter">
              <div className="bar-fill" style={{ width: `${(snap?.heroInput?.brake ?? 0) * 100}%`, background: '#ef4444' }} />
            </div>
          </div>
        </div>
        <div style={{ height: 34, width: 1, background: 'var(--border-subtle)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.7rem', minWidth: 96 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>STEER</span>
            <span>{((snap?.heroInput?.steer ?? 0) * 100).toFixed(0)}%</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>STATE</span>
            <span style={{ color: hero?.grounded ? '#22d3ee' : '#a855f7', fontWeight: 700 }}>
              {hero?.grounded ? (hero?.onTakeoffRamp ? 'RAMP UP' : 'GROUNDED') : 'AIRBORNE!'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
