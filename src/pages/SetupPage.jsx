import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Car,
  Compass,
  Eye,
  Gauge,
  Ghost,
  MapPin,
  Swords,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSimulation } from '@/context/SimulationContext.jsx';
import { CAR_MODELS, TRACK_CONFIG } from '@/sim/trackGeometry.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

const DIFFICULTIES = [
  {
    id: 'casual',
    title: 'Casual Pace',
    pace: '72% Speed',
    description: 'Forgiving rival speed for initial steering and cornering stability.',
  },
  {
    id: 'pro',
    title: 'Pro Pace',
    pace: '87% Speed',
    description: 'Balanced competitive grid for overtaking and race-line mastery.',
  },
  {
    id: 'champion',
    title: 'Champion Pace',
    pace: '98% Speed',
    description: 'Near-limit rival pace requiring optimal braking and apex exits.',
  },
];

const CAMERA_OPTIONS = [
  { id: 'chase', label: 'Chase Cam (Dynamic)' },
  { id: 'tv', label: 'TV Broadcast Cam' },
  { id: 'hood', label: 'Hood Cockpit Cam' },
  { id: 'drone', label: 'Aerial Drone Cam' },
  { id: 'orbit', label: 'Free Orbit Cam' },
];

export function SetupPage() {
  const {
    track,
    heroCarModel,
    setHeroCarModel,
    botCarModel,
    setBotCarModel,
    botOpacity,
    setBotOpacity,
    heroSlot,
    setHeroSlot,
    rivalDifficulty,
    setRivalDifficulty,
    showGhosts,
    setShowGhosts,
    showRays,
    setShowRays,
    cameraMode,
    setCameraMode,
    restartEpisode,
  } = useSimulation();

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight">Environment & Garage Setup</h1>
            <Badge variant="info" className="font-mono text-[11px]">
              Step 02
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure vehicles, starting grid slot, rival pace, and sensor overlays before running or watching races.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={restartEpisode}>
            Apply & Reset Grid
          </Button>
          <Button asChild size="sm">
            <Link to="/">
              Watch Live Track <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Circuit Banner Summary */}
      <Card className="border-border/80 bg-card/70">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-sm font-semibold">{TRACK_CONFIG.name}</div>
              <div className="text-xs text-muted-foreground">
                Closed-loop elevation circuit · {track.startingSlots.length} starting grid positions · Max{' '}
                {TRACK_CONFIG.maxEpisodeSec}s per episode
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono text-xs">
              19D Sensor Space
            </Badge>
            <Badge variant="secondary" className="font-mono text-xs">
              Continuous Steer + Pedal
            </Badge>
            <Badge variant="outline" className="font-mono text-xs">
              Top Speed {Math.round(TRACK_CONFIG.physicsConfig.maxSpeed * 16.5)} km/h
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Vehicles & Visibility Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Car className="h-4 w-4 text-primary" />
              <CardTitle>Vehicles & Rendering</CardTitle>
            </div>
            <CardDescription>
              Choose the 3D chassis for the Main AI agent and translucent rival bots.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="hero-car">Main AI Vehicle</Label>
              <Select value={heroCarModel} onValueChange={setHeroCarModel}>
                <SelectTrigger id="hero-car">
                  <SelectValue placeholder="Select AI chassis" />
                </SelectTrigger>
                <SelectContent>
                  {CAR_MODELS.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bot-car">Rival Bot Vehicle</Label>
              <Select value={botCarModel} onValueChange={setBotCarModel}>
                <SelectTrigger id="bot-car">
                  <SelectValue placeholder="Select rival chassis" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="subaru_wrx_sti">Subaru WRX STI</SelectItem>
                  <SelectItem value="race_car_01">Race Car 01 (Ghost)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Rival Bot Opacity</Label>
                <Badge variant="secondary" className="font-mono tabular-nums">
                  {Math.round(botOpacity * 100)}%
                </Badge>
              </div>
              <Slider
                min={0.15}
                max={0.85}
                step={0.05}
                value={[botOpacity]}
                onValueChange={([v]) => setBotOpacity(v)}
              />
              <p className="text-xs text-muted-foreground">
                Lower opacity keeps the Main AI car clearly distinguishable during overtakes.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Starting Grid Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <CardTitle>Starting Grid Position</CardTitle>
            </div>
            <CardDescription>
              Select where the Main AI starts each episode relative to the rival pack.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {track.startingSlots.map((slot) => {
                const selected = heroSlot === slot.slot;
                return (
                  <button
                    key={slot.slot}
                    type="button"
                    onClick={() => setHeroSlot(slot.slot)}
                    className={cn(
                      'flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors',
                      selected
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-background/50 text-muted-foreground hover:bg-accent hover:text-foreground'
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="font-mono text-xs font-bold">GRID P{slot.slot}</span>
                      {selected && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">
                          AI
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs truncate w-full">{slot.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              Starting further back forces the agent to learn clean overtaking and traffic avoidance.
            </p>
          </CardContent>
        </Card>

        {/* Rival Pace Difficulty */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-primary" />
              <CardTitle>Rival Pace Difficulty</CardTitle>
            </div>
            <CardDescription>
              Adjust target speed scaling for all rival bot cars on track.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RadioGroup value={rivalDifficulty} onValueChange={setRivalDifficulty} className="space-y-2.5">
              {DIFFICULTIES.map((diff) => {
                const active = rivalDifficulty === diff.id;
                return (
                  <label
                    key={diff.id}
                    htmlFor={`diff_${diff.id}`}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors',
                      active
                        ? 'border-primary bg-primary/10'
                        : 'border-border bg-background/40 hover:bg-accent/60'
                    )}
                  >
                    <RadioGroupItem value={diff.id} id={`diff_${diff.id}`} className="mt-0.5" />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-foreground">{diff.title}</span>
                        <Badge variant={active ? 'info' : 'secondary'} className="font-mono text-[11px]">
                          {diff.pace}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{diff.description}</p>
                    </div>
                  </label>
                );
              })}
            </RadioGroup>
          </CardContent>
        </Card>

        {/* Sensors, Ghosts & Camera */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-primary" />
              <CardTitle>Parallel Learning & Viewport Defaults</CardTitle>
            </div>
            <CardDescription>
              Control parallel ghost collectors, LIDAR visuals, and default 3D camera angle.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-lg border bg-background/40 p-3.5">
              <div className="flex items-start gap-3">
                <Ghost className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                <div className="space-y-0.5">
                  <Label htmlFor="switch-ghosts" className="cursor-pointer">
                    4× Parallel Ghost Learners
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Spawn 4 extra translucent PPO agents collecting trajectories simultaneously.
                  </p>
                </div>
              </div>
              <Switch id="switch-ghosts" checked={showGhosts} onCheckedChange={setShowGhosts} />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border bg-background/40 p-3.5">
              <div className="flex items-start gap-3">
                <Eye className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                <div className="space-y-0.5">
                  <Label htmlFor="switch-rays" className="cursor-pointer">
                    LIDAR Ray Visualizer
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Draw 9 ego-centric barrier raycasts color-coded by proximity distance.
                  </p>
                </div>
              </div>
              <Switch id="switch-rays" checked={showRays} onCheckedChange={setShowRays} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="default-cam" className="flex items-center gap-1.5">
                <Camera className="h-3.5 w-3.5 text-muted-foreground" /> Active Camera Angle
              </Label>
              <Select value={cameraMode} onValueChange={setCameraMode}>
                <SelectTrigger id="default-cam">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CAMERA_OPTIONS.map((cam) => (
                    <SelectItem key={cam.id} value={cam.id}>
                      {cam.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
