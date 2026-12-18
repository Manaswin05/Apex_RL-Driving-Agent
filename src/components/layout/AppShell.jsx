import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Cpu,
  Flag,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSimulation } from '@/context/SimulationContext.jsx';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const NAV_ITEMS = [
  {
    to: '/',
    label: 'Live Simulation',
    step: '01',
    icon: Flag,
    hint: '3D track viewport',
  },
  {
    to: '/setup',
    label: 'Setup & Garage',
    step: '02',
    icon: SlidersHorizontal,
    hint: 'Cars, grid & rivals',
  },
  {
    to: '/training',
    label: 'Training Lab',
    step: '03',
    icon: Cpu,
    hint: 'Turbo PPO & brain',
  },
  {
    to: '/analytics',
    label: 'Analytics',
    step: '04',
    icon: BarChart3,
    hint: 'Curves & crash map',
  },
];

function SidebarContent({ collapsed = false, onNavigate = null }) {
  const { pathname } = useLocation();
  const { episodes, updateCount, stage, evalMode, isPaused, setIsPaused, snap, turboProgress } =
    useSimulation();

  const currentEp = snap?.episode ?? episodes.length + 1;

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-14 items-center px-3.5', collapsed ? 'justify-center' : 'justify-between')}>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 border border-primary/30 text-primary">
            <span className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_10px_hsl(var(--primary))]" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="font-display text-sm font-bold tracking-wide text-foreground">APEX-RL</span>
              <span className="text-[11px] text-muted-foreground">PPO Driving Studio</span>
            </div>
          )}
        </Link>
      </div>

      <Separator />

      <div className="flex-1 overflow-y-auto px-2.5 py-4">
        {!collapsed && (
          <div className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Workflow
          </div>
        )}
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === '/'
                ? pathname === '/'
                : pathname === item.to || (item.to === '/analytics' && pathname === '/dashboard');

            const linkEl = (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/15 text-primary border border-primary/25'
                    : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground border border-transparent',
                  collapsed && 'justify-center px-2'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground')} />
                {!collapsed && (
                  <>
                    <div className="flex flex-1 flex-col leading-tight">
                      <span>{item.label}</span>
                      <span className="text-[11px] font-normal text-muted-foreground/80">{item.hint}</span>
                    </div>
                    {item.to === '/analytics' && episodes.length > 0 && (
                      <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0">
                        {episodes.length}
                      </Badge>
                    )}
                  </>
                )}
              </Link>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.to}>
                  <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                  <TooltipContent side="right">
                    <p className="font-medium">{item.label}</p>
                    <p className="text-muted-foreground">{item.hint}</p>
                  </TooltipContent>
                </Tooltip>
              );
            }

            return linkEl;
          })}
        </nav>
      </div>

      <Separator />

      <div className="p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isPaused ? 'default' : 'outline'}
                  size="icon-sm"
                  onClick={() => setIsPaused((p) => !p)}
                  disabled={turboProgress !== null}
                >
                  {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {isPaused ? 'Resume Simulation' : 'Pause Simulation'}
              </TooltipContent>
            </Tooltip>
          </div>
        ) : (
          <div className="rounded-lg border bg-background/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Badge variant={stage.tone} className="text-[10px] truncate max-w-[140px]">
                {stage.shortLabel}
              </Badge>
              <span className="font-mono text-[11px] text-muted-foreground">
                {evalMode ? 'EVAL' : 'TRAIN'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Episode</div>
                <div className="font-mono font-semibold tabular-nums">#{currentEp}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Updates</div>
                <div className="font-mono font-semibold tabular-nums">{updateCount}</div>
              </div>
            </div>

            {turboProgress ? (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-violet-300">
                  <span>Turbo Batch</span>
                  <span>
                    {turboProgress.done}/{turboProgress.total}
                  </span>
                </div>
                <Progress
                  value={(turboProgress.done / turboProgress.total) * 100}
                  className="h-1.5"
                  indicatorClassName="bg-violet-500"
                />
              </div>
            ) : (
              <Button
                variant={isPaused ? 'default' : 'secondary'}
                size="sm"
                className="w-full h-8 text-xs"
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isPaused ? 'Resume Live Sim' : 'Pause Live Sim'}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSimPage = pathname === '/';

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex shrink-0 flex-col border-r bg-card/90 transition-all duration-200 relative z-30',
          collapsed ? 'w-[64px]' : 'w-[232px]'
        )}
      >
        <SidebarContent collapsed={collapsed} />
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-4 z-40 h-7 w-7 rounded-full border bg-card shadow-md hover:bg-accent"
        >
          {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
        </Button>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Header */}
        <header className="flex h-14 items-center justify-between border-b bg-card/90 px-4 md:hidden shrink-0 z-30">
          <div className="flex items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon-sm">
                  <Menu className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-64">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navigation</SheetTitle>
                </SheetHeader>
                <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>
            <span className="font-display text-sm font-bold tracking-wide">APEX-RL</span>
          </div>
          <Badge variant="outline" className="font-mono text-[11px]">
            WKC Japan
          </Badge>
        </header>

        <main
          className={cn(
            'flex-1 min-h-0 relative',
            isSimPage ? 'overflow-hidden' : 'overflow-y-auto bg-background'
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
