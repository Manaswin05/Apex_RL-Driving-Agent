import React, { useMemo } from 'react';

export function CircuitMinimap({ track, hero, rivals = [], crashes = [], height = 148 }) {
  const pathData = useMemo(() => {
    const pts = track.samples.filter((_, idx) => idx % 3 === 0);
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).join(' ') + ' Z';
  }, [track]);

  const vb = track.config.viewBox;
  const sc = vb.width / 41;
  const s0 = track.samples[0];
  const flW = s0 ? s0.halfWidth : 1.5;

  return (
    <svg
      viewBox={`${vb.minX} ${vb.minZ} ${vb.width} ${vb.height}`}
      style={{ width: '100%', height, display: 'block' }}
    >
      <path d={pathData} fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth={2.5 * sc} strokeLinejoin="round" />
      <path d={pathData} fill="none" stroke="rgba(226,232,240,0.62)" strokeWidth={0.6 * sc} strokeLinejoin="round" />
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
      <line
        x1="76.44"
        y1="-71.29"
        x2="87.95"
        y2="-52.82"
        stroke="#f59e0b"
        strokeWidth={0.65 * sc}
        strokeDasharray={`${1.2 * sc} ${0.7 * sc}`}
      />
      {crashes.slice(-25).map((c, idx) => (
        <circle key={`cr_${idx}`} cx={c.x} cy={c.z} r={0.52 * sc} fill="rgba(239,68,68,0.55)" />
      ))}
      {rivals.map((r) => (
        <circle key={r.id} cx={r.x} cy={r.z} r={0.85 * sc} fill="#f97316" stroke="#09090b" strokeWidth={0.3 * sc} />
      ))}
      {hero && (
        <circle cx={hero.x} cy={hero.z} r={1.15 * sc} fill="#22d3ee" stroke="#ffffff" strokeWidth={0.45 * sc} />
      )}
    </svg>
  );
}
