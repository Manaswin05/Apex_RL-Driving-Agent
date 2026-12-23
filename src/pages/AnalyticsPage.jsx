import React, { useEffect, useMemo } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import { useSimulation } from '@/context/SimulationContext.jsx';
import { TRACK_CONFIG } from '@/sim/trackGeometry.js';
import { EraBreakdownChart } from '@/components/analytics/EraBreakdownChart.jsx';
import { EpisodeLogTable } from '@/components/analytics/EpisodeLogTable.jsx';
import { KpiCards } from '@/components/analytics/KpiCards.jsx';
import { LossEntropyChart } from '@/components/analytics/LossEntropyChart.jsx';
import { RewardProgressChart } from '@/components/analytics/RewardProgressChart.jsx';
import { SpatialCrashHeatmap } from '@/components/analytics/SpatialCrashHeatmap.jsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AnalyticsPage() {
  const { episodes, checkpoints, syncFromServer, clearLogs, turboProgress } = useSimulation();

  useEffect(() => {
    syncFromServer();
    const timer = setInterval(() => {
      syncFromServer();
    }, 3000);
    return () => clearInterval(timer);
  }, [syncFromServer]);

  const kpis = useMemo(() => {
    const n = episodes.length;
    if (n === 0) {
      return {
        total: 0,
        winRate: '0.0',
        recentWinRate: '0',
        lapRate: '0.0',
        lapTotal: 0,
        bestLap: null,
        peakSpeed: 0,
        recentMeanRew: 0,
        crashPct: '0.0',
        offPct: '0.0',
        not1Pct: '0.0',
        stallPct: '0.0',
        updates: 0,
      };
    }
    const wins = episodes.filter((e) => e.outcome === 'WIN_1ST');
    const recent = episodes.slice(-20);
    const recentWins = recent.filter((e) => e.outcome === 'WIN_1ST').length;
    const finished = episodes.filter((e) => e.outcome === 'WIN_1ST' || e.outcome === 'NOT_FIRST');
    const bestLap = finished.length ? Math.min(...finished.map((e) => e.durationSec)) : null;
    const peakSpeed = Math.max(...episodes.map((e) => e.maxSpeed));
    const recentMeanRew = recent.reduce((s, e) => s + e.totalReward, 0) / recent.length;

    const pct = (o) => ((episodes.filter((e) => e.outcome === o).length / n) * 100).toFixed(1);
    return {
      total: n,
      winRate: ((wins.length / n) * 100).toFixed(1),
      recentWinRate: ((recentWins / recent.length) * 100).toFixed(0),
      lapRate: ((finished.length / n) * 100).toFixed(1),
      lapTotal: finished.length,
      bestLap,
      peakSpeed,
      recentMeanRew,
      crashPct: pct('CRASH'),
      offPct: pct('OFF_TRACK'),
      not1Pct: pct('NOT_FIRST'),
      stallPct: pct('STALL'),
      updates: episodes[n - 1]?.policyUpdateCount ?? 0,
    };
  }, [episodes]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), episodes }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `apex-rl-episodes-${episodes.length}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">Analytics & Telemetry</h1>
            <Badge variant="success" className="font-mono text-[11px]">
              Step 04
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Reinforcement learning convergence, era progression, PPO loss diagnostics, and spatial crash distribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={syncFromServer}>
            <RefreshCw className="h-3.5 w-3.5" /> Sync
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={episodes.length === 0}>
            <Download className="h-3.5 w-3.5" /> Export JSON
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={turboProgress !== null}>
                <Trash2 className="h-3.5 w-3.5" /> Clear Logs
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all training logs & reset brain?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will remove all {episodes.length} episodes, erase policy checkpoints, and reset the agent back to
                  Episode 1.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={clearLogs}>Clear Everything</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <KpiCards kpis={kpis} />

      {/* Main Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Learning Curve (Reward & Lap Completion)</CardTitle>
              <CardDescription className="mt-1">
                Progression from initial Episode 1 crashes to full laps and 1st-place wins.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[11px] hidden sm:inline-flex">
              Hover points
            </Badge>
          </CardHeader>
          <CardContent>
            <RewardProgressChart episodes={episodes} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Outcome Evolution Across Eras</CardTitle>
            <CardDescription>
              Shift from Crash/Stall penalties toward Not-1st finishes and P1 victories.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EraBreakdownChart episodes={episodes} />
          </CardContent>
        </Card>
      </div>

      {/* Secondary Diagnostics Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>PPO Policy Entropy & Critic Loss</CardTitle>
            <CardDescription>
              Gaussian exploration decay and value-function prediction MSE error.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LossEntropyChart episodes={episodes} />

            <div className="border-t pt-4">
              <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Saved Milestone Checkpoints
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  ['ep1_clueless', 'Ep 1 Clueless'],
                  ['first_lap', 'First Full Lap'],
                  ['first_win', 'First 1st Win'],
                  ['best_policy', 'Best Return Policy'],
                ].map(([k, lbl]) => {
                  const exists = Boolean(checkpoints[k]);
                  return (
                    <Badge key={k} variant={exists ? 'info' : 'secondary'} className="py-1 px-2.5 text-xs">
                      {exists ? '✓' : '○'} {lbl}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Spatial Crash & Off-Track Heatmap</CardTitle>
            <CardDescription>
              Exact failure coordinates recorded on {TRACK_CONFIG.name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SpatialCrashHeatmap episodes={episodes} />
          </CardContent>
        </Card>
      </div>

      {/* Episode Telemetry Table */}
      <EpisodeLogTable episodes={episodes} />
    </div>
  );
}
