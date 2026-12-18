export function getTrainingStage(episodes, agentUpdates) {
  if (!episodes || episodes.length === 0 || agentUpdates < 2) {
    return {
      step: 0,
      label: 'Stage 0 · Clueless Random',
      shortLabel: 'Stage 0 · Random',
      tone: 'secondary',
      color: '#94a3b8',
      description: 'Initial random Gaussian policy exploring basic throttle and steering.',
    };
  }
  const wins = episodes.filter((e) => e.outcome === 'WIN_1ST').length;
  const finishes = episodes.filter((e) => e.outcome === 'WIN_1ST' || e.outcome === 'NOT_FIRST').length;
  const bestProg = Math.max(...episodes.map((e) => e.lapProgress || 0));

  if (wins >= 1) {
    return {
      step: 4,
      label: 'Stage 4 · Race Champion',
      shortLabel: 'Stage 4 · Champion',
      tone: 'success',
      color: '#10b981',
      description: 'Agent overtakes rivals and completes laps in 1st place.',
    };
  }
  if (finishes >= 1) {
    return {
      step: 3,
      label: 'Stage 3 · Full-Lap Finisher',
      shortLabel: 'Stage 3 · Finisher',
      tone: 'info',
      color: '#22d3ee',
      description: 'Consistently finishes full laps; optimizing race pace against rivals.',
    };
  }
  if (bestProg >= 0.4) {
    return {
      step: 2,
      label: 'Stage 2 · Apex Racer',
      shortLabel: 'Stage 2 · Apex Racer',
      tone: 'violet',
      color: '#a855f7',
      description: 'Navigates mid-circuit corners and elevation changes reliably.',
    };
  }
  return {
    step: 1,
    label: 'Stage 1 · Corner Learning',
    shortLabel: 'Stage 1 · Corners',
    tone: 'warning',
    color: '#f59e0b',
    description: 'Learning barrier avoidance and early turn-in trajectories.',
  };
}

export const TRAINING_STAGES = [
  { step: 0, title: 'Clueless Random', goal: 'Initial exploration' },
  { step: 1, title: 'Corner Learning', goal: 'Barrier avoidance' },
  { step: 2, title: 'Apex Racer', goal: '40%+ circuit progress' },
  { step: 3, title: 'Full-Lap Finisher', goal: '100% lap completion' },
  { step: 4, title: 'Race Champion', goal: '1st place victory' },
];

export const OUTCOME_META = {
  WIN_1ST: { label: '1st Place Win', shortLabel: 'WIN 1ST', variant: 'success' },
  NOT_FIRST: { label: 'Not 1st', shortLabel: 'NOT 1ST', variant: 'orange' },
  CRASH: { label: 'Crash (-50)', shortLabel: 'CRASH', variant: 'destructive' },
  OFF_TRACK: { label: 'Off Track (-45)', shortLabel: 'OFF TRACK', variant: 'warning' },
  STALL: { label: 'Stall (-30)', shortLabel: 'STALL', variant: 'secondary' },
};
