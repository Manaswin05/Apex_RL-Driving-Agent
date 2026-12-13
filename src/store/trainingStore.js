import { DEFAULT_BOT_MODEL, DEFAULT_CAR_MODEL, DEFAULT_TRACK_ID } from '../sim/trackGeometry.js';

const LOCAL_STORAGE_KEY = 'apex_rl_state_v3';
const CHANNEL_NAME = 'apex_rl_channel_v3';

/**
 * Shared client + Flask REST persistence manager so both Simulation (/) and
 * Analytics Dashboard (/dashboard) stay synchronized across navigations & tabs.
 */
export class TrainingStore {
  constructor() {
    this.listeners = new Set();
    this.episodes = [];
    this.checkpoints = {};
    this.latestAgent = null;
    this.config = {
      trackId: DEFAULT_TRACK_ID,
      heroCarModel: DEFAULT_CAR_MODEL,
      botCarModel: DEFAULT_BOT_MODEL,
      botOpacity: 0.30,
      heroSlot: 4,
      rivalDifficulty: 'pro',
      numGhostLearners: 4,
    };
    this.pendingFlush = [];
    this.channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

    if (this.channel) {
      this.channel.onmessage = (ev) => {
        if (ev.data?.type === 'EPISODE_SYNC') {
          this.loadLocalCache();
          this.emit();
        } else if (ev.data?.type === 'RESET') {
          this.episodes = [];
          this.checkpoints = {};
          this.latestAgent = null;
          this.emit();
        }
      };
    }

    this.loadLocalCache();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn();
  }

  loadLocalCache() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.episodes = parsed.episodes || [];
        this.checkpoints = parsed.checkpoints || {};
        this.latestAgent = parsed.latestAgent || null;
        if (parsed.config) this.config = { ...this.config, ...parsed.config };
      }
    } catch {
      // Ignore corrupt cache
    }
  }

  saveLocalCache() {
    try {
      const trimmed = this.episodes.slice(-500);
      localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({
          episodes: trimmed,
          checkpoints: this.checkpoints,
          latestAgent: this.latestAgent,
          config: this.config,
        })
      );
    } catch {
      // Quota fallback: save without checkpoints
      try {
        localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify({
            episodes: this.episodes.slice(-200),
            config: this.config,
          })
        );
      } catch {
        // Ignore
      }
    }
  }

  async hydrateFromServer(includeWeights = true) {
    try {
      const res = await fetch(`/api/state?weights=${includeWeights ? 1 : 0}`);
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data.episodes) && data.episodes.length >= this.episodes.length) {
        this.episodes = data.episodes;
      }
      if (data.checkpoints && Object.keys(data.checkpoints).length > 0) {
        this.checkpoints = { ...this.checkpoints, ...data.checkpoints };
      }
      if (data.latest_agent) {
        this.latestAgent = data.latest_agent;
      }
      if (data.config) {
        this.config = { ...this.config, ...data.config };
      }
      this.saveLocalCache();
      this.emit();
      return data;
    } catch {
      return null;
    }
  }

  recordEpisode(rec, serializedAgent, syncToServer = true) {
    this.episodes = [...this.episodes, rec];
    if (this.episodes.length > 2000) {
      this.episodes = this.episodes.slice(-2000);
    }

    const updatedCheckpoints = {};
    if (rec.episode === 1 && !this.checkpoints.ep1_clueless) {
      this.checkpoints.ep1_clueless = serializedAgent;
      updatedCheckpoints.ep1_clueless = serializedAgent;
    }
    if (rec.jumpCleared && !this.checkpoints.first_jump) {
      this.checkpoints.first_jump = serializedAgent;
      updatedCheckpoints.first_jump = serializedAgent;
    }
    if ((rec.outcome === 'WIN_1ST' || rec.outcome === 'NOT_FIRST') && !this.checkpoints.first_lap) {
      this.checkpoints.first_lap = serializedAgent;
      updatedCheckpoints.first_lap = serializedAgent;
    }
    if (rec.outcome === 'WIN_1ST' && !this.checkpoints.first_win) {
      this.checkpoints.first_win = serializedAgent;
      updatedCheckpoints.first_win = serializedAgent;
    }
    // Track highest reward policy
    const bestRewardSoFar = this.episodes.reduce((m, e) => (e.episode < rec.episode ? Math.max(m, e.totalReward) : m), -Infinity);
    if (rec.totalReward > bestRewardSoFar || !this.checkpoints.best_policy) {
      this.checkpoints.best_policy = serializedAgent;
      updatedCheckpoints.best_policy = serializedAgent;
    }

    this.latestAgent = serializedAgent;
    this.pendingFlush.push(rec);
    this.saveLocalCache();
    this.emit();

    if (this.channel) {
      this.channel.postMessage({ type: 'EPISODE_SYNC' });
    }

    if (syncToServer) {
      this.flushServer(updatedCheckpoints);
    }
  }

  async flushServer(checkpoints = {}) {
    if (this.pendingFlush.length === 0 && Object.keys(checkpoints).length === 0) return;
    const batch = this.pendingFlush.splice(0, this.pendingFlush.length);
    try {
      await fetch('/api/episode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          episodes: batch,
          latest_agent: this.latestAgent,
          checkpoints,
          config: this.config,
        }),
      });
    } catch {
      // Server offline fallback is already saved locally
    }
  }

  async resetAll() {
    this.episodes = [];
    this.checkpoints = {};
    this.latestAgent = null;
    this.pendingFlush = [];
    this.saveLocalCache();
    this.emit();
    if (this.channel) this.channel.postMessage({ type: 'RESET' });
    try {
      await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: this.config }),
      });
    } catch {
      // Ignore
    }
  }
}

export const trainingStore = new TrainingStore();
