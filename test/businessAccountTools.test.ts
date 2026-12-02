import { describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { safeTool } from "../src/result.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, jsonResponse } from "./helpers.js";

const communityId = "0b5f0c1e-8a43-4c1a-9a51-6f2d3c4b5a69";
const config = {
  apiBaseUrl: "https://mcp.example.test",
  dashboardBaseUrl: "https://app.example.test",
  timeoutMs: 1000,
  clientName: "business-account-test"
};

function tool(name: string) {
  const definition = glitchToolDefinitions.find((candidate) => candidate.name === name);
  expect(definition).toBeDefined();
  return definition!;
}

async function call(name: string, client: GlitchClient, input: Record<string, unknown>) {
  return safeTool(() => tool(name).handler(client, input));
}

describe("Business account tools", () => {
  it("marks list and capabilities read-only and the operation tool destructive", () => {
    expect(tool("glitch_list_business_accounts")).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(tool("glitch_get_business_account_capabilities")).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(tool("glitch_business_account_operation")).toMatchObject({ readOnlyHint: false, destructiveHint: true });
    expect(tool("glitch_business_account_operation").description).toContain("glitch_list_business_accounts");
    expect(tool("glitch_business_account_operation").description).toContain("explicit approval");
  });

  it("lists business accounts with their manage links", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      items: [{ id: communityId, name: "Pixel Forge", subdomain: "pixelforge", manage_url: `https://www.glitch.fun/communities/${communityId}/manage`, my_role: "owner" }],
      credential_scope: "user"
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_list_business_accounts", client, {});

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe("https://mcp.example.test/mcp/v1/business-accounts");
    const text = JSON.stringify(result);
    expect(text).toContain("Pixel Forge");
    expect(text).toContain(`https://www.glitch.fun/communities/${communityId}/manage`);
  });

  it("returns capabilities with a dashboard link when manage_url is missing", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {
      account: { id: communityId, name: "Pixel Forge" },
      my_permissions: { role: "admin", can_manage: true, can_manage_billing: false },
      operations: [
        { operation: "members.list", requires_confirm: false, available: true },
        { operation: "billing.plans", requires_confirm: false, available: false }
      ],
      mcp_access: true
    } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_get_business_account_capabilities", client, { community_id: communityId });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe(`https://mcp.example.test/mcp/v1/business-accounts/${communityId}/capabilities`);
    const text = JSON.stringify(result);
    expect(text).toContain(`https://app.example.test/communities/${communityId}/manage`);
    expect(text).toContain("members.list");
  });

  it("rejects a community_id that is not a UUID without calling the API", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_business_account_operation", client, { community_id: "community_1", operation: "account.get" });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ code: "validation_error" });
    expect(mock.requests).toHaveLength(0);
  });

  it("requires confirm=true locally for confirm-gated operations", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_business_account_operation", client, {
      community_id: communityId,
      operation: "members.remove",
      arguments: { user_id: "user_1" }
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ code: "confirmation_required" });
    expect(mock.requests).toHaveLength(0);
  });

  it("runs a confirmed operation and forwards arguments and confirm", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { operation: "invites.send", result: { invite_id: "invite_1", status: "pending" } } }));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_business_account_operation", client, {
      community_id: communityId,
      operation: "invites.send",
      arguments: { email: "dev@example.test", role: "member", game_ids: ["game_1"] },
      confirm: true
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests[0]?.url).toBe(`https://mcp.example.test/mcp/v1/business-accounts/${communityId}/operations/invites.send`);
    expect(mock.requests[0]?.body).toEqual({
      arguments: { email: "dev@example.test", role: "member", game_ids: ["game_1"] },
      confirm: true
    });
    expect(JSON.stringify(result)).toContain("invite_1");
  });

  it("surfaces archive blockers from the backend error", async () => {
    const mock = createFetchMock(() => jsonResponse({
      message: "This game still has paid plans or live hosting.",
      code: "archive_blocked",
      blockers: [{ type: "live_hosting", site_id: "site_1", name: "Demo site", fix: "Take the hosted site offline first." }]
    }, 409));
    const client = new GlitchClient(config, mock.fetch);
    const result = await call("glitch_business_account_operation", client, {
      community_id: communityId,
      operation: "games.archive",
      arguments: { game_id: "game_1" },
      confirm: true
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      code: "conflict",
      details: { upstreamCode: "archive_blocked", upstreamContext: { blockers: [expect.objectContaining({ type: "live_hosting" })] } }
    });
    expect(JSON.stringify(result.content)).toContain("Take the hosted site offline first.");
  });

  it("maps the backend's confirmation_required conflict to the confirmation code", async () => {
    const mock = createFetchMock(() => jsonResponse({ message: "templates.delete needs confirm=true.", code: "confirmation_required" }, 409));
    const client = new GlitchClient(config, mock.fetch);
    // A future confirm-gated operation the local list does not know about yet.
    const result = await call("glitch_business_account_operation", client, {
      community_id: communityId,
      operation: "templates.purge",
      arguments: {}
    });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ code: "confirmation_required", details: { upstreamCode: "confirmation_required" } });
  });
});
