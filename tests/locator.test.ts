import { describe, expect, it } from "vitest";
import { readActivityLocator } from "../src/platform/locator";

describe("activity locator", () => {
  it("reads explicit query fields", () => {
    expect(
      readActivityLocator({
        pathname: "/game-template/",
        search: "?game_id=g1&activity_id=a1&release_id=r1",
      }),
    ).toEqual({ gameID: "g1", activityID: "a1", releaseID: "r1" });
  });

  it("supports the canonical activity path with a release query", () => {
    expect(
      readActivityLocator({
        pathname: "/games/g2/activities/a2/",
        search: "?release_id=r2",
      }),
    ).toEqual({ gameID: "g2", activityID: "a2", releaseID: "r2" });
  });

  it("rejects incomplete context instead of falling back to another activity", () => {
    expect(() =>
      readActivityLocator({ pathname: "/game-template/", search: "?game_id=g1" }),
    ).toThrow("无法定位有效活动");
  });
});
