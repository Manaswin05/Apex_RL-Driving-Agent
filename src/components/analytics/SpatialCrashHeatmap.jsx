import React, { useMemo } from 'react';
import { RaceTrack } from '@/sim/trackGeometry.js';

export function SpatialCrashHeatmap({ episodes }) {
  const track = useMemo(() => new RaceTrack(), []);
  const pathData = useMemo(() => {
    const pts = track.samples.filter((_, idx) => idx % 3 === 0);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(' ') + ' Z';
  }, [track]);

  const vb = track.config.viewBox;
  const sc = vb.width / 41;
  const s0 = track.samples[0];
  const flW = s0 ? s0.halfWidth : 1.5;

  const crashes = episodes.filter((e) => e.crashX !== undefined);

  return (
    <div className="space-y-2">
      <svg viewBox={`${vb.minX} ${vb.minZ} ${vb.width} ${vb.height}`} className="block w-full max-h-[260px]">
        <path d={pathData} fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth={2.8 * sc} strokeLinejoin="round" />
        <path d={pathData} fill="none" stroke="rgba(226,232,240,0.55)" strokeWidth={0.6 * sc} strokeLinejoin="round" />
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
        <line
          x1="76.44"
          y1="-71.29"
          x2="87.95"
          y2="-52.82"
          stroke="#f59e0b"
          strokeWidth={0.65 * sc}
          strokeDasharray={`${1.2 * sc} ${0.7 * sc}`}
        />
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
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>
          <span className="text-emerald-400">━━</span> Start / Finish
        </span>
        <span>
          <span className="text-red-400">●</span> Crash ({crashes.filter((c) => c.outcome === 'CRASH').length})
        </span>
        <span>
          <span className="text-amber-400">●</span> Off Track ({crashes.filter((c) => c.outcome === 'OFF_TRACK').length})
        </span>
      </div>
    </div>
  );
}
