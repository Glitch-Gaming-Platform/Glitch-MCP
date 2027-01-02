# Changelog

## 0.23.0 — January 2, 2027

- Daily caps for cross-promotion, so a game never promotes its partners more than itself:
  `glitch_social_operation` has `cross_promotion.limits` and `cross_promotion.update_limits`.
  `total_daily_limit` covers the whole game, every partner and account together (default 5,
  at most 20). `account_daily_limit` covers each connected social account (default 3, at most
  10). Both count 24 hours and apply to every game, next to the `daily_limit` of each
  partnership. Lowering a cap removes planned automatic shares that no longer fit.

## 0.22.0 — December 31, 2026

- Facebook Page stories: `glitch_social_operation` `posts.create` and `posts.update` accept
  `media_type` `STORY` for Facebook as well as Instagram, and `title_updates.create` and
  `title_updates.update` accept `facebook_media_type` and `instagram_media_type`. A story
  takes one image or one 3 to 60 second video and needs no `content`.

## 0.21.0 — December 30, 2026

- The Cloud Save guide covers the new guest save messages (`aegis_guest_save_load`, `_store`
  and `_clear`). The Glitch play page keeps a guest's progress, which Safari and iPhone
  otherwise delete from the game frame when the browser is closed.
- The deploy guide warns that a streamed or Unreal demo or playtest replaces the live
  production build, because a game has one set of streaming machines.
- Each `node` build type (production, demo, playtest) has its own server and address, and
  setting an older `node` build to ready now puts its server back. When that needs a new
  deployment, `glitch_update_deployment_status` reports processing and the current version
  stays live until the older one is ready.
- The instructions and guides name the two dashboard pages: Deploy for game uploads and
  Hosting for the separate Hosting product. "Open deploy" links now open the Deploy page.
- Deployment instructions now say plainly that a normal game upload includes its hosting for
  every deployment type, and that a game with its own backend is one `node` upload. Glitch
  Hosting is described as the separate product it is. The deploy guide covers
  `capacity_model`, public variables, temporary disk, address changes and rollback for
  `node` builds.
- Cross-promotion actions are spread over random times instead of going out together.
  `cross_promotion.actions` accepts `status=scheduled` and returns the time in
  `next_attempt_at`. `cross_promotion.approve_action` can return `scheduled` when another
  action just went out; approving it again publishes it now.

## 0.20.0 — December 28, 2026

- Reddit community research is back and needs no Reddit account or OAuth:
  `glitch_social_operation` has `reddit.find_communities`, `reddit.search_communities` and
  `reddit.community`. Pass `themes` for communities beyond gaming. Reddit posting stays
  unavailable.
- `glitch_update_game_monetization` accepts `subscription_removes_ads`: a free-to-play game
  can offer the Glitch subscription as an ad-free upgrade and stay free, with ads, for
  everyone else. `glitch_get_game_monetization` returns it.

## 0.19.0 — December 28, 2026

- Creators can earn a percentage of microtransactions: `glitch_influencer_campaign_operation`
  `create` and `update` accept `share_microtransaction_revenue` and
  `influencer_microtransaction_share_basis_points`, and the ad revenue share fields on `create`.
- New operations: `influencers.results` (clicks, sign-ups, plays, purchases and earnings per
  tracking link and social post), `proposals.list`, `proposals.accept`, `proposals.decline` and
  `influencers.update_terms` for negotiating terms with creators.

## 0.18.0 — December 26, 2026

- Random items (summons, chests, dice rolls): products accept `type: "chance"` with a `chance`
  reward pool: weights, 10x draws, a pity guarantee, duplicate conversion and an in-game
  currency cost. Glitch rolls on the server and publishes the odds before payment.
- Random items are off until the developer accepts the policy: `chance_items_enabled` with
  `accept_chance_policy` in `glitch_update_microtransaction_settings`.
- New `glitch_get_microtransaction_chance_report` compares real results with the published odds.
- The microtransaction setup guide covers both ways to pay and every error code.
- Fixed: `countries` in commerce settings and provider tools accepts `["*"]` (worldwide) and up to
  250 countries, as the API does.

## 0.17.0 — December 25, 2026

- YouTube playlists in `glitch_social_operation`: `posts.create`, `posts.update` and
  `title_updates.create`/`update` accept `youtube_playlist_ids` (the video is added to them
  when it publishes) and `youtube_privacy_status` (public, unlisted or private).
  `youtube.playlists.list`, `youtube.playlists.create`, `youtube.playlists.add_video` and
  `youtube.playlists.feature` find, create, fill and feature playlists of the connected channel.
- `posts.create` accepts `media_id`, so a YouTube post can be created with its video in one
  call, and creates a draft when no `status` is given.
- More reliable YouTube publishing: interrupted uploads resume instead of starting over, and a
  playlist or thumbnail problem no longer turns a published video into a failed post.
- Reddit is ads-only. Reddit disabled OAuth for posting accounts, so the Reddit posting,
  destination and community operations (`reddit.*`, `destinations.reddit_*`) and
  `oauth.connect.start platform=reddit` are gone. Calling one returns `reddit_ads_only`.
  `platform=reddit_ads`, Reddit ad campaigns, conversion tracking and ad reports still work.
- Threads can be connected and posted to.
- Cross-promotion controls in `glitch_social_operation`: `cross_promotion.settings`,
  `cross_promotion.update_settings`, `cross_promotion.actions`, and
  `cross_promotion.update_action`, `approve_action`, `skip_action`, `undo_action` and
  `live_action`.

## 0.16.0 — December 18, 2026

- Glitch Credits (a cross-game player wallet run by Glitch). New commerce tools:
  `glitch_get_microtransaction_credits_settings` (`credits.settings.get`),
  `glitch_update_microtransaction_credits_settings` (`credits.settings.update`, opt out
  or back in with `accept_glitch_credits`), `glitch_set_microtransaction_product_credit_price`
  (`products.credit_price.set`, 50–100000 credits or `null` for the USD-derived default)
  and `glitch_get_microtransaction_credits_earnings` (`credits.earnings.get`). The two
  writes need `confirm: true`, as does `accept_glitch_credits` on
  `glitch_update_microtransaction_settings`. Product create/update accept an optional
  `credit_price`.
- Games need no integration changes. The setup guide, REST tutorial, docs and README
  explain that credits are spent only in the Glitch-hosted checkout after the player
  confirms, games never see the balance, mobile-store builds hide credits through
  `distribution_channel`, server deliveries gain `payment_method: 'glitch_credits'`,
  and credit-funded earnings are paid by periodic payout sweeps.
- `scripts/check-microtransaction-contract.mjs` accepts operation names with
  underscores and expects `requires_confirmation` only on the two credits writes.

## 0.15.1 — December 14, 2026

- Server instructions: after a game is set up, offer to schedule recurring loops in the
  developer's AI client (Claude Code `/loop` or `/schedule`, a scheduled task, or cron) from
  `recurring_loops` in `glitch_get_game_setup_plan`. Influencer campaigns need a weekly Twitch
  creator sourcing refresh, and developers are told creator replies usually take at least a
  week. Every area also gets an optional daily report (creator replies, social posts and
  failures, player analytics, playtests).
- Social media also gets a weekly content creation loop: a one-time gameplay to MP4 converter
  and guardrails document, then three to four new in-game-asset clips each week, left as drafts
  and shaped by past post performance.
- Steam games get a weekly wishlist report loop (toward about 7,000 wishlists; 50 to 100 a day
  before a beat) and a weekly market report; influencer outreach guidance covers two follow-ups,
  about 20 lookalike games, volume in the thousands and having keys ready before outreach.
- The Glitch MCP free trial is no longer offered: instructions, prompts, tool descriptions and
  billing status text say the plan is $10/month per game with no free trial. Free trials that
  started before 2026-12-15 still show their end and first charge dates, and can still be
  canceled or resumed.
- Guided setup now also covers playtesting, Steam wishlists and market research, and any single
  area can be set up later with glitch_get_game_setup_plan and only that goal (finished steps come
  back as done). `loops_only: true` returns just the recurring loops for a game set up earlier.

## 0.15.0 — December 12, 2026

- Multiplayer settings and health from the MCP: new `glitch_get_multiplayer_settings`,
  `glitch_update_multiplayer_settings` (needs `confirm: true`), `glitch_get_multiplayer_health`
  and `glitch_issue_test_ice_servers`. They mirror the hosted connector's
  `get_multiplayer_settings`, `update_multiplayer_settings`, `get_multiplayer_health` and
  `issue_test_ice_servers`.
- `glitch_list_multiplayer_lobbies` now reads the developer view (hosted
  `list_multiplayer_lobbies`): open lobbies unless `state` is given, with host, `host_epoch`,
  last migration and `ended_reason`, returned as `{ count, items }`.
- The bundled multiplayer integration guide notes, server instructions and tool reference
  cover verified player session tokens, realtime lobby events with polling fallback,
  per-player ICE/TURN, host migration with snapshots, rate limits and the identity_mode
  migration.
- New games start in `identity_mode` `verified_preferred`, so builds that send only
  `player_id` keep working; switch a game to `verified_required` once
  `glitch_get_multiplayer_health` shows `unverified_share` near 0.
- Multiplayer guide: `X-RateLimit-Reset` is sent only with 429s (with
  `Retry-After`); every response carries `X-RateLimit-Limit` and
  `X-RateLimit-Remaining`. The per-title ceiling adds `limit_scope: "title"`.

## 0.14.2 — December 11, 2026

- Integration guides (resynced): multiplayer lobby `state` accepts only
  `waiting`, `ready`, `in_game` or `closed` (0.14.1 wrongly called it free-form);
  new multiplayer Rate Limits section (per-player budgets by route group, send
  `player_id` on every title-token call, readable `X-RateLimit-*` and
  `Retry-After` headers, 429 `limit_scope`); microtransactions: games served
  from games.glitch.fun are approved automatically.

- Saved credentials: the local adapter can store the Glitch MCP token on the
  developer's machine so agents stop asking for it on every run or reconnect.
  Tokens go to the macOS Keychain, the Linux Secret Service (`secret-tool`) or a
  Windows DPAPI-encrypted value, falling back to a 0600 file in a 0700 folder
  under `$XDG_CONFIG_HOME/glitch-mcp/` (or `~/.config/glitch-mcp/`,
  `%APPDATA%\glitch-mcp\`). A fallback file other users can read is ignored. Saved
  per API base URL, with the default title. No new dependencies; secrets go to OS
  tools on stdin, never as arguments, and are never printed (only a hint such as
  `gl_mcp_…abcd`).
- Resolution order: `GLITCH_API_TOKEN` / `GLITCH_MCP_TOKEN` and `GLITCH_TITLE_ID` in
  the env still win (no change for existing setups), then the saved values.
  `GLITCH_MCP_CREDENTIAL_BACKEND` = `auto`, `keychain`, `secret-service`, `dpapi`,
  `file` or `none`.
- New tools: `glitch_credential_status` (token source, redacted hint, API base
  URL, default title), `glitch_save_credentials` (verifies the token with Glitch,
  saves it and uses it right away) and `glitch_forget_credentials` (needs
  `confirm: true`). `glitch_select_title` saves the default game when the token is
  saved locally, or with `remember: true`.
- New CLI commands: `glitch-mcp login` (hidden input or stdin), `logout` and
  `credentials`; `doctor` reports the token source.
- Server instructions, the guided setup prompt and authentication errors tell
  agents to check `glitch_credential_status` before asking for a token and to save
  a new one with `glitch_save_credentials`.

## 0.14.1 — December 11, 2026

- Integration guides (resynced from the Glitch dashboard): every guide now explains
  that the Glitch play page (`/games/{title_id}/play`) forwards its URL query
  parameters into the game iframe, and which keys it never forwards. The
  multiplayer guide adds an Invite Links section: link to the play page with your
  own room data, join through the lobby join route, and keep a lobby joinable
  while a match is in progress.

## 0.14.0 — December 9, 2026

- Glitch MCP 3-day free trial (card required, one per customer, then $10/month):
  `glitch_get_billing_status` reports whether a trial is available, the trial end and
  first charge dates (UTC), and whether a trial was canceled. New
  `glitch_cancel_mcp_subscription` (needs `confirm: true`; a trial ends with no charge,
  a paid plan stops now) and `glitch_resume_mcp_subscription` (keep a canceled trial
  before it ends). Both need the `community:billing` scope.
- Steam financial key: new `glitch_set_steam_financial_key` and
  `glitch_remove_steam_financial_key` (both need `confirm: true`; the key is never
  returned), plus docs for the `daily_history` report and `history.collection` status.
- Bundled integration guides document retry-safe event ingestion: per-event `eid` and
  `seq`, `session_id`, `previous_step_key`, the per-event bulk response, batch and
  payload limits, `sendBeacon` bodies, 429 with Retry-After, token error codes and
  `heartbeat_id` on installs.

## 0.13.1 — December 8, 2026

- Guided game setup now covers analytics: tool, prompt and server instruction text say
  the setup also adds analytics inside the game (installs, sessions, retention, events,
  purchases, attribution) and on the website. The interview questions and plan come
  from the hosted service.
- README and tool reference list the command that starts the guided setup in each AI:
  `/mcp__glitch__glitch_guided_game_setup` (Claude Code), `/prompts:glitch_guided_game_setup`
  (Codex), `/glitch_guided_game_setup` (Cursor), `/guided_game_setup` (Gemini CLI), or
  "Using the Glitch MCP, set up my game."

## 0.13.0 — December 8, 2026

- Guided game setup: `glitch_start_game_setup` returns what Glitch already knows about
  the game and the interview questions (with options, why each matters, which goals it
  applies to and a suggested answer). `glitch_get_game_setup_plan` turns the answers into
  ordered steps for social media, influencer campaigns, paid ads, analytics and website hosting,
  with the tool and arguments for each step, the integration guide to read, dashboard
  links, approval flags and how to verify it. Distribution through Glitch (cloud saves,
  leaderboards, achievements, multiplayer, purchases) is optional and only planned when
  chosen. Both tools are read-only. Start it with the new `glitch_guided_game_setup`
  prompt or the bundled `/glitch_guided_game_setup` command. See
  [guided game setup](docs/tool-reference.md#guided-game-setup).
- Tracking links: `glitch_social_operation` supports `tracking_links.create`, `.list`,
  `.get`, `.update` and `.report` for short links with UTM tags and reports on clicks,
  visitors, sources, devices and attributed installs, wishlists and website sessions.
- Server instructions point AIs at the fingerprinting, website and SKAN integration guide
  sections, and the bundled SKAN guide now sends AdAttributionKit postback copies to
  `https://glitch.fun` with the correct async Swift API.

## 0.12.0 — December 8, 2026

- YouTube hashtag research: `glitch_social_operation` supports `youtube.hashtags`. It
  returns the hashtags recent, well-viewed YouTube videos use for 1-3 keywords
  (defaulting to the game's genres and name), with video counts, total and median
  views, example videos, related tags and the scheduler's default YouTube hashtags.
  It runs with the YouTube account connected to the scheduler and is read-only.
  Each term is cached for 24 hours and each scheduler gets 15 new term lookups a
  day. Counts are observed usage, not search volume. See
  [YouTube hashtag research](docs/tool-reference.md#youtube-hashtag-research-via-mcp).

## 0.11.0 — December 7, 2026

- Direct uploads work with Azure Blob as well as S3. `glitch_deploy_game_build` and
  `glitch_upload_distribution_artifact` declare the `upload_headers` and `azure_block`
  upload capabilities. When the backend answers with an Azure block upload
  (`provider: "azure"`, `upload_id` starting `azblk_`), build parts are PUT to their
  block URLs without ETags, kept within `max_part_size_bytes` and `max_parts`, and the
  upload is completed with part numbers only. S3 uploads are unchanged.
- `glitch_deploy_game_build` requests part URLs 1,000 at a time, so builds with more
  than 1,000 parts no longer fail validation.

## 0.10.0 — December 7, 2026

- Playtesting: `glitch_get_playtest_settings`, `glitch_update_playtest_settings`,
  `glitch_find_playtesters`, `glitch_invite_playtester`,
  `glitch_review_playtest_request`, `glitch_list_playtests`, `glitch_get_playtest`,
  `glitch_update_playtest_questions`, `glitch_get_playtest_results`,
  `glitch_list_playtest_messages` and `glitch_send_playtest_message` run a game's
  playtests end to end. Inviting a tester or approving a request needs
  `confirm=true`.
- Custom playtest questions: `glitch_create_playtest_question`,
  `glitch_update_playtest_question` and `glitch_delete_playtest_question` write
  the developer's own questions (text, long_text, rating, choice, multi_choice).
  `glitch_invite_playtester` and `glitch_update_playtest_questions` take
  `custom_question_ids`; results include the answers.
- Anonymous feedback forms: `glitch_list_feedback_forms`, `glitch_get_feedback_form`,
  `glitch_create_feedback_form`, `glitch_update_feedback_form` (including a new
  public link), `glitch_delete_feedback_form`, `glitch_get_feedback_responses`
  (answers, rating and choice summaries, screenshot and video attachments) and
  `glitch_delete_feedback_response`.
- Runtime tokens: `glitch_create_runtime_token`, `glitch_list_runtime_tokens` and
  `glitch_revoke_runtime_token` manage install, deploy and hosting tokens.
- Integration guides: `glitch_get_integration_guide`, the
  `glitch://integration/...` resources and the `glitch_integrate_game` prompt build
  Glitch into a game without leaving the MCP.
- `glitch_create_install` fixes.

## 0.9.0 — December 4, 2026

- Game page tools: `glitch_get_game_page`, `glitch_update_game_page`,
  `glitch_set_game_genres`, `glitch_set_game_gallery`, `glitch_set_game_images`
  and `glitch_upload_game_media` manage the public game page (every dashboard
  field, publishing, genres, gallery order with the trailer first, and the main
  and banner images). Changes need the new `titles:write` ability.
- `glitch_schedule_game_discount`: the sale email now goes to everyone who plays
  games on Glitch, not only the game's players (they're emailed first).

## 0.8.0 — December 4, 2026

- Game discounts: `glitch_get_game_discounts`, `glitch_schedule_game_discount`
  and `glitch_end_game_discount` put the premium price and/or every in-game item
  on sale (21-90% off, 1-14 days, now or up to 60 days ahead, one sale per game
  every 2 months). Starting a sale emails the game's players once. Writes need
  `confirm=true` after the developer approves.
- `glitch_get_game_monetization` returns the running sale as `discount`.
- Free trial settings: `glitch_get_game_monetization` returns `trial_enabled`
  and `trial_minutes`; `glitch_update_game_monetization` can set the trial
  length (1-240 minutes, default 15) or turn the trial off.

## 0.7.0 — December 2, 2026

- Business account management: `glitch_list_business_accounts`,
  `glitch_get_business_account_capabilities` and
  `glitch_business_account_operation` manage the account settings, members and
  roles, invites, games (create, archive, unarchive), per-member game access,
  outreach templates and, for Owners, billing. Invites, removals, role changes,
  game archiving, access revokes, template deletes and billing changes need
  `confirm=true` after the developer approves. A title-scoped token only reaches
  the business account that owns its game and needs the new `community:read`
  ability (create a new token if you get `missing_ability`).
- Error results keep `blockers`, `required_arguments` and `optional_arguments`
  from the server as `upstreamContext`.

## 0.6.3 — December 2, 2026

- Clearer tool guidance so the AI gets calls right the first time:
  - Analytics report keys use the `family.report` form (for example
    `earnings.summary`, `retention.d7`).
  - Social operation arguments: read `required_arguments`,
    `optional_arguments` and `notes` from `glitch_get_social_capabilities`.
  - `guidance_id` comes from `glitch_list_guidance`, not a run or action id.
  - File uploads list the allowed types (convert SVG or HTML to PNG or PDF).
  - Influencer campaigns: creating one requires `fields.deliverables`, and
    `payment_method` is one of none, flat, performance or hybrid.
- Reddit community research works without a social scheduler.

## 0.6.2 — November 29, 2026

- `glitch_research_steam_games` returns each game's social media followers
  (followers per platform and top linked profiles from the accounts on its Steam
  page) and can sort by `social_followers`.
- New `reviews` operation: players' written Steam reviews for any game, filtered
  by positive or negative, recent or most helpful, language and date range, up
  to 200 per call with paging. Reviews are stored by Glitch and refreshed from
  Steam at most once a day.

## 0.6.1 — November 28, 2026

- New `glitch_market_research`: the Glitch Research page from your AI (search
  Steam games and studios, company enrichment, social history, metrics). The
  lead score, contacts and emails, and CSV exports need Glitch sales access.

## 0.6.0 — November 28, 2026

- Glitch MCP pricing is one plan: $10/month per game, and every paid Glitch
  plan (including the one-time $10 distribution fee) includes MCP access. `glitch_get_billing_status` now reports whether the
  game has Glitch MCP, which plan covers it, Glitch Agent runs left this month,
  and the subscribe link. A 402 from any tool links to "Subscribe to Glitch MCP
  ($10/month)" on the game's MCP page instead of the agent billing page.
- Multi-store distribution tools for the Games admin Distribution tab
  (`distribution:read`, `distribution:submit`, `distribution:connections`):
  - `glitch_get_distribution` and `glitch_list_distribution_platforms` show
    every store's connection, latest submission, automation level, accepted
    files and limitations.
  - Google Play publishes through the developer's own service account (edits API:
    upload, track release with optional staged rollout, validate, commit) only
    after the developer acknowledges Google's third-party publishing policy risk.
  - `glitch_connect_distribution_store`, `glitch_update_distribution_store_settings`,
    `glitch_test_distribution_store` and `glitch_list_distribution_store_apps`
    manage store connections. Credentials are write-only: stored encrypted and
    never returned.
  - `glitch_upload_distribution_artifact` streams a local APK, AAB, OBB or zip
    (up to 5 GB) to its pre-signed URL without the Glitch auth header and
    reports inspection issues; `glitch_prepare_distribution_artifact_from_build`
    turns a ready HTML5 build into a web zip; `glitch_list_distribution_artifacts`.
  - `glitch_submit_distribution` dry-runs by default. A real push needs
    `confirm=true` and gets an idempotency key when none is given.
  - `glitch_get_distribution_submission`, `glitch_list_distribution_submissions`,
    `glitch_cancel_distribution_submission`, `glitch_retry_distribution_submission`,
    `glitch_refresh_distribution_submission` and `glitch_report_distribution_result`
    follow a push through store review and CLI handoffs (butler,
    ovr-platform-util, steamcmd).
  - `glitch_get_distribution_reports` and `glitch_sync_distribution_reports`.
  - New `/glitch_distribute_game` prompt.
- `glitch_open_dashboard` accepts `kind=distribution`.
- Error results now include the server's `remediation`, `retryable` and
  structured `upstreamContext` when Glitch returns them.

- New `glitch_research_steam_games`: read-only Steam market research from the
  Glitch Steam catalog (300k+ games, with player counts sampled every few
  hours). No Glitch Agent subscription needed, only `reports:read`.
  - `comparables` builds a competitive set: games similar to yours released
    around your launch, with reviews, price, current and peak players, and
    where your game ranks. Pass `keywords` to weight themes.
  - `search` finds games by name, genre, feature, release window, price or
    review count.
  - `game` returns one game's details and daily player history.
  - `reports` runs Steam report-engine reports such as `competitive_set`,
    `pricing_fit_analysis`, `demand_proxy_score` and `marketing_message_angles`.

## 0.5.9 — November 17, 2026

- `glitch_influencer_campaign_operation` now manages creators who joined a
  campaign on the Glitch website: `influencers.list` (accepted, pending,
  rejected or all, with emails, socials and status counts), `influencers.get`,
  and confirmed `influencers.accept`, `influencers.reject` and
  `influencers.review`.
- After `create`, the tool tells the client AI to write the invitation and every
  follow-up email, and a `/glitch_create_influencer_campaign` prompt runs the
  flow with developer approval.
- New `/glitch_manage_campaign_influencers` prompt.
- Onboarding email management: `onboarding.get`, `onboarding.assign`, and
  confirmed `influencers.send_onboarding`; `template.assign` no longer accepts
  onboarding templates.
- `get` returns every campaign setting and `update` accepts any editable one.
- `influencers.get` returns personal tracking links; new `links.list`.
- `invitations.list` is paged and filterable and includes invitee emails.
- Social media schedulers can be created from a name alone (`schedulers.create`);
  the result tells the client to connect accounts, and a new
  `/glitch_create_social_scheduler` prompt runs the setup.

## 0.1.9

- Added secure game-hosting management tools and complete hosting deployment guidance.
- Synchronized the runtime MCP version with the public package version.

## 0.5.2 — September 20, 2026

- Make sandbox integration proof explicitly optional QA, not a prerequisite for
  enabling purchases or live sales. Preserve truthful evidence and the opt-in
  verifier's real paid/fulfilled/claimed checks, plus actual provider/revenue rules.
- Explain Glitch-managed Stripe Tax preferences versus actual platform processing
  account setup, the platform-support/refresh workflow, route classification versus
  registration, separate payout onboarding, and tax-status/filing/liability limits.
- Document rollout-gated, player-opt-in saved-card controls confined to hosted
  checkout, account/provider/environment binding and unchanged legacy retries;
  no game/MCP card API, off-session consent or unsupported-provider promise.
- Clarify that otherwise-eligible customer collection can proceed without a ready
  payout recipient while proceeds remain held under the existing ledger rules.

## 0.5.1 — September 20, 2026

- Prefer direct REST/fetch/HTTP for microtransaction game integration, with no
  npm/SDK prerequisite. Serve the same dependency-free modal/verified-callback
  starter as the frontend AI export; retain the JavaScript SDK as an option.
- Document commerce-only product/branding media: reuse processing without
  title/gallery/preview/social imagery, and require same-title commerce Media IDs.
- Execute the copied REST source in tests for guest headers, exact frame binding,
  one-use claim replay, real DTO shapes, deferred close, own-player history,
  restored sessions, durable ownership and stable consumption retries. Preserve
  direct authorized MCP management and truthful mutation/scope metadata.

## Unreleased

- Clarify hosted guest sandbox entry versus local/testing origins, inherited SDK
  auth/community context, and separate MCP credential abilities from tool discovery.
- Distinguish configuration readiness from optional sandbox payment/fulfillment/claim
  evidence; retain absent fields for old backends, without claiming browser 3DS proof.
- Require an explicit approved game origin and actual title-scoped consumable key
  in the generated Timber starter. Existing consumable `timber` is valid;
  namespacing is optional. Validate canonical kind and preserve durable ownership.
  WOTW's distinct-key migration is a title-specific proposal, not a global rule.
  No SDK4 upgrade is required just for an existing SDK3.15 player flow. These
  corrections are unreleased; no hosted backend deployment was performed.

- Added **game-service tools** that operate the game associated with the current title token (title_or_jwt public API), so the MCP/agent can run live game-backend actions, not just the agent/run surface:
  - Multiplayer: `glitch_list_multiplayer_lobbies`, `glitch_create_multiplayer_lobby`, `glitch_browse_multiplayer_servers`, `glitch_list_multiplayer_realms` (MMO).
  - Installs: `glitch_create_install`, `glitch_validate_install` (the install id keys cloud save, leaderboards, and achievements).
  - Cloud save: `glitch_list_cloud_saves`, `glitch_store_cloud_save` (slot_index + base64 payload + auto-computed SHA-256 checksum of the decoded bytes + `base_version` conflict detection), and `glitch_resolve_cloud_save_conflict` (keep_server/use_client after a 409).
  - Progression: `glitch_submit_progression` (nests `stats`/`scores` under `payload` with a required `idempotency_key`, matching the backend; drives leaderboards + achievements), `glitch_list_leaderboards`, `glitch_read_leaderboard`, `glitch_list_achievement_definitions`, `glitch_list_player_achievements`.
  - Deploy: `glitch_list_deployments`, `glitch_update_deployment_status`, and `glitch_deploy_game_build` — a full end-to-end build upload (initiate → pre-signed part URLs → PUT parts → complete → confirm). Accepts `file_path` over stdio (streamed part by part, up to 2 GB) or `content_base64` over HTTP (small builds); requires deploy-create rights.
  - Added `PUT`/`DELETE` verbs and a raw pre-signed `putBinary` to the HTTP client to support these routes.

- Added Cursor and Claude Code slash-command installers: `glitch-mcp install-cursor-prompts` copies Glitch prompts to `.cursor/commands`, and `glitch-mcp install-claude-prompts` copies them to `.claude/commands`.
- Added bundled Codex slash-command prompts for every public Glitch MCP tool plus higher-level workflows. Developers can install them with `glitch-mcp install-codex-prompts` and invoke them as `/prompts:glitch...` in Codex.
- Registered direct command-style MCP prompts for the public tool surface, so MCP clients with prompt discovery can route prompt commands to exact Glitch MCP tool names.
- Added README and Codex docs guidance, including a screenshot of the Codex prompt menu.
- Added `glitch_resolve_guidance`: the agent's stop-gate questions are now presented to the user as **interactive multiple-choice prompts via MCP elicitation** (enum + recommended option preselected) in clients that support it (e.g. Claude Code), and each answer is routed back to resume the run. Capability-gated with a readable fallback list, so `glitch_list_guidance` and `glitch_answer_guidance` keep working unchanged in clients without elicitation.
- Rich, readable tool results: run status, final report, actions, guidance, artifacts, titles, and billing now render as a compact markdown summary in the tool's text content, so Codex/Cursor/Claude Code show a dashboard-like result instead of a generic "structured data included" line. Inline HTML widgets remain a progressive enhancement for hosts that support MCP Apps.
- Optional **live streaming** for long runs: `glitch_wait_for_agent_run` streams events as MCP progress + log notifications (new `stream` arg, default on) via a new backend SSE endpoint (`GET /mcp/v1/titles/{title}/runs/{run}/stream`), with transparent fallback to polling.
- Added the `glitch_upload_file` tool: upload a local image, video, or document (screenshot, gameplay clip, brief) from Cursor/Codex/Claude Code to a Glitch title or run. Reads `file_path` over stdio or `content_base64` over HTTP, infers the mime type, and uploads multipart to a new MCP-token-usable backend endpoint (`POST /mcp/v1/titles/{title}/files`). Local file-path reads are gated by transport (on for stdio, off for the shared HTTP server).
- Made hosted **OAuth optional** (`GLITCH_MCP_OAUTH_ENABLED`, default off). When enabled, the HTTP server serves OAuth 2.0 Protected Resource Metadata (RFC 9728) at `/.well-known/oauth-protected-resource` and challenges unauthenticated requests with `WWW-Authenticate`; token verification stays with Glitch. Plain bearer-token auth keeps working when OAuth is off.
- Added DNS-rebinding `allowedHosts` (`GLITCH_MCP_ALLOWED_HOSTS`) for non-localhost binding and an optional in-memory edge rate limiter (`GLITCH_MCP_RATE_LIMIT_PER_MINUTE`, default off) keyed per credential.
- Streamable HTTP mode now forwards each request's `Authorization` bearer to the hosted Glitch service, so a multi-tenant deployment authenticates as the caller instead of a single shared operator token. stdio mode still falls back to the configured token.
- `glitch_wait_for_agent_run` now stops promptly when a run is stopped or paused for user input. It prefers the backend `is_settled` flag and aligns its fallback status list (now including `stopped`, `waiting`, `paused`) with the hosted facade's terminal/paused taxonomy.
- Exposed `is_terminal`, `is_paused`, and `is_settled` on the agent run payload (`AgentRunResource`) as the authoritative, drift-proof source of run lifecycle state.
- Added `express` as an explicit dependency so the `glitch-mcp http` subcommand no longer relies on a transitive install.
- Added a version-sync guard test (`GLITCH_MCP_VERSION` must match `package.json`) plus tests for per-request auth forwarding and settled-run detection.

## 0.1.0

- Initial public Glitch MCP adapter.
- Added stdio MCP server for local client integrations.
- Added local Streamable HTTP mode for development and enterprise proxy scenarios.
- Added hosted Glitch API client with sanitized error mapping.
- Added title selection, run lifecycle, reports, artifacts, guidance, approvals, execution, upload URL, billing, and dashboard link tools.
- Added prompts and resources for MCP-native clients.
- Added docs for Codex, Cursor, Claude Code, auth, rich UI, tools, security, and edge cases.
- Added tests for config, HTTP behavior, title selection, run polling, tool gates, and MCP initialization.
