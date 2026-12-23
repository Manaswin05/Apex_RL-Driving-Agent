import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FastForward,
  History,
  Lock,
  Play,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSimulation } from '@/context/SimulationContext.jsx';
import { TRAINING_STAGES } from '@/lib/rlUtils.js';
import { NeuralNetInspector } from '@/components/training/NeuralNetInspector.jsx';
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
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';

const CHECKPOINT_CARDS = [
  {
    key: 'ep1_clueless',
    title: 'Episode 1 Clueless',
    description: 'Initial untrained baseline behavior before PPO gradient updates.',
  },
  {
    key: 'first_lap',
    title: 'First Full Lap',
    description: 'First neural policy weights to survive all corners and cross finish.',
  },
  {
    key: 'first_win',
    title: 'First 1st-Place Win',
    description: 'First policy to overtake all rivals and finish P1.',
  },
  {
    key: 'best_policy',
    title: 'Best Return Policy',
    description: 'Highest cumulative episode reward achieved across all training.',
  },
];

export function TrainingPage() {
  const navigate = useNavigate();
  const {
    episodes,
    checkpoints,
    updateCount,
    stage,
    evalMode,
    setEvalMode,
    turboProgress,
    runTurboEpisodes,
    loadCheckpoint,
    resetBrain,
    inspection,
    stepInspectionTicks,
  } = useSimulation();

  const handleLoadAndWatch = (key, goToSim = false) => {
    const ok = loadCheckpoint(key);
    if (ok && goToSim) navigate('/');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">Training & Policy Lab</h1>
            <Badge variant="violet" className="font-mono text-[11px]">
              Step 03
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Run headless PPO training batches, inspect live neural network layers, and compare saved policy checkpoints.
          </p>
        </div>

        <Button asChild size="sm">
          <Link to="/">
            Watch Agent Race <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Stage Progression Stepper */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <CardTitle>Agent Mastery Progression</CardTitle>
            </div>
            <Badge variant={stage.tone}>{stage.label}</Badge>
          </div>
          <CardDescription>{stage.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-5">
            {TRAINING_STAGES.map((st) => {
              const reached = stage.step >= st.step;
              const current = stage.step === st.step;
              return (
                <div
                  key={st.step}
                  className={cn(
                    'rounded-lg border p-3 transition-colors',
                    current
                      ? 'border-primary bg-primary/15'
                      : reached
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-border bg-background/40 opacity-60'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                      STAGE {st.step}
                    </span>
                    {reached && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-foreground">{st.title}</div>
                  <div className="text-[11px] text-muted-foreground">{st.goal}</div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Turbo Headless Training Card */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" />
                <CardTitle>Execution & Turbo Training</CardTitle>
              </div>
              <Badge variant="outline" className="font-mono text-[11px]">
                {episodes.length} eps · {updateCount} updates
              </Badge>
            </div>
            <CardDescription>
              Run physics and PPO gradient updates at maximum CPU speed without 3D rendering overhead.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-lg border bg-background/40 p-3.5">
              <div className="space-y-0.5">
                <Label htmlFor="eval-switch" className="cursor-pointer">
                  Deterministic Greedy Evaluation
                </Label>
                <p className="text-xs text-muted-foreground">
                  {evalMode
                    ? 'Eval mode: uses mean policy actions with zero Gaussian exploration noise.'
                    : 'RL training mode: samples stochastic actions and updates policy every 768 steps.'}
                </p>
              </div>
              <Switch id="eval-switch" checked={evalMode} onCheckedChange={setEvalMode} />
            </div>

            <Separator />

            <div className="space-y-2.5">
              <Label>Headless Batch Runner</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[10, 30, 50, 100].map((count) => (
                  <Button
                    key={count}
                    variant={count >= 30 ? 'default' : 'secondary'}
                    size="sm"
                    disabled={turboProgress !== null}
                    onClick={() => runTurboEpisodes(count)}
                    className="font-mono"
                  >
                    <FastForward className="h-3.5 w-3.5" /> +{count} Ep
                  </Button>
                ))}
              </div>
            </div>

            {turboProgress && (
              <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between font-mono text-xs text-violet-200">
                  <span>Training PPO Batch...</span>
                  <span className="tabular-nums">
                    {turboProgress.done} / {turboProgress.total}
                  </span>
                </div>
                <Progress
                  value={(turboProgress.done / turboProgress.total) * 100}
                  className="h-2"
                  indicatorClassName="bg-violet-500"
                />
                <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] text-muted-foreground">
                  <div>
                    Wins: <span className="text-emerald-400 font-semibold">{turboProgress.wins}</span>
                  </div>
                  <div>
                    Best Lap:{' '}
                    <span className="text-foreground font-semibold">
                      {Math.round(turboProgress.bestProgress * 100)}%
                    </span>
                  </div>
                  <div>
                    Mean R:{' '}
                    <span className="text-foreground font-semibold">{turboProgress.avgReward.toFixed(1)}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-lg border bg-background/40 p-3 grid grid-cols-3 gap-2 font-mono text-xs">
              <div>
                <div className="text-[10px] font-sans uppercase text-muted-foreground">Discount γ</div>
                <div className="font-semibold">0.992</div>
              </div>
              <div>
                <div className="text-[10px] font-sans uppercase text-muted-foreground">GAE λ / Clip ε</div>
                <div className="font-semibold">0.96 / 0.20</div>
              </div>
              <div>
                <div className="text-[10px] font-sans uppercase text-muted-foreground">PPO Batch</div>
                <div className="font-semibold">768 steps</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Policy Checkpoints & Brain Reset Card */}
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                <CardTitle>Policy Checkpoints</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Load milestone snapshots into Eval Mode to compare driving behavior over time.
              </CardDescription>
            </div>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={turboProgress !== null}>
                  <Trash2 className="h-3.5 w-3.5" /> Reset Brain
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset neural network & clear logs?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes all {episodes.length} recorded episodes, clears saved checkpoints, and
                    re-initializes the PPO actor-critic weights back to Episode 1.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={resetBrain}>Reset Agent Brain</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardHeader>

          <CardContent className="grid gap-3 sm:grid-cols-2">
            {CHECKPOINT_CARDS.map((ck) => {
              const available = Boolean(checkpoints[ck.key]);
              return (
                <div
                  key={ck.key}
                  className={cn(
                    'flex flex-col justify-between gap-3 rounded-lg border p-3.5',
                    available ? 'border-border bg-background/50' : 'border-border/60 bg-background/20 opacity-65'
                  )}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{ck.title}</span>
                      <Badge variant={available ? 'success' : 'secondary'} className="text-[10px]">
                        {available ? 'Ready' : <Lock className="h-2.5 w-2.5" />}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{ck.description}</p>
                  </div>

                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-8 text-xs"
                      disabled={!available || turboProgress !== null}
                      onClick={() => handleLoadAndWatch(ck.key, false)}
                    >
                      Load Eval
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 px-2.5 text-xs"
                      disabled={!available || turboProgress !== null}
                      onClick={() => handleLoadAndWatch(ck.key, true)}
                      title="Load and open 3D simulation"
                    >
                      <Play className="h-3 w-3" /> Watch
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Live PPO Actor-Critic Inspector */}
      <NeuralNetInspector
        inspection={inspection}
        onStepTick={() => stepInspectionTicks(8)}
        disabled={turboProgress !== null}
      />
    </div>
  );
}
