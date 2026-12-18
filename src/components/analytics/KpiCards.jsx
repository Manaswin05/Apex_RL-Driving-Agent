import React from 'react';
import { Activity, Award, Cpu, Flame, ShieldAlert, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

export function KpiCards({ kpis }) {
  const items = [
    {
      title: 'Episodes Trained',
      value: kpis.total,
      sub: `${kpis.updates} PPO gradient updates`,
      icon: Activity,
      iconColor: 'text-cyan-400',
      valueColor: 'text-foreground',
    },
    {
      title: '1st Place Win Rate',
      value: `${kpis.recentWinRate}%`,
      sub: `Last 20 eps · Overall ${kpis.winRate}%`,
      icon: Award,
      iconColor: 'text-emerald-400',
      valueColor: 'text-emerald-400',
    },
    {
      title: 'Full Lap Completion',
      value: `${kpis.lapRate}%`,
      sub: `${kpis.lapTotal} full laps completed`,
      icon: Zap,
      iconColor: 'text-violet-400',
      valueColor: 'text-violet-300',
    },
    {
      title: 'Best Lap & Peak Speed',
      value: kpis.bestLap ? `${kpis.bestLap.toFixed(2)}s` : '—',
      sub: `Peak ${Math.round(kpis.peakSpeed * 16.5)} km/h`,
      icon: Flame,
      iconColor: 'text-orange-400',
      valueColor: 'text-foreground',
    },
    {
      title: 'Rolling Return (20 Ep)',
      value: kpis.recentMeanRew.toFixed(1),
      sub: 'Includes +100 win / -50 crash',
      icon: Cpu,
      iconColor: 'text-cyan-400',
      valueColor: kpis.recentMeanRew >= 0 ? 'text-cyan-400' : 'text-red-400',
    },
    {
      title: 'Failure Breakdown',
      value: `${kpis.crashPct}% Crash · ${kpis.offPct}% Off`,
      sub: `${kpis.not1Pct}% Not 1st · ${kpis.stallPct}% Stall`,
      icon: ShieldAlert,
      iconColor: 'text-red-400',
      valueColor: 'text-base leading-snug',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.title}>
            <CardContent className="p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                <span>{item.title}</span>
                <Icon className={cn('h-3.5 w-3.5 shrink-0', item.iconColor)} />
              </div>
              <div className={cn('font-display text-2xl font-bold tabular-nums', item.valueColor)}>
                {item.value}
              </div>
              <div className="text-xs text-muted-foreground">{item.sub}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
