import { describe, expect, it, vi } from "vitest";
import { GlitchClient, isRunSettled, runIsSettled } from "../src/glitchClient.js";
import { createFetchMock, expectAuthorization, jsonResponse } from "./helpers.js";

const config = {
  apiBaseUrl: "https://mcp.example.test",
  dashboardBaseUrl: "https://app.example.test",
  timeoutMs: 1000,
  clientName: "test-client"
};

describe("GlitchClient", () => {
  it("requires a title when no selected/default title exists", () => {
    const client = new GlitchClient(config);

    expect(() => client.resolveTitleId()).toThrow("A game title is required");
  });

  it("uses configured default title id", () => {
    const client = new GlitchClient({ ...config, defaultTitleId: "title_default" });

    expect(client.resolveTitleId()).toBe("title_default");
  });

  it("verifies and stores selected title context", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "title_1", name: "Example Game" } }));
    const client = new GlitchClient(config, mock.fetch);

    const result = await client.selectTitle("title_1");

    expect(client.resolveTitleId()).toBe("title_1");
    expect(result).toEqual({
      selected_title_id: "title_1",
      context: { id: "title_1", name: "Example Game" }
    });
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_1/context");
  });

  it("encodes social operation names and forwards the operation envelope", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { operation: "comments.reply", result: { sent: true } } }));
    const client = new GlitchClient({ ...config, defaultTitleId: "title_default" }, mock.fetch);

    const result = await client.socialOperation(
      "title_default",
      "comments.reply",
      { comment_id: "comment_1", content: "Thanks!" },
      true
    );

    expect(result).toEqual({ operation: "comments.reply", result: { sent: true } });
    expect(mock.requests[0]?.url).toBe(
      "https://mcp.example.test/mcp/v1/titles/title_default/social/operations/comments.reply"
    );
    expect(mock.requests[0]?.body).toEqual({
      arguments: { comment_id: "comment_1", content: "Thanks!" },
      confirm: true
    });
  });

  it("lists business accounts and forwards business account operations", async () => {
    const communityId = "0b5f0c1e-8a43-4c1a-9a51-6f2d3c4b5a69";
    const mock = createFetchMock((_request, index) => {
      if (index === 0) {
        return jsonResponse({ data: { items: [{ id: communityId, name: "Studio" }], credential_scope: "user" } });
      }
      if (index === 1) {
        return jsonResponse({ data: { operations: [{ operation: "members.list" }], mcp_access: true } });
      }
      return jsonResponse({ data: { operation: "members.update_role", result: { user_id: "user_1", role: "admin" } } });
    });
    const client = new GlitchClient(config, mock.fetch);

    expect(await client.listBusinessAccounts()).toEqual({ items: [{ id: communityId, name: "Studio" }], credential_scope: "user" });
    expect(await client.businessAccountCapabilities(communityId)).toMatchObject({ mcp_access: true });
    const result = await client.businessAccountOperation(communityId, "members.update_role", { user_id: "user_1", role: "admin" }, true);

    expect(result).toEqual({ operation: "members.update_role", result: { user_id: "user_1", role: "admin" } });
    expect(mock.requests.map((request) => request.url)).toEqual([
      "https://mcp.example.test/mcp/v1/business-accounts",
      `https://mcp.example.test/mcp/v1/business-accounts/${communityId}/capabilities`,
      `https://mcp.example.test/mcp/v1/business-accounts/${communityId}/operations/members.update_role`
    ]);
    expect(mock.requests[2]?.init?.method).toBe("POST");
    expect(mock.requests[2]?.body).toEqual({ arguments: { user_id: "user_1", role: "admin" }, confirm: true });
    expect(client.businessAccountDashboardUrl(communityId)).toBe(`https://app.example.test/communities/${communityId}/manage`);
  });

  it("rejects a business account id that is not a UUID before calling the API", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);

    await expect(client.businessAccountCapabilities("../titles")).rejects.toMatchObject({ code: "validation_error" });
    await expect(client.businessAccountOperation("not-a-uuid", "account.get", {})).rejects.toMatchObject({ code: "validation_error" });
    expect(mock.requests).toHaveLength(0);
  });

  it("queries title analytics through the hosted MCP facade", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { summary: { succeeded: 1 }, reports: [] } }));
    const client = new GlitchClient({ ...config, defaultTitleId: "title_default" }, mock.fetch);

    const result = await client.analyticsQuery("title_default", {
      reports: [{ key: "web.overview", filters: { start_date: "2026-07-01", end_date: "2026-08-01" } }]
    });

    expect(result).toEqual({ summary: { succeeded: 1 }, reports: [] });
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/titles/title_default/analytics/query");
    expect(mock.requests[0]?.init?.method).toBe("POST");
  });

  it("uses the public genre and long-running game-design routes", async () => {
    const mock = createFetchMock((request) => {
      if (request.url.endsWith("/util/genres")) {
        return jsonResponse({ data: [{ id: 1, name: "Action" }, { id: 2, name: "Puzzle" }] });
      }
      return jsonResponse({ data: { gameName: "Clockwork Garden", ai_used: true } });
    });
    const client = new GlitchClient(config, mock.fetch);

    await expect(client.listGameGenres()).resolves.toEqual([
      { id: 1, name: "Action" },
      { id: 2, name: "Puzzle" }
    ]);

    await expect(client.generateGameDesignBlueprint({
      genre: "action",
      genres: ["Action", "Puzzle"],
      playMode: "single-player",
      sessionLength: "15–30 minute",
      playerFantasy: "an inventor repairing a living clockwork garden",
      setting: "a city-sized mechanical greenhouse",
      primaryGoal: "restart the central seasonal engine",
      mainPressure: "every repaired district destabilizes another one",
      signatureTwist: "changing time in one room changes nearby ecosystems"
    })).resolves.toEqual({ gameName: "Clockwork Garden", ai_used: true });

    expect(mock.requests.map((request) => request.url)).toEqual([
      "https://mcp.example.test/util/genres",
      "https://mcp.example.test/tools/game-design/blueprint"
    ]);
    expect(mock.requests[1]?.init?.method).toBe("POST");
    expect(mock.requests[1]?.body).toMatchObject({
      genres: ["Action", "Puzzle"],
      signatureTwist: "changing time in one room changes nearby ecosystems"
    });
  });

  it("polls runs until a settled status is returned", async () => {
    vi.useFakeTimers();
    const mock = createFetchMock((_request, index) =>
      jsonResponse({
        data: index === 0 ? { id: "run_1", status: "running" } : { id: "run_1", status: "completed" }
      })
    );
    const client = new GlitchClient(config, mock.fetch);

    const promise = client.waitForRun("title_1", "run_1", 5000, 100);
    await vi.advanceTimersByTimeAsync(100);
    const result = await promise;

    expect(result).toEqual({
      timed_out: false,
      run: { id: "run_1", status: "completed" }
    });
    expect(mock.requests).toHaveLength(2);
    vi.useRealTimers();
  });

  it("returns a timeout envelope with the last run", async () => {
    vi.useFakeTimers();
    const mock = createFetchMock(() => jsonResponse({ data: { id: "run_1", status: "running" } }));
    const client = new GlitchClient(config, mock.fetch);

    const promise = client.waitForRun("title_1", "run_1", 50, 25);
    await vi.advanceTimersByTimeAsync(100);
    const result = await promise;

    expect(result.timed_out).toBe(true);
    expect(result.run).toEqual({ id: "run_1", status: "running" });
    vi.useRealTimers();
  });

  it("recognizes terminal and paused-for-user statuses aligned with the backend", () => {
    expect(isRunSettled("completed")).toBe(true);
    expect(isRunSettled("needs_guidance")).toBe(true);
    expect(isRunSettled("needs_approval")).toBe(true);
    // Previously missed states that left wait loops spinning until timeout.
    expect(isRunSettled("stopped")).toBe(true);
    expect(isRunSettled("waiting")).toBe(true);
    expect(isRunSettled("paused")).toBe(true);
    expect(isRunSettled("CANCELED")).toBe(true);
    expect(isRunSettled("running")).toBe(false);
    expect(isRunSettled("queued")).toBe(false);
  });

  it("prefers the backend is_settled flag over the status string", () => {
    // Authoritative flag wins even for an unknown status string.
    expect(runIsSettled({ status: "some_new_status", is_settled: true })).toBe(true);
    expect(runIsSettled({ status: "completed", is_settled: false })).toBe(false);
    // is_terminal/is_paused are honored when is_settled is absent.
    expect(runIsSettled({ status: "running", is_paused: true })).toBe(true);
    // Falls back to the status list for older backends with no flags.
    expect(runIsSettled({ status: "needs_approval" })).toBe(true);
    expect(runIsSettled({ status: "running" })).toBe(false);
  });

  it("stops waiting when only the is_settled flag (not the status) marks completion", async () => {
    vi.useFakeTimers();
    const mock = createFetchMock((_request, index) =>
      jsonResponse({
        data:
          index === 0
            ? { id: "run_1", status: "running", is_settled: false }
            : { id: "run_1", status: "frobnicating", is_settled: true }
      })
    );
    const client = new GlitchClient(config, mock.fetch);

    const promise = client.waitForRun("title_1", "run_1", 5000, 100);
    await vi.advanceTimersByTimeAsync(100);
    const result = await promise;

    expect(result.timed_out).toBe(false);
    expect(mock.requests).toHaveLength(2);
    vi.useRealTimers();
  });

  it("reports actionable deployment diagnostics when a build fails", async () => {
    const mock = createFetchMock(() => jsonResponse({
      data: [{
        id: "build_failed",
        status: "failed",
        error_code: "runtime_not_ready",
        failure_stage: "public_smoke_test",
        retryable: false,
        error_message: "The public entry returned metrics instead of game HTML.",
        remediation: "Return game HTML from the configured public entry path."
      }]
    }));
    const client = new GlitchClient(config, mock.fetch);

    await expect(client.waitForDeploymentReady("title_1", "build_failed", 1000, 10)).rejects.toMatchObject({
      code: "upstream_error",
      message: expect.stringContaining("Next step: Return game HTML from the configured public entry path."),
      details: {
        buildId: "build_failed",
        deploymentErrorCode: "runtime_not_ready",
        failureStage: "public_smoke_test",
        retryable: false
      }
    });
  });

  it("forwards a per-request auth token to the hosted service, overriding config.token", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "title_1" } }));
    const client = new GlitchClient(
      { ...config, token: "config-token" },
      mock.fetch,
      undefined,
      { authToken: "per-request-token" }
    );

    await client.titleContext("title_1");

    expectAuthorization(mock.requests[0]?.init, "per-request-token");
  });

  it("falls back to the configured token when no per-request token is given", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "title_1" } }));
    const client = new GlitchClient({ ...config, token: "config-token" }, mock.fetch);

    await client.titleContext("title_1");

    expectAuthorization(mock.requests[0]?.init, "config-token");
  });
});
