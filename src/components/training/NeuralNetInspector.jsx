import React from 'react';
import { Cpu, StepForward } from 'lucide-react';
import { RAY_ANGLES_DEG } from '@/sim/sensors.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

export function NeuralNetInspector({ inspection, onStepTick, disabled = false }) {
  const inSample = inspection
    ? [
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
      ]
    : Array(10).fill(0);

  const h1Sample = inspection ? inspection.hidden1.slice(0, 8) : Array(8).fill(0);
  const h2Sample = inspection ? inspection.hidden2.slice(0, 8) : Array(8).fill(0);
  const outVals = inspection ? inspection.outputMean : [0, 0];

  const nodeColor = (v) => {
    const c = Math.max(-1, Math.min(1, v));
    if (c >= 0) return `rgba(34, 211, 238, ${0.22 + 0.78 * c})`;
    return `rgba(249, 115, 22, ${0.22 + 0.78 * -c})`;
  };

  const layerX = [32, 112, 192, 272];
  const getYs = (count, height = 152) => {
    const gap = height / (count + 1);
    return Array.from({ length: count }, (_, i) => gap * (i + 1));
  };

  const yIn = getYs(inSample.length);
  const yH1 = getYs(h1Sample.length);
  const yH2 = getYs(h2Sample.length);
  const yOut = getYs(2);

  const inp = inspection?.input || [];

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-primary" />
            <CardTitle>PPO Actor-Critic Network Inspector</CardTitle>
            <Badge variant="info" className="font-mono tabular-nums text-[11px]">
              V(s) = {inspection ? inspection.valueEstimate.toFixed(2) : '0.00'}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Live forward-pass activations across the 19 → 48 → 48 Tanh policy and critic value head.
          </CardDescription>
        </div>

        {onStepTick && (
          <Button variant="outline" size="sm" onClick={onStepTick} disabled={disabled}>
            <StepForward className="h-3.5 w-3.5" /> Step 8 Ticks
          </Button>
        )}
      </CardHeader>

      <CardContent className="grid gap-6 lg:grid-cols-12">
        {/* SVG Architecture Graph */}
        <div className="lg:col-span-7 rounded-lg border bg-background/60 p-4 flex flex-col justify-between">
          <svg width="100%" viewBox="0 0 310 152" className="block max-h-[220px]">
            {yIn.map((yi, i) =>
              yH1.map((yj, j) =>
                (i + j) % 2 === 0 ? (
                  <line
                    key={`e1_${i}_${j}`}
                    x1={layerX[0]}
                    y1={yi}
                    x2={layerX[1]}
                    y2={yj}
                    stroke="rgba(148,163,184,0.14)"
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
                    stroke="rgba(148,163,184,0.14)"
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
                  stroke="rgba(34,211,238,0.25)"
                  strokeWidth="0.9"
                />
              ))
            )}

            {inSample.map((v, i) => (
              <circle
                key={`in_${i}`}
                cx={layerX[0]}
                cy={yIn[i]}
                r="4"
                fill={nodeColor(v)}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.6"
              />
            ))}
            {h1Sample.map((v, i) => (
              <circle
                key={`h1_${i}`}
                cx={layerX[1]}
                cy={yH1[i]}
                r="4.4"
                fill={nodeColor(v)}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.6"
              />
            ))}
            {h2Sample.map((v, i) => (
              <circle
                key={`h2_${i}`}
                cx={layerX[2]}
                cy={yH2[i]}
                r="4.4"
                fill={nodeColor(v)}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="0.6"
              />
            ))}
            {outVals.map((v, i) => (
              <g key={`out_${i}`}>
                <circle cx={layerX[3]} cy={yOut[i]} r="7" fill={nodeColor(v)} stroke="#fff" strokeWidth="1.1" />
                <text x={layerX[3]} y={yOut[i] - 12} fill="#a1a1aa" fontSize="8" textAnchor="middle">
                  {i === 0 ? 'STEER' : 'PEDAL'}
                </text>
              </g>
            ))}
          </svg>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 font-mono text-xs text-muted-foreground">
            <span>Input: 19 Sensors</span>
            <span>Hidden: 48 → 48 Tanh</span>
            <span>
              Policy σ = [{inspection ? inspection.outputStd[0].toFixed(2) : '0.70'},{' '}
              {inspection ? inspection.outputStd[1].toFixed(2) : '0.70'}]
            </span>
          </div>
        </div>

        {/* Sensor Channel Breakdown */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-lg border bg-background/40 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              9 LIDAR Ray Clearances
            </div>
            <div className="grid grid-cols-3 gap-x-3 gap-y-2">
              {RAY_ANGLES_DEG.map((deg, idx) => {
                const val = Math.max(0, Math.min(1, inp[idx] ?? 0));
                return (
                  <div key={deg} className="space-y-1">
                    <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                      <span>{deg > 0 ? `+${deg}°` : `${deg}°`}</span>
                      <span className="tabular-nums text-foreground">{Math.round(val * 100)}%</span>
                    </div>
                    <Progress
                      value={val * 100}
                      className="h-1.5"
                      indicatorClassName={val < 0.2 ? 'bg-red-500' : val < 0.4 ? 'bg-amber-500' : 'bg-cyan-400'}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
            <div className="rounded-lg border bg-background/40 p-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">Forward Speed</div>
              <div className="mt-0.5 font-semibold tabular-nums">{((inp[12] ?? 0) * 100).toFixed(0)}% max</div>
            </div>
            <div className="rounded-lg border bg-background/40 p-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">Lateral Drift</div>
              <div className="mt-0.5 font-semibold tabular-nums">{((inp[13] ?? 0) * 100).toFixed(0)}%</div>
            </div>
            <div className="rounded-lg border bg-background/40 p-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">Rival Proximity</div>
              <div className="mt-0.5 font-semibold tabular-nums">{((inp[9] ?? 0) * 100).toFixed(0)}%</div>
            </div>
            <div className="rounded-lg border bg-background/40 p-2.5">
              <div className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">Far Curve Bend</div>
              <div className="mt-0.5 font-semibold tabular-nums">{((inp[18] ?? 0) * 180).toFixed(0)}°</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
