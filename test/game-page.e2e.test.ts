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
  clientName: "game-page-test-client",
  defaultTitleId: "title-1",
  token: "config-token",
};
const trailer = "8a1c2f0e-4b7d-4c1a-9a55-0d6f3e2b1c90";
const still = "1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9";
const version = "a".repeat(64);
const root = "https://mcp.example.test/mcp/v1/titles/title-1";

describe("game page through the MCP protocol", () => {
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
    client = new Client({ name: "game-page-test", version: "0.0.0" });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  }

  it("lists one read tool and confirmed write tools", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await connect(mock.fetch);
    const tools = new Map((await client.listTools()).tools.map((tool) => [tool.name, tool]));

    expect(tools.get("glitch_get_game_page")?.annotations?.readOnlyHint).toBe(true);
    for (const name of ["glitch_update_game_page", "glitch_set_game_genres", "glitch_set_game_gallery", "glitch_set_game_images"]) {
      expect(tools.get(name)?.annotations?.readOnlyHint, name).toBe(false);
      expect(tools.get(name)?.inputSchema.required, name).toContain("confirm");
    }
    expect(tools.get("glitch_set_game_gallery")?.description).toContain("put the trailer first");
    expect(tools.get("glitch_upload_game_media")?.annotations?.readOnlyHint).toBe(false);
    expect(mock.requests).toHaveLength(0);
  });

  it("reads and changes the page, genres, gallery and images against the backend routes", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { version, public_url: "https://www.glitch.fun/games/title-1" } }));
    await connect(mock.fetch);

    for (const [name, args] of [
      ["glitch_get_game_page", {}],
      ["glitch_update_game_page", { confirm: true, fields: { tagline: "The Martians have landed", website_url: null }, genres: ["Strategy"], expected_version: version }],
      ["glitch_set_game_genres", { confirm: true, genres: ["Action", 3] }],
      ["glitch_set_game_gallery", { confirm: true, media_ids: [trailer, still], expected_version: version }],
      ["glitch_set_game_images", { confirm: true, main_media_id: still }],
    ] as const) {
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError, name).toBeUndefined();
    }

    expect(mock.requests.map((r) => [r.init?.method ?? "GET", r.url])).toEqual([
      ["GET", `${root}/page`],
      ["PATCH", `${root}/page`],
      ["PUT", `${root}/page/genres`],
      ["PUT", `${root}/page/gallery`],
      ["PUT", `${root}/page/images`],
    ]);
    expect(mock.requests[1]?.body).toEqual({ tagline: "The Martians have landed", website_url: null, genres: ["Strategy"], expected_version: version, confirm: true });
    expect(mock.requests[2]?.body).toEqual({ genres: ["Action", 3], confirm: true });
    expect(mock.requests[3]?.body).toEqual({ media_ids: [trailer, still], expected_version: version, confirm: true });
    expect(mock.requests[4]?.body).toEqual({ main_media_id: still, confirm: true });
    for (const request of mock.requests) {
      expectAuthorization(request.init, "caller-token");
    }
  });

  it("uploads game page media without creating a social post", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: { media: { id: still } } }));
    await connect(mock.fetch);

    const result = await client.callTool({
      name: "glitch_upload_game_media",
      arguments: { content_base64: Buffer.from("png-bytes").toString("base64"), file_name: "still.png" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.stringify(result.content)).toContain(still);
    expect(mock.requests).toHaveLength(1);
    expect(mock.requests[0]?.url).toBe(`${root}/media`);
    const form = mock.requests[0]?.init?.body as FormData;
    expect(form.get("create_title_update")).toBe("0");
  });

  it("refuses writes without confirmation, bad media ids, or no image, before calling the API", async () => {
    const mock = createFetchMock(() => jsonResponse({ data: {} }));
    await connect(mock.fetch);
    for (const [name, args] of [
      ["glitch_update_game_page", { fields: { tagline: "x" } }],
      ["glitch_set_game_genres", { genres: ["Action"] }],
      ["glitch_set_game_gallery", { media_ids: [trailer] }],
      ["glitch_set_game_gallery", { confirm: true, media_ids: ["not-a-uuid"] }],
      ["glitch_set_game_images", { confirm: true }],
    ] as const) {
      expect((await client.callTool({ name, arguments: args })).isError, `${name} ${JSON.stringify(args)}`).toBe(true);
    }
    expect(mock.requests).toHaveLength(0);
  });
});
