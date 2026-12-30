/**
 * Integration guides: the same "copy into your AI" setup docs the Glitch game
 * admin pages show, bundled from the frontend (src/generated) so an AI coding
 * agent can integrate a game without opening glitch.fun. Each guide gets a short
 * MCP preface that swaps dashboard steps for the matching Glitch MCP tools.
 */
import { ANALYTICS_GUIDE_SECTIONS, INTEGRATION_GUIDES, buildIntegrationGuide } from "./generated/integrationGuides.js";

export const INTEGRATION_GUIDE_KEYS = [
  "technical",
  "deploy",
  "hosting",
  "cloud-save",
  "leaderboards",
  "achievements",
  "multiplayer",
  "analytics",
  "microtransactions",
  "distribution"
] as const;

export type IntegrationGuideKey = (typeof INTEGRATION_GUIDE_KEYS)[number];

export const ANALYTICS_SECTION_KEYS = [
  "everything",
  "website",
  "installation",
  "retention",
  "events",
  "fingerprinting",
  "purchases",
  "xsolla",
  "skan",
  "sdk"
] as const;

export type AnalyticsSectionKey = (typeof ANALYTICS_SECTION_KEYS)[number];

export interface IntegrationGuideSummary {
  readonly key: IntegrationGuideKey;
  readonly name: string;
  readonly description: string;
  readonly page: string;
  readonly resource_uri: string;
}

/** Placeholder used when no title is selected; matches the `{title_id}` paths in the guides. */
export const GUIDE_TITLE_PLACEHOLDER = "{title_id}";

const TOKEN_TOOLS = "Create, list and revoke runtime tokens with `glitch_create_runtime_token`, `glitch_list_runtime_tokens` and `glitch_revoke_runtime_token`; the secret is shown once, so write it straight into the developer's env or secret store.";

/** Dashboard step → MCP tool mapping shown above each guide. Every tool named here must exist. */
const MCP_GUIDE_NOTES: Record<IntegrationGuideKey, readonly string[]> = {
  technical: [
    `Install token (the "Title Token" engine plugins ask for): \`glitch_create_runtime_token\` with purpose=install. ${TOKEN_TOOLS}`,
    "Try the install flow without the game: `glitch_create_install` (send the game's stable user_install_id), then `glitch_validate_install` with the returned install id.",
    "Check sessions and retention arrive: `glitch_get_session_reports`."
  ],
  deploy: [
    "`glitch_deploy_game_build` is the whole deployment: it includes hosting for every deployment type. A game with its own backend is one upload with deployment_type=node. Do not also call the `glitch_*_hosting_*` tools unless a reason listed under \"When separate Hosting is the right choice\" applies.",
    `CI or Glitch-Cli-Deploy credentials: \`glitch_create_runtime_token\` with purpose=deploy (GLITCH_TITLE_ID + GLITCH_TITLE_TOKEN). ${TOKEN_TOOLS}`,
    "Upload a build from this machine with `glitch_deploy_game_build`, follow it with `glitch_list_deployments`, and go live or offline with `glitch_update_deployment_status`."
  ],
  hosting: [
    "Wrong guide if the game is played on Glitch and only needs to go online or have a backend: read guide=deploy and use `glitch_deploy_game_build`. Hosting is a separate product.",
    `Hosting CLI credentials: \`glitch_create_runtime_token\` with purpose=hosting (GLITCH_HOSTING_TOKEN). ${TOKEN_TOOLS}`,
    "Manage the site directly: `glitch_get_hosting`, `glitch_create_hosting_site`, `glitch_deploy_hosting_build`, `glitch_list_hosting_releases`, `glitch_promote_hosting_release`, and the domain tools `glitch_check_hosting_domain` / `glitch_connect_hosting_domain` / `glitch_verify_hosting_domain`."
  ],
  "cloud-save": [
    `Games call Cloud Save with an install token: \`glitch_create_runtime_token\` with purpose=install. ${TOKEN_TOOLS}`,
    "Test with `glitch_create_install`, `glitch_list_cloud_saves`, `glitch_store_cloud_save` and `glitch_resolve_cloud_save_conflict`."
  ],
  leaderboards: [
    "Define boards without the dashboard: `glitch_list_leaderboards`, `glitch_create_leaderboard`, `glitch_update_leaderboard`, `glitch_delete_leaderboard`, with seasons from `glitch_list_progression_seasons` / `glitch_create_progression_season`.",
    "Test submissions with `glitch_create_progression_test_install`, `glitch_submit_progression` and `glitch_read_leaderboard`.",
    `The game submits with an install token: \`glitch_create_runtime_token\` with purpose=install.`
  ],
  achievements: [
    "Define trophies and stats without the dashboard: `glitch_list_achievement_definitions`, `glitch_create_achievement`, `glitch_update_achievement`, `glitch_upload_achievement_icon`, `glitch_list_stat_definitions`, `glitch_create_stat_definition`.",
    "Test unlocks with `glitch_create_progression_test_install`, `glitch_submit_progression` and `glitch_list_player_achievements`.",
    `The game submits with an install token: \`glitch_create_runtime_token\` with purpose=install.`
  ],
  multiplayer: [
    `Clients and servers use an install token: \`glitch_create_runtime_token\` with purpose=install. ${TOKEN_TOOLS}`,
    "Players need a player session token (X-Glitch-Player-Token) from /multiplayer/identity/guest or /identity/account; new games require it. Check or change identity_mode, realtime, TURN relay, host-loss timing and snapshot size with `glitch_get_multiplayer_settings` / `glitch_update_multiplayer_settings` (confirm).",
    "After a test match, `glitch_get_multiplayer_health` shows direct/relay/failed shares, unverified traffic, host migrations and 429s; `glitch_issue_test_ice_servers` checks STUN/TURN coverage.",
    "Try the control plane with `glitch_create_multiplayer_lobby`, `glitch_list_multiplayer_lobbies`, `glitch_browse_multiplayer_servers` and `glitch_list_multiplayer_realms`.",
    "MMO realm, zone and ban administration still needs a title-administrator login on the dashboard; MCP cannot create realms yet."
  ],
  analytics: [
    "The web tracking token and embed code are filled in below when Glitch returns them; they are public and safe for a website.",
    `Game runtime calls (installs, heartbeats, events, purchases) use an install token: \`glitch_create_runtime_token\` with purpose=install.`,
    "Verify data with `glitch_get_analytics_capabilities` and `glitch_get_analytics_report`; ad pixels and conversion mappings use `glitch_marketing_operation` (conversions.*)."
  ],
  microtransactions: [
    "Manage the catalog, providers, settings, orders and refunds with the commerce tools; start with `glitch_get_microtransaction_capabilities` and the glitch://microtransactions/setup resource.",
    "Products: `glitch_list_microtransaction_products`, `glitch_create_microtransaction_product`, `glitch_update_microtransaction_product`. Settings: `glitch_update_microtransaction_settings`. Integration check: `glitch_verify_microtransaction_integration`.",
    "Glitch Credits needs no game changes: `glitch_get_microtransaction_credits_settings`, `glitch_update_microtransaction_credits_settings` (opt-out, confirm=true), `glitch_set_microtransaction_product_credit_price` (per-product override, confirm=true) and `glitch_get_microtransaction_credits_earnings`."
  ],
  distribution: [
    "Manage stores without the dashboard: start with `glitch_get_distribution`, connect a store with `glitch_connect_distribution_store`, and always dry-run `glitch_submit_distribution` before a real push.",
    "Report a CLI or manual store result with `glitch_report_distribution_result`."
  ]
};

export function isIntegrationGuideKey(value: string): value is IntegrationGuideKey {
  return (INTEGRATION_GUIDE_KEYS as readonly string[]).includes(value);
}

export function integrationGuideResourceUri(key: IntegrationGuideKey): string {
  return `glitch://integration/${key}`;
}

export function listIntegrationGuides(): IntegrationGuideSummary[] {
  return (INTEGRATION_GUIDES as Array<{ key: string; name: string; description: string; page: string }>)
    .filter(guide => isIntegrationGuideKey(guide.key))
    .map(guide => ({
      key: guide.key as IntegrationGuideKey,
      name: guide.name,
      description: guide.description,
      page: guide.page,
      resource_uri: integrationGuideResourceUri(guide.key as IntegrationGuideKey)
    }));
}

export function analyticsGuideSections(): Array<{ key: string; label: string }> {
  return ANALYTICS_GUIDE_SECTIONS as Array<{ key: string; label: string }>;
}

export function integrationGuideMcpNotes(key: IntegrationGuideKey): readonly string[] {
  return MCP_GUIDE_NOTES[key];
}

export interface RenderIntegrationGuideOptions {
  readonly section?: AnalyticsSectionKey | undefined;
  readonly webTrackingToken?: string | undefined;
}

/** Guide Markdown for one title, with the MCP preface. */
export function renderIntegrationGuide(key: IntegrationGuideKey, titleId: string, options: RenderIntegrationGuideOptions = {}): string {
  const context: Record<string, unknown> = {};
  if (options.section) context.section = options.section;
  if (options.webTrackingToken) context.webToken = options.webTrackingToken;
  const body = (buildIntegrationGuide as (key: string, titleId: string, context: Record<string, unknown>) => string)(key, titleId, context);
  const preface = [
    "> **Using this guide through Glitch MCP.** It is the same guide the Glitch dashboard shows.",
    "> Where it says to create, copy or check something on a dashboard page, use these MCP tools instead of sending the developer to glitch.fun:",
    ...MCP_GUIDE_NOTES[key].map(note => `> - ${note}`),
    titleId === GUIDE_TITLE_PLACEHOLDER ? "> - No game is selected, so paths show `{title_id}`. Call `glitch_get_integration_guide` with a title_id for exact values." : `> - Game (title_id): \`${titleId}\`.`,
    "> - Never put MCP, deploy or hosting tokens, admin logins or webhook secrets in a game build.",
    ""
  ].join("\n");
  return `${preface}\n${body}`;
}
