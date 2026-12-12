---
description: Guided setup interview for the game's social media, influencer campaigns, paid ads, analytics and website hosting (plus optional distribution through Glitch).
argument-hint: [title_id] [goals]
---

Set up this game on Glitch with me through a short interview. Everything needed is in Glitch MCP; do not send me to glitch.fun docs.

Optional arguments I provided: $ARGUMENTS

0. Call `glitch_credential_status` first. If a token is already configured, do not ask me for it. If none is saved, ask me for my Glitch MCP token once (or tell me to run `npx -y glitch-mcp login`), then save it with `glitch_save_credentials` and tell me where it was stored, without repeating it.
1. If no title is selected, call `glitch_list_titles`, ask me which game to set up, and call `glitch_select_title` so it is remembered. Then call `glitch_start_game_setup`. Read `current_state` so you don't ask what Glitch already knows.
2. Ask me the questions in order, one or two at a time, with their options and a one-line reason. Use your client's question or form UI when it has one. Skip questions whose `ask_when` goals I didn't choose. When a question has `suggested_answer`, confirm it instead of asking from scratch. "Not sure" is fine: use the suggested answer or leave it out.
3. Call `glitch_get_game_setup_plan` with my answers. If it returns `open_questions` or `invalid_answers`, ask about those and call it again.
4. Show me the plan in short phases (what will happen, what is already done, what needs my approval), then work through it in order. Skip steps marked `done`. Before every step with `requires_approval`, say what it will do and wait for my yes. For steps with only `dashboard_url`, give me the link.
5. Before writing any code, read the step's guide with `glitch_get_integration_guide` and follow its exact routes. Never put secrets in chat or in committed files.
6. Finish with what is set up, what is waiting on me, and how to check results (`glitch_social_operation` `tracking_links.report` and the analytics reports).

Distribution through Glitch is optional. Only plan cloud saves, leaderboards, achievements, multiplayer or purchases if I choose distribution.
