---
description: Build Glitch (installs, heartbeat, cloud saves, leaderboards, achievements, multiplayer, analytics, purchases) into this game from the MCP's own guides.
argument-hint: [title_id] [features]
---

Integrate this game with Glitch using Glitch MCP. Do not send me to glitch.fun docs; everything needed is in the MCP.

Optional arguments I provided: $ARGUMENTS

1. Inspect the project to detect the engine (Unity, Unreal, Godot, GameMaker, web/JS, native) and how it makes HTTP requests. Ask if unclear. If no title is selected, call `glitch_list_titles` and ask which game to use.
2. For each feature, read its guide with `glitch_get_integration_guide` (guides: technical, cloud-save, leaderboards, achievements, multiplayer, analytics with a section, microtransactions, deploy, hosting, distribution). Always read `technical` first: every feature depends on the install id it creates. Follow each guide's exact routes, fields and rules.
3. Create the install token with `glitch_create_runtime_token` purpose=install after I approve. Write it to the project's local config or env file that is not committed, never into chat, and never ship MCP, deploy or hosting tokens in the game.
4. Implement: create/resume the install with a stable `user_install_id`, repeat it about every 30 seconds with a `session_id` while playing, validate before play, then the chosen features using the returned install id.
5. Set up server-side definitions with MCP tools, not the dashboard: leaderboards, achievements and stats with the `glitch_*_leaderboard` / `glitch_*_achievement` / `glitch_*_stat_definition` tools; products with the microtransaction tools; multiplayer identity mode, relay and host migration with `glitch_get_multiplayer_settings` / `glitch_update_multiplayer_settings`.
6. Verify with MCP: `glitch_create_install` and `glitch_validate_install` for the flow, `glitch_submit_progression` and `glitch_read_leaderboard` for progression, `glitch_get_multiplayer_health` and `glitch_issue_test_ice_servers` for multiplayer, `glitch_get_session_reports` once the game has run.
7. Report what changed, which files, how to run it, and anything that still needs a decision from me.
