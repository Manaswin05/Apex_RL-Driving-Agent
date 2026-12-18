import React, { useMemo } from 'react';

export function LossEntropyChart({ episodes }) {
  const w = 520;
  const h = 185;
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
      <div className="grid h-44 place-items-center text-sm text-muted-foreground">
        Need at least 2 PPO updates to plot diagnostics.
      </div>
    );
  }

  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="block w-full h-auto">
        <line x1={pad.l} y1={h - pad.b} x2={w - pad.r} y2={h - pad.b} stroke="rgba(148,163,184,0.2)" />
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={h - pad.b} stroke="rgba(148,163,184,0.2)" />
        <path d={series.lossPath} fill="none" stroke="#f97316" strokeWidth="1.8" opacity="0.85" />
        <path d={series.entPath} fill="none" stroke="#a855f7" strokeWidth="2.2" />
      </svg>
      <div className="mt-2.5 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>
          <span className="text-violet-400">━━</span> Policy Entropy (Exploration)
        </span>
        <span>
          <span className="text-orange-400">━━</span> Critic Value MSE Loss
        </span>
      </div>
    </div>
  );
}
