import * as z from "zod/v4";
import type { GlitchToolDefinition } from "./tools.js";
import { GlitchMcpError, isGlitchMcpError } from "./errors.js";
import type { GlitchClient, JsonObject } from "./glitchClient.js";
import { toolSuccess, type ToolLink } from "./result.js";

const communityIdSchema = z
  .string()
  .trim()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "community_id must be a business account UUID from glitch_list_business_accounts."
  )
  .describe("Business account (community) UUID from glitch_list_business_accounts.");

const listInput = z.object({}).strict();

const capabilitiesInput = z.object({
  community_id: communityIdSchema
}).strict();

const operationInput = z.object({
  community_id: communityIdSchema,
  operation: z
    .string()
    .trim()
    .min(3)
    .max(80)
    .regex(/^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/, "Use an operation name returned by glitch_get_business_account_capabilities, e.g. members.list.")
    .describe("Operation name from glitch_get_business_account_capabilities, e.g. members.list, invites.send, games.archive."),
  arguments: z
    .record(z.string(), z.unknown())
    .default({})
    .describe("Operation-specific arguments. Read required_arguments and optional_arguments from glitch_get_business_account_capabilities. account.update takes { fields: { ... } }."),
  confirm: z
    .boolean()
    .default(false)
    .describe("Must be true for operations with requires_confirm (role changes, removals, invites, game access revoke/set, games.archive, templates.delete, billing changes). Only set it after the developer explicitly approved the exact change.")
}).strict();

/**
 * Operations the backend marks requires_confirm. The server stays authoritative;
 * this local check only stops an accidental call before any request is sent.
 */
const CONFIRM_REQUIRED_OPERATIONS = new Set([
  "members.update_role",
  "members.remove",
  "invites.send",
  "invites.resend",
  "invites.revoke",
  "games.archive",
  "game_access.revoke",
  "game_access.set",
  "templates.delete",
  "billing.change_plan",
  "billing.cancel_subscription"
]);

const ROLE_RULES = "Roles: Owners and Admins manage the account and see every game; Moderators and Members only see games granted to them; only Owners see billing; the account always keeps one Owner; Admins cannot make or change Owners. Games are archived, never deleted.";

export const businessAccountToolDefinitions: GlitchToolDefinition[] = [
  {
    name: "glitch_list_business_accounts",
    title: "List Business Accounts",
    description: "List the Glitch business accounts (communities that own games, members, invites, outreach templates and billing) this credential can reach, with id, name, subdomain, manage_url and your role. Call this first, then glitch_get_business_account_capabilities with the chosen id. A title-scoped token (GLITCH_API_TOKEN for one game) only sees the business account that owns its game and needs the community:read ability; older tokens without it get 403 missing_ability, so ask the developer to create a new MCP token.",
    inputSchema: listInput.shape,
    validationSchema: listInput,
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    handler: async (client, input) => {
      listInput.parse(input);
      const data = await client.listBusinessAccounts();
      const items = Array.isArray(data.items) ? (data.items as JsonObject[]) : [];
      const singleTitle = data.credential_scope === "single_title";
      return toolSuccess({
        title: "Glitch business accounts",
        summary: items.length === 0
          ? "No business accounts are reachable with this credential."
          : `Found ${items.length} business account(s)${singleTitle ? " (title token: only the account that owns this game)" : ""}. Next, call glitch_get_business_account_capabilities with a community_id.`,
        bodyMarkdown: presentBusinessAccounts(items),
        data,
        links: items
          .filter((item) => typeof item.id === "string")
          .slice(0, 10)
          .map((item) => ({
            name: `Manage ${typeof item.name === "string" && item.name.trim() ? item.name : "business account"}`,
            url: manageUrl(client, item.id as string, item.manage_url)
          }))
      });
    }
  },
  {
    name: "glitch_get_business_account_capabilities",
    title: "Get Business Account Capabilities",
    description: "Get one business account's summary, your role and permissions (can_manage, can_manage_billing, assignable_roles), the role rules, whether the account has Glitch MCP access, and every operation with required_arguments, optional_arguments, requires_confirm, minimum_role and available. Call glitch_list_business_accounts first for the community_id, and call this before glitch_business_account_operation instead of guessing operation names. " + ROLE_RULES,
    inputSchema: capabilitiesInput.shape,
    validationSchema: capabilitiesInput,
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    handler: async (client, input) => {
      const parsed = capabilitiesInput.parse(input);
      const data = await client.businessAccountCapabilities(parsed.community_id);
      const account = (data.account && typeof data.account === "object" ? data.account : {}) as JsonObject;
      return toolSuccess({
        title: "Glitch business account capabilities",
        summary: "The hosted service returned the authoritative business account operation catalog and your permissions.",
        bodyMarkdown: presentBusinessAccountCapabilities(data),
        data,
        links: [{ name: "Manage business account", url: manageUrl(client, parsed.community_id, account.manage_url) }]
      });
    }
  },
  {
    name: "glitch_business_account_operation",
    title: "Run Business Account Operation",
    description: [
      "Run one Glitch business account (community) management operation. Call glitch_list_business_accounts, then glitch_get_business_account_capabilities, before this, and use only operations it marks available.",
      "Operations: account.get, account.update (arguments.fields: name, tagline, description, subdomain, cname, cname_enabled, is_private, requires_invite, disable_* features, *_page and *_handle social links, welcome newsletter fields);",
      "members.list (role, q, page, per_page), members.get (user_id), members.update_role (user_id, role owner|admin|moderator|member), members.remove (user_id, keep_game_access);",
      "invites.list (status pending|accepted|all), invites.send (email, name, role, game_ids; emails the person), invites.resend (invite_id), invites.revoke (invite_id);",
      "games.list (include_archived), games.create (name, short_description, long_description, developer, publisher, website_url, steam_url, release_date, age_rating), games.archive (game_id; hides the game and pauses its agents, campaigns, social schedulers and scheduled posts, keeps all data, blocked by paid agent plans or live hosting), games.unarchive (game_id);",
      "game_access.get (user_id), game_access.grant / game_access.revoke (user_id, game_ids), game_access.set (user_id, game_ids; replaces the whole list);",
      "templates.list, templates.get (template_id), templates.create (name, channel email|instagram|twitter|tiktok|youtube, subject, html_version or text_version, touch point fields such as email_touch_point_2_subject), templates.update (template_id + fields), templates.delete (template_id);",
      "billing.subscriptions, billing.plans, billing.invoices (limit), billing.payment_methods, billing.change_plan (plan, subscription_id), billing.cancel_subscription (subscription_id). Billing is Owners only; cards are entered on the billing page, never through MCP.",
      "confirm=true is required for members.update_role, members.remove, invites.send/resend/revoke, games.archive, game_access.revoke/set, templates.delete, billing.change_plan and billing.cancel_subscription. Before setting confirm=true, describe the exact change (who, which role or games, which plan) to the developer and get their explicit approval; never confirm on your own.",
      ROLE_RULES
    ].join(" "),
    inputSchema: operationInput.shape,
    validationSchema: operationInput,
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    handler: async (client, input) => {
      const parsed = operationInput.parse(input);
      if (CONFIRM_REQUIRED_OPERATIONS.has(parsed.operation) && !parsed.confirm) {
        throw new GlitchMcpError(
          "confirmation_required",
          `${parsed.operation} needs confirm=true. Describe the exact change to the developer and set confirm=true only after they explicitly approve it.`
        );
      }
      let data: JsonObject;
      try {
        data = await client.businessAccountOperation(parsed.community_id, parsed.operation, parsed.arguments, parsed.confirm);
      } catch (error) {
        throw explainBusinessAccountError(error);
      }
      const payload = (data.result && typeof data.result === "object" && !Array.isArray(data.result) ? data.result : {}) as JsonObject;
      const links: ToolLink[] = parsed.operation.startsWith("billing.")
        ? [{ name: "Open business account billing", url: client.businessAccountDashboardUrl(parsed.community_id, "billing") }]
        : [{ name: "Manage business account", url: manageUrl(client, parsed.community_id, payload.manage_url) }];
      return toolSuccess({
        title: "Glitch business account operation",
        summary: "Glitch completed business account operation " + parsed.operation + ".",
        data,
        links
      });
    }
  }
];

/** Use the server's manage_url when it is a plain http(s) link; otherwise build the dashboard link. */
function manageUrl(client: GlitchClient, communityId: string, candidate: unknown): string {
  if (typeof candidate === "string") {
    try {
      const url = new URL(candidate);
      if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
        return url.toString();
      }
    } catch {
      // Fall back to the dashboard link below.
    }
  }
  return client.businessAccountDashboardUrl(communityId, "manage");
}

/** Keep the backend's code and message, and surface archive blockers in the text. */
function explainBusinessAccountError(error: unknown): unknown {
  if (!isGlitchMcpError(error)) {
    return error;
  }
  const upstream = error.details.upstreamCode;
  if (upstream === "confirmation_required") {
    return new GlitchMcpError("confirmation_required", error.message, error.details);
  }
  const blockers = error.details.upstreamContext?.blockers;
  if (upstream === "archive_blocked" && Array.isArray(blockers) && blockers.length) {
    const lines = blockers.slice(0, 20).map((blocker) => {
      const item = (blocker && typeof blocker === "object" ? blocker : {}) as JsonObject;
      const label = [item.type, item.name].filter((value) => typeof value === "string" && value).join(": ");
      return typeof item.fix === "string" && item.fix ? `${label} (${item.fix})` : label;
    }).filter(Boolean);
    return new GlitchMcpError(error.code, `${error.message} Blockers: ${lines.join("; ")}.`, error.details);
  }
  return error;
}

function presentBusinessAccounts(items: JsonObject[]): string {
  if (!items.length) {
    return "No business accounts. A title token only sees the account that owns its game; connect with a Glitch account to see others.";
  }
  return items.slice(0, 50).map((item) => {
    const name = typeof item.name === "string" && item.name.trim() ? item.name : "Unnamed account";
    const subdomain = typeof item.subdomain === "string" && item.subdomain ? ` (${item.subdomain})` : "";
    const role = typeof item.my_role === "string" && item.my_role ? `, your role: ${item.my_role}` : "";
    return `- **${name}**${subdomain}${role}, id \`${String(item.id)}\``;
  }).join("\n");
}

function presentBusinessAccountCapabilities(data: JsonObject): string {
  const account = (data.account && typeof data.account === "object" ? data.account : {}) as JsonObject;
  const permissions = (data.my_permissions && typeof data.my_permissions === "object" ? data.my_permissions : {}) as JsonObject;
  const operations = Array.isArray(data.operations) ? (data.operations as JsonObject[]) : [];
  const available = operations.filter((op) => op.available === true && typeof op.operation === "string");
  const lines = [
    `Account: ${typeof account.name === "string" ? account.name : "business account"}`,
    `Your role: ${typeof permissions.role === "string" ? permissions.role : "unknown"}; can manage: ${permissions.can_manage === true ? "yes" : "no"}; billing: ${permissions.can_manage_billing === true ? "yes" : "no"}`,
    `Glitch MCP access: ${data.mcp_access === true ? "yes" : "no (most operations return subscription_required until the account subscribes)"}`,
    "",
    `Available operations (${available.length} of ${operations.length}):`,
    ...available.map((op) => `- \`${String(op.operation)}\`${op.requires_confirm === true ? " (needs confirm=true)" : ""}`)
  ];
  return lines.join("\n");
}
