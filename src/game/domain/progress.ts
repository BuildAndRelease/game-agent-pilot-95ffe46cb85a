import type { GameSaveData } from "../../platform/types";

export const STARS_PER_RUN = 6;

export function createEmptyProgress(): GameSaveData {
  return {
    state: { completed_runs: 0, total_stars: 0 },
    leaderboard: { eligible: true, best_score: 0 },
    stats: { finished_run_count: 0, finished_duration_ms: 0 },
  };
}

export function applyFinishedRun(
  current: GameSaveData,
  durationMS: number,
): GameSaveData {
  const duration = Math.max(0, Math.round(Number.isFinite(durationMS) ? durationMS : 0));
  const completed = current.state.completed_runs + 1;
  const score = STARS_PER_RUN;
  return {
    state: {
      completed_runs: completed,
      total_stars: current.state.total_stars + STARS_PER_RUN,
    },
    leaderboard: {
      eligible: true,
      best_score: Math.max(current.leaderboard.best_score, score),
    },
    stats: {
      finished_run_count: current.stats.finished_run_count + 1,
      finished_duration_ms: current.stats.finished_duration_ms + duration,
    },
  };
}

export function averageRunSeconds(data: GameSaveData): number | null {
  if (data.stats.finished_run_count === 0) return null;
  return data.stats.finished_duration_ms / data.stats.finished_run_count / 1000;
}
