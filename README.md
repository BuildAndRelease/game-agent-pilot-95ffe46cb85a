# Phaser game template

Versioned starter used when the platform creates a game repository. It contains the mandatory guest/login entry, `ms-web-sdk@0.4.29` adapter, activity context, JSON save adapter and a deterministic Phaser validation game. Games do not contain a platform server.

The activity URL must identify `game_id`, `activity_id` and `release_id` in the query string or in a `/games/<game_id>/activities/<activity_id>/` path plus `release_id`. The first business screen is always the guest/login choice. Guest progress stays in memory and never calls the save API.

```sh
npm ci
npm run typecheck
npm run test:unit
npm run build
```

The platform copies only regular, non-hidden files from this directory into the game repository during initialization. `schema/save.schema.json` and `rules/ruleset.json` are registered by the platform before an activity is created; the runtime uses the activity response rather than trusting URL-provided versions.
