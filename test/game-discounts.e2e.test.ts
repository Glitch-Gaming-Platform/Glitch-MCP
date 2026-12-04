import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { createGlitchMcpServer } from "../src/server.js";
import { createFetchMock, expectAuthorization, jsonResponse } from "./helpers.js";

const config = {
  apiBaseUrl: "https://mcp.example.test",
  dashboardBaseUrl: "https://app.example.test",
  timeoutMs: 1000,
  clientName: "discount-test-client",
  defaultTitleId: "title-1",
  token: "config-token",
};
const discountId = "8a1c2f0e-4b7d-4c1a-9a55-0d6f3e2b1c90";

describe("game discounts through the MCP protocol", () => {
  let client: Client;
  let server: ReturnType<typeof createGlitchMcpServer>;

  afterEach(async () => {
    await client?.close();
    await server?.close();
  });

  async function connect(fetch: ReturnType<typeof createFetchMock>["fetch"]) {
    const glitch = new GlitchClient(config, fetch, undefined, { authToken: "caller-token" });
    server = createGlitchMcpServer({ config, client: glitch });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    client = new Client({ name: "discount-test", version: "0.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  }

  it("marks writes as confirmed, non-read-only tools that warn about the email and cooldown", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await connect(mock.fetch);
    const tools = await client.listTools();
    const read = tools.tools.find((tool) => tool.name === "glitch_get_game_discounts");
    const schedule = tools.tools.find((tool) => tool.name === "glitch_schedule_game_discount");
    const end = tools.tools.find((tool) => tool.name === "glitch_end_game_discount");
    expect(read?.annotations?.readOnlyHint).toBe(true);
    expect(schedule?.annotations?.readOnlyHint).toBe(false);
    expect(end?.annotations?.readOnlyHint).toBe(false);
    expect(schedule?.inputSchema.required).toEqual(expect.arrayContaining(["confirm", "days"]));
    expect(end?.inputSchema.required).toEqual(expect.arrayContaining(["confirm", "discount_id"]));
    expect(schedule?.description).toContain("EMAILS EVERYONE WHO PLAYS GAMES ON GLITCH ONCE");
    expect(schedule?.description).toContain("2 MONTHS");
    expect(mock.requests).toHaveLength(0);
  });

  it("reads, schedules and ends a discount against the backend routes", async () => {
    const mock = createFetchMock((request) => jsonResponse({
      data: request.url.endsWith("/end") ? { id: discountId, state: "ended" } : request.init?.method === "POST" ? { id: discountId, state: "active" } : { active: null },
    }));
    await connect(mock.fetch);

    expect((await client.callTool({ name: "glitch_get_game_discounts", arguments: {} })).isError).toBeUndefined();
    const scheduled = await client.callTool({
      name: "glitch_schedule_game_discount",
      arguments: { confirm: true, premium_percent_off: 30, microtransactions_percent_off: 25, start: "now", days: 7 },
    });
    expect(scheduled.isError).toBeUndefined();
    const ended = await client.callTool({ name: "glitch_end_game_discount", arguments: { confirm: true, discount_id: discountId } });
    expect(ended.isError).toBeUndefined();

    expect(mock.requests.map((r) => [r.init?.method ?? "GET", r.url])).toEqual([
      ["GET", "https://mcp.example.test/mcp/v1/titles/title-1/discounts"],
      ["POST", "https://mcp.example.test/mcp/v1/titles/title-1/discounts"],
      ["POST", `https://mcp.example.test/mcp/v1/titles/title-1/discounts/${discountId}/end`],
    ]);
    expect(mock.requests[1]?.body).toEqual({ confirm: true, premium_percent_off: 30, microtransactions_percent_off: 25, start: "now", days: 7 });
    expect(mock.requests[2]?.body).toEqual({ confirm: true });
    for (const request of mock.requests) {
      expectAuthorization(request.init, "caller-token");
    }
  });

  it("rejects discounts of 20% or less, over 14 days, or without confirmation before calling the API", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await connect(mock.fetch);
    for (const args of [
      { confirm: true, premium_percent_off: 20, days: 7 },
      { confirm: true, premium_percent_off: 91, days: 7 },
      { confirm: true, premium_percent_off: 30, days: 15 },
      { premium_percent_off: 30, days: 7 },
    ]) {
      expect((await client.callTool({ name: "glitch_schedule_game_discount", arguments: args })).isError).toBe(true);
    }
    expect((await client.callTool({ name: "glitch_end_game_discount", arguments: { discount_id: discountId } })).isError).toBe(true);
    expect(mock.requests).toHaveLength(0);
  });
});
