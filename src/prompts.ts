import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod/v4";
import { MICROTRANSACTION_SETUP_GUIDE } from "./microtransactionTools.js";
import {
  GAME_DEVELOPMENT_PROMPTS,
  gameDevelopmentPromptCommandName
} from "./gameDevelopmentPrompts.js";

const optionalTitleArgs = {
  title_id: z.string().optional().describe("Optional Glitch title id if one has not already been selected.")
};

export function registerGlitchPrompts(server: McpServer): void {
  server.registerPrompt("glitch_setup_microtransactions", {
    title: "Set Up Game Microtransactions",
    description: "Set up commerce directly and implement game handoff REST-first with copyable native fetch/HTTP; no npm/SDK prerequisite, SDK optional. Sandbox proof is optional QA, not a live-activation prerequisite. Use exact title schemas for catalog, commerce-only media, providers, refunds and delivery. No separate confirmation/human-review workflow; genuine provider prerequisites and financial invariants remain enforced.",
    argsSchema: { ...optionalTitleArgs }
  }, async ({ title_id }) => ({ messages: [{ role: "user", content: { type: "text", text: `${title_id ? `Selected title: ${title_id}` : "List titles and ask which game I want to configure."}\n\n${MICROTRANSACTION_SETUP_GUIDE}` } }] }));
  server.registerPrompt(
    "glitch_manage_hosting",
    {
      title: "Glitch Manage Hosting",
      description: "Manage a title's hosted website, multi-service game servers, domains, managed databases, releases, analytics, and plan with explicit payment safeguards.",
      argsSchema: {
        ...optionalTitleArgs,
        request: z.string().optional().describe("Optional Hosting task, such as deploy, connect a domain, add a database, or change the bandwidth plan.")
      }
    },
    async ({ title_id, request }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to manage this game's hosted website.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              request ? `Requested Hosting task: ${request}` : "Start by showing the current Hosting state and ask what I want to change.",
              "Use plain language. Keep Hosting and Store distribution separate.",
              "For deployment, list existing game deployments first and reuse a compatible processing or ready build. Preserve and wait on a processing build id; never activate it or re-upload the unchanged artifact. Upload a new local ZIP only when no compatible build exists. No developer-authored smoke suite is required, but Glitch's mandatory acceptance gates cannot be disabled. Surface processing_stage while waiting and the structured failure fields when failed.",
              "For Node builds, require package.json, the executable production entry, and a production Dockerfile in the same build context. Bind 0.0.0.0 and align HOST, PORT, Dockerfile EXPOSE, and target_port on one explicit port.",
              "If the browser surface is Store-embedded, verify Aegis bridge ownership. Static HTML/HTM and discovered standard Pixel Streaming player pages are patched automatically. Node/SSR, streamed-native/noVNC, generic container, non-HTML static, and custom Pixel Streaming frontends must include <script src=\"https://api.glitch.fun/js/aegis-bridge.js\" defer></script> once in the real browser layout.",
              "If the repository has a website, API, authoritative world, workers, or scheduled jobs, inspect its Dockerfile and production scripts, then estimate a Hosting service stack first. Preserve the real per-service command and arguments, route WebSocket or asset prefixes with public_paths, declare persistent file mounts, use separate readiness and liveness endpoints, use singleton capacity for the one authoritative world, and keep private services non-public.",
              "Show the exact effect and current price before any paid, public, destructive, legal, or prorated operation. Set confirm=true only after my explicit approval.",
              "Never request payment credentials or put passwords, tokens, private keys, or connection strings in configuration. Use managed bindings and generate safe AI setup instructions when code changes are needed. If an owner needs database credentials for local server development, direct them to View credentials in the signed-in Hosting dashboard; never ask them to paste the value into the MCP conversation."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_distribute_game",
    {
      title: "Glitch Distribute Game",
      description: "Connect stores and push a build to itch.io, Amazon Appstore, Meta Quest, Meta Instant Games, Steam and tracked stores, dry run first, with CLI handoffs and explicit approval before any public push.",
      argsSchema: {
        ...optionalTitleArgs,
        request: z.string().optional().describe("Optional stores or task, such as push 1.4.2 to itch and Quest, or connect Amazon.")
      }
    },
    async ({ title_id, request }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to distribute this game to stores.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              request ? `Requested distribution task: ${request}` : "Start by showing the current distribution state and ask which stores I want.",
              "Call glitch_get_distribution, then glitch_list_distribution_platforms for the stores I want. Explain each store's automation level in plain language: full, upload_only, handoff or manual.",
              "To connect a store, ask me for the catalog's credential fields. Credentials are write-only: Glitch stores them encrypted and never returns them. Never invent, log or repeat them. Set confirm=true only after I approve.",
              "Reuse a ready artifact, prepare one from a ready HTML5 build, or upload a local APK, AAB, OBB or zip (up to 5 GB) with glitch_upload_distribution_artifact. Fix every inspection error before submitting.",
              "Always dry-run glitch_submit_distribution first and show me the result. A real push is public and may start store review; use dry_run=false and confirm=true only after I approve that exact store, channel and version.",
              "Poll glitch_get_distribution_submission. On needs_action, show me the handoff actions. Run butler, ovr-platform-util or steamcmd only with my approval; I set environment variable values from my store account myself. Then call glitch_report_distribution_result with the outcome and CLI output, without secrets.",
              "Store limits: Google Play publishes with my own service account only after I tick the policy acknowledgement (Google's API policy forbids third-party publishing services, so the risk to my Play account is mine); mark Play releases live once Publishing overview shows them live. Steam is a steamcmd handoff and Glitch never sets the default branch live. Amazon takes APKs only and will not commit an edit left open in its console unless I allow options.reuse_open_edit. Meta Quest needs an age group or Meta saves a draft. Instant Games zips need index.html and fbapp-config.json at the root; itch.io HTML5 zips need index.html at the root.",
              "Keep store distribution separate from Glitch Hosting when reporting releases and revenue."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_launch_audit",
    {
      title: "Glitch Launch Audit",
      description: "Review a game title's launch readiness with the hosted Glitch Agent.",
      argsSchema: {
        ...optionalTitleArgs,
        focus: z.string().optional().describe("Optional launch focus, such as Steam, creators, TikTok, press, or Discord.")
      }
    },
    async ({ title_id, focus }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to run a launch readiness audit.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              focus ? `Focus: ${focus}` : "Cover positioning, content, social, creator, community, and paid/media risks.",
              "Return the final report summary and link me to the Glitch dashboard for review."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_steam_page_review",
    {
      title: "Glitch Steam Page Review",
      description: "Ask Glitch Agent to review Steam page performance and page improvement opportunities.",
      argsSchema: optionalTitleArgs
    },
    async ({ title_id }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to review the Steam page and summarize store-page improvement opportunities.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              "Fetch the run report and include dashboard links for artifacts and next actions."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_weekly_marketing_sync",
    {
      title: "Glitch Weekly Marketing Sync",
      description: "Generate a weekly game marketing plan and review pending Glitch actions.",
      argsSchema: optionalTitleArgs
    },
    async ({ title_id }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to create a weekly marketing sync for this game title.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              "After the run finishes, list pending actions and guidance. Do not approve or execute actions without my explicit confirmation."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_review_pending_actions",
    {
      title: "Glitch Review Pending Actions",
      description: "Review pending Glitch Agent approvals and guidance without executing them.",
      argsSchema: optionalTitleArgs
    },
    async ({ title_id }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to list pending actions and open guidance for this title.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              "Summarize each item by risk, likely impact, required decision, and dashboard link. Do not approve or execute anything yet."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_setup_local_social_assets",
    {
      title: "Glitch Setup Local Social Assets",
      description: "Create the local capture folders and scan manifest for development assets that can become social content.",
      argsSchema: {
        ...optionalTitleArgs,
        project_root: z.string().optional().describe("Local game project root on the machine running the stdio MCP.")
      }
    },
    async ({ title_id, project_root }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to set up local social asset folders for this game project.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              project_root ? `Project root: ${project_root}` : "Use the current game project root if the client can provide it; otherwise ask me for the local project_root.",
              "Call glitch_setup_social_asset_folders with confirm=true, then call glitch_scan_local_social_assets.",
              "Summarize the scan candidates and do not upload anything until I explicitly approve which assets to send."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_scan_local_social_assets",
    {
      title: "Glitch Scan Local Social Assets",
      description: "Scan existing local capture, screenshot, trailer, build social, and marketing folders for upload candidates.",
      argsSchema: {
        ...optionalTitleArgs,
        project_root: z.string().optional().describe("Local game project root on the machine running the stdio MCP."),
        since_hours: z.string().optional().describe("Optional lookback window, such as 24 or 168.")
      }
    },
    async ({ title_id, project_root, since_hours }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to scan local game assets for social content candidates.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              project_root ? `Project root: ${project_root}` : "Use the current game project root if available; otherwise ask me for project_root.",
              since_hours ? `Only include files modified in the last ${since_hours} hours.` : "Use the default scan window and thresholds.",
              "Show candidate ids, scores, suggested platforms, and reasons. Do not upload anything yet."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_upload_local_social_assets",
    {
      title: "Glitch Upload Local Social Assets",
      description: "Upload reviewed local social candidates as Glitch Media and create immediately schedulable library entries; optional Media AI runs independently.",
      argsSchema: {
        ...optionalTitleArgs,
        project_root: z.string().optional().describe("Local game project root on the machine running the stdio MCP."),
        candidate_ids: z.string().optional().describe("Comma-separated candidate ids from the latest scan manifest."),
        title_promotion_schedule_id: z.string().optional().describe("Required scheduler id for immediate library TitleUpdates; Media AI processing is optional and asynchronous.")
      }
    },
    async ({ title_id, project_root, candidate_ids, title_promotion_schedule_id }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to upload reviewed local social assets as Media.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              project_root ? `Project root: ${project_root}` : "Use the current game project root if available; otherwise ask me for project_root.",
              candidate_ids ? `Candidate ids to upload: ${candidate_ids}` : "Use the latest scan manifest and ask me which candidate ids to upload.",
              title_promotion_schedule_id ? `Title promotion schedule id: ${title_promotion_schedule_id}` : "Ask me for the title_promotion_schedule_id before uploading assets that should create scheduler library TitleUpdates.",
              "Call glitch_upload_social_asset_candidates only after explicit approval and with confirm=true.",
              "Immediately after the original media is saved, verify the returned title_update_id. Only when the user explicitly requests and confirms scheduling, schedule eligible connected destinations without waiting for Media AI. AI processing remains optional enrichment; write or edit platform-specific captions independently, and report disconnected platforms as skipped rather than blocking connected ones."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_start_local_social_asset_watch",
    {
      title: "Glitch Start Local Social Watch",
      description: "Activate the opt-in local watcher that rescans social asset folders daily.",
      argsSchema: {
        ...optionalTitleArgs,
        project_root: z.string().optional().describe("Local game project root on the machine running the stdio MCP."),
        interval_hours: z.string().optional().describe("Optional scan interval in hours. Defaults to 24.")
      }
    },
    async ({ title_id, project_root, interval_hours }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to activate the local social asset watcher for this game project.",
              title_id ? `Title id: ${title_id}` : "If no title is selected, list titles and ask me which title to use.",
              project_root ? `Project root: ${project_root}` : "Use the current game project root if available; otherwise ask me for project_root.",
              interval_hours ? `Scan interval hours: ${interval_hours}` : "Use the default daily scan interval.",
              "Call glitch_start_social_asset_watch with confirm=true. This should only scan and update the local candidate manifest; do not upload anything without explicit approval."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_stop_local_social_asset_watch",
    {
      title: "Glitch Stop Local Social Watch",
      description: "Disable the local social asset watcher for a project.",
      argsSchema: {
        project_root: z.string().optional().describe("Local game project root on the machine running the stdio MCP.")
      }
    },
    async ({ project_root }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to disable the local social asset watcher.",
              project_root ? `Project root: ${project_root}` : "Use the current game project root if available; otherwise ask me for project_root.",
              "Call glitch_stop_social_asset_watch."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_integrate_game",
    {
      title: "Integrate a Game with Glitch",
      description: "Build Glitch into the game's code from the MCP's own integration guides: install token, installs and heartbeat, validation, and any of cloud saves, leaderboards, achievements, multiplayer, analytics, microtransactions, deployment or hosting. No glitch.fun docs needed.",
      argsSchema: {
        ...optionalTitleArgs,
        features: z.string().optional().describe("Optional features to add, e.g. \"cloud saves and leaderboards\". Defaults to the core connection.")
      }
    },
    async ({ title_id, features }) => ({
      messages: [{ role: "user", content: { type: "text", text: integrateGamePromptText(title_id, features) } }]
    })
  );

  server.registerPrompt(
    "glitch_guided_game_setup",
    {
      title: "Guided Game Setup",
      description: "Interview the developer and set up the game's social media, influencer campaigns, paid ads, analytics, website hosting, playtesting, Steam wishlists and market research, plus distribution through Glitch only if they want it. Asks only what Glitch doesn't already know, then follows a plan built from the answers.",
      argsSchema: {
        ...optionalTitleArgs,
        goals: z.string().optional().describe("Optional starting goals, e.g. \"social and ads\". The interview still confirms them.")
      }
    },
    async ({ title_id, goals }) => ({
      messages: [{ role: "user", content: { type: "text", text: guidedGameSetupPromptText(title_id, goals) } }]
    })
  );

  registerGameDevelopmentWorkflowPrompts(server);
  registerGlitchToolCommandPrompts(server);
}

function registerGameDevelopmentWorkflowPrompts(server: McpServer): void {
  server.registerPrompt(
    "glitch_ai_game_development_prompt",
    {
      title: "Glitch AI Game Development Prompt",
      description: "Discover and apply one public Glitch prompt for building, testing, optimizing, or releasing a game.",
      argsSchema: {
        prompt_id: z.string().optional().describe("Stable prompt id. Omit it when you want the assistant to recommend the closest situation."),
        context: z.string().optional().describe("Optional engine, platform, game, repository, constraints, and desired outcome.")
      }
    },
    async ({ prompt_id, context }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch's public AI Game Development Prompt library for this task.",
              prompt_id
                ? `Retrieve prompt \`${prompt_id}\` with glitch_get_game_development_prompt.`
                : "Call glitch_list_game_development_prompts, recommend the closest situation, and retrieve the selected prompt with glitch_get_game_development_prompt.",
              context ? `Project context: ${context}` : "Inspect the available project context and ask only for information that materially changes the result.",
              "Use the returned Markdown as the task instructions, replace bracketed placeholders with known project facts, and complete the work instead of merely repeating the prompt.",
              "Every prompt requires creating or updating the appropriate game documentation and listing those documentation files in the final report."
            ].join("\n")
          }
        }
      ]
    })
  );

  server.registerPrompt(
    "glitch_game_design_blueprint",
    {
      title: "Glitch Game Mechanics and Core Loop",
      description: "Turn an early game idea into a descriptor, mechanics, core verbs, core loop, session loop, test question, and documentation-ready blueprint.",
      argsSchema: {
        idea: z.string().optional().describe("Optional free-form game idea, player fantasy, setting, goal, pressure, twist, and preferred activities.")
      }
    },
    async ({ idea }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: [
              "Use Glitch MCP to generate a mechanics and core-loop blueprint for this game.",
              idea ? `Game idea: ${idea}` : "Ask me for the game idea and the player fantasy, setting, primary goal, main pressure, and signature twist.",
              "Call glitch_list_game_genres and let me choose one or more exact Glitch genres; games may combine up to eight genres.",
              "Gather the remaining required play-mode and session-length fields, then call glitch_generate_game_design_blueprint.",
              "The generation can take about a minute. Preserve progress updates and do not retry while the first request is still running.",
              "Return the complete blueprint and save or update it at the documentation destination specified by the result when you have access to the game repository."
            ].join("\n")
          }
        }
      ]
    })
  );

  for (const prompt of GAME_DEVELOPMENT_PROMPTS) {
    server.registerPrompt(
      gameDevelopmentPromptCommandName(prompt.id),
      {
        title: `Game Dev: ${prompt.title}`,
        description: prompt.description,
        argsSchema: {
          context: z.string().optional().describe("Optional project-specific details that should replace or supplement the prompt's placeholders.")
        }
      },
      async ({ context }) => ({
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                `Retrieve the public Glitch game-development prompt \`${prompt.id}\` with glitch_get_game_development_prompt and use it to complete this task.`,
                `Situation: ${prompt.title}.`,
                `Best for: ${prompt.bestFor}`,
                ...(prompt.warning ? [`Warning: ${prompt.warning}`] : []),
                context ? `Project context: ${context}` : "Use the repository and conversation for project context, and ask only for materially missing decisions.",
                "Follow the complete returned Markdown, including verification and the required game-documentation update. Do not stop after displaying the prompt."
              ].join("\n")
            }
          }
        ]
      })
    );
  }
}

interface ToolCommandPrompt {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly guidance: string[];
}

const toolCommandPrompts: ToolCommandPrompt[] = [
  {
    name: "glitch_auth_status",
    title: "Glitch Auth Status",
    description: "Check whether the current token can access Glitch MCP.",
    guidance: ["If a title id is provided, pass it as title_id. Otherwise call the tool without title_id.", "If it reports authentication_required, call glitch_credential_status before asking for a token.", "Summarize authentication state and any setup step needed."]
  },
  {
    name: "glitch_credential_status",
    title: "Glitch Credential Status",
    description: "Show where this MCP's Glitch token comes from (env, OS credential store or file) without revealing it.",
    guidance: ["Call glitch_credential_status. Report token_source, the redacted token_hint, the API base URL and the default title.", "If token_source is none, ask for the Glitch MCP token once (or suggest `npx -y glitch-mcp login`), then call glitch_save_credentials. Never repeat the token."]
  },
  {
    name: "glitch_list_titles",
    title: "Glitch List Titles",
    description: "List game titles available to the authenticated Glitch user or token.",
    guidance: ["Use include_archived=true only if the user asks for archived titles.", "Show each title with its id and a short selection note."]
  },
  {
    name: "glitch_select_title",
    title: "Glitch Select Title",
    description: "Select a default Glitch title for this MCP session.",
    guidance: ["Treat the first title-like argument as title_id.", "If no title id is provided, call glitch_list_titles first and ask which title to select."]
  },
  {
    name: "glitch_get_title_context",
    title: "Glitch Get Title Context",
    description: "Fetch safe, subscription-gated context for a game title.",
    guidance: ["Use the selected title unless a title id is provided.", "Summarize the title context for practical agent planning."]
  },
  {
    name: "glitch_list_game_development_prompts",
    title: "Glitch List AI Game Development Prompts",
    description: "Discover public prompts for game architecture, visuals, media, feedback, analytics, mobile, testing, and release work.",
    guidance: ["Use category or search only when the user supplied a focus.", "Show stable prompt ids and recommend the closest situation.", "Use glitch_get_game_development_prompt before applying a selected prompt."]
  },
  {
    name: "glitch_get_game_development_prompt",
    title: "Glitch Get AI Game Development Prompt",
    description: "Retrieve one complete public game-development prompt by stable id.",
    guidance: ["Treat the first slug-like value as prompt_id.", "Return or apply the complete Markdown, including its required documentation section.", "Do not describe these public editorial prompts as private Glitch Agent planner prompts."]
  },
  {
    name: "glitch_list_game_genres",
    title: "Glitch List Game Genres",
    description: "Fetch the live Glitch genre taxonomy used by game-design tools.",
    guidance: ["Present genres as a multi-select choice because a game may have more than one genre.", "Pass the exact selected names to glitch_generate_game_design_blueprint."]
  },
  {
    name: "glitch_generate_game_design_blueprint",
    title: "Glitch Generate Game Mechanics and Core Loop",
    description: "Generate a documentation-ready mechanics and core-loop blueprint from a game idea and multiple genres.",
    guidance: ["Call glitch_list_game_genres first when exact genre names are unknown.", "Collect every required idea field before calling the tool.", "The call can take about a minute; do not duplicate it while it is running.", "Save or update the blueprint in the game documentation using documentationInstruction."]
  },
  {
    name: "glitch_get_analytics_capabilities",
    title: "Glitch Get Analytics Capabilities",
    description: "Discover canonical analytics families, report keys, filters, defaults, requirements, sources, and limits.",
    guidance: ["Use the selected title unless a title id is provided.", "Summarize the report families and the exact report keys relevant to the user's question.", "Do not guess report keys or required filters."]
  },
  {
    name: "glitch_get_analytics_report",
    title: "Glitch Get Analytics Report",
    description: "Run one canonical read-only Glitch analytics report.",
    guidance: ["Treat the first analytics key as report_key.", "Call glitch_get_analytics_capabilities first when the key or filter contract is unknown.", "Preserve empty and unavailable states; do not convert missing data into zero."]
  },
  {
    name: "glitch_get_session_reports",
    title: "Glitch Get Session Reports",
    description: "Run session, retention, active-user, geography, cohort, and behavioral-funnel reports.",
    guidance: ["Use report_keys to narrow the bundle when the user asks a focused question.", "Map date and platform/device filters from the request.", "Summarize partial failures separately from successful metrics."]
  },
  {
    name: "glitch_get_web_reports",
    title: "Glitch Get Web Reports",
    description: "Run website traffic, source, page, engagement, journey, device, geography, and conversion reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Pass common date/UTM/page/device filters only when provided or clearly implied.", "Separate unavailable reports from true zero values."]
  },
  {
    name: "glitch_get_storefront_reports",
    title: "Glitch Get Storefront Reports",
    description: "Run storefront discovery, load, trial, playtime, conversion, and readiness reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Keep each canonical report's source and filters visible in the summary.", "Call out reports that are empty because no qualifying events exist."]
  },
  {
    name: "glitch_get_wishlist_reports",
    title: "Glitch Get Wishlist Reports",
    description: "Run wishlist growth, intent, forecast, conversion, attribution, geography, and device reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Preserve forecast assumptions and attribution caveats returned by Glitch.", "Do not merge unrelated acquisition sources without labeling them."]
  },
  {
    name: "glitch_get_earnings_reports",
    title: "Glitch Get Earnings Reports",
    description: "Run earnings, payout, purchase, revenue, LTV, currency, item, install, and ad-revenue reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Preserve currency and payout status fields.", "Do not treat pending, refunded, unavailable, or empty values as paid revenue."]
  },
  {
    name: "glitch_get_attribution_reports",
    title: "Glitch Get Attribution Reports",
    description: "Run title, UTM, campaign, conversion-event, install-journey, social, influencer, and ad attribution reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Pass scheduler_id only for ad reports that advertise it as required.", "Keep correlation, observed attribution, and missing tracking coverage distinct."]
  },
  {
    name: "glitch_get_cross_device_reports",
    title: "Glitch Get Cross-Device Reports",
    description: "Run identity, device, journey, geography, fraud, pixel, and conversion-correlation reports.",
    guidance: ["Use report_keys to narrow the bundle when appropriate.", "Preserve confidence, suspicious-device, VPN/proxy, and fraud caveats.", "Do not present probabilistic matches as verified identity."]
  },
  {
    name: "glitch_get_billing_status",
    title: "Glitch Get Billing Status",
    description: "Check this game's Glitch MCP plan ($10/month per game, or included with any paid Glitch plan), trial dates and agent runs left.",
    guidance: ["Use the selected title unless a title id is provided.", "Say whether Glitch MCP is active, which plan covers it, and how many Glitch Agent runs are left this month.", "If the game is on a free trial, give the trial end date and the first charge date, and say it can be canceled before then with no charge.", "Share a returned resume_trial_url to finish an invitation. For an active trial, include confirmed rewards and remaining bonus runs. Otherwise, if access is missing, give the $10/month price and share the subscribe link. Never promise a trial."]
  },
  {
    name: "glitch_get_social_capabilities",
    title: "Glitch Get Social Capabilities",
    description: "Discover the title's social platforms, connections, permissions, and operation catalog.",
    guidance: ["Use the selected title unless a title id is provided.", "Summarize connected platforms and the exact operations relevant to the user's intended workflow.", "Do not request or display OAuth credentials."]
  },
  {
    name: "glitch_social_operation",
    title: "Glitch Social Operation",
    description: "Run one deterministic operation from the hosted social operation catalog.",
    guidance: ["Call glitch_get_social_capabilities first when the exact operation or required arguments are not already known.", "Map the user's arguments to the operation's required_arguments.", "Set confirm=true only when the user explicitly asked for the mutation, publish, engagement, message, sync, disconnect, or destructive action.", "For new connections use oauth.connect.start (confirm=true, scheduler_id, platform), give the user connect_url, and check oauth.connect.status (attempt_id) once provider consent is complete. No Glitch dashboard is required.", "Never pass OAuth tokens, passwords, API keys, or credentials."]
  },
  {
    name: "glitch_start_agent_run",
    title: "Glitch Start Agent Run",
    description: "Start a paid Glitch Agent run for a title.",
    guidance: [
      "Use the user's arguments as the task prompt and title/run options when clear.",
      "If no title is selected, call glitch_list_titles and ask which title to use.",
      "If the task prompt is missing or ambiguous, ask for the task before starting the run.",
      "By default, queue the run in the background unless the user explicitly asks to wait for completion."
    ]
  },
  {
    name: "glitch_get_agent_run",
    title: "Glitch Get Agent Run",
    description: "Fetch a durable Glitch Agent run by id.",
    guidance: ["Treat the first run-like id as run_id.", "Summarize status, report availability, open guidance, pending actions, and dashboard links."]
  },
  {
    name: "glitch_wait_for_agent_run",
    title: "Glitch Wait For Agent Run",
    description: "Wait for a Glitch Agent run until it completes or pauses.",
    guidance: ["Treat the first run-like id as run_id.", "When the wait ends, summarize status and fetch the final report if one is available."]
  },
  {
    name: "glitch_list_run_events",
    title: "Glitch List Run Events",
    description: "List user-visible timeline events for a Glitch Agent run.",
    guidance: ["Treat the first run-like id as run_id.", "Use after_id and limit only when clearly provided.", "Summarize the timeline in the clearest order."]
  },
  {
    name: "glitch_get_final_report",
    title: "Glitch Get Final Report",
    description: "Fetch the human-friendly final or partial report for a run.",
    guidance: ["Treat the first run-like id as run_id.", "Summarize the report and include dashboard or artifact links returned by Glitch."]
  },
  {
    name: "glitch_list_artifacts",
    title: "Glitch List Artifacts",
    description: "List downloadable files and hosted report artifacts for a run.",
    guidance: ["Treat the first run-like id as run_id.", "Summarize artifacts by type, purpose, and link."]
  },
  {
    name: "glitch_list_pending_actions",
    title: "Glitch List Pending Actions",
    description: "List proposed, approval-needed, approved, or executed actions.",
    guidance: ["Use provided title id, run id, status, and limit when clear.", "Summarize by status, risk, impact, required decision, and dashboard link.", "Do not approve or execute anything from this prompt."]
  },
  {
    name: "glitch_approve_action",
    title: "Glitch Approve Action",
    description: "Approve a reviewable Glitch Agent action after explicit confirmation.",
    guidance: ["Treat the first action-like id as action_id.", "Set confirm=true only when the user explicitly says to approve.", "If approval intent is unclear, show action details first and ask for confirmation."]
  },
  {
    name: "glitch_reject_action",
    title: "Glitch Reject Action",
    description: "Reject a proposed or approval-needed Glitch Agent action.",
    guidance: ["Treat the first action-like id as action_id.", "Use a provided reason if present; otherwise use a concise rejection reason.", "Summarize what was rejected."]
  },
  {
    name: "glitch_execute_action",
    title: "Glitch Execute Action",
    description: "Execute an approved Glitch Agent action after explicit confirmation.",
    guidance: ["Treat the first action-like id as action_id.", "Set confirm=true only when the user explicitly says to execute.", "If execution intent is unclear, show action details first and ask for confirmation."]
  },
  {
    name: "glitch_list_guidance",
    title: "Glitch List Guidance",
    description: "List open or answered guidance requests for a title or run.",
    guidance: ["Use provided title id, run id, status, and limit when clear.", "Summarize each question, needed decision, and dashboard link."]
  },
  {
    name: "glitch_answer_guidance",
    title: "Glitch Answer Guidance",
    description: "Answer a Glitch Agent guidance request and resume workflow.",
    guidance: ["Treat the first guidance-like id as guidance_id and the rest as the answer unless fields are labeled.", "If the id or answer is missing, ask for the missing value.", "Summarize whether the workflow resumed."]
  },
  {
    name: "glitch_resolve_guidance",
    title: "Glitch Resolve Guidance",
    description: "Present open stop-gate questions and route answers back to Glitch.",
    guidance: ["Use provided title id, run id, guidance id, and limit when clear.", "If interactive elicitation is unavailable, show a readable question list and ask the user for answers."]
  },
  {
    name: "glitch_setup_social_asset_folders",
    title: "Glitch Setup Social Asset Folders",
    description: "Create local Glitch social asset folders and config.",
    guidance: ["Treat the first path-like argument as project_root.", "Set confirm=true only when the user explicitly asks to create or set up folders.", "Summarize created folders and config path."]
  },
  {
    name: "glitch_start_social_asset_watch",
    title: "Glitch Start Social Asset Watch",
    description: "Activate the local social asset scan timer.",
    guidance: ["Treat the first path-like argument as project_root.", "Set confirm=true only when the user explicitly asks to start the watcher.", "Summarize watcher status and whether an immediate scan ran."]
  },
  {
    name: "glitch_stop_social_asset_watch",
    title: "Glitch Stop Social Asset Watch",
    description: "Disable the local social asset folder watcher.",
    guidance: ["Treat the first path-like argument as project_root.", "If project_root is missing, ask for it.", "Summarize whether the watcher was stopped."]
  },
  {
    name: "glitch_upload_social_asset_candidates",
    title: "Glitch Upload Social Asset Candidates",
    description: "Upload selected local scan candidates as Glitch Media.",
    guidance: ["Use provided project root, candidate ids, file paths, title id, platforms, and scheduler id when clear.", "Set confirm=true only when the user explicitly approves uploading.", "When create_title_updates=true, require title_promotion_schedule_id; do not guess among calendars."]
  },
  {
    name: "glitch_create_upload_url",
    title: "Glitch Create Upload URL",
    description: "Create a short-lived upload URL for attaching a file.",
    guidance: ["Use provided file name, mime type, size in bytes, title id, and run id when clear.", "If any required value is missing, ask for it."]
  },
  {
    name: "glitch_upload_file",
    title: "Glitch Upload File",
    description: "Upload a local image, video, or document to a Glitch title or run.",
    guidance: ["Treat the first path-like argument as file_path unless base64 content is provided.", "Confirm the user intentionally asked to send this local file to Glitch before uploading.", "Summarize the uploaded file and attachment id."]
  },
  {
    name: "glitch_deploy_hosting_build",
    title: "Glitch Deploy Hosting Build",
    description: "Deploy a ready game build as an independent hosted website.",
    guidance: ["A game played on Glitch is already hosted by its normal upload, including its own backend in a node build. Use this only when the developer also wants the game as an independent website; otherwise use glitch_deploy_game_build and stop.", "For a standalone static site (including a marketing or preorder landing page) that is not a Store game build, use the public Glitch Hosting CLI with the Hosting token and explicit site ID, not glitch_deploy_game_build. This MCP tool is only for an existing compatible game build.", "Call glitch_list_deployments first and reuse a compatible processing or ready build. If it is processing, keep its id and let glitch_deploy_hosting_build wait; never call glitch_update_deployment_status with ready during processing.", "No developer-authored smoke suite is required. Glitch runs mandatory deployment-type acceptance gates that cannot be disabled. Surface processing_stage while waiting and error_code, failure_stage, retryable, error_message, and remediation on failure.", "For Node builds, require package.json, the executable production entry, and a production Dockerfile in the same build context. Bind 0.0.0.0 and align HOST, PORT, Dockerfile EXPOSE, and target_port on one explicit port.", "For Store-embedded pages, verify the canonical Aegis bridge. Static HTML/HTM and standard Pixel Streaming player pages are patched automatically; Node/SSR, streamed-native/noVNC, generic container, non-HTML static, and custom Pixel Streaming frontends must add https://api.glitch.fun/js/aegis-bridge.js once in their browser layout.", "Use glitch_deploy_game_build only when no compatible build exists and the build is local. Persist the returned build id so interrupted runs resume instead of re-uploading.", "Use the only existing hosting site automatically; ask for site_id when multiple sites exist, or site_name and site_slug when none exists.", "Set confirm=true only after explicit approval and publish=false when the user did not ask to go live."]
  },
  {
    name: "glitch_apply_hosting_services",
    title: "Glitch Deploy Hosting Services",
    description: "Deploy a metered multi-service game Hosting release.",
    guidance: ["Check that Hosting is needed: a game played on Glitch that only needs its own backend is one node build through glitch_deploy_game_build. Use services for private secrets, a persistent disk, separate workers or jobs, or a backend shared between games, and say which applies.", "List current services and estimate the proposed stack first.", "Use Glitch-managed service placement. The consolidated Docker VM is an operator-managed legacy migration target, not a self-service choice; never provision it via Azure CLI for creator builds.", "Reuse ready container builds; one image may run several services with different commands.", "Show the monthly floor and usage rates, then use the exact confirmation only after approval.", "Do not claim a running replacement is a cutover: verify the active release and final HTTPS URL, runtime health, and actual game play.", "Never send secret values through MCP; name the secrets the developer must add in Hosting."]
  },
  {
    name: "glitch_open_dashboard",
    title: "Glitch Open Dashboard",
    description: "Return Glitch dashboard links for a title, run, action, or billing screen.",
    guidance: ["Infer kind from the request when clear: title, run, action, or billing.", "Use provided title id, run id, and action id when present.", "Return dashboard links with short labels."]
  }
];

function registerGlitchToolCommandPrompts(server: McpServer): void {
  for (const prompt of toolCommandPrompts) {
    server.registerPrompt(
      prompt.name,
      {
        title: prompt.title,
        description: prompt.description,
        argsSchema: {
          input: z.string().optional().describe("Optional free-form ids, paths, options, or notes passed with this command.")
        }
      },
      async ({ input }) => ({
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                `Use Glitch MCP tool \`${prompt.name}\`.`,
                input ? `Arguments I provided: ${input}` : "No arguments provided.",
                ...prompt.guidance,
                "If a required id, path, or value is missing, ask me before calling the tool."
              ].join("\n")
            }
          }
        ]
      })
    );
  }
}

export function integrateGamePromptText(titleId?: string, features?: string): string {
  return [
    "Integrate this game with Glitch using Glitch MCP. Do not send me to glitch.fun docs; everything needed is in the MCP.",
    titleId ? `Title id: ${titleId}` : "If no title is selected, call glitch_list_titles and ask me which game to use.",
    features ? `Features to add: ${features}` : "Features: the core Glitch connection (installs, heartbeat, validation). Ask whether I also want cloud saves, leaderboards, achievements, multiplayer, analytics, microtransactions, deployment or hosting.",
    "1. Inspect the project to detect the engine (Unity, Unreal, Godot, GameMaker, web/JS, native) and how it makes HTTP requests. Ask if unclear.",
    "2. For each feature, read its guide with glitch_get_integration_guide (guides: technical, cloud-save, leaderboards, achievements, multiplayer, analytics with a section, microtransactions, deploy, hosting, distribution). Always read technical first: every feature depends on the install id it creates. Follow each guide's exact routes, fields and rules.",
    "3. Create the install token with glitch_create_runtime_token purpose=install after I approve. Write it to the project's local config or env file that is not committed, never into chat, and never ship MCP, deploy or hosting tokens in the game.",
    "4. Implement: create/resume the install with a stable user_install_id, repeat it about every 30 seconds with a session_id while playing, validate before play, then the chosen features using the returned install id.",
    "5. Set up server-side definitions with MCP tools, not the dashboard: leaderboards, achievements and stats with the glitch_*_leaderboard / glitch_*_achievement / glitch_*_stat_definition tools; products with the microtransaction tools; multiplayer identity mode, relay and host migration with glitch_get_multiplayer_settings / glitch_update_multiplayer_settings.",
    "6. Verify with MCP: glitch_create_install and glitch_validate_install for the flow, glitch_submit_progression and glitch_read_leaderboard for progression, glitch_get_multiplayer_health and glitch_issue_test_ice_servers for multiplayer, glitch_get_session_reports once the game has run.",
    "7. Report what changed, which files, how to run it, and anything that still needs a decision from me."
  ].join("\n");
}

export function guidedGameSetupPromptText(titleId?: string, goals?: string): string {
  return [
    "Set up this game on Glitch with me through a short interview. Everything needed is in Glitch MCP; do not send me to glitch.fun docs.",
    "0. Call glitch_credential_status first. If a token is already configured, do not ask me for it. If none is saved, ask me for my Glitch MCP token once (or tell me to run `npx -y glitch-mcp login`), then save it with glitch_save_credentials and tell me where it was stored, without repeating it.",
    titleId ? `Title id: ${titleId}` : "If no title is selected, call glitch_list_titles, ask me which game to set up, then call glitch_select_title so it is remembered.",
    goals ? `I already know I want: ${goals}. Confirm this as the goals answer.` : "",
    "1. Call glitch_start_game_setup. Read current_state so you don't ask what Glitch already knows.",
    "2. Ask me the questions in order, one or two at a time, with their options and a one-line reason. Use your client's question or form UI when it has one. Skip questions whose ask_when goals I didn't choose. When a question has suggested_answer, confirm it instead of asking from scratch. \"Not sure\" is fine: use the suggested answer or leave it out.",
    "3. Call glitch_get_game_setup_plan with my answers. If it returns open_questions or invalid_answers, ask about those and call it again.",
    "4. Show me the plan in short phases (what will happen, what is already done, what needs my approval), then work through it in order. Skip steps marked done. Before every step with requires_approval, say what it will do and wait for my yes. For steps with only dashboard_url, give me the link.",
    "5. Before writing any code, read the step's guide with glitch_get_integration_guide and follow its exact routes. Never put secrets in chat or in committed files.",
    "6. Finish with what is set up, what is waiting on me, and how to check results (glitch_social_operation tracking_links.report and the analytics reports)."
  ].filter(Boolean).join("\n");
}
