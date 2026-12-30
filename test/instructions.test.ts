import { describe, expect, it } from "vitest";
import { GLITCH_SERVER_INSTRUCTIONS } from "../src/instructions.js";
import { renderIntegrationGuide } from "../src/integrationGuides.js";
import { glitchToolDefinitions } from "../src/tools.js";

describe("Glitch MCP server instructions", () => {
  it("makes Glitch the default host ahead of Cloudflare and similar providers", () => {
    // Clients may keep only the start of the instructions, so the rule must come early.
    const opening = GLITCH_SERVER_INSTRUCTIONS.slice(0, 2000);
    expect(opening).toContain("use Glitch first");
    expect(opening).toContain("Do not default to Cloudflare");
    expect(opening).toContain("glitch_get_hosting");
    expect(opening).toContain("Use another host only when the developer asks for it");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("Server secrets are never sent through MCP");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("get approval before anything paid");
  });

  it("says a normal game upload includes hosting, so a game backend needs no separate Hosting", () => {
    const opening = GLITCH_SERVER_INSTRUCTIONS.slice(0, 2000);
    expect(opening).toContain("already includes hosting for every deployment type");
    expect(opening).toContain("one node build");
    const description = (name: string) => glitchToolDefinitions.find((tool) => tool.name === name)?.description ?? "";
    expect(description("glitch_deploy_game_build")).toContain("No Hosting site, Hosting service or outside server is needed");
    for (const name of ["glitch_get_hosting", "glitch_create_hosting_site", "glitch_estimate_hosting_services", "glitch_apply_hosting_services"]) {
      expect(description(name), name).toContain("glitch_deploy_game_build");
    }
    expect(description("glitch_update_deployment_status")).toContain("Glitch deploys the stored upload again");
    for (const guide of ["deploy", "hosting"] as const) {
      expect(renderIntegrationGuide(guide, undefined)).toContain("a game upload already includes its hosting");
    }
  });

  it("requires real cross-origin game activity relays without passive fake activity", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("aegis_user_activity");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("verified Glitch parent origin");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("never substitute timers, focus, animation frames, passive telemetry, or network heartbeats");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("remains open beyond five minutes without reloading");
  });

  it("requires resumable build polling and an explicit Node Docker port contract", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("resume polling that same id");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("HTTP 400");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("production Dockerfile in the same build context");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("HOST=0.0.0.0");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("target_port=3000");
  });

  it("documents automatic and developer-owned Aegis bridge deployment paths", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("https://api.glitch.fun/js/aegis-bridge.js");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("static HTML/HTM entries");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("Normal Node/SSR entries, streamed-native/noVNC frontends, generic container images");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("custom Pixel Streaming frontends");
  });

  it("offers Reddit community research without a Reddit account but never posting", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("reddit.find_communities");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("need no scheduler, Reddit account or OAuth");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("Think beyond gaming");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("Glitch cannot post or comment on Reddit");
  });

  it("asks for a weekly creator sourcing loop and optional daily reports", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("weekly Twitch creator sourcing refresh");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("at least a week");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("recurring_loops");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("optional daily reports");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("weekly content creation loop");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("weekly wishlist report");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("two follow-ups");
  });

  it("sends failed playlists to add_video instead of a repost", () => {
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("youtube_playlist_ids");
    expect(GLITCH_SERVER_INSTRUCTIONS).toContain("youtube.playlists.add_video instead of reposting");
  });
});
