import React, { useMemo, useState } from 'react';

export function RewardProgressChart({ episodes }) {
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
      <div className="grid h-60 place-items-center text-sm text-muted-foreground">
        Run episodes in Live Simulation or Training Lab to plot learning curves.
      </div>
    );
  }

  const hovered = hoverIdx !== null ? episodes[hoverIdx] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full h-auto">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const y = h - pad.b - f * (h - pad.t - pad.b);
          const rVal = stats.minR + f * (stats.maxR - stats.minR);
          return (
            <g key={f}>
              <line x1={pad.l} y1={y} x2={w - pad.r} y2={y} stroke="rgba(148,163,184,0.12)" />
              <text
                x={pad.l - 8}
                y={y + 3}
                fill="#71717a"
                fontSize="10"
                textAnchor="end"
                fontFamily="JetBrains Mono, monospace"
              >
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
        <path d={stats.maPts} fill="none" stroke="#22d3ee" strokeWidth="2.4" />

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
              : '#71717a';
          return (
            <circle
              key={`${e.episode}_${i}`}
              cx={cx}
              cy={cy}
              r={hoverIdx === i ? 5.5 : e.outcome === 'WIN_1ST' ? 4.2 : 2.8}
              fill={col}
              stroke="#09090b"
              strokeWidth="0.9"
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          );
        })}
      </svg>

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>
          <span className="text-cyan-400">━━</span> 10-Ep Avg Reward
        </span>
        <span>
          <span className="text-violet-400">━━</span> Lap Progress (0–100%)
        </span>
        <span>
          <span className="text-emerald-400">●</span> 1st Win
        </span>
        <span>
          <span className="text-orange-400">●</span> Not 1st
        </span>
        <span>
          <span className="text-red-400">●</span> Crash
        </span>
        <span>
          <span className="text-amber-400">●</span> Off Track
        </span>
      </div>

      {hovered && (
        <div className="pointer-events-none absolute right-3 top-2 rounded-lg border bg-popover/95 px-3 py-2 font-mono text-xs shadow-lg backdrop-blur">
          <div className="font-semibold text-foreground">Episode #{hovered.episode}</div>
          <div className="text-muted-foreground">
            {hovered.outcome} (P{hovered.rank})
          </div>
          <div>
            Reward: {hovered.totalReward.toFixed(1)} · {(hovered.lapProgress * 100).toFixed(1)}%
          </div>
          <div className="text-muted-foreground">
            Peak {Math.round(hovered.maxSpeed * 16.5)} km/h · {hovered.durationSec.toFixed(1)}s
          </div>
        </div>
      )}
    </div>
  );
}
