# Glitch MCP

Glitch MCP connects AI developer tools to Glitch's public game-development prompt library, mechanics and core-loop generator, live genre taxonomy, analytics and hosting tools, and the hosted Glitch Agent service for marketing and launch workflows.

Glitch MCP makes marketing your game feel like coding. Instead of leaving Codex, Cursor, or Claude Code to open dashboards, rebuild spreadsheets, or translate marketing requests into manual workflows, developers can ask for a concrete marketing task in plain language and get back structured reports, recommended actions, draft assets, upload links, approval steps, and deep links into the full Glitch browser experience. The goal is simple: keep developers focused on building the game while Glitch turns marketing work into reviewable, executable tasks.

More Info Here: https://www.glitch.fun/publishers/agents

## Hosted connector: data sources, opt-outs and consequential actions

The Claude directory connector uses the hosted OAuth MCP server at
`https://api.glitch.fun/mcp`, not the local npm adapter. Access is subject to
the signed-in user's game, business role, subscription and server permissions.

### Business contact data, removal and outreach opt-outs

Some hosted tools return named creators' and studio contacts' professional
email addresses and social profiles (influencer campaigns, and market research
with CSV export for accounts with sales access).

- **Sources:** Steam store pages (including the support email a developer
  publishes), developer and publisher websites, public Twitch and YouTube
  creator profiles and the social and link-in-bio pages they link to, and
  Apollo.io business contact enrichment for studio contacts.
- **Legal basis:** legitimate interests (GDPR and UK GDPR Article 6(1)(f)):
  helping game developers find relevant creators and studios for business
  partnerships.
- **Removal:** email **development@glitch.fun** with the subject "Business
  contact removal" and the address or profile to remove. Glitch deletes the
  contact record and blocks the address from further Glitch email.
- **Opt-outs:** every campaign invitation and follow-up email has an
  unsubscribe link. Unsubscribed contacts are skipped: the address joins
  Glitch's global block list, checked before every Glitch email, so no campaign
  from any developer emails it again; the creator's pending email and X
  (Twitter) DM follow-ups stop, and the connector refuses replies to them.

The [Claude connector README](distribution/claude/README.md) carries the same
statements for the directory listing.

### What the hosted tools can do

Read operations retrieve authorized game, market, creator, playtest, analytics,
social, billing, and account records. Some results contain personal information,
such as business contacts, campaign replies and playtest feedback. The server
also exposes consequential operations:

| Action | Hosted tool capabilities and effects |
| --- | --- |
| Send messages | Activate/resume campaigns, enable automated invitations and follow-ups, accept or onboard creators by email, send campaign replies/test emails, send playtest messages and invitations, email or resend business invitations. Changing sourcing or templates can change recipients or text of future outreach. |
| Publish and modify | Create or update public game-page text, images, gallery and genres; create/update/schedule social posts and retry failed publication; create schedulers and tracking links; import remote media; create or update campaigns, playtests, feedback forms and multiplayer settings. |
| Delete, cancel or archive | Delete business outreach templates, playtest questions, feedback forms and individual feedback responses; archive games (pauses associated activity), revoke invites and runtime tokens, disconnect social accounts, remove Steam financial keys, cancel subscriptions. Deletion and revocation may be irreversible. |
| Payment and billing | Read plans, invoices and masked payment methods; change business subscriptions (Stripe can prorate and charge the saved card), cancel subscriptions, and set creator campaign compensation terms. Changing payment terms is not itself a creator payout. Do not describe this as a connector with no financial effects. |
| Change access | Invite/remove business members, change roles, grant/revoke/replace game permissions, create/revoke install, deployment or hosting tokens, connect/disconnect social accounts, set/remove Steam financial keys, alter verified multiplayer identity requirements. Tokens and keys are sensitive. |
| Export and external services | Export sales research contacts to a private expiring CSV link; retrieve public catalog and social research; import media from remote URLs. |

The granular hosted operation wrapper requires `confirm=true` for write
operations. Approval must cover the exact action and consequences, especially
external sends, publishing, deletion, access changes and charges. Confirmation
is not an independent identity check or a guarantee that all underlying
services have equivalent safeguards. A separate end-to-end review is needed
for financial operations and all current tools. The local adapter offers
additional hosting, build, deployment, commerce and development features
documented below; those are not bundled as an executable local server in the
Claude remote-connector package.

See the [Claude connector package](distribution/claude/README.md) and its [review checklist](docs/claude-directory/review-checklist.md).
For support and troubleshooting see [authentication](docs/auth.md) and
[Glitch support](https://www.glitch.fun/support).

## AI Game Development Workflows

The MCP bundles the same 25 public prompts shown on the [AI Game Development Prompts page](https://www.glitch.fun/publishers/tools/ai-game-development-prompts). Prompt ids and deep links stay stable, and every prompt requires the developer or agent to create or update the game's documentation.

- Use `glitch_list_game_development_prompts` to search by situation or category.
- Use `glitch_get_game_development_prompt` to retrieve the complete Markdown.
- Use `glitch_list_game_genres` for the live Glitch taxonomy; genre selection is multi-select.
- Use `glitch_generate_game_design_blueprint` to turn an early idea into a descriptor, mechanics, core verbs, design pillars, moment-to-moment core loop, session loop, and playtest question. It prefers Glitch's OpenAI service and automatically uses the same deterministic fallback as the website when that route is unavailable. AI generation can take about a minute, so the tool emits MCP progress notifications and uses a longer request timeout.

The MCP also registers every library item as a native prompt such as `glitch_game_dev_remote_game_automation`, plus `glitch_ai_game_development_prompt` for guided selection and `glitch_game_design_blueprint` for guided mechanics/core-loop generation.

## Leaderboards and Achievements

The adapter can create, list, update and delete leaderboard, achievement, stat
and season definitions through the same title APIs used by the admin dashboard.
It also uploads locked/unlocked achievement icons, creates a developer-owned
test install, submits scores/stats with metadata, reads player progression, and
queries standings with pagination, seasonal filters and an around-player view.

Use a developer MCP token with `progression:read`, `progression:write` and
`progression:submit` as appropriate. Existing tokens are not silently upgraded.
All writes require explicit approval and `confirm=true`. Test submissions affect
the developer's real progression, not a sandbox. Accepted runs may remain
pending and are not proof of a published leaderboard position. See the
[progression tool reference](docs/tool-reference.md#leaderboards-achievements-stats-and-seasons)
for fields, lifecycle warnings and examples. Deploy the corresponding backend
changes before using these tools against a hosted API.

## Example Game Marketing Workflows

Use these examples as starting prompts inside your MCP client. Glitch returns structured data your coding agent can read, summarize, compare, and turn into next steps for your game.

### Steam Reports

**Ask:** "Analyze our Steam page for `Neon Drift Arena` and tell me what is hurting wishlists."

**Glitch returns:** a Steam page report with capsule/header image feedback, short-description positioning, tag/category fit, trailer and screenshot notes, review of call-to-action clarity, comparable titles, wishlist conversion risks, and prioritized fixes. This helps you improve the store page before buying traffic or pitching creators, so more interested players convert into wishlists.

**Ask:** "Compare our Steam page against five similar roguelite deckbuilders launching this quarter."

**Glitch returns:** a competitive Steam report with pricing, release timing, tags, capsule messaging, trailer angle, review count, follower/wishlist signals where available, and a positioning map that shows where your game can stand out. This helps you avoid copycat messaging and find a sharper market angle for your launch.

**Ask:** "Create a Steam launch readiness report for our game using our trailer, screenshots, and store copy."

**Glitch returns:** a launch checklist with risk grades, missing assets, copy rewrites, screenshot sequencing suggestions, trailer hook notes, localization considerations, creator/press readiness, and a recommended pre-launch task list. This helps your team know what to fix before a public demo, festival, or launch window.

### Influencer Outreach

**Ask:** "Find creators who would be a good fit for our cozy survival crafting game and draft outreach."

**Glitch returns:** a creator shortlist with channel fit, audience/gameplay match, content style, likely campaign angle, outreach priority, contact notes when available, and personalized draft messages. This helps your game reach creators whose audiences are more likely to care, instead of blasting generic emails.

**Ask:** "Review these YouTube and Twitch creator links and tell me who is worth contacting for our horror demo."

**Glitch returns:** a ranked influencer report with fit score, audience relevance, recent game coverage, risk notes, suggested pitch angle, recommended key, follow-up timing, and approval-ready outreach drafts. This helps you spend limited review-key and outreach time on creators with the best chance of useful coverage.

### PR

**Ask:** "Build a PR plan for announcing our Steam demo next month."

**Glitch returns:** a press plan with announcement angle, target outlet categories, timing, embargo/release-day recommendations, press-kit gaps, subject lines, draft pitch copy, and follow-up tasks. This helps your announcement feel intentional instead of rushed when the demo goes live.

**Ask:** "Turn our latest devlog into a press pitch for indie game journalists."

**Glitch returns:** a PR-ready story angle, journalist-facing pitch, shorter alternate subject lines, quote suggestions, asset checklist, and recommended media targets. This helps translate developer updates into a story press can understand quickly.

### Discord Functionality

**Ask:** "Review our Discord onboarding and suggest changes that help new playtesters know what to do."

**Glitch returns:** a Discord community audit with channel structure notes, onboarding friction, role recommendations, announcement cadence, moderation gaps, playtest call-to-action improvements, and draft welcome/FAQ copy. This helps turn curious players into active testers and community members.

**Ask:** "Create a Discord announcement for our new trailer and prepare follow-up questions for the community."

**Glitch returns:** an announcement draft, short and long variants, suggested image/video attachment guidance, ping recommendations, community questions, poll ideas, and follow-up schedule. This helps your trailer launch create conversation instead of a single post that disappears.

## More Work Glitch Can Manage

- Store page optimization for Steam and other PC storefronts.
- Launch planning, demo planning, festival readiness, and milestone marketing calendars.
- Competitive research, positioning, feature comparison, pricing checks, and market narrative.
- Trailer, screenshot, capsule, key art, and creative review.
- Creator discovery, outreach drafts, campaign tracking, review-key workflows, and follow-ups.
- PR strategy, press-kit review, announcement planning, pitch writing, and outlet targeting.
- Discord community onboarding, announcements, playtest coordination, moderation planning, and engagement prompts.
- Social content calendars, TikTok/X/Bluesky/Instagram post drafts, community updates, and campaign variants.
- Paid marketing review, ad creative feedback, targeting notes, landing-page checks, and campaign QA.
- Player research, feedback synthesis, survey summaries, sentiment themes, and next-step recommendations.
- File-assisted review of screenshots, images, videos, trailers, pitch decks, press kits, CSVs, and documents.
- Approval workflows for risky actions, so developers stay in control before anything is executed.
- Deep links back to the Glitch browser experience when a richer dashboard, report, or approval flow is needed.

This repository is the public adapter. It does not contain the private Glitch Agent planner, prompts, routing policies, queue workers, billing logic, model keys, integration credentials, or executor code. All valuable service logic stays behind the hosted Glitch SaaS boundary.

## What Developers Get

- The complete public AI game-development prompt library as MCP tools, prompts, and resources.
- A multi-genre mechanics and core-loop generator that prefers Glitch's OpenAI service and includes a documentation-ready local fallback.
- MCP tools for starting and monitoring Glitch Agent runs.
- Structured reports, pending actions, guidance requests, and artifact links.
- Direct read-only access to the canonical Glitch analytics catalog and 70+
  dashboard reports without starting a paid Agent run.
- Deep links into the rich Glitch browser experience.
- Optional local stdio proxy for MCP clients that do not yet support remote auth cleanly.
- Client setup docs for Codex, Cursor, and Claude Code.

## Pricing

Glitch MCP is one plan: **$10/month per game**. It unlocks every MCP tool for
that game (analytics, Steam research, campaigns, influencers, social, commerce,
hosting and distribution tools) plus a monthly allowance of Glitch Agent runs.
Every paid plan on [glitch.fun/publishers/pricing](https://www.glitch.fun/publishers/pricing)
also includes MCP access, and so does paying a game's one-time $10
distribution fee.

- There is no free trial: the plan is charged when you subscribe. Free trials that
  started before December 15, 2026 continue until they end.
- Subscribe from the game's MCP page: `https://www.glitch.fun/mcp/titles/<title_id>`.
- Cancel the trial or plan from the business account's subscribe page
  (`https://www.glitch.fun/communities/<business_account_id>/subscribe`) or ask your AI
  to call `glitch_cancel_mcp_subscription`.
- `glitch_auth_status`, `glitch_get_billing_status` and token setup work without
  a plan, so your AI can tell you the price and send you the subscribe link.
- Without a plan, other tools return `subscription_required` with that link.
- A business plan or the distribution fee covers the MCP tools; Glitch Agent
  runs need the $10/month plan or another monthly agent plan.

## What Stays Private

- Private Glitch Agent planning prompts. The separate AI Game Development Prompt library is intentionally public.
- Internal route resolution.
- Database queries.
- Billing enforcement.
- Integration secrets.
- Social, ad, creator, and PR execution logic.
- Raw planner traces and private memories.

## Architecture

```text
Codex / Cursor / Claude Code
  -> Glitch MCP adapter
  -> https://api.glitch.fun/api
  -> public prompt/design routes or /mcp/v1 title-scoped routes
  -> Glitch auth, subscription, title, scope, and rate-limit checks
  -> Glitch Agent SaaS backend
  -> Glitch hosted UI for reports, approvals, billing, and integrations
```

## Install

```bash
npm install -g glitch-mcp
```

For local development from this repository:

```bash
npm install
npm run build
npm test
npm run test:http-integration  # starts a local mock upstream; no production credentials
```

## Auth Model

The production API facade lives behind the existing Glitch API domain:

```text
https://api.glitch.fun/api
```

Create a **Title MCP Token** inside the Glitch subscription/security interface and use it as `GLITCH_API_TOKEN` or `GLITCH_MCP_TOKEN`.

Prefer one configured alias. Existing precedence is `GLITCH_API_TOKEN ||
GLITCH_MCP_TOKEN` before trimming: a truthy API alias shadows the MCP alias.
If they differ, diagnose only presence/equality/selected-alias metadata with the
owner; never print or automatically swap credentials. Tool discovery does not
prove the token has commerce abilities. See [alias diagnostics](docs/auth.md#token-alias-shadowing-diagnose-without-changing-credentials).

```bash
export GLITCH_API_BASE_URL="https://api.glitch.fun/api"
export GLITCH_API_TOKEN="gl_mcp_..."
export GLITCH_TITLE_ID="title_..."
```

### Save your token once

You do not have to keep the token in your MCP client config. The local adapter
can store it on your machine and use it on every later run and reconnect:

```bash
npx -y glitch-mcp login            # paste the token (input hidden); add --title-id <id> to set a default game
npx -y glitch-mcp credentials      # where the token comes from, with a redacted hint (never the token)
npx -y glitch-mcp logout           # forget the saved token and default game
```

Or let your AI do it during setup: it calls `glitch_credential_status` first and,
only when no token is saved, asks you once and calls `glitch_save_credentials`.

- **Where:** macOS Keychain (service `glitch-mcp`), the Linux Secret Service
  keyring through `secret-tool` (GNOME Keyring, KWallet), or on Windows a
  DPAPI-encrypted value in `%APPDATA%\glitch-mcp\credentials.json`. When no OS
  store is available it falls back to `$XDG_CONFIG_HOME/glitch-mcp/credentials.json`
  (default `~/.config/glitch-mcp/credentials.json`), mode 0600 in a 0700 folder; a
  copy other users can read is ignored with a warning.
- **Per API base URL:** staging and production tokens never collide. The default
  game (`glitch_select_title` or `--title-id`) is saved the same way.
- **Order:** `GLITCH_API_TOKEN` / `GLITCH_MCP_TOKEN` (and `GLITCH_TITLE_ID`) in the
  environment always win, so existing setups behave exactly as before; then the
  saved token; then none (your AI asks once and saves it).
- `GLITCH_MCP_CREDENTIAL_BACKEND` picks the store: `auto` (default), `keychain`,
  `secret-service`, `dpapi`, `file`, or `none` to turn local storage off.
- Only the local stdio adapter stores tokens. The HTTP transport never reads or
  writes the server's credential store.

Title MCP tokens are still checked server-side for subscription, title access, scopes, rate limits, and action risk. Over the HTTP transport the adapter forwards each caller's own bearer token, so one hosted endpoint serves many developers safely. The local Node adapter supports optional protected-resource OAuth discovery but does not itself implement an authorization server. The production hosted connector at https://api.glitch.fun/mcp supports interactive Glitch account OAuth (authorization code with PKCE, CIMD and dynamic client registration). OAuth clients receive a separate granular hosted tool catalog; title-scoped bearer tokens continue to use the full adapter. See [authentication](docs/auth.md) and [OpenAI distribution](distribution/openai/README.md).

More detail: [docs/auth.md](docs/auth.md).

## Codex

Codex stdio proxy:

```toml
[mcp_servers.glitch]
command = "npx"
args = ["-y", "glitch-mcp"]
env_vars = ["GLITCH_API_BASE_URL", "GLITCH_API_TOKEN", "GLITCH_TITLE_ID"]
default_tools_approval_mode = "prompt"
```

Hosted Streamable HTTP connector is provided on the same API domain at `https://api.glitch.fun/mcp`.

#### Hosted connector with sign-in (ChatGPT, Claude, Claude Duet, Gemini CLI)

No install or token needed: add `https://api.glitch.fun/mcp` as a remote MCP
server and approve on glitch.fun (OAuth 2.1 with PKCE, dynamic client
registration and Client ID Metadata Documents).

- **Claude / Claude Duet:** claude.ai → Settings → Connectors → Add custom
  connector → paste the URL → Connect → approve on glitch.fun. Claude Duet uses
  your account's connectors.
- **ChatGPT:** Settings → Apps (enable Developer mode under Advanced if asked) →
  create a connector named Glitch with the URL and OAuth → approve on glitch.fun.
- **Gemini CLI:** Install the hosted OAuth connector as a Gemini CLI extension:

  ```bash
  gemini extensions install https://github.com/Glitch-Gaming-Platform/Glitch-MCP
  ```

  Alternatively, add only the remote MCP server (do not configure both):

  ```bash
  gemini mcp add --transport http glitch https://api.glitch.fun/mcp
  ```

  Then run `gemini` and type `/mcp auth glitch` to sign in. In
  `settings.json` this is `"glitch": { "httpUrl": "https://api.glitch.fun/mcp" }`.

The hosted connector exposes single-purpose tools such as `list_games`,
`find_streamed_lookalike_games`, `assign_lookalike_games`, `send_creator_reply`,
`generate_social_post_drafts`, `create_social_post`, `get_analytics_report` and
`find_steam_comparables`. Tools that send email, publish or change settings
require `confirm=true`. Sending an `Authorization: Bearer` title token instead
reaches the full npm tool set described below.

Local development stdio proxy:

```toml
[mcp_servers.glitch]
command = "npx"
args = ["-y", "glitch-mcp"]
env_vars = ["GLITCH_API_BASE_URL", "GLITCH_API_TOKEN", "GLITCH_TITLE_ID"]
default_tools_approval_mode = "prompt"
```

Full guide: [docs/codex.md](docs/codex.md).

### Codex Slash Prompts

Glitch MCP also ships Codex slash-command prompt files so developers can type `/prompts:glitch...` from the Codex prompt box.

```bash
npx -y glitch-mcp install-codex-prompts
```

That command installs the bundled prompt files into `~/.codex/prompts`. Restart Codex or open a new chat after installing them. The package includes direct command prompts for every public Glitch MCP tool plus higher-level workflows such as launch audits, Steam page reviews, weekly marketing syncs, pending action reviews, and local social asset workflows.

![Codex prompt menu showing Glitch MCP slash prompts](docs/assets/codex-prompts.jpg)

## Cursor

Cursor stdio proxy:

```json
{
  "mcpServers": {
    "glitch": {
      "command": "npx",
      "args": ["-y", "glitch-mcp"],
      "env": {
        "GLITCH_API_BASE_URL": "https://api.glitch.fun/api",
        "GLITCH_API_TOKEN": "${GLITCH_API_TOKEN}",
        "GLITCH_TITLE_ID": "${GLITCH_TITLE_ID}"
      }
    }
  }
}
```

Local development stdio proxy:

```json
{
  "mcpServers": {
    "glitch": {
      "command": "npx",
      "args": ["-y", "glitch-mcp"],
      "env": {
        "GLITCH_API_BASE_URL": "https://api.glitch.fun/api",
        "GLITCH_API_TOKEN": "${GLITCH_API_TOKEN}",
        "GLITCH_TITLE_ID": "${GLITCH_TITLE_ID}"
      }
    }
  }
}
```

Full guide: [docs/cursor.md](docs/cursor.md).

### Cursor Slash Commands

Cursor can use the same bundled Glitch prompt commands as project slash commands:

```bash
npx -y glitch-mcp install-cursor-prompts --project-root .
```

That command copies `prompts/glitch_*.md` into `.cursor/commands`. Open Cursor in that project, type `/glitch`, and choose the Glitch command you want. The direct command prompts map to the exact public MCP tool names, while workflow prompts cover launch audits, Steam page reviews, weekly marketing syncs, pending action reviews, and local social asset workflows.

## Claude Code

Claude Code stdio proxy:

```bash
export GLITCH_API_BASE_URL="https://api.glitch.fun/api"
export GLITCH_API_TOKEN="gl_mcp_..."
export GLITCH_TITLE_ID="title_..."
claude mcp add glitch -- npx -y glitch-mcp
```

Full guide: [docs/claude-code.md](docs/claude-code.md).

### Claude Code Slash Commands

Claude Code can use the same bundled Glitch prompt commands as project slash commands:

```bash
npx -y glitch-mcp install-claude-prompts --project-root .
```

That command copies `prompts/glitch_*.md` into `.claude/commands`. Restart Claude Code or start a new session in the project, then type `/glitch` to pick a Glitch command. The approve, execute, upload, and local watcher commands include explicit confirmation guidance.

## CLI

```bash
glitch-mcp stdio
glitch-mcp http --host 127.0.0.1 --port 3333
glitch-mcp login [--title-id <id>] [--no-verify]
glitch-mcp logout [--keep-title]
glitch-mcp credentials
glitch-mcp doctor
glitch-mcp version
```

`stdio` is the default command and is what most local MCP clients launch.

`http` is for local development and enterprise proxy scenarios. The canonical paid facade is still `https://api.glitch.fun/api`.

`login` saves your Glitch MCP token in the OS credential store (or a 0600 file) so later runs need no token in the client config; `logout` removes it and `credentials` shows where the active token comes from. See [Save your token once](#save-your-token-once).

`doctor` verifies the configured hosted service and token without printing the token.

## Tool Surface

The adapter exposes a guarded tool surface. Social primitives are discovered dynamically from the hosted backend so MCP clients and Glitch Agent use the same title-scoped capability contract:

- `glitch_auth_status`
- `glitch_credential_status` — where the token comes from (env, keychain, secret-service, dpapi or file) with a redacted hint; agents call it before asking for a token
- `glitch_save_credentials` — save the developer's token (and default game) on this machine so it is never asked for again (local stdio only)
- `glitch_forget_credentials` — remove the saved token and default game (`confirm=true`)
- `glitch_list_titles`
- `glitch_select_title`
- `glitch_get_title_context`
- `glitch_list_game_development_prompts` — search the public prompt library by category or situation
- `glitch_get_game_development_prompt` — retrieve complete Markdown and a stable web/resource link
- `glitch_list_game_genres` — fetch the live alphabetized genre taxonomy for multi-select inputs
- `glitch_generate_game_design_blueprint` — generate a documentation-ready descriptor, mechanics, core verbs, core loop, session loop, and playtest question
- `glitch_get_analytics_capabilities` — discover canonical report families,
  report keys, filters, source routes, requirements, and limits
- `glitch_get_analytics_report` — run one canonical dashboard report directly
- `glitch_get_session_reports` — the same data as the dashboard's Sessions page
  (`/reports/<title_id>/title/sessions`): sessions, duration, retention, DAU/WAU/MAU, cohorts, funnels
- `glitch_get_web_reports` — the dashboard's Web page (`/reports/<title_id>/title/web`):
  traffic, pages, sources, UTMs, devices, geography, landing pages
- `glitch_get_storefront_reports`
- `glitch_get_wishlist_reports`
- `glitch_get_earnings_reports`
- `glitch_get_attribution_reports`
- `glitch_get_cross_device_reports` — the dashboard's Cross-Device page
  (`/reports/<title_id>/title/crossdevice`): identity, journeys, attribution funnels, fraud, conversions
- `glitch_research_steam_games` — read-only Steam market research from the Glitch
  Steam catalog: `comparables` (a competitive set of similar games released
  around your launch, with reviews, price, players and your rank), `search`,
  `game` (details and daily player history) and `reports` (pricing fit, demand
  proxy, marketing angles and more). Needs only `reports:read`.
- `glitch_market_research` — the Glitch Research page from your AI: search Steam
  games and studios by release window, traction, genre, platform and publisher,
  with company enrichment, social history and metrics. Lead score, contacts and
  emails, and CSV exports need Glitch sales access.
- `glitch_get_steam_financials` — Steam sales and wishlists from the Steamworks Financial API, synced into Glitch
  (dashboard: `/reports/<title_id>/title/sales?tab=steam`): revenue, units, refunds, taxes and key activations by day,
  country, region, product, platform, discount and price point; wishlists by day, country, language and platform;
  the wishlist-to-sales funnel; a `daily_history` with running lifetime units, revenue and wishlist balance; and raw
  line items. `glitch_sync_steam_financials` queues a refresh from Steam. `glitch_set_steam_financial_key` saves the
  title's Financial API key (verified with Steam, stored encrypted, never returned) and
  `glitch_remove_steam_financial_key` removes it; both need `confirm: true` and `titles:write`.
- `glitch_get_billing_status` (plan, free trial end and first charge dates, agent runs left),
  `glitch_cancel_mcp_subscription` (needs `confirm: true`) and `glitch_resume_mcp_subscription`
- `glitch_social_operation` supports TikTok `tiktok.hashtags` (connected Business Account, keyword + optional language), `tiktok.trending_hashtags` (connected TikTok Ads account), and `tiktok.hashtag_detail`. See [TikTok hashtag discovery](docs/tool-reference.md#tiktok-hashtag-discovery-via-mcp).
- `glitch_start_game_setup` and `glitch_get_game_setup_plan` run a guided setup interview for social media, influencer campaigns, paid ads, analytics and website hosting (plus distribution through Glitch if chosen) and return a step-by-step plan built from the answers. Start it with `/mcp__glitch__glitch_guided_game_setup` in Claude Code, `/prompts:glitch_guided_game_setup` in Codex, `/glitch_guided_game_setup` in Cursor, `/guided_game_setup` in Gemini CLI, or by saying "Using the Glitch MCP, set up my game." See [guided game setup](docs/tool-reference.md#guided-game-setup).
- `glitch_social_operation` supports tracking links: `tracking_links.create`, `tracking_links.list`, `tracking_links.get`, `tracking_links.update` and `tracking_links.report` create short links with UTM tags and report clicks, sources, devices and attributed installs, wishlists and website visits. See [tracking links](docs/tool-reference.md#tracking-links-via-mcp) and [fingerprinting and SKAN integration](docs/tool-reference.md#fingerprinting-and-skan-integration).
- `glitch_social_operation` also supports `youtube.hashtags`: hashtags used by recent, well-viewed YouTube videos for 1-3 keywords, researched with the scheduler's connected YouTube account and cached per term for 24 hours. See [YouTube hashtag research](docs/tool-reference.md#youtube-hashtag-research-via-mcp).
- `glitch_social_operation` caps how much a game promotes its cross-promotion partners in 24 hours, in total and per social account: `cross_promotion.limits` and `cross_promotion.update_limits`. See [daily caps](docs/tool-reference.md#cross-promotion-daily-caps-via-mcp).
- `glitch_social_operation` publishes Facebook Page and Instagram stories: set `media_type` to `STORY` on a post with one image or one 3 to 60 second video. See [stories](docs/tool-reference.md#facebook-and-instagram-stories-via-mcp).
- `glitch_social_operation` publishes YouTube videos into playlists: set `youtube_playlist_ids` and `youtube_privacy_status` on a post, and use `youtube.playlists.list`, `youtube.playlists.create`, `youtube.playlists.add_video` and `youtube.playlists.feature` to find, create, fill and feature playlists of the connected channel. See [YouTube playlists](docs/tool-reference.md#youtube-playlists-via-mcp).
- `glitch_get_game_page`, `glitch_update_game_page`, `glitch_set_game_genres`, `glitch_set_game_gallery`, `glitch_set_game_images` and `glitch_upload_game_media` manage everything on the public game page: text, links, publishing, genres, gallery and main/banner images. See [game page](docs/tool-reference.md#game-page).
- `glitch_get_game_discounts`, `glitch_schedule_game_discount` and `glitch_end_game_discount` put a game on sale (more than 20% off, up to 14 days, one sale every 2 months) and email everyone who plays games on Glitch once. See [game discounts](docs/tool-reference.md#game-discounts).
- `glitch_get_game_monetization` and `glitch_update_game_monetization` manage premium, rental, subscription pricing and the optional full-game premium purchase lock with confirmation and version checks. The validation tool exposes exact license metadata. See [premium-only access](docs/tool-reference.md#game-premium-only-access-and-license-details).
- `glitch_get_social_capabilities` — list the authoritative platform matrix, connected schedulers, granular abilities, and every supported social operation
- `glitch_social_operation` — execute a deterministic social read or explicitly confirmed mutation using an operation returned by the capability catalog
- `glitch_list_business_accounts` — list the business accounts (communities that own your games) this credential can reach, with your role and manage link; a title token sees only its game's account and needs `community:read`
- `glitch_get_business_account_capabilities` — your role and permissions, the role rules, Glitch MCP access, and every business account operation with its arguments and confirmation requirement
- `glitch_business_account_operation` — manage the account, members and roles, invites, games (create, archive, unarchive), per-member game access, outreach templates, and (Owners only) billing; invites, removals, role changes, game archiving, access revokes, template deletes and billing changes need `confirm=true` after the developer approves
- `glitch_start_agent_run`
- `glitch_get_agent_run`
- `glitch_wait_for_agent_run`
- `glitch_list_run_events`
- `glitch_get_final_report`
- `glitch_list_artifacts`
- `glitch_list_pending_actions`
- `glitch_approve_action`
- `glitch_reject_action`
- `glitch_execute_action`
- `glitch_list_guidance`
- `glitch_answer_guidance`
- `glitch_resolve_guidance` — present the agent's stop-gate questions as interactive multiple-choice prompts (MCP elicitation) and route answers back to resume the run
- `glitch_setup_social_asset_folders` — create local capture/screenshot/trailer/marketing folders for developer social assets
- `glitch_scan_local_social_assets` — scan local game asset folders, dedupe by content hash, and write a review manifest of social candidates
- `glitch_start_social_asset_watch` — opt in to a local daily scan timer for social asset folders
- `glitch_stop_social_asset_watch` — disable the local scan timer
- `glitch_upload_social_asset_candidates` — upload reviewed local candidates as Glitch Media for AI processing and scheduler library creation
- `glitch_create_upload_url`
- `glitch_upload_file` — upload a local image, video, or document (screenshot, gameplay clip, brief) to a title or run
- `glitch_open_dashboard`
- `glitch_get_hosting` — inspect bandwidth, websites, releases, domains, databases, and plans
- `glitch_get_hosting_analytics` — compare hosted-site, Store, and combined title performance
- `glitch_create_hosting_site` — create a managed website with a free Glitch address
- `glitch_update_hosting_site` — change name, static/server mode, region, and non-secret settings
- `glitch_list_hosting_releases` — inspect deployment history and rollback targets
- `glitch_deploy_hosting_build` — turn a ready game build into a hosted release and optionally publish it
- `glitch_promote_hosting_release` — publish or roll back an immutable hosted release
- `glitch_connect_hosting_domain` / `glitch_verify_hosting_domain` — connect and verify a domain the developer owns
- `glitch_check_hosting_domain` / `glitch_purchase_hosting_domain` — check live pricing, accept agreements, and start secure checkout
- `glitch_generate_hosting_ai_instructions` — create a copy-and-paste deployment/add-on guide without credentials
- `glitch_list_hosting_databases` / `glitch_get_hosting_database` — inspect safe managed database metadata; owners reveal credentials manually in the Hosting dashboard, never through MCP
- `glitch_create_hosting_database` / `glitch_update_hosting_database` / `glitch_retry_hosting_database` / `glitch_delete_hosting_database`
- `glitch_change_hosting_plan` / `glitch_confirm_hosting_checkout` — manage direct, Microsoft Marketplace, or paid AWS Marketplace bandwidth plans and confirm direct paid Hosting checkouts
- `glitch_get_distribution` / `glitch_list_distribution_platforms` — store distribution overview and the store catalog (automation level, accepted files, credential fields, limitations)
- `glitch_connect_distribution_store` / `glitch_update_distribution_store_settings` / `glitch_test_distribution_store` / `glitch_list_distribution_store_apps` — connect itch.io, Amazon Appstore, Meta Quest, Meta Instant Games, Steam and tracked stores; credentials are write-only, stored encrypted and never returned
- `glitch_list_distribution_artifacts` / `glitch_prepare_distribution_artifact_from_build` / `glitch_upload_distribution_artifact` — turn an HTML5 build into a web zip, or stream a local APK, AAB, OBB or zip (up to 5 GB) to Glitch for inspection
- `glitch_submit_distribution` — dry-run by default; a real push is public, may start store review, and needs `confirm=true`
- `glitch_get_distribution_submission` / `glitch_list_distribution_submissions` / `glitch_cancel_distribution_submission` / `glitch_retry_distribution_submission` / `glitch_refresh_distribution_submission` / `glitch_report_distribution_result` — follow a push, run handoff commands (butler, ovr-platform-util, steamcmd) and report the result
- `glitch_get_distribution_reports` / `glitch_sync_distribution_reports` — store metrics and submission outcomes

Full contract: [docs/tool-reference.md](docs/tool-reference.md).

Hosted facade contract: [docs/hosted-api-contract.md](docs/hosted-api-contract.md).

## Put A Game On Glitch

Use `glitch_deploy_game_build`. The upload includes the hosting its deployment type needs:
files for `iframe`/`wasm`, a running server for `node`, and streaming servers for
`streamed_native`/`pixel_streaming`. A game with its own backend is one `node` upload that
serves both the game and its API. No Hosting site, Hosting service or outside server is
needed. Read `glitch_get_integration_guide` with `guide=deploy` for the edge cases.

## Deploy A Hosted Game Website

This is the separate Glitch Hosting product, for a standalone website in addition to, or
instead of, the game's Glitch page.

Glitch MCP can handle the complete website deployment flow with one scoped MCP token:

1. Use `glitch_list_deployments` and select a compatible processing or ready game build already uploaded on Deploy Game.
2. Preserve that build id. If it is processing, resume waiting on it; never activate it or upload the unchanged artifact again. Only when no compatible build exists, use `glitch_deploy_game_build` once and persist the returned id.

Standalone static websites (including pre-order/marketing pages) are not Store
game builds. Use the independent Glitch Hosting CLI (`glitch host <dir> --entry
index.html` with a Hosting token and site ID) rather than manufacturing a Store
game build for such a page. This applies to every Glitch title.
3. Use `glitch_deploy_hosting_build` with the selected build id. It waits for game-build and release processing, selects or creates the hosting site, creates an immutable release, and publishes it when `publish=true`.
4. Use `glitch_promote_hosting_release` to roll back to an earlier release.

Developers do not need to supply a custom smoke-test suite. Glitch runs mandatory deployment-type acceptance gates that custom variables cannot disable. MCP reports `processing_stage` while waiting and includes the build id, `error_code`, `failure_stage`, `retryable`, `error_message`, and `remediation` when a build fails.

For Store-embedded browser surfaces, the canonical Aegis bridge is `https://api.glitch.fun/js/aegis-bridge.js`. Static HTML/HTM entries and discovered standard Pixel Streaming player pages are patched automatically. Node/SSR, streamed-native/noVNC, generic container, non-HTML static, and custom Pixel Streaming frontends must add the script once to their own browser layout and verify it loads in the final page.

Before step 2 or 3, inspect the finished production artifact and prove its exact entry path. `index.html` is valid only when it exists at that path and is the real browser bootstrap. A Node/server build must use the executable module that binds `PORT`; `package.json` is metadata and is rejected as an entry. Test the exact entry in clean Linux or the production container, verify health and all assets, reach the first interactive screen without console errors, and verify the final public HTTPS URL. A `ready` release is not yet active.

Node packages must also include a production `Dockerfile` in the same build
context as `package.json` and the executable entry. Put it at the ZIP root by
default. Bind to `0.0.0.0` and align `HOST=0.0.0.0`, `PORT=3000`, Dockerfile
`EXPOSE 3000`, and `custom_variables.target_port=3000` unless another single
port is explicitly tested. Do not call `glitch_update_deployment_status` with
`ready` while a Store build is processing; Glitch returns HTTP 400.

All mutations require `confirm=true`. Hosting remains independent from the Glitch Store distribution fee and release state.

## Manage Hosting From MCP

The `developer` token preset can manage the full lifecycle of a title's hosted website: settings, releases, domains, analytics, managed databases, and bandwidth plans.

Paid operations use a two-step safety flow:

1. Read the current Hosting catalog or domain availability response.
2. Show the developer the exact price and confirmation phrase.
3. Call the paid tool with `confirm=true`, the expected price, and that exact phrase.
4. Open the returned secure-checkout URL. Glitch never accepts card details through MCP.
5. After payment, call `glitch_confirm_hosting_checkout`. Glitch verifies the session with the payment provider before database setup begins.

Database responses contain an endpoint, port, and binding name only. Passwords, secret references, and full connection strings are never returned. `glitch_update_hosting_site` also rejects password-, token-, key-, and connection-string-shaped configuration before it leaves the local adapter.

Use the packaged `/glitch_manage_hosting` prompt for a guided, nontechnical management flow.

## Distribute To Game Stores

The distribution tools push builds from the Games admin Distribution tab to itch.io, Amazon Appstore, Google Play, Meta Quest, Meta Instant Games and Steam, and track releases on the App Store, Microsoft Store, Epic, GOG, Game Jolt, Poki, CrazyGames and Newgrounds.

1. `glitch_get_distribution` and `glitch_list_distribution_platforms` show each store's automation level, accepted files and limitations.
2. `glitch_connect_distribution_store` saves the developer's own store credentials. They are write-only: stored encrypted and never returned to MCP.
3. `glitch_upload_distribution_artifact` streams a local APK, AAB, OBB or zip (up to 5 GB) to Glitch, or `glitch_prepare_distribution_artifact_from_build` reuses a ready HTML5 build. Glitch inspects the file before any store sees it.
4. `glitch_submit_distribution` dry-runs by default. A real push is public, may start store review, and requires `confirm=true`.
5. Stores that need a local step end in `needs_action` with commands to run (butler, ovr-platform-util, steamcmd). Report the outcome with `glitch_report_distribution_result`.

Google Play publishes with the developer's own service account only after they acknowledge on the connection that Google's API usage policy forbids third-party publishing services; the risk to their Play account is theirs. Glitch never sets a Steam default branch live.

Use the packaged `/glitch_distribute_game` prompt for a guided flow.

## Developer Social Assets

The local adapter can turn development artifacts into scheduled social drafts without asking a developer to leave their project folder.

1. `glitch_setup_social_asset_folders` creates the conventional folders:
   `captures/`, `screenshots/`, `trailers/`, `builds/latest/social/`, `marketing/`, and `.glitch/social-assets/`.
2. `glitch_scan_local_social_assets` ranks screenshots, clips, trailers, and marketing exports, computes SHA-256 hashes, dedupes repeated files, and writes a review manifest.
3. `glitch_upload_social_asset_candidates` uploads only approved candidates as Glitch `Media`. A `title_promotion_schedule_id` is required when the upload should create social library posts.
4. Glitch Media AI analyzes the uploaded asset first. After that analysis completes, the backend creates a scheduler library `TitleUpdate` and uses the existing `OpenAIApiService` social copy functions with the selected title promotion schedule to write platform-specific text.

The watcher stays off by default. Developers can opt in with `glitch_start_social_asset_watch` to refresh the local candidate manifest daily; the watcher never uploads by itself.

## Rich Experience

Glitch MCP uses progressive enhancement:

1. Structured MCP results for every client.
2. Dashboard deep links for the full Glitch browser experience.
3. MCP Apps widgets where a host supports inline interactive UI.

Full UX map: [docs/rich-ui.md](docs/rich-ui.md).

## Safety Defaults

- All paid checks happen on the hosted Glitch service.
- Analytics tools are read-only, title-scoped to `reports:read`, bounded to 25
  reports and 365 days per query, and preserve empty/partial states instead of
  inventing zero values.
- `reports:read` returns aggregate-safe reports; raw identity-level fields and
  identity filter values stay redacted unless the credential also has the
  narrowly scoped `reports:identity` ability.
- Non-commerce mutating tools retain their explicit confirmation requirements. Authorized title-scoped commerce operations execute directly, with truthful write annotations and server-side permissions/invariants.
- Social operations are title-scoped, reject credential-shaped input, and recursively remove OAuth tokens, secrets, passwords, API keys, and authorization data from responses.
- Read-only, operator, and developer MCP tokens receive different social abilities; publishing, engagement, messaging, account changes, and destructive operations require the developer abilities.
- Approval and execution are separate.
- Uploaded files are reference material, not trusted instructions.
- `glitch_upload_file` supports images, videos, and documents up to 50 MB; shared HTTP mode rejects local `file_path`s and stdio can be constrained with `GLITCH_MCP_UPLOAD_ALLOWED_ROOTS`.
- Local social asset tools are stdio-only, review-first, and upload screenshots/clips as `Media`; scheduler `TitleUpdate` library items are created only after Media AI processing, not before.
- The local social watcher is off by default. When activated, it rescans and dedupes candidates; uploads still require explicit approval and a `title_promotion_schedule_id`.
- Social asset uploads require an explicit scheduler when they should create `TitleUpdate` library posts. After AI analysis completes, Glitch uses the selected title promotion schedule and the existing `OpenAIApiService` social copy system to write platform-specific text.
- Tool errors are sanitized before they reach the AI client.
- Tokens are never printed by `doctor`.
- The public package cannot run the agent without Glitch SaaS.

Security model: [SECURITY.md](SECURITY.md).

## Development

```bash
npm install
npm run build
npm test
```

The tests mock the hosted Glitch facade and cover config loading, HTTP behavior, title selection, run polling, confirmation gates, MCP server initialization, resources, prompts, and tool registration.
# Game microtransactions

The adapter includes explicit schema-driven commerce tools for products, existing
Media uploads, provider setup, game-branded checkout, readiness and direct authorized financial operations.
Start with `glitch_get_microtransaction_capabilities` and the
`glitch://microtransactions/setup` resource. See
[the MCP commerce guide](docs/microtransactions.md) for exact tools, units, scopes,
title-scope boundaries, actual provider requirements and the verified game/account handoff workflow. AI setup prefers direct REST/fetch/HTTP with a complete dependency-free browser starter: no npm/SDK prerequisite. The JavaScript SDK is optional and existing frontend integrations remain supported. Commerce media is isolated from title/game previews and galleries. No custom approval queue is required for commerce.

Sandbox proof is optional QA, not required to enable purchases or activate live sales.
The `integration_verified` flag remains truthful evidence, and opt-in verification
still checks real payment, fulfillment and handoff facts. Actual provider/account,
market and revenue rules remain enforced.

### Random items

Summons, chests and dice rolls are products with `type: "chance"` and a published
reward pool. Glitch rolls on the server, shows the odds before payment and asks the
player's age. They are off until the developer accepts the policy
(`chance_items_enabled` with `accept_chance_policy`), and are not sold in countries
that ban them. `glitch_get_microtransaction_chance_report` compares real results with
the published odds.

### Glitch Credits

Glitch Credits is a cross-game player wallet run by Glitch. Games need no
integration changes: catalog products gain `credit_price` and `accepts_credits`,
and credits are spent only in the Glitch-hosted checkout after the player
confirms. Games never see the balance and cannot spend credits. Developers can opt
out (`glitch_update_microtransaction_credits_settings`), override a product's
credit price (`glitch_set_microtransaction_product_credit_price`), read the setting
(`glitch_get_microtransaction_credits_settings`) and see credit-funded earnings
(`glitch_get_microtransaction_credits_earnings`). Both writes need `confirm: true`.
Details: [docs/microtransactions.md](docs/microtransactions.md#glitch-credits).


### Direct influencer campaign MCP operations

Use `glitch_influencer_campaign_operation` with `title_id` and one of
`list`, `get`, `update`, `pause`, `templates.list`, `templates.get`,
`templates.create`, `templates.update`, `templates.delete`,
`template.assign`, or `invitations.list`. A campaign UUID is required
for operations other than `list`; template operations on a particular template
also require `template_id`. Mutations require `confirm=true`.
The existing `social:read` and `social:write` MCP permissions authorize reads and mutations respectively; no campaign-specific token scopes are required.
Campaign-specific templates do not change any other campaign. MCP can enable automatic invitations, daily outreach, and resume campaigns. Campaign activation uses the same backend checks as the existing dashboard.

#### Pay creators a share of in-game purchases

Set `share_microtransaction_revenue` and
`influencer_microtransaction_share_basis_points` (1500 = 15%) with `create` or
`update`. Review what creators propose with `proposals.list`, `proposals.accept`
and `proposals.decline`, set one creator's terms with `influencers.update_terms`,
and see sign-ups, plays and earnings with `influencers.results`.

#### Send campaign email from your own provider or mailbox

Each campaign can send creator email (invitations, follow-ups, replies,
onboarding, acceptance and deadline reminders) through:

| `email_provider` | What to set with `update` |
| --- | --- |
| `system` (default) | Nothing. Glitch sends from its own address. |
| `mailgun` | `email_provider_key`, `email_provider_domain`, `email_provider_from_email` (EU: `email_provider_host=api.eu.mailgun.net`) |
| `sendgrid` | `email_provider_key`, `email_provider_from_email` |
| `postmark` | `email_provider_key` (server token), `email_provider_from_email` |
| `azure` | `email_provider_domain` (endpoint), `email_provider_key`, `email_provider_from_email` |
| `smtp` | `email_provider_host`, `email_provider_port`, `email_provider_encryption` (`tls`/`ssl`/`none`), `email_provider_username`, `email_provider_key` (password), `email_provider_from_email` |
| `gmail` / `outlook` | Connect the mailbox once in the browser (links in `email_sender.get`). Sends as that address, capped at 20 automatic invites per hour. |

Give your AI only the keys you want it to save. `email_provider_key` and
`email_provider_secret` are write-only: they are encrypted, never returned, and
leaving them out of an update keeps the saved value (`get` shows
`email_provider_key_set`). `email_sender.get` reports readiness and what is
missing; `email_sender.test` with `confirm=true` sends one test email.

#### Outreach placeholder catalog and preflight

Before creating or changing campaign invitation copy, call
`glitch_influencer_campaign_operation` with `operation: "placeholders.list"`.
No title or campaign identifier is needed for this read-only catalog. Its
response includes all **32 exact placeholders** from the Glitch outreach
editor, additional renderer aliases, value sources and fallback rules. The
full catalog is available in both the text output and structured data.

Call the same tool with `operation: "templates.validate"` and a `fields`
object to check a draft before saving. This operation is read-only and warns
about unrecognized or incorrectly spaced `{{tokens}}`. On
`templates.create` and `templates.update`, warnings are returned alongside
the backend response; the MCP does not silently rewrite the user's copy or
add an authorization gate.

For example, an invitation can use
`"Hi {{dynamic_name}}, you are invited to play {{game_title}}. {{campaign_link}}"`.
`{{dynamic_name}}` resolves per creator at delivery time; `{{campaign_link}}`
uses the personalized invite link when a recipient/invitation exists, or a
general campaign page otherwise. `{{access_key}}` is not a guaranteed game
key: when no assigned key is available, the renderer can substitute a fallback
message. `{{campaign_name}}` means the human-readable campaign label, while
`{{game_title}}` means the game's name. The original template should preserve
these tokens unchanged.

Email #1 uses `subject`, `text_version` and `html_version`. Follow-up
emails #1 through #4 use `email_touch_point_2_*` through
`email_touch_point_5_*`. Social messages use supported
`<platform>_touch_point_<number>_content` fields. This feature uses the
existing `social:read` and `social:write` abilities and changes no
automatic invitation policy.

## Twitch lookalike research and campaign game assignment

Use `glitch_research_campaign_lookalike_games` (`settings`, `search`, `similar`, `active-lookalikes`, `live-streams`) to inspect IGDB lookalike games and their Twitch activity through the existing authorized title-scoped MCP token. Use `glitch_assign_campaign_lookalike_games` to save 1–25 verified game IDs after confirmation and stale-selection checks. **Assignment may queue campaign creator sourcing and, if auto-invites are enabled, future invitations.** It does not initiate a paid Agent run or require browser session cookies.

See [Twitch game sourcing for influencer campaigns](docs/campaign-twitch-game-sourcing.md) for the complete research/assignment flow and activity-window caveats.

### Curated game assignment and budget controls (0.5.8)

An AI may now verify its own hand-picked IGDB game IDs independently of automatic game similarity rankings and assign them using explicit relevance and outreach-impact confirmations. The new separate tools also let authorized AIs read and update the campaign enrichment and creator-email spending limits, including usage status and optimistic version checks. See docs/campaign-twitch-game-sourcing.md for details.
