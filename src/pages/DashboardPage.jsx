import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Cpu,
  Flag,
  Flame,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Zap,
} from 'lucide-react';
import { DEFAULT_TRACK_ID, RaceTrack, TRACK_CONFIGS } from '../sim/trackGeometry.js';
import { trainingStore } from '../store/trainingStore.js';

function outcomeBadge(outcome) {
  switch (outcome) {
    case 'WIN_1ST':
      return <span className="outcome-badge badge-win">1ST PLACE WIN</span>;
    case 'NOT_FIRST':
      return <span className="outcome-badge badge-not1">NOT 1ST</span>;
    case 'CRASH':
      return <span className="outcome-badge badge-crash">CRASH (-50)</span>;
    case 'OFF_TRACK':
      return <span className="outcome-badge badge-off">OFF TRACK (-45)</span>;
    default:
      return <span className="outcome-badge badge-stall">STALL (-30)</span>;
  }
}

function RewardProgressChart({ episodes }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 720;
  const h = 250;
  const pad = { l: 48, r: 18, t: 18, b: 28 };

  const stats = useMemo(() => {
    if (episodes.length === 0) return null;
    const rewards = episodes.map((e) => e.totalReward);
    const minR = Math.min(-60, ...rewards);
    const maxR = Math.max(120, ...rewards);
    const spanR = Math.max(1, maxR - minR);

    const xOf = (i) =>
      pad.l + (episodes.length === 1 ? 0.5 : i / (episodes.length - 1)) * (w - pad.l - pad.r);
    const yOfR = (r) => h - pad.b - ((r - minR) / spanR) * (h - pad.t - pad.b);
    const yOfProg = (p) => h - pad.b - p * (h - pad.t - pad.b);

    const maPts = episodes
      .map((_, i) => {
        const slice = episodes.slice(Math.max(0, i - 9), i + 1);
        const avg = slice.reduce((s, e) => s + e.totalReward, 0) / slice.length;
        return `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOfR(avg).toFixed(1)}`;
      })
      .join(' ');

    const progPts = episodes
      .map((e, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOfProg(e.lapProgress).toFixed(1)}`)
      .join(' ');

    return { minR, maxR, xOf, yOfR, yOfProg, maPts, progPts };
  }, [episodes]);

  if (!stats) {
    return (
      <div style={{ height: 240, display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
        Run episodes in the 3D Simulation to stream live training curves.
      </div>
    );
  }

  const hovered = hoverIdx !== null ? episodes[hoverIdx] : null;

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = h - pad.b - f * (h - pad.t - pad.b);
          const rVal = stats.minR + f * (stats.maxR - stats.minR);
          return (
            <g key={f}>
              <line x1={pad.l} y1={y} x2={w - pad.r} y2={y} stroke="rgba(148,163,184,0.1)" />
              <text x={pad.l - 8} y={y + 3} fill="#64748b" fontSize="10" textAnchor="end" fontFamily="var(--font-mono)">
                {Math.round(rVal)}
              </text>
            </g>
          );
        })}

        <line
          x1={pad.l}
          y1={stats.yOfR(0)}
          x2={w - pad.r}
          y2={stats.yOfR(0)}
          stroke="rgba(148,163,184,0.28)"
          strokeDasharray="4 4"
        />

        <path d={stats.progPts} fill="none" stroke="rgba(168,85,247,0.45)" strokeWidth="1.6" />
        <path d={stats.maPts} fill="none" stroke="#22d3ee" strokeWidth="2.5" />

        {episodes.map((e, i) => {
          const cx = stats.xOf(i);
          const cy = stats.yOfR(e.totalReward);
          const col =
            e.outcome === 'WIN_1ST'
              ? '#10b981'
              : e.outcome === 'NOT_FIRST'
              ? '#f97316'
              : e.outcome === 'OFF_TRACK'
              ? '#f59e0b'
              : e.outcome === 'CRASH'
              ? '#ef4444'
              : '#64748b';
          return (
            <circle
              key={`${e.episode}_${i}`}
              cx={cx}
              cy={cy}
              r={hoverIdx === i ? 5.5 : e.outcome === 'WIN_1ST' ? 4.2 : 2.8}
              fill={col}
              stroke="#06090f"
              strokeWidth="0.8"
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>

      <div style={{ display: 'flex', gap: 16, fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 6, flexWrap: 'wrap' }}>
        <span>
          <span style={{ color: '#22d3ee' }}>━━</span> 10-Ep Avg Reward
        </span>
        <span>
          <span style={{ color: '#a855f7' }}>━━</span> Lap Progress (0–100%)
        </span>
        <span>
          <span style={{ color: '#10b981' }}>●</span> 1st Place Win
        </span>
        <span>
          <span style={{ color: '#f97316' }}>●</span> Not 1st
        </span>
        <span>
          <span style={{ color: '#ef4444' }}>●</span> Crash
        </span>
        <span>
          <span style={{ color: '#f59e0b' }}>●</span> Off Track
        </span>
      </div>

      {hovered && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            right: 14,
            background: 'rgba(6, 9, 15, 0.92)',
            border: '1px solid var(--border-strong)',
            borderRadius: 10,
            padding: '8px 12px',
            fontSize: '0.75rem',
            fontFamily: 'var(--font-mono)',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontWeight: 700, color: '#fff', marginBottom: 3 }}>Episode #{hovered.episode}</div>
          <div>
            Outcome: {hovered.outcome} (P{hovered.rank})
          </div>
          <div>
            Reward: {hovered.totalReward.toFixed(1)} · Lap: {(hovered.lapProgress * 100).toFixed(1)}%
          </div>
          <div>
            Jump: {hovered.jumpCleared ? 'CLEARED' : hovered.jumpAttempted ? 'FAILED' : '—'} · MaxV:{' '}
            {hovered.maxSpeed.toFixed(1)}
          </div>
        </div>
      )}
    </div>
  );
}

function EraBreakdownChart({ episodes }) {
  const buckets = useMemo(() => {
    if (episodes.length === 0) return [];
    const size = Math.max(5, Math.ceil(episodes.length / 8));
    const out = [];
    for (let i = 0; i < episodes.length; i += size) {
      const slice = episodes.slice(i, i + size);
      const total = slice.length;
      const counts = { WIN_1ST: 0, NOT_FIRST: 0, OFF_TRACK: 0, CRASH: 0, STALL: 0 };
      for (const e of slice) counts[e.outcome] = (counts[e.outcome] || 0) + 1;
      out.push({
        label: `Ep ${slice[0].episode}–${slice[slice.length - 1].episode}`,
        total,
        counts,
      });
    }
    return out;
  }, [episodes]);

  if (buckets.length === 0) {
    return (
      <div style={{ height: 220, display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
        No era data yet.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {buckets.map((b) => {
        const pct = (k) => ((b.counts[k] / b.total) * 100).toFixed(1);
        return (
          <div key={b.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>
              <span style={{ color: 'var(--text-secondary)' }}>{b.label}</span>
              <span style={{ color: '#34d399' }}>{pct('WIN_1ST')}% 1st Place</span>
            </div>
            <div style={{ display: 'flex', height: 12, borderRadius: 99, overflow: 'hidden', background: 'rgba(255,255,255,0.06)' }}>
              <div style={{ width: `${pct('WIN_1ST')}%`, background: '#10b981' }} title="1st Place Win" />
              <div style={{ width: `${pct('NOT_FIRST')}%`, background: '#f97316' }} title="Not 1st" />
              <div style={{ width: `${pct('OFF_TRACK')}%`, background: '#f59e0b' }} title="Off Track" />
              <div style={{ width: `${pct('CRASH')}%`, background: '#ef4444' }} title="Crash" />
              <div style={{ width: `${pct('STALL')}%`, background: '#64748b' }} title="Stall" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SpatialCrashHeatmap({ episodes, trackId = DEFAULT_TRACK_ID }) {
  const track = useMemo(() => new RaceTrack(trackId), [trackId]);
  const pathData = useMemo(() => {
    const pts = track.samples.filter((_, idx) => idx % 3 === 0);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(' ') + ' Z';
  }, [track]);

  const vb = track.config.viewBox;
  const sc = vb.width / 41;
  const s0 = track.samples[0];
  const flW = s0 ? s0.halfWidth : 1.5;

  const crashes = episodes.filter((e) => e.crashX !== undefined && (e.trackId || 'stunt') === track.id);

  return (
    <svg viewBox={`${vb.minX} ${vb.minZ} ${vb.width} ${vb.height}`} style={{ width: '100%', maxHeight: 280, display: 'block' }}>
      <path d={pathData} fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth={2.8 * sc} strokeLinejoin="round" />
      <path d={pathData} fill="none" stroke="rgba(226,232,240,0.6)" strokeWidth={0.6 * sc} strokeLinejoin="round" />
      {s0 && (
        <line
          x1={s0.x - s0.nx * flW}
          y1={s0.z - s0.nz * flW}
          x2={s0.x + s0.nx * flW}
          y2={s0.z + s0.nz * flW}
          stroke="#10b981"
          strokeWidth={1.0 * sc}
        />
      )}
      {track.id === 'japan' && (
        <line x1="76.44" y1="-71.29" x2="87.95" y2="-52.82" stroke="#f59e0b" strokeWidth={0.65 * sc} strokeDasharray={`${1.2 * sc} ${0.7 * sc}`} />
      )}
      {track.hasJump && (
        <rect
          x="-6.9"
          y="4.8"
          width="9.0"
          height="3.2"
          fill="rgba(168,85,247,0.16)"
          stroke="#a855f7"
          strokeWidth="0.3"
          strokeDasharray="0.8 0.6"
        />
      )}
      {crashes.map((c, idx) => {
        const isRecent = idx >= crashes.length - 15;
        return (
          <circle
            key={idx}
            cx={c.crashX}
            cy={c.crashZ}
            r={(isRecent ? 0.72 : 0.5) * sc}
            fill={c.outcome === 'OFF_TRACK' ? 'rgba(245,158,11,0.58)' : 'rgba(239,68,68,0.62)'}
          />
        );
      })}
    </svg>
  );
}

function LossEntropyChart({ episodes }) {
  const w = 520;
  const h = 180;
  const pad = { l: 42, r: 16, t: 16, b: 24 };

  const series = useMemo(() => {
    const valid = episodes.filter((e) => e.policyUpdateCount > 0);
    if (valid.length < 2) return null;
    const entMax = Math.max(1.5, ...valid.map((e) => e.entropy));
    const lossMax = Math.max(1, ...valid.map((e) => Math.min(200, Math.abs(e.criticLoss))));
    const xOf = (i) => pad.l + (i / (valid.length - 1)) * (w - pad.l - pad.r);
    const yEnt = (v) => h - pad.b - (Math.max(0, v) / entMax) * (h - pad.t - pad.b);
    const yLoss = (v) => h - pad.b - (Math.min(lossMax, Math.abs(v)) / lossMax) * (h - pad.t - pad.b);

    return {
      entPath: valid.map((e, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yEnt(e.entropy).toFixed(1)}`).join(' '),
      lossPath: valid.map((e, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yLoss(e.criticLoss).toFixed(1)}`).join(' '),
    };
  }, [episodes]);

  if (!series) {
    return (
      <div style={{ height: 180, display: 'grid', placeItems: 'center', color: 'var(--text-muted)' }}>
        Need at least 2 PPO updates to plot diagnostics.
      </div>
    );
  }

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        <line x1={pad.l} y1={h - pad.b} x2={w - pad.r} y2={h - pad.b} stroke="rgba(148,163,184,0.2)" />
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={h - pad.b} stroke="rgba(148,163,184,0.2)" />
        <path d={series.lossPath} fill="none" stroke="#f97316" strokeWidth="1.8" opacity="0.85" />
        <path d={series.entPath} fill="none" stroke="#a855f7" strokeWidth="2.2" />
      </svg>
      <div style={{ display: 'flex', gap: 16, fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 6 }}>
        <span>
          <span style={{ color: '#a855f7' }}>━━</span> Policy Entropy (Exploration)
        </span>
        <span>
          <span style={{ color: '#f97316' }}>━━</span> Critic Value MSE Loss
        </span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const [episodes, setEpisodes] = useState(() => trainingStore.episodes);
  const [checkpoints, setCheckpoints] = useState(() => trainingStore.checkpoints);
  const [filter, setFilter] = useState('ALL');
  const [selectedTrack, setSelectedTrack] = useState(() => trainingStore.config.trackId || DEFAULT_TRACK_ID);

  useEffect(() => {
    const unsub = trainingStore.subscribe(() => {
      setEpisodes([...trainingStore.episodes]);
      setCheckpoints({ ...trainingStore.checkpoints });
    });
    trainingStore.hydrateFromServer(false);
    const timer = setInterval(() => {
      trainingStore.hydrateFromServer(false);
    }, 2000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, []);

  const scopedEpisodes = useMemo(() => {
    if (selectedTrack === 'all') return episodes;
    return episodes.filter((e) => (e.trackId || 'stunt') === selectedTrack);
  }, [episodes, selectedTrack]);

  const activeTrackCfg = TRACK_CONFIGS[selectedTrack === 'all' ? DEFAULT_TRACK_ID : selectedTrack] || TRACK_CONFIGS.japan;

  const kpis = useMemo(() => {
    const n = scopedEpisodes.length;
    if (n === 0) {
      return {
        total: 0,
        winRate: 0,
        recentWinRate: 0,
        lapRate: 0,
        lapTotal: 0,
        jumpRate: 0,
        jumpTotal: 0,
        bestLap: null,
        peakSpeed: 0,
        recentMeanRew: 0,
        crashPct: 0,
        offPct: 0,
        not1Pct: 0,
        stallPct: 0,
        updates: 0,
      };
    }
    const wins = scopedEpisodes.filter((e) => e.outcome === 'WIN_1ST');
    const recent = scopedEpisodes.slice(-20);
    const recentWins = recent.filter((e) => e.outcome === 'WIN_1ST').length;
    const jumpAttempts = scopedEpisodes.filter((e) => e.jumpAttempted);
    const jumpClears = scopedEpisodes.filter((e) => e.jumpCleared);
    const finished = scopedEpisodes.filter((e) => e.outcome === 'WIN_1ST' || e.outcome === 'NOT_FIRST');
    const bestLap = finished.length ? Math.min(...finished.map((e) => e.durationSec)) : null;
    const peakSpeed = Math.max(...scopedEpisodes.map((e) => e.maxSpeed));
    const recentMeanRew = recent.reduce((s, e) => s + e.totalReward, 0) / recent.length;

    const pct = (o) => ((scopedEpisodes.filter((e) => e.outcome === o).length / n) * 100).toFixed(1);
    return {
      total: n,
      winRate: ((wins.length / n) * 100).toFixed(1),
      recentWinRate: ((recentWins / recent.length) * 100).toFixed(0),
      lapRate: ((finished.length / n) * 100).toFixed(1),
      lapTotal: finished.length,
      jumpRate: jumpAttempts.length ? ((jumpClears.length / jumpAttempts.length) * 100).toFixed(0) : '0',
      jumpTotal: jumpClears.length,
      bestLap,
      peakSpeed,
      recentMeanRew,
      crashPct: pct('CRASH'),
      offPct: pct('OFF_TRACK'),
      not1Pct: pct('NOT_FIRST'),
      stallPct: pct('STALL'),
      updates: scopedEpisodes[n - 1]?.policyUpdateCount ?? 0,
    };
  }, [scopedEpisodes]);

  const filteredEpisodes = useMemo(() => {
    const rev = [...scopedEpisodes].reverse();
    if (filter === 'ALL') return rev.slice(0, 80);
    return rev.filter((e) => e.outcome === filter).slice(0, 80);
  }, [scopedEpisodes, filter]);

  return (
    <div className="dash-page">
      <nav className="dash-nav">
        <div className="brand-group">
          <div className="brand-logo">
            <span className="brand-dot" />
            APEX-RL · ANALYTICS
          </div>
          <nav className="nav-pills">
            <Link to="/" className="nav-pill">
              <Flag size={14} /> 3D Simulation
            </Link>
            <Link to="/dashboard" className="nav-pill active">
              <BarChart3 size={14} /> Analytics Dashboard
            </Link>
          </nav>
        </div>

        <div className="btn-row">
          <div className="nav-pills" style={{ padding: 2 }}>
            {[
              ['japan', 'WKC Japan'],
              ['stunt', 'Stunt Track'],
              ['all', 'All Tracks'],
            ].map(([tid, lbl]) => (
              <button
                key={tid}
                className={`nav-pill ${selectedTrack === tid ? 'active' : ''}`}
                style={{ border: 'none', background: selectedTrack === tid ? undefined : 'transparent' }}
                onClick={() => setSelectedTrack(tid)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button className="btn" onClick={() => trainingStore.hydrateFromServer(false)}>
            <RefreshCw size={13} /> Sync Now
          </button>
          <button className="btn danger" onClick={() => trainingStore.resetAll()}>
            <Trash2 size={13} /> Clear Logs
          </button>
        </div>
      </nav>

      <main className="dash-container">
        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-title">
              <span>Episodes Trained</span>
              <Activity size={14} color="#22d3ee" />
            </div>
            <div className="kpi-val">{kpis.total}</div>
            <div className="kpi-sub">{kpis.updates} PPO gradient updates</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-title">
              <span>1st Place Win Rate</span>
              <Award size={14} color="#10b981" />
            </div>
            <div className="kpi-val" style={{ color: '#10b981' }}>
              {kpis.recentWinRate}%
            </div>
            <div className="kpi-sub">
              Last 20 eps · Overall {kpis.winRate}%
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-title">
              <span>{activeTrackCfg.hasJump ? 'Ramp Jump Success' : 'Full Lap Completion'}</span>
              <Zap size={14} color="#a855f7" />
            </div>
            <div className="kpi-val" style={{ color: '#d8b4fe' }}>
              {activeTrackCfg.hasJump ? `${kpis.jumpRate}%` : `${kpis.lapRate}%`}
            </div>
            <div className="kpi-sub">
              {activeTrackCfg.hasJump
                ? `${kpis.jumpTotal} total clean air crossings`
                : `${kpis.lapTotal} full laps completed`}
            </div>
          </div>

          <div className="kpi-card">
            <div className="kpi-title">
              <span>Best Lap & Top Speed</span>
              <Flame size={14} color="#f97316" />
            </div>
            <div className="kpi-val">{kpis.bestLap ? `${kpis.bestLap.toFixed(2)}s` : '—'}</div>
            <div className="kpi-sub">Peak {Math.round(kpis.peakSpeed * 16.5)} km/h</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-title">
              <span>Rolling Return (20 Ep)</span>
              <Cpu size={14} color="#22d3ee" />
            </div>
            <div className="kpi-val" style={{ color: kpis.recentMeanRew >= 0 ? '#22d3ee' : '#f87171' }}>
              {kpis.recentMeanRew.toFixed(1)}
            </div>
            <div className="kpi-sub">Includes +100 win / -50 crash</div>
          </div>

          <div className="kpi-card">
            <div className="kpi-title">
              <span>Failure Breakdown</span>
              <ShieldAlert size={14} color="#ef4444" />
            </div>
            <div className="kpi-val" style={{ fontSize: '1.15rem', lineHeight: 1.3 }}>
              <span style={{ color: '#ef4444' }}>{kpis.crashPct}%</span> Crash ·{' '}
              <span style={{ color: '#f59e0b' }}>{kpis.offPct}%</span> Off
            </div>
            <div className="kpi-sub">
              {kpis.not1Pct}% Not 1st · {kpis.stallPct}% Stall
            </div>
          </div>
        </section>

        <section className="charts-grid">
          <div className="dash-card">
            <div className="dash-card-title">
              <span>Reinforcement Learning Curve (Reward & Lap Completion)</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                Hover points to inspect
              </span>
            </div>
            <div className="dash-card-sub">
              Tracks transition from clueless Episode 1 failures through corner mastery, ramp jumps, and 1st-place victories.
            </div>
            <RewardProgressChart episodes={scopedEpisodes} />
          </div>

          <div className="dash-card">
            <div className="dash-card-title">
              <span>Outcome Evolution Across Training Eras</span>
            </div>
            <div className="dash-card-sub">Failure penalty shift from Crash/Stall → Not 1st → 1st Place Win.</div>
            <EraBreakdownChart episodes={scopedEpisodes} />
          </div>
        </section>

        <section className="charts-grid">
          <div className="dash-card">
            <div className="dash-card-title">
              <span>PPO Policy Entropy & Critic Loss</span>
            </div>
            <div className="dash-card-sub">
              Gaussian exploration std/entropy convergence and value-function prediction error.
            </div>
            <LossEntropyChart episodes={scopedEpisodes} />

            <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
              <div
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Saved Neural Checkpoints
              </div>
              <div className="btn-row">
                {[
                  ['ep1_clueless', 'Ep 1 Clueless'],
                  [activeTrackCfg.hasJump ? 'first_jump' : 'first_lap', activeTrackCfg.hasJump ? 'First Jump Clear' : 'First Full Lap'],
                  ['first_win', 'First 1st-Place Win'],
                  ['best_policy', 'Best Return Policy'],
                ].map(([k, lbl]) => {
                  const exists = Boolean(checkpoints[k]);
                  return (
                    <span
                      key={k}
                      className="outcome-badge"
                      style={{
                        background: exists ? 'rgba(34,211,238,0.14)' : 'rgba(148,163,184,0.08)',
                        color: exists ? '#22d3ee' : '#64748b',
                        border: `1px solid ${exists ? 'rgba(34,211,238,0.35)' : 'rgba(148,163,184,0.15)'}`,
                        padding: '5px 10px',
                      }}
                    >
                      {exists ? '✓' : '○'} {lbl}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="dash-card">
            <div className="dash-card-title">
              <span>Spatial Crash & Off-Track Heatmap ({activeTrackCfg.name})</span>
              <span style={{ fontSize: '0.72rem', color: activeTrackCfg.hasJump ? '#a855f7' : '#22d3ee' }}>
                {activeTrackCfg.hasJump ? 'Purple = Jump Gap' : 'Green = Finish Line'}
              </span>
            </div>
            <div className="dash-card-sub">Exact coordinates where the NN crashed (red) or left the road (amber).</div>
            <SpatialCrashHeatmap episodes={scopedEpisodes} trackId={activeTrackCfg.id} />
          </div>
        </section>

        <section className="dash-card">
          <div className="dash-card-title">
            <span>Recent Episode Telemetry Log</span>
            <div className="btn-row">
              {[
                ['ALL', 'All'],
                ['WIN_1ST', '1st Wins'],
                ['NOT_FIRST', 'Not 1st'],
                ['CRASH', 'Crashes'],
                ['OFF_TRACK', 'Off-Track'],
              ].map(([f, lbl]) => (
                <button
                  key={f}
                  className={`btn ${filter === f ? 'active-opt' : ''}`}
                  style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                  onClick={() => setFilter(f)}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ep #</th>
                  <th>Outcome</th>
                  <th>Rank</th>
                  <th>Lap %</th>
                  <th>Reward</th>
                  <th>Ramp Jump</th>
                  <th>Max Speed</th>
                  <th>Duration</th>
                  <th>PPO Upd</th>
                </tr>
              </thead>
              <tbody>
                {filteredEpisodes.length === 0 && (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                      No episodes match this filter yet.
                    </td>
                  </tr>
                )}
                {filteredEpisodes.map((e) => (
                  <tr key={`${e.episode}_${e.timestamp}`}>
                    <td>#{e.episode}</td>
                    <td>{outcomeBadge(e.outcome)}</td>
                    <td style={{ color: e.rank === 1 ? '#10b981' : '#cbd5e1', fontWeight: e.rank === 1 ? 700 : 400 }}>
                      P{e.rank}
                    </td>
                    <td>{(e.lapProgress * 100).toFixed(1)}%</td>
                    <td style={{ color: e.totalReward >= 0 ? '#34d399' : '#f87171', fontWeight: 600 }}>
                      {e.totalReward.toFixed(1)}
                    </td>
                    <td>
                      {e.jumpCleared ? (
                        <span style={{ color: '#d8b4fe' }}>CLEARED ✓</span>
                      ) : e.jumpAttempted ? (
                        <span style={{ color: '#f87171' }}>SHORT ✗</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{Math.round(e.maxSpeed * 16.5)} km/h</td>
                    <td>{e.durationSec.toFixed(2)}s</td>
                    <td>{e.policyUpdateCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
