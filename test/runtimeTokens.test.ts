import { describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, expectAuthorization, jsonResponse } from "./helpers.js";

const config = { apiBaseUrl: "https://api.example.test/api", dashboardBaseUrl: "https://app.example.test", timeoutMs: 1000, clientName: "test", defaultTitleId: "title-1", token: "test-mcp-token" };
const tokenId = "4c9dfe7a-3bcb-48b0-9865-c2c1aadad7e2";
const tool = (name: string) => {
  const result = glitchToolDefinitions.find(definition => definition.name === name);
  if (!result) throw new Error(`Missing tool ${name}`);
  return result;
};

describe("runtime title token tools", () => {
  it("lists runtime tokens read-only with optional filters", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { items: [] } }));
    const list = tool("glitch_list_runtime_tokens");
    await list.handler(new GlitchClient(config, mock.fetch), { purpose: "deploy" });

    expect(list.readOnlyHint).toBe(true);
    expect(mock.requests[0]?.init?.method).toBe("GET");
    expect(mock.requests[0]?.url).toBe("https://api.example.test/api/mcp/v1/titles/title-1/runtime-tokens?purpose=deploy");
    expectAuthorization(mock.requests[0]?.init, "test-mcp-token");
  });

  it("requires confirm before creating and sends only reviewed fields", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { full_token: "gl_deploy_x", token: { id: tokenId } } }, 201));
    const client = new GlitchClient(config, mock.fetch);
    const create = tool("glitch_create_runtime_token");

    await expect(create.handler(client, { purpose: "deploy" })).rejects.toThrow(/confirm/i);
    expect(mock.requests).toHaveLength(0);

    const result = await create.handler(client, { purpose: "deploy", name: "CI", abilities: ["deployments:create"], expires_at: "2027-01-01T00:00:00Z", confirm: true });
    expect(result.isError).toBeUndefined();
    expect(create.readOnlyHint).toBe(false);
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(mock.requests[0]?.url).toBe("https://api.example.test/api/mcp/v1/titles/title-1/runtime-tokens");
    expect(mock.requests[0]?.body).toEqual({ purpose: "deploy", name: "CI", abilities: ["deployments:create"], expires_at: "2027-01-01T00:00:00Z", confirm: true });
  });

  it.each([
    [{ purpose: "mcp", confirm: true }],
    [{ purpose: "deploy", abilities: ["mcp:*"], confirm: true }],
    [{ purpose: "install", expires_at: "tomorrow", confirm: true }]
  ])("rejects invalid create input %j before network access", async (input) => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await expect(tool("glitch_create_runtime_token").handler(new GlitchClient(config, mock.fetch), input as Record<string, unknown>)).rejects.toThrow();
    expect(mock.requests).toHaveLength(0);
  });

  it("revokes with confirm and a uuid token id", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: tokenId, revoked: true } }));
    const client = new GlitchClient(config, mock.fetch);
    const revoke = tool("glitch_revoke_runtime_token");

    await expect(revoke.handler(client, { token_id: tokenId })).rejects.toThrow(/confirm/i);
    await expect(revoke.handler(client, { token_id: "../escape", confirm: true })).rejects.toThrow();
    expect(mock.requests).toHaveLength(0);

    await revoke.handler(client, { token_id: tokenId, confirm: true });
    expect(revoke.destructiveHint).toBe(true);
    expect(mock.requests[0]?.init?.method).toBe("DELETE");
    expect(mock.requests[0]?.url).toBe(`https://api.example.test/api/mcp/v1/titles/title-1/runtime-tokens/${tokenId}`);
    expect(mock.requests[0]?.body).toEqual({ confirm: true });
  });
});
