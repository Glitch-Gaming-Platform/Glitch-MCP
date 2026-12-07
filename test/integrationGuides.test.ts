import { existsSync, readdirSync, readFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { GlitchClient } from "../src/glitchClient.js";
import { INTEGRATION_GUIDES } from "../src/generated/integrationGuides.js";
import {
  ANALYTICS_SECTION_KEYS,
  GUIDE_TITLE_PLACEHOLDER,
  INTEGRATION_GUIDE_KEYS,
  analyticsGuideSections,
  integrationGuideMcpNotes,
  renderIntegrationGuide
} from "../src/integrationGuides.js";
import { integrateGamePromptText } from "../src/prompts.js";
import { createGlitchMcpServer } from "../src/server.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, jsonResponse } from "./helpers.js";

const titleId = "4c9dfe7a-3bcb-48b0-9865-c2c1aadad7e2";
const config = { apiBaseUrl: "https://api.example.test/api", dashboardBaseUrl: "https://app.example.test", timeoutMs: 1000, clientName: "test", token: "test-mcp-token" };
const tool = (name: string) => {
  const result = glitchToolDefinitions.find(definition => definition.name === name);
  if (!result) throw new Error(`Missing tool ${name}`);
  return result;
};
const textOf = (result: { content: Array<{ type: string; text?: string }> }) => result.content.map(item => item.text ?? "").join("\n");

const frontendEntry = new URL("../../Glitch-React-Frontend/src/templates/marketing/component/section/titles/integration_guides.js", import.meta.url);
const backendGuidesDir = new URL("../../backend/resources/mcp/integration-guides/", import.meta.url);
const generatedPath = new URL("../src/generated/integrationGuides.ts", import.meta.url);
const monorepo = existsSync(frontendEntry) && existsSync(backendGuidesDir);

describe("integration guides", () => {
  it("exposes exactly the guides and analytics sections the bundle builds", () => {
    expect((INTEGRATION_GUIDES as Array<{ key: string }>).map(guide => guide.key)).toEqual([...INTEGRATION_GUIDE_KEYS]);
    expect(analyticsGuideSections().map(section => section.key)).toEqual([...ANALYTICS_SECTION_KEYS]);
  });

  it("renders every guide for a title with an MCP preface", () => {
    for (const key of INTEGRATION_GUIDE_KEYS) {
      const doc = renderIntegrationGuide(key, titleId);
      expect(doc.startsWith("> **Using this guide through Glitch MCP.**")).toBe(true);
      expect(doc).toContain(`Game (title_id): \`${titleId}\``);
      expect(doc.length).toBeGreaterThan(2000);
    }
  });

  it("only names MCP tools that exist", () => {
    const names = new Set(glitchToolDefinitions.map(definition => definition.name));
    const texts = [...INTEGRATION_GUIDE_KEYS.flatMap(key => integrationGuideMcpNotes(key)), integrateGamePromptText(), readFileSync(new URL("../prompts/glitch_integrate_game.md", import.meta.url), "utf8")];
    const mentioned = new Set(texts.flatMap(text => text.match(/glitch_[a-z_]+/g) ?? []).filter(name => !name.includes("*") && !name.endsWith("_")));
    expect(mentioned.size).toBeGreaterThan(30);
    for (const name of mentioned) {
      expect(names.has(name), name).toBe(true);
    }
  });

  it("lists guides when no guide is given", async () => {
    const result = await tool("glitch_get_integration_guide").handler(new GlitchClient(config, createFetchMock(() => jsonResponse({})).fetch), {});
    const data = (result.structuredContent as { data: { guides: Array<{ key: string; resource_uri: string }> } }).data;
    expect(data.guides.map(guide => guide.key)).toEqual([...INTEGRATION_GUIDE_KEYS]);
    expect(data.guides[0]?.resource_uri).toBe("glitch://integration/technical");
    expect(tool("glitch_get_integration_guide").readOnlyHint).toBe(true);
  });

  it("renders with a {title_id} placeholder and no network when no game is selected", async () => {
    const mock = createFetchMock(() => jsonResponse({}));
    const result = await tool("glitch_get_integration_guide").handler(new GlitchClient(config, mock.fetch), { guide: "cloud-save" });
    expect(textOf(result)).toContain("No game is selected");
    expect(textOf(result)).toContain(`/titles/${GUIDE_TITLE_PLACEHOLDER}/`);
    expect(mock.requests).toHaveLength(0);
  });

  it("fills the public web tracking token into the analytics guide", async () => {
    const mock = createFetchMock(() => jsonResponse({ token: "web-token-abc", embed_code: "<script></script>" }));
    const result = await tool("glitch_get_integration_guide").handler(new GlitchClient(config, mock.fetch), { title_id: titleId, guide: "analytics", section: "website" });
    expect(mock.requests[0]?.url).toBe(`https://api.example.test/api/titles/${titleId}/webTrackingToken`);
    expect(textOf(result)).toContain('data-tracking-token="web-token-abc"');
    expect(textOf(result).length).toBeLessThan(renderIntegrationGuide("analytics", titleId).length);
  });

  it("still returns the analytics guide when the tracking token lookup fails", async () => {
    const mock = createFetchMock(() => jsonResponse({ message: "nope" }, 500));
    const result = await tool("glitch_get_integration_guide").handler(new GlitchClient(config, mock.fetch), { title_id: titleId, guide: "analytics", section: "website" });
    expect(textOf(result)).toContain("WEB_TRACKING_TOKEN");
  });

  it("rejects a section for guides other than analytics", async () => {
    await expect(tool("glitch_get_integration_guide").handler(new GlitchClient(config, createFetchMock(() => jsonResponse({})).fetch), { guide: "deploy", section: "events" })).rejects.toThrow(/analytics/);
  });

  it("serves the guides as MCP resources", async () => {
    const mock = createFetchMock(() => jsonResponse({}));
    const server = createGlitchMcpServer({ config, client: new GlitchClient(config, mock.fetch) });
    const client = new Client({ name: "guides-test", version: "1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    try {
      await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
      const uris = (await client.listResources()).resources.map(resource => resource.uri);
      expect(uris).toEqual(expect.arrayContaining(["glitch://integration/guides", ...INTEGRATION_GUIDE_KEYS.map(key => `glitch://integration/${key}`)]));
      const generic = await client.readResource({ uri: "glitch://integration/multiplayer" });
      expect(String(generic.contents[0]?.text)).toContain("Validate auth ticket");
      const scoped = await client.readResource({ uri: `glitch://titles/${titleId}/integration/leaderboards` });
      expect(String(scoped.contents[0]?.text)).toContain(titleId);
      await expect(client.readResource({ uri: `glitch://titles/${titleId}/integration/nope` })).rejects.toThrow();
      const prompts = (await client.listPrompts()).prompts.map(prompt => prompt.name);
      expect(prompts).toContain("glitch_integrate_game");
    } finally {
      await client.close();
      await server.close();
    }
  });

  it.skipIf(!monorepo)("the bundled copy and the hosted connector copies match the frontend guides", async () => {
    // @ts-expect-error plain .mjs maintenance script without types
    const sync = await import("../scripts/sync-integration-guides.mjs");
    const bundle: string = await sync.bundleFrontendGuides();
    expect(readFileSync(generatedPath, "utf8"), "run npm run sync:integration-guides").toBe(sync.GENERATED_HEADER + bundle);

    const expected: Record<string, string> = await sync.renderBackendGuides(bundle);
    const actualNames = readdirSync(backendGuidesDir).sort();
    expect(actualNames).toEqual(Object.keys(expected).sort());
    for (const [name, text] of Object.entries(expected)) {
      expect(readFileSync(new URL(name, backendGuidesDir), "utf8"), `${name} is stale; run npm run sync:integration-guides`).toBe(text);
    }
  }, 60_000);
});
