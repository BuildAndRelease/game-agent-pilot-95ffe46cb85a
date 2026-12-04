import { describe, expect, it } from "vitest";
import {
  applyFinishedRun,
  averageRunSeconds,
  createEmptyProgress,
} from "../src/game/domain/progress";

describe("progress rules", () => {
  it("increments completed runs and keeps the best score monotonic", () => {
    const first = applyFinishedRun(createEmptyProgress(), 12_500);
    const second = applyFinishedRun(first, 8_000);
    expect(first.leaderboard.best_score).toBe(6);
    expect(second.leaderboard.best_score).toBe(6);
    expect(second.state.completed_runs).toBe(2);
    expect(second.state.total_stars).toBe(12);
    expect(second.stats.finished_run_count).toBe(2);
    expect(second.stats.finished_duration_ms).toBe(20_500);
    expect(averageRunSeconds(second)).toBe(10.25);
  });

  it("does not mutate the previous snapshot", () => {
    const current = createEmptyProgress();
    const next = applyFinishedRun(current, 4_000);
    expect(current.state.completed_runs).toBe(0);
    expect(next.state.completed_runs).toBe(1);
  });
});
