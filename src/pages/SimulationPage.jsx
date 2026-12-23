import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSimulation } from '@/context/SimulationContext.jsx';
import { TrackCanvas } from '@/scene/TrackScene.jsx';
import { CircuitMinimap } from '@/components/sim/CircuitMinimap.jsx';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const CAMERA_MODES = [
  { id: 'chase', label: 'Chase' },
  { id: 'tv', label: 'TV' },
  { id: 'hood', label: 'Hood' },
  { id: 'drone', label: 'Drone' },
  { id: 'orbit', label: 'Orbit' },
];

export function SimulationPage() {
  const {
    track,
    envRef,
    episodes,
    snap,
    stage,
    heroSlot,
    heroCarModel,
    botCarModel,
    botOpacity,
    cameraMode,
    setCameraMode,
    showRays,
    setShowRays,
    showGhosts,
    setShowGhosts,
    simSpeed,
    setSimSpeed,
    isPaused,
    setIsPaused,
    evalMode,
    turboProgress,
    outcomeBanner,
    handleFrameTick,
    restartEpisode,
  } = useSimulation();

  const [hudVisible, setHudVisible] = useState(true);
  const [monitorOpen, setMonitorOpen] = useState(false);

  const hero = snap?.hero;
  const rivals = snap?.rivals || [];

  const standings = useMemo(() => {
    if (!hero) return [];
    return [hero, ...rivals].sort((a, b) => a.rank - b.rank);
  }, [hero, rivals]);

  const crashMarkers = useMemo(
    () => episodes.filter((e) => e.crashX !== undefined).map((e) => ({ x: e.crashX, z: e.crashZ })),
    [episodes]
  );

  const speedKmh = hero ? Math.round(Math.abs(hero.forwardSpeed) * 16.5) : 0;
  const winsCount = useMemo(() => episodes.filter((e) => e.outcome === 'WIN_1ST').length, [episodes]);
  const totalCars = standings.length || track.startingSlots.length;

  const bannerClasses =
    outcomeBanner?.tone === 'good'
      ? 'border-emerald-500/50 bg-emerald-950/85 text-emerald-300'
      : outcomeBanner?.tone === 'warn'
      ? 'border-amber-500/50 bg-amber-950/85 text-amber-200'
      : 'border-red-500/50 bg-red-950/85 text-red-300';

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950">
      {/* Full-bleed 3D Simulation Canvas */}
      <div className="absolute inset-0 z-0">
        <TrackCanvas
          envRef={envRef}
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

      {/* Slim Floating Top Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Live Race Telemetry Summary */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800/90 bg-zinc-950/80 px-3.5 py-2 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Ep</span>
            <span className="font-mono text-sm font-semibold tabular-nums">
              #{snap?.episode ?? episodes.length + 1}
            </span>
          </div>

          <Separator orientation="vertical" className="h-4" />

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Pos</span>
            <span
              className={cn(
                'font-mono text-sm font-semibold tabular-nums',
                hero?.rank === 1 ? 'text-emerald-400' : 'text-cyan-400'
              )}
            >
              P{hero?.rank ?? heroSlot}/{totalCars}
            </span>
          </div>

          <Separator orientation="vertical" className="h-4 hidden sm:block" />

          <div className="hidden sm:flex items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Reward</span>
            <span
              className={cn(
                'font-mono text-sm font-semibold tabular-nums',
                (snap?.episodeReward ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400'
              )}
            >
              {(snap?.episodeReward ?? 0).toFixed(1)}
            </span>
          </div>

          <Separator orientation="vertical" className="h-4 hidden lg:block" />

          <div className="hidden lg:flex items-center gap-2">
            <Badge variant={stage.tone} className="text-[11px]">
              {stage.shortLabel}
            </Badge>
            <Badge variant={evalMode ? 'success' : 'violet'} className="text-[11px]">
              {evalMode ? 'Greedy Eval' : 'RL Training'}
            </Badge>
            {winsCount > 0 && (
              <Badge variant="outline" className="font-mono text-[11px] text-emerald-400 border-emerald-500/30">
                <Trophy className="h-3 w-3" /> {winsCount}
              </Badge>
            )}
          </div>
        </div>

        {/* Minimal Playback & Quick Actions */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-zinc-800/90 bg-zinc-950/80 p-1.5 backdrop-blur-md shadow-lg">
          <Button
            size="sm"
            variant={isPaused ? 'default' : 'secondary'}
            className="h-8 px-3 text-xs"
            disabled={turboProgress !== null}
            onClick={() => setIsPaused((p) => !p)}
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isPaused ? 'Resume' : 'Pause'}</span>
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon-sm" variant="ghost" onClick={restartEpisode}>
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Restart Episode</TooltipContent>
          </Tooltip>

          <Separator orientation="vertical" className="h-5 mx-0.5" />

          <ToggleGroup
            type="single"
            value={String(simSpeed)}
            onValueChange={(val) => val && setSimSpeed(Number(val))}
            size="sm"
          >
            {[1, 2, 5, 12].map((spd) => (
              <ToggleGroupItem key={spd} value={String(spd)} className="font-mono text-[11px] px-2">
                {spd}x
              </ToggleGroupItem>
            ))}
          </ToggleGroup>

          <Separator orientation="vertical" className="h-5 mx-0.5 hidden md:block" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon-sm" variant="ghost" asChild className="hidden md:inline-flex">
                <Link to="/setup">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Environment Setup</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon-sm" variant="ghost" asChild className="hidden md:inline-flex">
                <Link to="/training">
                  <Cpu className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Training & Policy Lab</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="icon-sm"
                variant={hudVisible ? 'ghost' : 'secondary'}
                onClick={() => setHudVisible((v) => !v)}
              >
                {hudVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{hudVisible ? 'Hide Bottom HUD' : 'Show Bottom HUD'}</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {/* Outcome Toast Banner */}
      {outcomeBanner && (
        <div
          className={cn(
            'hud-pop-in pointer-events-none absolute left-1/2 top-16 z-30 rounded-full border px-4 py-1.5 font-display text-xs font-semibold tracking-wide backdrop-blur-md shadow-lg',
            bannerClasses
          )}
        >
          {outcomeBanner.text}
        </div>
      )}

      {/* Clean Peripheral Bottom HUD (Toggleable for pure 3D view) */}
      {hudVisible && (
        <>
          {/* Bottom-Left: Camera & Visual Aids */}
          <div className="pointer-events-auto absolute bottom-3.5 left-3.5 z-20 hidden lg:flex items-center gap-1.5 rounded-xl border border-zinc-800/90 bg-zinc-950/80 p-1.5 backdrop-blur-md shadow-lg">
            <Camera className="ml-1.5 h-3.5 w-3.5 text-muted-foreground" />
            <ToggleGroup
              type="single"
              value={cameraMode}
              onValueChange={(val) => val && setCameraMode(val)}
              size="sm"
            >
              {CAMERA_MODES.map((m) => (
                <ToggleGroupItem key={m.id} value={m.id} className="text-[11px] px-2">
                  {m.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Separator orientation="vertical" className="h-5 mx-0.5" />
            <Toggle
              size="sm"
              pressed={showRays}
              onPressedChange={setShowRays}
              aria-label="Toggle LIDAR rays"
              className="text-[11px]"
            >
              <Eye className="h-3 w-3" /> LIDAR
            </Toggle>
            <Toggle
              size="sm"
              pressed={showGhosts}
              onPressedChange={setShowGhosts}
              aria-label="Toggle Ghost learners"
              className="text-[11px]"
            >
              <Activity className="h-3 w-3" /> Ghosts
            </Toggle>
          </div>

          {/* Bottom-Center: Compact Driving Telemetry Dock */}
          <div className="pointer-events-auto absolute bottom-3.5 left-1/2 z-20 -translate-x-1/2 flex items-center gap-4 rounded-xl border border-zinc-800/90 bg-zinc-950/85 px-4 py-2.5 backdrop-blur-md shadow-xl">
            <div className="text-center min-w-[66px]">
              <div className="font-mono text-2xl font-bold leading-none tabular-nums text-foreground">
                {speedKmh}
              </div>
              <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                km/h
              </div>
            </div>

            <Separator orientation="vertical" className="h-8" />

            <div className="flex flex-col gap-1.5 font-mono text-[10px]">
              <div className="flex items-center gap-2">
                <span className="w-9 text-emerald-400">THROT</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-emerald-500 transition-[width] duration-75"
                    style={{ width: `${(snap?.heroInput?.throttle ?? 0) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-9 text-red-400">BRAKE</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-zinc-800">
                  <div
                    className="h-full bg-red-500 transition-[width] duration-75"
                    style={{ width: `${(snap?.heroInput?.brake ?? 0) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <Separator orientation="vertical" className="h-8 hidden sm:block" />

            <div className="hidden sm:flex flex-col gap-1 font-mono text-[11px] min-w-[96px]">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">STEER</span>
                <span className="tabular-nums">{((snap?.heroInput?.steer ?? 0) * 100).toFixed(0)}%</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">TRACK</span>
                <span
                  className={cn(
                    'font-semibold',
                    hero?.crashed ? 'text-red-400' : hero?.offTrack ? 'text-amber-400' : 'text-cyan-400'
                  )}
                >
                  {hero?.crashed ? 'CRASH' : hero?.offTrack ? 'OFF' : 'OK'}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom-Right: Collapsible Standings & Radar Drawer */}
          <div className="pointer-events-auto absolute bottom-3.5 right-3.5 z-20 hidden md:flex flex-col items-end gap-2">
            {monitorOpen && (
              <Card className="w-72 border-zinc-800/90 bg-zinc-950/90 p-3 backdrop-blur-md shadow-xl">
                <Tabs defaultValue="standings" className="w-full">
                  <TabsList className="grid w-full grid-cols-2 h-8">
                    <TabsTrigger value="standings" className="text-xs">
                      Standings
                    </TabsTrigger>
                    <TabsTrigger value="radar" className="text-xs">
                      Track Radar
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="standings" className="mt-2.5 space-y-1 max-h-48 overflow-y-auto">
                    {standings.map((car) => {
                      const isHero = car.id === 'hero';
                      const pct = Math.max(0, Math.min(100, Math.round(car.lapProgress * 100)));
                      const label = car.carModelId === 'race_car_01' ? 'RaceCar 01' : 'Subaru Bot';
                      return (
                        <div
                          key={car.id}
                          className={cn(
                            'flex items-center gap-2 rounded-md px-2 py-1 font-mono text-[11px]',
                            isHero
                              ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
                              : 'bg-zinc-900/70 text-zinc-300'
                          )}
                        >
                          <span
                            className={cn(
                              'w-6 font-semibold',
                              car.rank === 1 ? 'text-emerald-400' : 'text-muted-foreground'
                            )}
                          >
                            P{car.rank}
                          </span>
                          <span className="flex-1 truncate font-sans text-xs">
                            {isHero ? `Main AI (${label})` : `${label} #${car.slot}`}
                          </span>
                          <span
                            className={cn(
                              'tabular-nums',
                              car.crashed ? 'text-red-400' : car.offTrack ? 'text-amber-400' : 'text-muted-foreground'
                            )}
                          >
                            {car.crashed ? 'CRASH' : car.offTrack ? 'OFF' : `${pct}%`}
                          </span>
                        </div>
                      );
                    })}
                  </TabsContent>

                  <TabsContent value="radar" className="mt-2.5">
                    <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-2">
                      <CircuitMinimap track={track} hero={hero} rivals={rivals} crashes={crashMarkers} height={138} />
                    </div>
                  </TabsContent>
                </Tabs>
              </Card>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => setMonitorOpen((o) => !o)}
              className="h-9 gap-2 rounded-xl border-zinc-800/90 bg-zinc-950/85 px-3 backdrop-blur-md shadow-lg"
            >
              <MapIcon className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-medium">Race Monitor</span>
              <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                {(snap?.simTime ?? 0).toFixed(1)}s
              </Badge>
              {monitorOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
