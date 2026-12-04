export interface ActivityLocator {
  gameID: string;
  activityID: string;
  releaseID: string;
}

interface LocatorInput {
  pathname: string;
  search: string;
}

function decoded(value: string | null): string {
  return value ? decodeURIComponent(value.trim()) : "";
}

export function readActivityLocator(location: LocatorInput): ActivityLocator {
  const params = new URLSearchParams(location.search);
  const pathMatch = location.pathname.match(
    /\/games\/([^/]+)\/activities\/([^/]+)\/?$/,
  );
  const gameID = decoded(params.get("game_id")) || decoded(pathMatch?.[1] ?? null);
  const activityID =
    decoded(params.get("activity_id")) || decoded(pathMatch?.[2] ?? null);
  const releaseID = decoded(params.get("release_id"));
  if (!gameID || !activityID || !releaseID) {
    throw new Error("缺少 game_id、activity_id 或 release_id，无法定位有效活动");
  }
  return { gameID, activityID, releaseID };
}
