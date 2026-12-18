import React, { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { OUTCOME_META } from '@/lib/rlUtils.js';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function EpisodeLogTable({ episodes }) {
  const [filter, setFilter] = useState('ALL');

  const filteredEpisodes = useMemo(() => {
    const rev = [...episodes].reverse();
    if (filter === 'ALL') return rev.slice(0, 80);
    return rev.filter((e) => e.outcome === filter).slice(0, 80);
  }, [episodes, filter]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Episode Telemetry Log</CardTitle>
          <CardDescription>Showing latest 80 matching episodes in reverse chronological order.</CardDescription>
        </div>

        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="ALL" className="text-xs">
              All
            </TabsTrigger>
            <TabsTrigger value="WIN_1ST" className="text-xs">
              1st Wins
            </TabsTrigger>
            <TabsTrigger value="NOT_FIRST" className="text-xs">
              Not 1st
            </TabsTrigger>
            <TabsTrigger value="CRASH" className="text-xs">
              Crashes
            </TabsTrigger>
            <TabsTrigger value="OFF_TRACK" className="text-xs">
              Off-Track
            </TabsTrigger>
            <TabsTrigger value="STALL" className="text-xs">
              Stall
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent>
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Ep #</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Rank</TableHead>
                <TableHead>Lap %</TableHead>
                <TableHead>Reward</TableHead>
                <TableHead>Peak Speed</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>PPO Updates</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEpisodes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center font-sans text-muted-foreground">
                    No episodes match this filter yet.
                  </TableCell>
                </TableRow>
              ) : (
                filteredEpisodes.map((e, idx) => {
                  const meta = OUTCOME_META[e.outcome] || OUTCOME_META.STALL;
                  return (
                    <TableRow key={`${e.episode}_${e.timestamp}_${idx}`}>
                      <TableCell className="font-semibold">#{e.episode}</TableCell>
                      <TableCell>
                        <Badge variant={meta.variant} className="font-mono text-[10px]">
                          {meta.shortLabel}
                        </Badge>
                      </TableCell>
                      <TableCell className={cn(e.rank === 1 ? 'text-emerald-400 font-bold' : 'text-foreground')}>
                        P{e.rank}
                      </TableCell>
                      <TableCell>{(e.lapProgress * 100).toFixed(1)}%</TableCell>
                      <TableCell className={cn('font-semibold', e.totalReward >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                        {e.totalReward.toFixed(1)}
                      </TableCell>
                      <TableCell>{Math.round(e.maxSpeed * 16.5)} km/h</TableCell>
                      <TableCell>{e.durationSec.toFixed(2)}s</TableCell>
                      <TableCell className="text-muted-foreground">{e.policyUpdateCount}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
