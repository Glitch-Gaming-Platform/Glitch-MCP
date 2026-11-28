import * as z from "zod/v4";
import type { GlitchToolDefinition } from "./tools.js";
import type { GlitchClient } from "./glitchClient.js";
import { toolSuccess } from "./result.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

const research = z.object({
  title_id: z.uuid().optional().describe("Game title UUID. Omit to use the MCP-selected title."),
  operation: z.enum(["filters", "list", "game", "export_list", "export_game"])
    .describe("filters: filters, quick filters, sorts and whether this account has sales access. list: search Steam games and studios like the Glitch Research page. game: one game's profile, traction, company enrichment, social history and metrics. export_list / export_game: CSV download link (sales access only)."),
  game_id: z.string().trim().min(1).max(64).optional().describe("game / export_game: research game id or Steam app ID."),
  search: z.string().trim().min(1).max(200).optional().describe("Game, studio, publisher, website or Steam app ID."),
  quick_filter: z.array(z.string().trim().min(2).max(40)).max(9).optional()
    .describe("From operation=filters, e.g. upcoming_launches, recently_released, high_traction, has_socials. ready_to_contact and has_email need sales access."),
  genre: z.array(z.string().trim().min(2).max(80)).max(10).optional(),
  genre_match: z.enum(["or", "and"]).optional(),
  category: z.array(z.string().trim().min(2).max(80)).max(10).optional(),
  category_match: z.enum(["or", "and"]).optional(),
  platform: z.enum(["windows", "mac", "linux"]).optional(),
  release_window: z.string().trim().max(40).optional().describe("e.g. upcoming_30, upcoming_90, recent_30, coming_soon."),
  release_date_from: date.optional(),
  release_date_to: date.optional(),
  min_followers: z.number().int().min(0).optional(),
  max_followers: z.number().int().min(0).optional(),
  min_current_players: z.number().int().min(0).optional(),
  max_current_players: z.number().int().min(0).optional(),
  min_recommendations: z.number().int().min(0).optional(),
  max_recommendations: z.number().int().min(0).optional(),
  has_website: z.boolean().optional(),
  has_social_profiles: z.boolean().optional(),
  has_demo: z.boolean().optional(),
  has_email: z.boolean().optional().describe("Sales access only."),
  publisher_country: z.string().trim().max(80).optional(),
  publisher_class: z.string().trim().max(80).optional(),
  sort_by: z.string().trim().max(40).optional().describe("From operation=filters. sales_priority and contacts need sales access."),
  sort_order: z.enum(["asc", "desc"]).optional(),
  page: z.number().int().min(1).optional(),
  per_page: z.number().int().min(1).max(100).optional(),
}).strict();

type Row = Record<string, unknown>;

export function presentMarketResearch(operation: string, data: Row): string {
  const access = data.sales_access
    ? "Sales access: lead score, contacts and emails, and CSV exports are included."
    : "No sales access: lead score, contacts, emails and CSV exports are not included.";
  if (operation === "list") {
    const games = (data.games ?? []) as Row[];
    const meta = (data.meta ?? {}) as Row;
    const lines = games.map((game) => {
      const traction = (game.traction ?? {}) as Row;
      const release = (game.release ?? {}) as Row;
      const enrichment = (game.enrichment ?? {}) as Row;
      const score = (game.lead_scoring as Row | undefined)?.score;
      return `| [${String(game.name)}](${String(game.steam_url ?? "")}) | ${String(release.date ?? "—")} | ${String(traction.followers ?? "—")} | ${String(traction.current_players ?? "—")} | ${String(enrichment.publisher_country ?? "—")}${data.sales_access ? ` | ${String(score ?? "—")}` : ""} |`;
    });
    const header = `| Game | Release | Followers | Players now | Publisher country${data.sales_access ? " | Lead score" : ""} |`;
    const divider = `|---|---|---|---|---${data.sales_access ? "|---" : ""}|`;
    return [`${String(meta.total ?? games.length)} games matched. ${access}`, "", games.length ? [header, divider, ...lines].join("\n") : "_No games matched._"].join("\n");
  }
  if (operation === "game") {
    const game = (data.game ?? {}) as Row;
    const contacts = (data.contacts ?? []) as Row[];
    return `**${String(game.name)}**. ${access}${contacts.length ? ` ${contacts.length} contacts.` : ""} Read the structured data for profile, enrichment, social history and metric snapshots.`;
  }
  if (operation.startsWith("export_")) {
    return `[Download CSV](${String(data.download_url)}) (${String(data.rows)} rows, link valid ${String(data.expires_in_hours ?? 24)} hours)${data.truncated ? ". The export hit the 10,000-row limit; narrow the filters for the rest." : "."}`;
  }
  return `Filters, quick filters and sorts for market research. ${access}`;
}

export const marketResearchToolDefinitions: GlitchToolDefinition[] = [
  {
    name: "glitch_market_research",
    title: "Market Research (Glitch Research Page)",
    description: "Use the Glitch Research page from your AI: search Steam games and their studios by release window, traction (followers, players, reviews), genre, feature, platform, publisher country and class, with company enrichment, audience, social profile history and metric snapshots. The lead score, sales priority sort, contacts and emails, and CSV exports are Glitch sales access features: without it they are left out and exports are refused. Read-only; needs reports:read.",
    inputSchema: research.shape,
    validationSchema: research,
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    handler: async (client: GlitchClient, input) => {
      const p = research.parse(input);
      if ((p.operation === "game" || p.operation === "export_game") && !p.game_id) {
        throw new Error(`operation=${p.operation} needs game_id (a research game id or Steam app ID).`);
      }
      const { title_id, operation, ...body } = p;
      const data = await client.marketResearch(client.resolveTitleId(title_id), operation, body);
      return toolSuccess({
        title: `Market research: ${operation}`,
        summary: "Glitch market research. Contacts, emails, lead score and exports appear only with sales access.",
        data,
        bodyMarkdown: presentMarketResearch(operation, data as Row),
      });
    },
  },
];
