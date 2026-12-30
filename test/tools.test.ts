import { describe, expect, it, vi } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { safeTool } from "../src/result.js";
import { glitchToolDefinitions, planDeploymentParts, type ToolRuntimeContext } from "../src/tools.js";
import { createFetchMock, jsonResponse } from "./helpers.js";

const config = {
  apiBaseUrl: "https://mcp.example.test",
  dashboardBaseUrl: "https://app.example.test",
  timeoutMs: 1000,
  clientName: "test-client",
  defaultTitleId: "title_default"
};

describe("Glitch MCP tools", () => {
  it("exposes the expected public tool surface", () => {
    expect(glitchToolDefinitions.map((tool) => tool.name)).toEqual([
      "glitch_auth_status",
      "glitch_credential_status",
      "glitch_save_credentials",
      "glitch_forget_credentials",
      "glitch_list_titles",
      "glitch_select_title",
      "glitch_get_title_context",
      "glitch_list_game_development_prompts",
      "glitch_get_game_development_prompt",
      "glitch_list_game_genres",
      "glitch_generate_game_design_blueprint",
      "glitch_get_analytics_capabilities",
      "glitch_get_analytics_report",
      "glitch_get_session_reports",
      "glitch_get_web_reports",
      "glitch_get_storefront_reports",
      "glitch_get_wishlist_reports",
      "glitch_get_earnings_reports",
      "glitch_get_attribution_reports",
      "glitch_get_cross_device_reports",
      "glitch_research_steam_games",
      "glitch_market_research",
      "glitch_get_steam_financials",
      "glitch_sync_steam_financials",
      "glitch_set_steam_financial_key",
      "glitch_remove_steam_financial_key",
      "glitch_get_game_monetization",
      "glitch_update_game_monetization",
      "glitch_get_game_discounts",
      "glitch_schedule_game_discount",
      "glitch_end_game_discount",
      "glitch_get_game_page",
      "glitch_update_game_page",
      "glitch_set_game_genres",
      "glitch_set_game_gallery",
      "glitch_set_game_images",
      "glitch_upload_game_media",
      "glitch_get_trial_progress",
      "glitch_verify_trial_activity",
      "glitch_get_billing_status",
      "glitch_cancel_mcp_subscription",
      "glitch_redeem_trial_code",
      "glitch_resume_mcp_subscription",
      "glitch_get_social_capabilities",
      "glitch_start_game_setup",
      "glitch_get_game_setup_plan",
      "glitch_social_operation",
      "glitch_get_microtransaction_capabilities",
      "glitch_get_microtransaction_settings",
      "glitch_update_microtransaction_settings",
      "glitch_list_microtransaction_products",
      "glitch_create_microtransaction_product",
      "glitch_update_microtransaction_product",
      "glitch_archive_microtransaction_product",
      "glitch_get_microtransaction_chance_report",
      "glitch_list_microtransaction_providers",
      "glitch_update_microtransaction_provider",
      "glitch_refresh_microtransaction_provider",
      "glitch_create_microtransaction_provider_onboarding",
      "glitch_get_microtransaction_delivery_settings",
      "glitch_update_microtransaction_delivery_settings",
      "glitch_get_microtransaction_readiness",
      "glitch_list_microtransaction_orders",
      "glitch_get_microtransaction_order",
      "glitch_reconcile_microtransaction_order",
      "glitch_get_microtransaction_earnings",
      "glitch_get_microtransaction_credits_settings",
      "glitch_update_microtransaction_credits_settings",
      "glitch_set_microtransaction_product_credit_price",
      "glitch_get_microtransaction_credits_earnings",
      "glitch_list_microtransaction_refunds",
      "glitch_get_microtransaction_refund",
      "glitch_refund_microtransaction_order",
      "glitch_request_microtransaction_refund",
      "glitch_reconcile_microtransaction_refund",
      "glitch_list_microtransaction_deliveries",
      "glitch_replay_microtransaction_delivery",
      "glitch_acknowledge_microtransaction_delivery",
      "glitch_list_microtransaction_payouts",
      "glitch_get_microtransaction_integration",
      "glitch_verify_microtransaction_integration",
      "glitch_get_preorder_capabilities",
      "glitch_preorder_operation",
      "glitch_start_agent_run",
      "glitch_get_agent_run",
      "glitch_wait_for_agent_run",
      "glitch_list_run_events",
      "glitch_get_final_report",
      "glitch_list_artifacts",
      "glitch_list_pending_actions",
      "glitch_approve_action",
      "glitch_reject_action",
      "glitch_execute_action",
      "glitch_list_guidance",
      "glitch_answer_guidance",
      "glitch_resolve_guidance",
      "glitch_setup_social_asset_folders",
      "glitch_scan_local_social_assets",
      "glitch_start_social_asset_watch",
      "glitch_stop_social_asset_watch",
      "glitch_upload_social_asset_candidates",
      "glitch_create_upload_url",
      "glitch_upload_microtransaction_media",
      "glitch_upload_file",
      "glitch_open_dashboard",
      "glitch_get_hosting",
      "glitch_get_hosting_analytics",
      "glitch_create_hosting_site",
      "glitch_update_hosting_site",
      "glitch_list_hosting_releases",
      "glitch_deploy_hosting_build",
      "glitch_promote_hosting_release",
      "glitch_connect_hosting_domain",
      "glitch_verify_hosting_domain",
      "glitch_check_hosting_domain",
      "glitch_purchase_hosting_domain",
      "glitch_generate_hosting_ai_instructions",
      "glitch_list_hosting_services",
      "glitch_estimate_hosting_services",
      "glitch_apply_hosting_services",
      "glitch_list_hosting_databases",
      "glitch_get_hosting_database",
      "glitch_create_hosting_database",
      "glitch_update_hosting_database",
      "glitch_retry_hosting_database",
      "glitch_delete_hosting_database",
      "glitch_change_hosting_plan",
      "glitch_confirm_hosting_checkout",
      "glitch_get_distribution",
      "glitch_list_distribution_platforms",
      "glitch_connect_distribution_store",
      "glitch_update_distribution_store_settings",
      "glitch_test_distribution_store",
      "glitch_list_distribution_store_apps",
      "glitch_list_distribution_artifacts",
      "glitch_prepare_distribution_artifact_from_build",
      "glitch_upload_distribution_artifact",
      "glitch_submit_distribution",
      "glitch_get_distribution_submission",
      "glitch_list_distribution_submissions",
      "glitch_cancel_distribution_submission",
      "glitch_retry_distribution_submission",
      "glitch_refresh_distribution_submission",
      "glitch_report_distribution_result",
      "glitch_get_distribution_reports",
      "glitch_sync_distribution_reports",
      "glitch_list_multiplayer_lobbies",
      "glitch_get_multiplayer_settings",
      "glitch_update_multiplayer_settings",
      "glitch_get_multiplayer_health",
      "glitch_issue_test_ice_servers",
      "glitch_create_multiplayer_lobby",
      "glitch_browse_multiplayer_servers",
      "glitch_list_multiplayer_realms",
      "glitch_get_integration_guide",
      "glitch_list_runtime_tokens",
      "glitch_create_runtime_token",
      "glitch_revoke_runtime_token",
      "glitch_get_playtest_settings",
      "glitch_update_playtest_settings",
      "glitch_list_playtests",
      "glitch_get_playtest",
      "glitch_find_playtesters",
      "glitch_invite_playtester",
      "glitch_review_playtest_request",
      "glitch_update_playtest_questions",
      "glitch_get_playtest_results",
      "glitch_list_playtest_messages",
      "glitch_send_playtest_message",
      "glitch_create_playtest_question",
      "glitch_update_playtest_question",
      "glitch_delete_playtest_question",
      "glitch_list_feedback_forms",
      "glitch_get_feedback_form",
      "glitch_create_feedback_form",
      "glitch_update_feedback_form",
      "glitch_delete_feedback_form",
      "glitch_get_feedback_responses",
      "glitch_delete_feedback_response",
      "glitch_create_install",
      "glitch_validate_install",
      "glitch_list_cloud_saves",
      "glitch_store_cloud_save",
      "glitch_resolve_cloud_save_conflict",
      "glitch_create_leaderboard",
      "glitch_update_leaderboard",
      "glitch_delete_leaderboard",
      "glitch_create_achievement",
      "glitch_update_achievement",
      "glitch_delete_achievement",
      "glitch_list_stat_definitions",
      "glitch_create_stat_definition",
      "glitch_update_stat_definition",
      "glitch_delete_stat_definition",
      "glitch_list_progression_seasons",
      "glitch_create_progression_season",
      "glitch_update_progression_season",
      "glitch_delete_progression_season",
      "glitch_list_player_stats",
      "glitch_create_progression_test_install",
      "glitch_upload_achievement_icon",
      "glitch_submit_progression",
      "glitch_list_leaderboards",
      "glitch_read_leaderboard",
      "glitch_list_achievement_definitions",
      "glitch_list_player_achievements",
      "glitch_list_deployments",
      "glitch_update_deployment_status",
      "glitch_deploy_game_build",
      "glitch_influencer_campaign_operation",
      "glitch_research_campaign_lookalike_games",
      "glitch_assign_campaign_lookalike_games",
      "glitch_get_campaign_budget_caps",
      "glitch_update_campaign_budget_caps",
      "glitch_get_marketing_capabilities",
      "glitch_marketing_operation",
      "glitch_list_business_accounts",
      "glitch_get_business_account_capabilities",
      "glitch_business_account_operation"
    ]);
  });

  it("lists and retrieves complete public game-development prompts", async () => {
    const client = new GlitchClient(config, createFetchMock(() => jsonResponse({ data: {} })).fetch);
    const listed = await callTool("glitch_list_game_development_prompts", client, {
      category: "foundation",
      search: "automation"
    });

    expect(listed.structuredContent?.data).toMatchObject({
      count: 1,
      prompts: [
        expect.objectContaining({
          id: "remote-game-automation",
          resource_uri: "glitch://game-development/prompts/remote-game-automation"
        })
      ]
    });

    const retrieved = await callTool("glitch_get_game_development_prompt", client, {
      prompt_id: "visual-quality-rubric"
    });
    expect(retrieved.content[0]).toMatchObject({
      type: "text",
      text: expect.stringContaining("Before rating my current game, ask me to upload representative artwork and gameplay")
    });
    expect(retrieved.content[0]).toMatchObject({
      text: expect.stringContaining("## Required game documentation")
    });
    expect(retrieved.structuredContent?.data).toMatchObject({
      id: "visual-quality-rubric",
      url: "https://www.glitch.fun/publishers/tools/ai-game-development-prompts?prompt=visual-quality-rubric#prompt-picker"
    });
  });

  it("fetches live genres and generates a multi-genre blueprint with progress", async () => {
    const mock = createFetchMock((request) => {
      if (request.url.endsWith("/util/genres")) {
        return jsonResponse({ data: [{ id: 1, name: "Cozy" }, { id: 2, name: "Puzzle" }] });
      }
      return jsonResponse({
        data: {
          gameName: "Signal Garden",
          descriptor: "A cooperative cozy puzzle game about rebuilding living radio gardens.",
          coreFantasy: "Feel like signal gardeners reconnecting isolated communities.",
          coreVerbs: ["Listen", "Tune", "Plant", "Connect"],
          pillars: [{ title: "Readable signals", description: "Every signal has a clear need." }],
          mechanics: [{ title: "Signal tuning", description: "Tuning changes nearby plants." }],
          coreLoop: [{ title: "Listen", description: "Read the current signal." }],
          sessionLoop: ["Prepare", "Tune", "Restore"],
          coreTest: "Is tuning a changing signal fun?",
          scopeRules: ["Test one garden first."],
          documentationInstruction: "Save or update docs/game-design/mechanics-and-core-loop.md.",
          ai_used: true
        }
      });
    });
    const client = new GlitchClient(config, mock.fetch);

    const genres = await callTool("glitch_list_game_genres", client, {});
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/util/genres");
    expect(genres.structuredContent?.data).toEqual({ genres: [{ id: 1, name: "Cozy" }, { id: 2, name: "Puzzle" }] });

    const progress = vi.fn(async () => {});
    const log = vi.fn(async () => {});
    const context: ToolRuntimeContext = {
      streamingEnabled: true,
      canElicit: false,
      progress,
      log,
      async elicit() {
        return { action: "unsupported" };
      }
    };
    const result = await callTool("glitch_generate_game_design_blueprint", client, {
      game_name: "Signal Garden",
      genres: ["Cozy", "Puzzle"],
      play_mode: "cooperative",
      session_length: "15–30 minute",
      player_fantasy: "two signal gardeners reconnecting isolated communities",
      setting: "floating islands where radio signals grow as plants",
      primary_goal: "restore the shared broadcast before the seasonal storm",
      main_pressure: "signals decay while each island asks for different help",
      signature_twist: "tuning one signal changes every nearby plant",
      progression: "unlock new instruments and signal seeds",
      preferred_activities: "listen, tune, plant, connect"
    }, context);

    expect(mock.requests[1]?.url).toBe("https://mcp.example.test/tools/game-design/blueprint");
    expect(mock.requests[1]?.body).toMatchObject({
      gameName: "Signal Garden",
      genre: "cozy",
      genres: ["Cozy", "Puzzle"],
      playMode: "cooperative",
      sessionLength: "15–30 minute"
    });
    expect(progress).toHaveBeenNthCalledWith(1, 1, 2, "Generating mechanics and core loop…");
    expect(progress).toHaveBeenNthCalledWith(2, 2, 2, "Game-design blueprint ready");
    expect(log).toHaveBeenCalledTimes(2);
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining("## Documentation update") });
  });

  it("generates the documentation-ready local blueprint when the hosted AI route is unavailable", async () => {
    const mock = createFetchMock(() => jsonResponse({ message: "Not found" }, 404));
    const client = new GlitchClient(config, mock.fetch);

    const result = await callTool("glitch_generate_game_design_blueprint", client, {
      genres: ["Action", "Puzzle"],
      play_mode: "single-player",
      session_length: "5–10 minute",
      player_fantasy: "an inventor repairing a living clockwork garden",
      setting: "a city-sized mechanical greenhouse",
      primary_goal: "restart the central seasonal engine",
      main_pressure: "every repaired district destabilizes another one",
      signature_twist: "changing time in one room changes nearby ecosystems"
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent?.summary).toContain("deterministic fallback");
    expect(result.structuredContent?.data).toMatchObject({
      ai_used: false,
      documentationInstruction: expect.stringContaining("docs/game-design/mechanics-and-core-loop.md")
    });
    expect(result.content[0]).toMatchObject({ text: expect.stringContaining("## Moment-to-moment core loop") });
  });

  it("starts a run using the default title and maps prompt to hosted API initial_message", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "run_1", status: "queued" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_start_agent_run", client, { prompt: "Build a launch plan" });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/runs");
    expect(mock.requests[0]?.body).toMatchObject({
      initial_message: "Build a launch plan",
      run_type: "manual",
      trigger_source: "mcp",
      background: true
    });
    expect(result.structuredContent?.data).toEqual({ id: "run_1", status: "queued" });
  });

  it("reports the $10/month Glitch MCP plan and subscribe page from glitch_get_billing_status", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      title_id: "title_default",
      has_access: false,
      agents: [],
      price_label: "$10/month per game",
      mcp_subscription: {
        has_access: false,
        status: "subscription_required",
        plan: { key: "basic_10", name: "Glitch MCP", monthly_usd: 10, price_label: "$10/month per game", monthly_runs: 6 },
        subscribe_url: "https://www.glitch.fun/mcp/titles/title_default"
      }
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_billing_status", client, {});
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/billing");
    expect(text).toContain("Glitch MCP needs a subscription for this game: $10/month per game");
    expect(text).toContain("**Glitch MCP:** not active. Subscribe for $10/month per game");
    expect(text).toContain("https://www.glitch.fun/mcp/titles/title_default");
    expect(result.content).toContainEqual(expect.objectContaining({
      type: "resource_link",
      name: "Subscribe to Glitch MCP ($10/month)",
      uri: expect.stringMatching(/\/mcp\/titles\/title_default$/)
    }));
  });

  it("does not offer a free trial from glitch_get_billing_status now that new trials ended", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      title_id: "title_default",
      has_access: false,
      agents: [],
      mcp_subscription: {
        has_access: false,
        status: "subscription_required",
        plan: { key: "basic_10", name: "Glitch MCP", monthly_usd: 10, price_label: "$10/month per game", trial_offered: false, trial_days: 0, trial_label: null, trial_terms: null },
        trial: { available: false, offered: false, trial_days: 0, is_trialing: false, unavailable_reason: "trial_not_offered", card_required: false }
      }
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_billing_status", client, {});
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(text).toContain("Glitch MCP needs a subscription for this game: $10/month per game, or any paid Glitch plan.");
    expect(text).toContain("Subscribe for $10/month per game");
    expect(text).not.toMatch(/free trial/i);
    expect(text).not.toMatch(/\$0\.\d/);
  });

  it("shows verified progress and recovers a pending invitation", async () => {
    const mock = createFetchMock(() => jsonResponse({data:{has_access:true,mcp_subscription:{trial:{is_trialing:true,rewards:{week:1,runs_left:2,cents_left:150,rules:{analytics:{label:"Review analytics",count:1,required:2,state:"available",days:2,runs:1,cents:0}}}}}}}));
    const client = new GlitchClient(config, mock.fetch);
    await callTool("glitch_get_trial_progress",client,{});
    const verified = await callTool("glitch_verify_trial_activity",client,{});
    expect(mock.requests[1]?.url).toContain("/billing/verify-activity");
    expect(JSON.stringify(verified.content)).toContain("Review analytics · 1/2");
    const waiting = createFetchMock(() => jsonResponse({data:{has_access:true,mcp_subscription:{},verification:{status:"retrying",message:"Your activity is saved; Glitch keeps retrying."}}}));
    const retrying = await callTool("glitch_verify_trial_activity",new GlitchClient(config,waiting.fetch),{});
    expect(JSON.stringify(retrying.content)).toContain("Glitch keeps retrying");
    const pending = createFetchMock(() => jsonResponse({data:{has_access:false,mcp_subscription:{resume_trial_url:"https://www.glitch.fun/mcp-trial?resume=1"}}}));
    const result = await callTool("glitch_get_billing_status",new GlitchClient(config,pending.fetch),{});
    expect(JSON.stringify(result.content)).toContain("Continue activation");
  });

  it("shows the trial end and first charge dates in UTC while the game is on a free trial", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      title_id: "title_default",
      has_access: true,
      agents: [],
      mcp_subscription: {
        has_access: true,
        status: "trialing",
        active_plan_name: "Glitch MCP",
        plan: { key: "basic_10", price_label: "$10/month per game" },
        trial: {
          available: false,
          is_trialing: true,
          trial_ends_at: "2026-12-12T15:00:00Z",
          first_charge_at: "2026-12-12T15:00:00Z",
          first_charge_amount_usd: 10,
          cancel_at_period_end: false
        }
      }
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_billing_status", client, {});
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(text).toContain("Glitch MCP is active for this game on a free trial.");
    expect(text).toContain("**Free trial:** ends 2026-12-12 15:00 UTC. First charge of $10 on 2026-12-12 15:00 UTC unless canceled before then");
  });

  it("cancels the Glitch MCP plan only after confirmation and reports what happens to the trial", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      cancellation: {
        mode: "trial_end",
        message: "Your free trial is canceled. You will not be charged, and MCP access continues until the trial ends.",
        access_ends_at: "2026-12-12T15:00:00Z"
      },
      trial: { is_trialing: true, cancel_at_period_end: true, can_resume: true }
    } }));
    const client = new GlitchClient(config, mock.fetch);

    await expect(callTool("glitch_cancel_mcp_subscription", client, {})).rejects.toThrow(/confirm=true/);
    expect(mock.requests).toHaveLength(0);

    const result = await callTool("glitch_cancel_mcp_subscription", client, { confirm: true });
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/billing/cancel");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ confirm: true });
    expect(text).toContain("Glitch MCP free trial canceled");
    expect(text).toContain("You will not be charged");
  });

  it("keeps a canceled free trial with glitch_resume_mcp_subscription", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      message: "Your trial continues. The first charge happens when the trial ends.",
      trial: { is_trialing: true, cancel_at_period_end: false }
    } }));
    const client = new GlitchClient(config, mock.fetch);

    const result = await callTool("glitch_resume_mcp_subscription", client, {});
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/billing/resume");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(text).toContain("Your trial continues. The first charge happens when the trial ends.");
  });

  it("checks a promo trial code with glitch_redeem_trial_code and returns the page to add a card", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      valid: true,
      trial_days: 30,
      card_required: true,
      redeem_url: "https://app.example.test/mcp-trial/r/substack25"
    } }));
    const client = new GlitchClient(config, mock.fetch);

    const result = await callTool("glitch_redeem_trial_code", client, { code: "SUBSTACK25" });
    const text = result.content.map((item) => ("text" in item ? item.text : "")).join("\n");

    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/promo-trial/redeem");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ code: "SUBSTACK25" });
    expect(text).toContain("30-day trial");
    expect(text).toContain("https://app.example.test/mcp-trial/r/substack25");
  });

  it("resumes an invitation after a 402 without suggesting paid checkout", async () => {
    const url = "https://www.glitch.fun/mcp-trial?resume=1";
    const mock = createFetchMock(() => jsonResponse({
      code: "mcp_subscription_required",
      message: "Finish activating your trial.",
      resume_trial_url: url,
      billing_url: "https://www.glitch.fun/mcp/titles/title_default"
    }, 402));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_start_agent_run", client, { prompt: "Check my game" }));
    expect(result.content).toContainEqual(expect.objectContaining({
      type: "resource_link", uri: url, name: "Resume trial activation"
    }));
    expect(result.content[0]?.text).not.toContain("Subscribe");
  });

  it("returns the $10/month Glitch MCP subscribe link when a tool is payment blocked", async () => {
    const billingUrl = "https://app.example.test/mcp/titles/title_default";
    const dashboardUrl = "https://app.example.test/agents/titles/title_default";
    const mock = createFetchMock(() => jsonResponse({
      data: { id: "run_blocked", status: "blocked", error: "subscription_required" },
      message: "Glitch MCP is $10/month per game, and every paid Glitch plan includes it.",
      code: "mcp_subscription_required",
      billing_url: billingUrl,
      dashboard_url: dashboardUrl
    }, 402));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_start_agent_run", client, { prompt: "Post the approved image to X" }));

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("$10/month per game");
    expect(result.content[0]?.text).toContain(`Subscribe to Glitch MCP ($10/month): ${billingUrl}`);
    expect(result.content).toContainEqual(expect.objectContaining({
      type: "resource_link",
      uri: billingUrl,
      name: "Subscribe to Glitch MCP ($10/month)"
    }));
    expect(result.structuredContent).toMatchObject({
      status: "error",
      code: "subscription_required",
      details: { billingUrl, dashboardUrl },
      links: [
        { name: "Subscribe to Glitch MCP ($10/month)", url: billingUrl },
        { name: "Open Glitch dashboard", url: dashboardUrl }
      ]
    });
  });

  it("runs the guided game setup through the hosted setup operations", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { operation: "setup.plan", result: { phases: [] } } }));
    const client = new GlitchClient(config, mock.fetch);

    const start = await callTool("glitch_start_game_setup", client, {});
    expect(start.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/social/operations/setup.start");

    const plan = await callTool("glitch_get_game_setup_plan", client, { answers: { goals: ["social", "ads"], website: "own" } });
    expect(plan.isError).toBeUndefined();
    expect(mock.requests[1]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/social/operations/setup.plan");
    expect(JSON.parse(String(mock.requests[1]?.init?.body))).toEqual({ arguments: { answers: { goals: ["social", "ads"], website: "own" } }, confirm: false });

    const loops = await callTool("glitch_get_game_setup_plan", client, { loops_only: true });
    expect(loops.isError).toBeUndefined();
    expect(JSON.parse(String(mock.requests[2]?.init?.body))).toEqual({ arguments: { loops_only: true }, confirm: false });
  });

  it("retrieves the authoritative social capability catalog", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { operation_count: 108, platforms: {} } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_social_capabilities", client, {});

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/social/capabilities");
    expect(result.structuredContent?.data).toEqual({ operation_count: 108, platforms: {} });
  });

  it("reads Steam Financial API reports with filters and queues a Steam refresh", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { reports: { summary: { metrics: { net_sales_usd: 48.48 } } } } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_steam_financials", client, { from: "2026-11-01", to: "2026-11-21", report_keys: ["summary", "sales_by_country"] });

    expect(result.isError).toBeUndefined();
    const url = new URL(mock.requests[0]!.url);
    expect(url.pathname).toBe("/mcp/v1/titles/title_default/steam-financials/reports");
    expect(url.searchParams.get("from")).toBe("2026-11-01");
    expect(url.searchParams.get("report_keys")).toBe("summary,sales_by_country");
    expect(result.structuredContent?.data).toEqual({ reports: { summary: { metrics: { net_sales_usd: 48.48 } } } });

    const status = await callTool("glitch_get_steam_financials", client, { view: "status" });
    expect(status.isError).toBeUndefined();
    expect(new URL(mock.requests[1]!.url).pathname).toBe("/mcp/v1/titles/title_default/steam-financials");

    const sync = await callTool("glitch_sync_steam_financials", client, { datasets: ["sales"] });
    expect(sync.isError).toBeUndefined();
    expect(mock.requests[2]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/steam-financials/sync");
    expect(mock.requests[2]?.init?.method).toBe("POST");
  });

  it("stores and removes the title's Steam Financial API key only after confirmation", async () => {
    const key = "1638TESTKEY0000000000000000F0780";
    const mock = createFetchMock(() => jsonResponse({ data: { saved: true, status: { connected: true, key_hint: "••••••••0780" } } }));
    const client = new GlitchClient(config, mock.fetch);

    await expect(callTool("glitch_set_steam_financial_key", client, { api_key: key })).rejects.toThrow(/confirm=true/);
    await expect(callTool("glitch_set_steam_financial_key", client, { api_key: "not a key at all!!", confirm: true })).rejects.toThrow(/letters and digits/);
    await expect(callTool("glitch_remove_steam_financial_key", client, {})).rejects.toThrow(/confirm=true/);
    expect(mock.requests).toHaveLength(0);

    const saved = await callTool("glitch_set_steam_financial_key", client, { api_key: ` ${key} `, confirm: true });
    expect(saved.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/steam-financials/key");
    expect(mock.requests[0]?.init?.method).toBe("PUT");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ api_key: key, confirm: true });
    expect(JSON.stringify(saved.structuredContent)).not.toContain(key);

    const removed = await callTool("glitch_remove_steam_financial_key", client, { purge_data: true, confirm: true });
    expect(removed.isError).toBeUndefined();
    expect(mock.requests[1]?.init?.method).toBe("DELETE");
    expect(JSON.parse(String(mock.requests[1]?.init?.body))).toEqual({ purge_data: true, confirm: true });
  });

  it("researches Steam comparables without starting an Agent run", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      operation: "comparables",
      target: { name: "My Game", app_id: 1 },
      window: { released_from: "2026-10-22", released_to: "2026-11-19" },
      similar_games_found: 1,
      target_rank: { by: "peak_players_30d", position: 2, out_of: 2 },
      comparables: [{ app_id: 2, name: "Rival", store_url: "https://store.steampowered.com/app/2", release_date: "2026-11-02", reviews: 40, positive_rate: 90, price: 9.99, currency: "USD", peak_players_30d: 112, current_players: 30, similarity: { shared_genres: ["strategy"], shared_keywords: ["alien"] } }],
      data_notes: ["Players are sampled."]
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_research_steam_games", client, { operation: "comparables", keywords: ["alien"], window_days: 14 });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/steam/research/comparables");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ keywords: ["alien"], window_days: 14 });
    const text = JSON.stringify(result.content);
    expect(text).toContain("ranks #2 of 2");
    expect(text).toContain("[Rival](https://store.steampowered.com/app/2)");
  });

  it("runs market research and shows sales-only columns only with sales access", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      operation: "list", sales_access: false, meta: { total: 1 },
      games: [{ name: "Rival", steam_url: "https://store.steampowered.com/app/2", release: { date: "2026-12-01" }, traction: { followers: 1200, current_players: 40 }, enrichment: { publisher_country: "Canada" } }],
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_market_research", client, { operation: "list", genre: ["Strategy"], quick_filter: ["upcoming_launches"] });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/market-research/list");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ genre: ["Strategy"], quick_filter: ["upcoming_launches"] });
    const text = JSON.stringify(result.content);
    expect(text).toContain("No sales access");
    expect(text).not.toContain("Lead score");
  });

  it("requires game_id for a market research game", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    await expect(callTool("glitch_market_research", client, { operation: "game" })).rejects.toThrow(/game_id/);
    expect(mock.requests).toHaveLength(0);
  });

  it("reads Steam reviews for analysis", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      operation: "reviews", game: { app_id: 2, name: "Rival" }, summary: { total_reviews: 565, review_score: "Mostly Positive" },
      reviews: [{ recommended: true, hours_at_review: 12.5, text: "Great co-op, the building loop is addictive." }, { recommended: false, hours_at_review: 1.2, text: "Crashes on launch." }],
      next_cursor: "AoJ4abc", data_notes: [],
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_research_steam_games", client, { operation: "reviews", app_id: "2", review_type: "negative", limit: 100 });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/steam/research/reviews");
    expect(JSON.parse(String(mock.requests[0]?.init?.body))).toEqual({ app_id: "2", review_type: "negative", limit: 100 });
    const text = JSON.stringify(result.content);
    expect(text).toContain("2 reviews returned (1 positive, 1 negative) of 565 total");
    expect(text).toContain("next_cursor");
  });

  it("requires report keys for Steam research reports", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    await expect(callTool("glitch_research_steam_games", client, { operation: "reports" })).rejects.toThrow(/report_keys/);
    expect(mock.requests).toHaveLength(0);
  });

  it("retrieves the authoritative analytics capability catalog", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { analytics: { families: {}, reports: {} } } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_analytics_capabilities", client, {});

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/analytics/capabilities");
    expect(result.structuredContent?.data).toEqual({ analytics: { families: {}, reports: {} } });
  });

  it("runs one canonical analytics report with typed filters", async () => {
    const mock = createFetchMock(() =>
      jsonResponse({ data: { summary: { succeeded: 1, failed: 0 }, reports: [{ key: "retention.d7", ok: true }] } })
    );
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_analytics_report", client, {
      report_key: "retention.d7",
      filters: { start_date: "2026-07-01", end_date: "2026-08-01", platform: ["steam", "pc"] }
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/analytics/query");
    expect(mock.requests[0]?.body).toEqual({
      reports: [
        {
          key: "retention.d7",
          filters: { start_date: "2026-07-01", end_date: "2026-08-01", platform: ["steam", "pc"] }
        }
      ],
      fail_fast: false
    });
  });

  it("runs a family analytics bundle with common and per-report filters", async () => {
    const mock = createFetchMock(() =>
      jsonResponse({ data: { family: "sessions", summary: { succeeded: 2, failed: 0 }, reports: [] } })
    );
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_get_session_reports", client, {
      report_keys: ["sessions.average", "behavioral_funnels.report"],
      filters: { start_date: "2026-07-01", end_date: "2026-08-01" },
      report_filters: { "behavioral_funnels.report": { funnel_id: "auto-observed-journey" } }
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.body).toEqual({
      family: "sessions",
      report_keys: ["sessions.average", "behavioral_funnels.report"],
      filters: { start_date: "2026-07-01", end_date: "2026-08-01" },
      report_filters: { "behavioral_funnels.report": { funnel_id: "auto-observed-journey" } },
      fail_fast: false
    });
  });

  it("links web, cross-device, and session bundles to their dashboard report pages", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { family: "web", reports: [] } }));
    const client = new GlitchClient(config, mock.fetch);
    const web = await callTool("glitch_get_web_reports", client, {});
    const crossDevice = await callTool("glitch_get_cross_device_reports", client, {});
    const sessions = await callTool("glitch_get_session_reports", client, {});

    const serialized = (result: Awaited<ReturnType<typeof callTool>>) => JSON.stringify(result);
    expect(serialized(web)).toContain("/reports/title_default/title/web");
    expect(serialized(crossDevice)).toContain("/reports/title_default/title/crossdevice");
    expect(serialized(sessions)).toContain("/reports/title_default/title/sessions");
  });

  it("runs a social operation with arguments and explicit confirmation", async () => {
    const mock = createFetchMock(() =>
      jsonResponse({ data: { operation: "posts.reschedule", result: { id: "post_1", status: "scheduled" } } })
    );
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_social_operation", client, {
      operation: "posts.reschedule",
      arguments: { post_id: "post_1", scheduled_at: "2026-08-03T15:00:00Z" },
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe(
      "https://mcp.example.test/mcp/v1/titles/title_default/social/operations/posts.reschedule"
    );
    expect(mock.requests[0]?.body).toEqual({
      arguments: { post_id: "post_1", scheduled_at: "2026-08-03T15:00:00Z" },
      confirm: true
    });
  });

  it("creates a social media scheduler and points the AI at connecting accounts", async () => {
    const mock = createFetchMock(() =>
      jsonResponse({ data: { operation: "schedulers.create", result: { id: "scheduler-new", name: "Launch Social" } } })
    );
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_social_operation", client, {
      operation: "schedulers.create",
      arguments: { name: "Launch Social", posts_per_week: 3 },
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe(
      "https://mcp.example.test/mcp/v1/titles/title_default/social/operations/schedulers.create"
    );
    expect(mock.requests[0]?.body).toEqual({ arguments: { name: "Launch Social", posts_per_week: 3 }, confirm: true });
    const text = JSON.stringify(result);
    expect(text).toContain("scheduler-new");
    expect(text).toContain("oauth.connect.start");
  });

  it("returns a direct social OAuth consent link without opening the dashboard", async () => {
    const consentUrl = "https://api.glitch.fun/auth/mcp/social/connect?ticket=temporary-opaque-connection-link";
    const mock = createFetchMock(() =>
      jsonResponse({ data: { operation: "oauth.connect.start", result: {
        status: "awaiting_user", attempt_id: "test-attempt", connect_url: consentUrl
      } } })
    );
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_social_operation", client, {
      operation: "oauth.connect.start",
      arguments: { scheduler_id: "scheduler-1", platform: "twitter" },
      confirm: true
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.stringify(result)).toContain("Authorize social account");
    expect(JSON.stringify(result)).toContain(consentUrl);
    expect(mock.requests[0]?.body).toMatchObject({ confirm: true });
  });

  it("can wait for a started run when requested", async () => {
    vi.useFakeTimers();
    const mock = createFetchMock((_request, index) => {
      if (index === 0) {
        return jsonResponse({ data: { id: "run_1", status: "queued" } });
      }
      return jsonResponse({ data: { id: "run_1", status: "completed" } });
    });
    const client = new GlitchClient(config, mock.fetch);

    const promise = callTool("glitch_start_agent_run", client, {
      prompt: "Build a launch plan",
      wait_for_completion: true,
      poll_interval_ms: 1,
      timeout_ms: 1000
    });
    await vi.advanceTimersByTimeAsync(1);
    const result = await promise;

    expect(result.structuredContent?.data).toEqual({
      timed_out: false,
      run: { id: "run_1", status: "completed" }
    });
    vi.useRealTimers();
  });

  it("blocks approval unless confirm=true is supplied", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "action_1" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_approve_action", client, { action_id: "action_1" }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      status: "error",
      code: "confirmation_required"
    });
    expect(mock.requests).toHaveLength(0);
  });

  it("approves an action when confirm=true is supplied", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "action_1", status: "approved" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_approve_action", client, {
      action_id: "action_1",
      confirm: true,
      note: "Looks good."
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/actions/action_1/approve");
    expect(mock.requests[0]?.body).toEqual({ note: "Looks good.", source: "mcp" });
  });

  it("returns dashboard links without calling the hosted API", async () => {
    const mock = createFetchMock(() => {
      throw new Error("No network expected.");
    });
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_open_dashboard", client, {
      kind: "run",
      run_id: "run_1"
    });

    expect(mock.requests).toHaveLength(0);
    expect(result.structuredContent?.data).toEqual({
      title_id: "title_default",
      url: "https://app.example.test/agents/titles/title_default?run=run_1"
    });
  });

  it("deploys a ready game build to the only hosting site and publishes it", async () => {
    const mock = createFetchMock((request) => {
      if (request.url.includes("/deployments?")) {
        return jsonResponse({ data: [{ id: "build_1", status: "ready", deployment_type: "wasm" }] });
      }
      if (request.url.endsWith("/hosting")) {
        return jsonResponse({ data: { sites: [{ id: "site_1", generated_hostname: "neon.pixel.glitch.fun" }] } });
      }
      if (request.url.endsWith("/hosting/sites/site_1/releases") && request.init?.method === "POST") {
        return jsonResponse({ data: { id: "release_1", status: "processing" } }, 202);
      }
      if (request.url.includes("/hosting/sites/site_1/releases?") && request.init?.method === "GET") {
        return jsonResponse({ data: [{ id: "release_1", status: "ready" }] });
      }
      if (request.url.endsWith("/hosting/sites/site_1/releases/release_1/promote")) {
        return jsonResponse({ data: {
          id: "site_1",
          status: "live",
          url: "https://neon.pixel.glitch.fun",
          generated_hostname: "neon.pixel.glitch.fun"
        } });
      }
      if (request.url === "https://neon.pixel.glitch.fun/") {
        return new Response("<!doctype html><title>Neon Pixel</title>", {
          status: 200,
          headers: {
            "content-type": "text/html",
            "x-glitch-hosting-site": "site_1",
            "x-glitch-hosting-release": "release_1"
          }
        });
      }
      return jsonResponse({ message: "Unexpected request" }, 500);
    });
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_deploy_hosting_build", client, {
      game_build_id: "build_1",
      version: "1.0.0",
      entry_point: "dist/index.html",
      confirm: true,
      poll_interval_ms: 1,
      timeout_ms: 1000
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent?.data).toMatchObject({
      site: { id: "site_1", status: "live" },
      release: { id: "release_1", status: "ready" },
      public_verification: {
        url: "https://neon.pixel.glitch.fun/",
        status: 200,
        hosting_site_id: "site_1",
        hosting_release_id: "release_1"
      }
    });
    expect(mock.requests.some((request) => request.url.endsWith("/hosting/sites/site_1/releases/release_1/promote"))).toBe(true);
    expect(mock.requests.some((request) => request.url === "https://neon.pixel.glitch.fun/")).toBe(true);
  });

  it("publishes an existing hosting release only after the public hostname proves the expected site", async () => {
    const mock = createFetchMock((request) => {
      if (request.url.endsWith("/hosting/sites/site_1/releases/release_1/promote")) {
        return jsonResponse({ data: {
          id: "site_1",
          status: "live",
          generated_hostname: "neon.pixel.glitch.fun"
        } });
      }
      if (request.url === "https://neon.pixel.glitch.fun/") {
        return new Response("ok", {
          status: 200,
          headers: {
            "x-glitch-hosting-site": "site_1",
            "x-glitch-hosting-release": "release_1"
          }
        });
      }
      return jsonResponse({ message: "Unexpected request" }, 500);
    });
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_promote_hosting_release", client, {
      site_id: "site_1",
      release_id: "release_1",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(result.structuredContent?.data).toMatchObject({
      id: "site_1",
      status: "live",
      public_verification: {
        hosting_site_id: "site_1",
        hosting_release_id: "release_1"
      }
    });
  });

  it("resumes a processing game build and waits for ready without activating it", async () => {
    let deploymentChecks = 0;
    const mock = createFetchMock((request) => {
      if (request.url.includes("/deployments?")) {
        deploymentChecks += 1;
        return jsonResponse({ data: [{ id: "build_processing", status: deploymentChecks === 1 ? "processing" : "ready", deployment_type: "node" }] });
      }
      if (request.url.endsWith("/hosting")) {
        return jsonResponse({ data: { sites: [{ id: "site_1" }] } });
      }
      if (request.url.endsWith("/hosting/sites/site_1/releases") && request.init?.method === "POST") {
        return jsonResponse({ data: { id: "release_1", status: "processing" } }, 202);
      }
      if (request.url.includes("/hosting/sites/site_1/releases?") && request.init?.method === "GET") {
        return jsonResponse({ data: [{ id: "release_1", status: "ready" }] });
      }
      return jsonResponse({ message: "Unexpected request" }, 500);
    });
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_deploy_hosting_build", client, {
      game_build_id: "build_processing",
      site_id: "site_1",
      version: "1.0.0",
      entry_point: "dist/server.js",
      publish: false,
      confirm: true,
      poll_interval_ms: 1,
      timeout_ms: 1000
    });

    expect(result.isError).toBeUndefined();
    expect(deploymentChecks).toBeGreaterThanOrEqual(2);
    expect(mock.requests.some((request) => request.url.includes("/deployments/build_processing/status"))).toBe(false);
    expect(result.structuredContent?.data).toMatchObject({ build: { id: "build_processing", status: "ready" } });
  });

  it("does not create a hosting release without explicit confirmation", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_deploy_hosting_build", client, {
      game_build_id: "build_1",
      version: "1.0.0",
      entry_point: "dist/index.html"
    }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ status: "error", code: "confirmation_required" });
    expect(mock.requests).toHaveLength(0);
  });

  it("rejects package.json as a guessed hosting entry before any API request", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_deploy_hosting_build", client, {
      game_build_id: "build_1",
      version: "1.0.0",
      entry_point: "package.json",
      confirm: true
    }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ status: "error", code: "validation_error" });
    expect(mock.requests).toHaveLength(0);
  });

  it("estimates a large realtime service stack without confirmation", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { estimated_monthly_floor_cents: 50225 } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_estimate_hosting_services", client, {
      site_id: "site_1",
      preset: "large_realtime_world",
      game_build_id: "build_1"
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/hosting/sites/site_1/services/estimate");
    expect(mock.requests[0]?.body).toMatchObject({ preset: "large_realtime_world", game_build_id: "build_1" });
  });

  it("deploys a service stack only with the exact metered-price confirmation", async () => {
    const mock = createFetchMock(() => jsonResponse({ release: { id: "release_stack", status: "processing" } }, 202));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_apply_hosting_services", client, {
      site_id: "site_1",
      version: "2.0.0",
      preset: "authoritative_world",
      game_build_id: "build_1",
      expected_monthly_floor_cents: 9999,
      billing_confirmation: "DEPLOY HOSTING STACK AT ESTIMATED FLOOR 9999 CENTS PER MONTH PLUS USAGE",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/hosting/sites/site_1/services/apply");
    expect(mock.requests[0]?.body).toMatchObject({
      version: "2.0.0",
      preset: "authoritative_world",
      expected_monthly_floor_cents: 9999,
      confirm: true
    });
  });

  it("rejects a service-stack deployment before any network call when confirmation is wrong", async () => {
    const mock = createFetchMock(() => jsonResponse({}));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_apply_hosting_services", client, {
      site_id: "site_1",
      version: "2.0.0",
      preset: "authoritative_world",
      game_build_id: "build_1",
      expected_monthly_floor_cents: 9999,
      billing_confirmation: "DEPLOY IT",
      confirm: true
    }));

    expect(result.isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });

  it("changes a Hosting plan only with an exact price phrase and explicit confirmation", async () => {
    const mock = createFetchMock(() => jsonResponse({ action: "checkout", checkout_url: "https://checkout.stripe.test/session" }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_change_hosting_plan", client, {
      plan: "growth",
      expected_monthly_price_cents: 8900,
      billing_confirmation: "CHANGE HOSTING PLAN TO GROWTH AT 8900 CENTS PER MONTH",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/hosting/billing/checkout");
    expect(mock.requests[0]?.body).toEqual({
      plan: "growth",
      expected_monthly_price_cents: 8900,
      billing_confirmation: "CHANGE HOSTING PLAN TO GROWTH AT 8900 CENTS PER MONTH",
      accept_proration: false,
      confirm: true
    });
  });

  it("supports a Microsoft Marketplace Hosting plan operation without returning Stripe Checkout", async () => {
    const mock = createFetchMock(() => jsonResponse({
      action: "marketplace_plan_change_requested",
      billing_provider: "microsoft_marketplace",
      pending_plan: "growth"
    }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_change_hosting_plan", client, {
      plan: "growth",
      expected_monthly_price_cents: 10900,
      billing_confirmation: "CHANGE HOSTING PLAN TO GROWTH AT 10900 CENTS PER MONTH",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Microsoft Marketplace is processing");
    expect(mock.requests[0]?.body).toMatchObject({ expected_monthly_price_cents: 10900 });
  });

  it("returns the AWS Marketplace management link for a paid Hosting plan change", async () => {
    const mock = createFetchMock(() => jsonResponse({
      action: "aws_marketplace_plan_change_required",
      billing_provider: "aws_marketplace",
      requested_plan: "scale",
      manage_url: "https://console.aws.amazon.com/marketplace/home#/subscriptions"
    }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_change_hosting_plan", client, {
      plan: "scale",
      expected_monthly_price_cents: 21900,
      billing_confirmation: "CHANGE HOSTING PLAN TO SCALE AT 21900 CENTS PER MONTH",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("Finish the paid plan change in AWS Marketplace");
    expect(result.structuredContent?.links).toContainEqual({
      name: "Manage AWS Marketplace subscription",
      url: "https://console.aws.amazon.com/marketplace/home#/subscriptions"
    });
  });

  it("does not call billing when a Hosting plan confirmation phrase is wrong", async () => {
    const mock = createFetchMock(() => jsonResponse({ action: "checkout" }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_change_hosting_plan", client, {
      plan: "growth",
      expected_monthly_price_cents: 8900,
      billing_confirmation: "CHANGE PLAN",
      confirm: true
    }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ status: "error", code: "validation_error" });
    expect(mock.requests).toHaveLength(0);
  });

  it("rejects secret-shaped Hosting configuration before it reaches Glitch", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "site_1" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_update_hosting_site", client, {
      site_id: "site_1",
      configuration: { DATABASE_URL: "postgresql://player:password@example.test/game" },
      confirm: true
    }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ status: "error", code: "validation_error" });
    expect(mock.requests).toHaveLength(0);
  });

  it("connects a developer-owned domain through the title-scoped Hosting route", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "domain_1", status: "pending_verification" } }, 201));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_connect_hosting_domain", client, {
      site_id: "site_1",
      hostname: "play.example.com",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/hosting/sites/site_1/domains");
    expect(mock.requests[0]?.body).toEqual({ hostname: "play.example.com" });
  });

  it("creates a managed database checkout with exact price confirmation", async () => {
    const mock = createFetchMock(() => jsonResponse({ checkout_url: "https://checkout.stripe.test/database", checkout_session_id: "cs_test_db" }, 202));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_create_hosting_database", client, {
      site_id: "site_1",
      name: "player-data",
      engine: "postgresql",
      plan: "launch",
      azure_region: "eastus",
      expected_monthly_price_cents: 1500,
      billing_confirmation: "CREATE DATABASE PLAYER-DATA ON LAUNCH AT 1500 CENTS PER MONTH",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/hosting/sites/site_1/databases");
    expect(mock.requests[0]?.body).toMatchObject({
      name: "player-data",
      engine: "postgresql",
      plan: "launch",
      azure_region: "eastus",
      auto_grow_enabled: false,
      high_availability_enabled: false,
      expected_monthly_price_cents: 1500,
      confirm: true
    });
  });

  it("sends database deletion as a confirmed DELETE body with the exact name", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "db_1", status: "deleting" } }, 202));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_delete_hosting_database", client, {
      site_id: "site_1",
      database_id: "db_1",
      confirmation: "player-data",
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/hosting/sites/site_1/databases/db_1");
    expect(mock.requests[0]?.init?.method).toBe("DELETE");
    expect(mock.requests[0]?.body).toEqual({ confirmation: "player-data", confirm: true });
  });

  it("requires confirmation before Stripe Checkout can start for a managed domain", async () => {
    const mock = createFetchMock(() => jsonResponse({ checkout_url: "https://checkout.stripe.test/domain" }, 202));
    const client = new GlitchClient(config, mock.fetch);
    const result = await safeTool(() => callTool("glitch_purchase_hosting_domain", client, {
      site_id: "site_1",
      hostname: "neondrift.example",
      auto_renew: true,
      accepted_legal_terms: true,
      agreement_keys: ["agreement_1"],
      contact: {
        first_name: "Dev",
        last_name: "Studio",
        email: "dev@example.com",
        phone: "+1-555-0100",
        address_line_1: "1 Main Street",
        city: "Chicago",
        state: "IL",
        country: "US",
        postal_code: "60601"
      },
      expected_annual_price_cents: 2000,
      billing_confirmation: "PURCHASE DOMAIN neondrift.example AT 2000 CENTS PER YEAR"
    }));

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ status: "error", code: "confirmation_required" });
    expect(mock.requests).toHaveLength(0);
  });

  it("lists multiplayer lobbies for the title with host details", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { count: 1, items: [{ id: "lobby_1", host_epoch: 2 }] } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_list_multiplayer_lobbies", client, { region: "us-central", state: "in_game", limit: 10 });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe(
      "https://mcp.example.test/mcp/v1/titles/title_default/multiplayer/lobbies?state=in_game&region=us-central&limit=10"
    );
    // The HTTP client unwraps the top-level { data } envelope from the API.
    expect(result.structuredContent?.data).toEqual({ count: 1, items: [{ id: "lobby_1", host_epoch: 2 }] });
  });

  it("reads multiplayer settings, health and the ICE check", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { ok: true } }));
    const client = new GlitchClient(config, mock.fetch);

    expect((await callTool("glitch_get_multiplayer_settings", client, {})).isError).toBeUndefined();
    expect((await callTool("glitch_get_multiplayer_health", client, { hours: 48 })).isError).toBeUndefined();
    expect((await callTool("glitch_issue_test_ice_servers", client, {})).isError).toBeUndefined();
    expect(mock.requests.map(request => [request.init?.method ?? "GET", request.url])).toEqual([
      ["GET", "https://mcp.example.test/mcp/v1/titles/title_default/multiplayer/settings"],
      ["GET", "https://mcp.example.test/mcp/v1/titles/title_default/multiplayer/health?hours=48"],
      ["POST", "https://mcp.example.test/mcp/v1/titles/title_default/multiplayer/test-ice-servers"]
    ]);
    for (const name of ["glitch_get_multiplayer_settings", "glitch_get_multiplayer_health", "glitch_issue_test_ice_servers"]) {
      expect(glitchToolDefinitions.find(definition => definition.name === name)?.readOnlyHint).toBe(true);
    }
  });

  it("updates multiplayer settings only with confirm", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { identity_mode: "verified_required" } }));
    const client = new GlitchClient(config, mock.fetch);

    const refused = await safeTool(() => callTool("glitch_update_multiplayer_settings", client, { identity_mode: "verified_required" }));
    expect(refused.isError).toBe(true);
    expect(refused.structuredContent).toMatchObject({ status: "error", code: "confirmation_required" });
    expect(mock.requests).toHaveLength(0);

    const result = await callTool("glitch_update_multiplayer_settings", client, { identity_mode: "verified_required", host_loss_seconds: 15, confirm: true });
    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/multiplayer/settings");
    expect(mock.requests[0]?.init?.method).toBe("PUT");
    expect(mock.requests[0]?.body).toEqual({ identity_mode: "verified_required", host_loss_seconds: 15, confirm: true });
  });

  it("creates a multiplayer lobby with the owner player id", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "lobby_2", owner_player_id: "p1" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_create_multiplayer_lobby", client, { player_id: "p1", max_members: 4 });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/multiplayer/lobbies");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(mock.requests[0]?.body).toMatchObject({ player_id: "p1", max_members: 4 });
  });

  it("submits a progression run with the nested payload the backend expects", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { status: "success", run_id: "run_9" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_submit_progression", client, {
      install_id: "install_1",
      idempotency_key: "run-abc-123",
      confirm: true,
      stats: { kills: 5 },
      scores: { kills_board: 5000 }
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/installs/install_1/submit");
    // The backend expects stats/scores nested under `payload`, plus idempotency_key.
    expect(mock.requests[0]?.body).toMatchObject({
      idempotency_key: "run-abc-123",
      payload: { stats: { kills: 5 }, scores: { kills_board: 5000 } }
    });
  });

  it("rejects a progression run with neither stats nor scores", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    await expect(
      callTool("glitch_submit_progression", client, { install_id: "install_1", idempotency_key: "run-empty" })
    ).rejects.toThrow(/stats.*scores/i);
    expect(mock.requests).toHaveLength(0);
  });

  it("stores a cloud save with slot_index, base64 payload, and an auto-computed sha256 checksum", async () => {
    const { createHash } = await import("node:crypto");
    const mock = createFetchMock(() => jsonResponse({ data: { version: 3 } }));
    const client = new GlitchClient(config, mock.fetch);
    const raw = "save-bytes-here";
    const payloadB64 = Buffer.from(raw).toString("base64");
    const expectedChecksum = createHash("sha256").update(Buffer.from(payloadB64, "base64")).digest("hex");

    const result = await callTool("glitch_store_cloud_save", client, {
      install_id: "install_1",
      slot_index: 0,
      payload: payloadB64,
      base_version: 2
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/installs/install_1/saves");
    expect(mock.requests[0]?.body).toMatchObject({
      slot_index: 0,
      payload: payloadB64,
      checksum: expectedChecksum,
      save_type: "manual",
      base_version: 2
    });
  });

  it("resolves a cloud save conflict at the resolve endpoint", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { resolved: true } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_resolve_cloud_save_conflict", client, {
      install_id: "install_1",
      save_id: "save_1",
      conflict_id: "conflict_1",
      choice: "use_client"
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/installs/install_1/saves/save_1/resolve");
    expect(mock.requests[0]?.body).toMatchObject({ conflict_id: "conflict_1", choice: "use_client" });
  });

  it("updates a deployment status with a PUT", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "build_1", status: "ready" } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_update_deployment_status", client, { build_id: "build_1", status: "ready" });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/titles/title_default/deployments/build_1/status");
    expect(mock.requests[0]?.init?.method).toBe("PUT");
    expect(mock.requests[0]?.body).toMatchObject({ status: "ready" });
  });

  it("explains when an older node build is being put back on its server", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "build_1", status: "processing" } }, 202));
    const client = new GlitchClient(config, mock.fetch);
    const result = await callTool("glitch_update_deployment_status", client, { build_id: "build_1", status: "ready" });

    expect(result.isError).toBeUndefined();
    expect(JSON.stringify(result)).toContain("The current version stays live");
    expect(JSON.stringify(result)).toContain("/games/admin/title_default/deploy");
  });

  it("deploys a build end to end through the multipart flow", async () => {
    const mock = createFetchMock((req) => {
      if (req.url.endsWith("/deployments/multipart/initiate")) {
        return jsonResponse({ data: { upload_id: "upload_1", file_path: "pending_game_uploads/title_default/x.zip" } });
      }
      if (req.url.endsWith("/deployments/multipart/urls")) {
        return jsonResponse({ data: { urls: { "1": "https://s3.example.test/part-1" } } });
      }
      if (req.url === "https://s3.example.test/part-1") {
        return new Response(null, { status: 200, headers: { etag: "\"etag-1\"" } });
      }
      if (req.url.endsWith("/deployments/multipart/complete")) {
        return jsonResponse({ data: { success: true } });
      }
      if (req.url.endsWith("/deployments/confirm")) {
        return jsonResponse({ data: { id: "build_1", status: "processing" } });
      }
      return jsonResponse({ data: {} });
    });

    const client = new GlitchClient(config, mock.fetch);
    const content_base64 = Buffer.from("PK pretend zip payload").toString("base64");
    const result = await callTool("glitch_deploy_game_build", client, {
      content_base64,
      file_name: "build.zip",
      version_string: "1.0.0",
      build_type: "production",
      deployment_type: "wasm",
      entry_point: "index.html"
    });

    expect(result.isError).toBeUndefined();
    const urls = mock.requests.map((r) => r.url);
    // Full order: initiate -> part urls -> S3 part PUT -> complete -> confirm.
    expect(urls.some((u) => u.endsWith("/deployments/multipart/initiate"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/deployments/multipart/urls"))).toBe(true);
    expect(urls).toContain("https://s3.example.test/part-1");
    expect(urls.some((u) => u.endsWith("/deployments/multipart/complete"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/deployments/confirm"))).toBe(true);
    // The completed upload sends the captured ETag back for the single part.
    const complete = mock.requests.find((r) => r.url.endsWith("/deployments/multipart/complete"));
    expect(complete?.body).toMatchObject({ upload_id: "upload_1", parts: [{ PartNumber: 1, ETag: "\"etag-1\"" }] });
    // The confirm step registers the build with the provided metadata.
    const confirm = mock.requests.find((r) => r.url.endsWith("/deployments/confirm"));
    expect(confirm?.body).toMatchObject({ version_string: "1.0.0", build_type: "production", deployment_type: "wasm" });
    expect(result.structuredContent?.data).toMatchObject({ id: "build_1", status: "processing" });
    // Capabilities are declared so the backend may choose Azure.
    const initiate = mock.requests.find((r) => r.url.endsWith("/deployments/multipart/initiate"));
    expect(initiate?.body).toMatchObject({ capabilities: ["upload_headers", "azure_block"] });
  });

  it("deploys a build through an Azure block upload without ETags", async () => {
    const blockUrl = (n: number) => `https://acct.blob.core.windows.net/game-uploads/x.zip?sig=s&comp=block&blockid=${n}`;
    const mock = createFetchMock((req) => {
      if (req.url.endsWith("/deployments/multipart/initiate")) {
        return jsonResponse({ data: { provider: "azure", upload_id: "azblk_01J", file_path: "pending_game_uploads/title_default/x.zip", max_part_size_bytes: 8, max_parts: 50000, requires_etag: false } });
      }
      if (req.url.endsWith("/deployments/multipart/urls")) {
        const numbers = (req.body as { part_numbers: number[] }).part_numbers;
        return jsonResponse({ data: { urls: Object.fromEntries(numbers.map((n) => [String(n), blockUrl(n)])) } });
      }
      if (req.url.startsWith("https://acct.blob.core.windows.net/")) {
        return new Response(null, { status: 201 });
      }
      if (req.url.endsWith("/deployments/multipart/complete")) {
        return jsonResponse({ data: { success: true } });
      }
      if (req.url.endsWith("/deployments/confirm")) {
        return jsonResponse({ data: { id: "build_2", status: "processing" } });
      }
      return jsonResponse({ data: {} });
    });

    const client = new GlitchClient(config, mock.fetch);
    // 20 bytes with an 8-byte block limit -> 3 blocks.
    const content_base64 = Buffer.from("PK pretend zip bytes").toString("base64");
    const result = await callTool("glitch_deploy_game_build", client, {
      content_base64,
      file_name: "build.zip",
      version_string: "1.0.1",
      build_type: "production",
      deployment_type: "wasm",
      entry_point: "index.html"
    });

    expect(result.isError).toBeUndefined();
    const puts = mock.requests.filter((r) => r.url.startsWith("https://acct.blob.core.windows.net/"));
    expect(puts.map((r) => r.url)).toEqual([blockUrl(1), blockUrl(2), blockUrl(3)]);
    expect(puts.every((r) => r.init?.method === "PUT")).toBe(true);
    const complete = mock.requests.find((r) => r.url.endsWith("/deployments/multipart/complete"));
    expect(complete?.body).toEqual({ upload_id: "azblk_01J", file_path: "pending_game_uploads/title_default/x.zip", parts: [{ PartNumber: 1 }, { PartNumber: 2 }, { PartNumber: 3 }] });
  });

  it("plans deployment parts within each provider's limits", () => {
    const MB = 1024 * 1024;
    expect(planDeploymentParts(25 * MB, 10 * MB, { upload_id: "u" })).toEqual({ azure: false, partSize: 10 * MB, totalParts: 3 });
    expect(planDeploymentParts(25 * MB, 10 * MB, { provider: "azure", max_part_size_bytes: 4 * MB })).toEqual({ azure: true, partSize: 4 * MB, totalParts: 7 });
    expect(planDeploymentParts(200_000 * MB, 1 * MB, { upload_id: "azblk_1" }).totalParts).toBeLessThanOrEqual(50_000);
    expect(() => planDeploymentParts(100, 1, { provider: "azure", max_part_size_bytes: 1, max_parts: 10 })).toThrow();
  });
});

async function callTool(name: string, client: GlitchClient, input: Record<string, unknown>, ctx?: ToolRuntimeContext) {
  const definition = glitchToolDefinitions.find((tool) => tool.name === name);
  if (!definition) {
    throw new Error(`Missing tool ${name}`);
  }

  return definition.handler(client, input, ctx);
}
