export interface H5PublicAuth {
  provider: string;
  sdk_version: string;
  env: "test" | "prod";
  app_id: string;
  app_key: string;
  app_public_key: string;
  channel_group_id: string;
  channel_id: string;
  pkg_name: string;
  token_type: string;
  game_version: string;
  build_number: string;
  use_union_id: boolean;
  heart_beat_interval: number;
  heart_beat_duration: number;
}

export interface ActivityContext {
  game_id: string;
  activity_id: string;
  title: string;
  ruleset_version: string;
  schema_version: number;
  starts_at: string;
  ends_at: string;
  server_time: string;
  activity_writable: boolean;
  release_compatible: boolean;
  public_rules: Record<string, unknown>;
  capabilities: string[];
  auth?: H5PublicAuth;
}

export interface GameSession {
  session_id: string;
  expires_at: string;
  user_public: { display_name?: string };
  game_id: string;
  activity_id: string;
  activity_writable: boolean;
}

export interface SaveMeta {
  game_id: string;
  activity_id: string;
  user_id: string;
  save_slot: "default";
  ruleset_version: string;
  schema_version: number;
  release_id: string;
  revision: number;
  updated_at: string;
}

export interface GameSaveData {
  state: {
    completed_runs: number;
    total_stars: number;
  };
  leaderboard: {
    eligible: boolean;
    best_score: number;
  };
  stats: {
    finished_run_count: number;
    finished_duration_ms: number;
  };
}

export interface SaveRecord {
  meta: SaveMeta;
  data: GameSaveData;
}

export interface SaveRead {
  exists: boolean;
  revision: number;
  record: SaveRecord | null;
}

export interface SaveRequest {
  save_slot: "default";
  ruleset_version: string;
  schema_version: number;
  release_id: string;
  expected_revision: number;
  request_id: string;
  data: GameSaveData;
}

export interface LeaderboardView {
  activity_id: string;
  view: "final";
  state: string;
  snapshot_id: string | null;
  rows: Array<{
    rank: number;
    tie_group: number;
    user_public: Record<string, unknown>;
    metrics: Record<string, unknown>;
  }>;
}
