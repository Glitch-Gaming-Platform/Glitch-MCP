import { describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, expectAuthorization, jsonResponse } from "./helpers.js";

const config = { apiBaseUrl: "https://api.example.test/api", dashboardBaseUrl: "https://app.example.test", timeoutMs: 1000, clientName: "test", defaultTitleId: "title-1", token: "test-mcp-token" };
const buildId = "4c9dfe7a-3bcb-48b0-9865-c2c1aadad7e2";
const tool = (name: string) => {
  const result = glitchToolDefinitions.find(definition => definition.name === name);
  if (!result) throw new Error(`Missing tool ${name}`);
  return result;
};

describe("glitch_create_install", () => {
  it("sends the backend's install fields, including the required user_install_id", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "install-1" } }, 201));
    const result = await tool("glitch_create_install").handler(new GlitchClient(config, mock.fetch), {
      user_install_id: "device-abc",
      platform: "web",
      device_type: "desktop",
      operating_system: "macOS",
      game_version: "1.2.0",
      game_build_id: buildId,
      build_type: "playtest",
      device_id: "dev-1",
      session_id: "session-1",
      heartbeat_id: "hb-1",
      referral_source: "influencer",
      fingerprint_components: { os: { name: "macOS" } }
    });

    expect(result.isError).toBeUndefined();
    expect(mock.requests).toHaveLength(1);
    expect(mock.requests[0]?.url).toBe("https://api.example.test/api/titles/title-1/installs");
    expect(mock.requests[0]?.init?.method).toBe("POST");
    expect(mock.requests[0]?.body).toEqual({
      user_install_id: "device-abc",
      platform: "web",
      device_type: "desktop",
      operating_system: "macOS",
      game_version: "1.2.0",
      game_build_id: buildId,
      build_type: "playtest",
      device_id: "dev-1",
      session_id: "session-1",
      heartbeat_id: "hb-1",
      referral_source: "influencer",
      fingerprint_components: { os: { name: "macOS" } }
    });
    expectAuthorization(mock.requests[0]?.init, "test-mcp-token");
  });

  it("maps the deprecated version argument to game_version", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { id: "install-1" } }));
    await tool("glitch_create_install").handler(new GlitchClient(config, mock.fetch), { user_install_id: "device-abc", version: "0.9.1" });
    expect(mock.requests[0]?.body).toEqual({ user_install_id: "device-abc", game_version: "0.9.1" });
  });

  it.each([
    [{}],
    [{ user_install_id: "" }],
    [{ user_install_id: "device-abc", build_type: "beta" }],
    [{ user_install_id: "device-abc", game_build_id: "not-a-uuid" }],
    [{ user_install_id: "device-abc", referral_source: "billboard" }]
  ])("rejects invalid input %j before network access", async (input) => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await expect(tool("glitch_create_install").handler(new GlitchClient(config, mock.fetch), input as Record<string, unknown>)).rejects.toThrow();
    expect(mock.requests).toHaveLength(0);
  });
});
