import React, { useMemo } from 'react';

export function EraBreakdownChart({ episodes }) {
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
      <div className="grid h-56 place-items-center text-sm text-muted-foreground">
        No era breakdown available yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {buckets.map((b, idx) => {
        const pct = (k) => ((b.counts[k] / b.total) * 100).toFixed(1);
        return (
          <div key={`${b.label}_${idx}`} className="space-y-1.5">
            <div className="flex justify-between font-mono text-xs">
              <span className="text-muted-foreground">{b.label}</span>
              <span className="text-emerald-400 tabular-nums">{pct('WIN_1ST')}% 1st Place</span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-secondary">
              <div style={{ width: `${pct('WIN_1ST')}%` }} className="bg-emerald-500" title="1st Place Win" />
              <div style={{ width: `${pct('NOT_FIRST')}%` }} className="bg-orange-500" title="Not 1st" />
              <div style={{ width: `${pct('OFF_TRACK')}%` }} className="bg-amber-500" title="Off Track" />
              <div style={{ width: `${pct('CRASH')}%` }} className="bg-red-500" title="Crash" />
              <div style={{ width: `${pct('STALL')}%` }} className="bg-zinc-500" title="Stall" />
            </div>
          </div>
        );
      })}
    </div>
  );
}
