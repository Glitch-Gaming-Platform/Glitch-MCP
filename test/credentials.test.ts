import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { chmod, mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GlitchMcpConfig } from "../src/config.js";
import {
  CredentialStore,
  credentialAccount,
  credentialFilePath,
  normalizeToken,
  redactToken,
  type CommandRunner
} from "../src/credentialStore.js";
import { GlitchClient } from "../src/glitchClient.js";
import { LocalCredentials } from "../src/localCredentials.js";
import { createGlitchMcpServer } from "../src/server.js";
import { glitchToolDefinitions } from "../src/tools.js";
import { createFetchMock, jsonResponse } from "./helpers.js";

const POSIX = process.platform !== "win32";
const PROD = "https://api.glitch.fun/api";
const STAGING = "https://staging-api.glitch.fun/api";
const TOKEN = "gl_mcp_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789wxyz";
const OTHER_TOKEN = "gl_mcp_ZYXWVUTSRQPONMLKJIHGFEDCBA9876543210stag";

function baseConfig(overrides: Partial<GlitchMcpConfig> = {}): GlitchMcpConfig {
  return {
    apiBaseUrl: PROD,
    dashboardBaseUrl: "https://www.glitch.fun",
    timeoutMs: 1000,
    clientName: "test-client",
    ...overrides
  };
}

function textOf(result: { content?: unknown; structuredContent?: unknown }): string {
  return JSON.stringify(result.content ?? "") + JSON.stringify(result.structuredContent ?? "");
}

describe("credential store (file backend)", () => {
  let home: string;
  let env: NodeJS.ProcessEnv;
  let warnings: string[];
  let stderrSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "glitch-mcp-creds-"));
    env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg"), APPDATA: join(home, "appdata"), GLITCH_MCP_CREDENTIAL_BACKEND: "file", PATH: "" };
    warnings = [];
    stderrSpy = vi.spyOn(process.stderr, "write");
  });

  afterEach(async () => {
    // No code path may print a token to stderr.
    for (const call of stderrSpy.mock.calls) {
      expect(String(call[0])).not.toContain(TOKEN);
    }
    stderrSpy.mockRestore();
    for (const warning of warnings) {
      expect(warning).not.toContain(TOKEN);
      expect(warning).not.toContain(OTHER_TOKEN);
    }
    await rm(home, { recursive: true, force: true });
  });

  function store(): CredentialStore {
    return new CredentialStore({ env, warn: (message) => warnings.push(message) });
  }

  it("resolves the credentials file under XDG_CONFIG_HOME, ~/.config or %APPDATA%", () => {
    expect(credentialFilePath({ XDG_CONFIG_HOME: "/x/cfg", HOME: "/home/u" }, "linux")).toBe(join("/x/cfg", "glitch-mcp", "credentials.json"));
    expect(credentialFilePath({ HOME: "/home/u" }, "darwin")).toBe(join("/home/u", ".config", "glitch-mcp", "credentials.json"));
    expect(credentialFilePath({ XDG_CONFIG_HOME: "relative/ignored", HOME: "/home/u" }, "linux")).toBe(join("/home/u", ".config", "glitch-mcp", "credentials.json"));
    expect(credentialFilePath({ APPDATA: "C:\\Users\\u\\AppData\\Roaming" }, "win32")).toContain("glitch-mcp");
  });

  it("round-trips a token and default title", async () => {
    const saved = await store().saveToken(PROD, TOKEN);
    expect(saved.backend).toBe("file");
    expect(saved.location).toContain(join(home, "xdg", "glitch-mcp", "credentials.json"));
    expect(saved.location).not.toContain(TOKEN);
    await store().saveDefaultTitle(PROD, "title_123");

    const loaded = await store().load(PROD);
    expect(loaded.token).toBe(TOKEN);
    expect(loaded.tokenBackend).toBe("file");
    expect(loaded.defaultTitleId).toBe("title_123");
    expect(loaded.tokenHint).toBe("gl_mcp_…wxyz");

    const titleOnly = await store().load(PROD, { includeToken: false });
    expect(titleOnly.token).toBeUndefined();
    expect(titleOnly.defaultTitleId).toBe("title_123");
  });

  it.skipIf(!POSIX)("writes the file 0600 inside a 0700 directory and tightens a loose directory", async () => {
    const dir = join(home, "xdg", "glitch-mcp");
    await mkdir(dir, { recursive: true, mode: 0o755 });
    await chmod(dir, 0o755);
    await store().saveToken(PROD, TOKEN);
    expect((await stat(dir)).mode & 0o777).toBe(0o700);
    expect((await stat(join(dir, "credentials.json"))).mode & 0o777).toBe(0o600);
  });

  it.skipIf(!POSIX)("ignores a group/world-readable credentials file with a warning", async () => {
    await store().saveToken(PROD, TOKEN);
    const file = credentialFilePath(env);
    await chmod(file, 0o644);

    const loaded = await store().load(PROD);
    expect(loaded.token).toBeUndefined();
    expect(warnings.join("\n")).toMatch(/permissions 0644/);
    expect(warnings.join("\n")).toContain("chmod 600");
  });

  it("keeps staging and production credentials separate", async () => {
    await store().saveToken(PROD, TOKEN);
    await store().saveToken(STAGING, OTHER_TOKEN);
    await store().saveDefaultTitle(STAGING, "title_staging");

    expect((await store().load(PROD)).token).toBe(TOKEN);
    expect((await store().load(PROD)).defaultTitleId).toBeUndefined();
    expect((await store().load(STAGING)).token).toBe(OTHER_TOKEN);
    expect((await store().load(`${STAGING}/`)).defaultTitleId).toBe("title_staging");
    expect(credentialAccount(PROD)).not.toBe(credentialAccount(STAGING));

    await store().clear(STAGING, { token: true, defaultTitle: true });
    expect((await store().load(STAGING)).token).toBeUndefined();
    expect((await store().load(PROD)).token).toBe(TOKEN);
  });

  it("clears the token, optionally keeps the title, and removes an empty file", async () => {
    await store().saveToken(PROD, TOKEN);
    await store().saveDefaultTitle(PROD, "title_123");

    const first = await store().clear(PROD, { token: true, defaultTitle: false });
    expect(first.removedToken).toBe(true);
    const afterFirst = await store().load(PROD);
    expect(afterFirst.token).toBeUndefined();
    expect(afterFirst.defaultTitleId).toBe("title_123");
    expect(await readFile(credentialFilePath(env), "utf8")).not.toContain(TOKEN);

    const second = await store().clear(PROD, { token: true, defaultTitle: true });
    expect(second.removedDefaultTitle).toBe(true);
    await expect(stat(credentialFilePath(env))).rejects.toThrow();
  });

  it("is disabled with GLITCH_MCP_CREDENTIAL_BACKEND=none", async () => {
    const disabled = new CredentialStore({ env: { ...env, GLITCH_MCP_CREDENTIAL_BACKEND: "none" } });
    expect(disabled.enabled).toBe(false);
    await expect(disabled.saveToken(PROD, TOKEN)).rejects.toThrow(/turned off/);
    expect(await disabled.load(PROD)).toEqual({});
  });

  it("validates and redacts tokens without echoing them", () => {
    expect(normalizeToken(`  Bearer ${TOKEN}\n`)).toBe(TOKEN);
    const bad = "gl_mcp_has spaces and \"quotes\"";
    expect(() => normalizeToken(bad)).toThrow(/does not look like a Glitch MCP token/);
    try {
      normalizeToken(bad);
    } catch (error) {
      expect(String((error as Error).message)).not.toContain("quotes");
    }
    expect(redactToken(TOKEN)).toBe("gl_mcp_…wxyz");
    expect(redactToken("12|abcdefghijklmnopqrstuvwxyz")).toBe("…wxyz");
    expect(redactToken("shorttoken")).toBe("…(hidden)");
    expect(redactToken(undefined)).toBeUndefined();
  });
});

describe("credential store (OS backends with stubbed commands)", () => {
  let home: string;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "glitch-mcp-os-"));
  });

  afterEach(async () => {
    await rm(home, { recursive: true, force: true });
  });

  function fakeKeyring(): { runner: CommandRunner; calls: Array<{ command: string; args: readonly string[]; input?: string }>; items: Map<string, string> } {
    const items = new Map<string, string>();
    const calls: Array<{ command: string; args: readonly string[]; input?: string }> = [];
    const runner: CommandRunner = async (command, args, options) => {
      calls.push({ command, args, ...(options?.input !== undefined ? { input: options.input } : {}) });
      const argAfter = (flag: string) => args[args.indexOf(flag) + 1] ?? "";
      if (args[0] === "-i") {
        const match = /-a "([^"]+)" .*-w "([^"]+)"/.exec(options?.input ?? "");
        if (match?.[1] && match[2]) items.set(match[1], match[2]);
        return { code: 0, stdout: "", stderr: "" };
      }
      if (args[0] === "find-generic-password") {
        const value = items.get(argAfter("-a"));
        return value ? { code: 0, stdout: `${value}\n`, stderr: "" } : { code: 44, stdout: "", stderr: "not found" };
      }
      if (args[0] === "delete-generic-password") {
        return { code: items.delete(argAfter("-a")) ? 0 : 44, stdout: "", stderr: "" };
      }
      // secret-tool
      const account = args[args.indexOf("account") + 1] ?? "";
      if (args[0] === "store") {
        items.set(account, options?.input ?? "");
        return { code: 0, stdout: "", stderr: "" };
      }
      if (args[0] === "lookup") {
        const value = items.get(account);
        return value ? { code: 0, stdout: value, stderr: "" } : { code: 1, stdout: "", stderr: "" };
      }
      if (args[0] === "clear") {
        items.delete(account);
        return { code: 0, stdout: "", stderr: "" };
      }
      return { code: 1, stdout: "", stderr: "" };
    };
    return { runner, calls, items };
  }

  it("stores in the macOS Keychain through security -i on stdin, never in argv", async () => {
    const fake = fakeKeyring();
    const env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg") };
    const keychain = new CredentialStore({ env, platform: "darwin", runner: fake.runner, macSecurityPath: process.execPath, warn: () => {} });

    const saved = await keychain.saveToken(PROD, TOKEN);
    expect(saved.backend).toBe("keychain");
    expect(saved.location).toContain("macOS Keychain");
    expect(saved.location).not.toContain(TOKEN);
    for (const call of fake.calls) {
      expect(call.args.join(" ")).not.toContain(TOKEN);
    }
    expect(fake.calls.some((call) => call.args[0] === "-i" && call.input?.includes(TOKEN))).toBe(true);

    // The file only keeps the redacted hint, never the token.
    const file = await readFile(credentialFilePath(env, "darwin"), "utf8");
    expect(file).not.toContain(TOKEN);
    expect(file).toContain("\"token_storage\": \"keychain\"");

    const loaded = await keychain.load(PROD);
    expect(loaded).toMatchObject({ token: TOKEN, tokenBackend: "keychain" });

    await keychain.clear(PROD);
    expect(fake.items.size).toBe(0);
    expect((await keychain.load(PROD)).token).toBeUndefined();
  });

  it("falls back to the 0600 file when the Keychain does not keep the item", async () => {
    const env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg") };
    const warnings: string[] = [];
    const broken: CommandRunner = async () => ({ code: 0, stdout: "", stderr: "" });
    const keychain = new CredentialStore({ env, platform: "darwin", runner: broken, macSecurityPath: process.execPath, warn: (m) => warnings.push(m) });

    const saved = await keychain.saveToken(PROD, TOKEN);
    expect(saved.backend).toBe("file");
    expect(saved.fallbackReason).toMatch(/read-back/);
    expect(warnings.join("\n")).not.toContain(TOKEN);
    expect((await keychain.load(PROD)).token).toBe(TOKEN);
  });

  it("does not fall back when a backend is forced explicitly", async () => {
    const env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg"), GLITCH_MCP_CREDENTIAL_BACKEND: "keychain" };
    const broken: CommandRunner = async () => ({ code: 1, stdout: "", stderr: "" });
    const keychain = new CredentialStore({ env, platform: "darwin", runner: broken, macSecurityPath: process.execPath, warn: () => {} });
    await expect(keychain.saveToken(PROD, TOKEN)).rejects.toThrow(/Could not store the token/);
  });

  it.skipIf(!POSIX)("uses secret-tool with the secret on stdin when a D-Bus session exists", async () => {
    const bin = join(home, "bin");
    await mkdir(bin);
    await writeFile(join(bin, "secret-tool"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const fake = fakeKeyring();
    const env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg"), PATH: bin, DBUS_SESSION_BUS_ADDRESS: "unix:path=/tmp/fake" };
    const linux = new CredentialStore({ env, platform: "linux", runner: fake.runner, warn: () => {} });

    const saved = await linux.saveToken(PROD, TOKEN);
    expect(saved.backend).toBe("secret-service");
    const storeCall = fake.calls.find((call) => call.args[0] === "store");
    expect(storeCall?.input).toBe(TOKEN);
    expect(storeCall?.args.join(" ")).not.toContain(TOKEN);
    expect((await linux.load(PROD)).token).toBe(TOKEN);

    // Without a D-Bus session the file backend is used.
    const headless = new CredentialStore({ env: { ...env, DBUS_SESSION_BUS_ADDRESS: "" }, platform: "linux", runner: fake.runner, warn: () => {} });
    expect((await headless.saveToken(STAGING, OTHER_TOKEN)).backend).toBe("file");
  });

  // Real Keychain access is opt-in so CI never touches a developer's keychain:
  // GLITCH_MCP_TEST_REAL_KEYCHAIN=1 npx vitest run test/credentials.test.ts
  it.skipIf(process.platform !== "darwin" || process.env.GLITCH_MCP_TEST_REAL_KEYCHAIN !== "1")(
    "round-trips through the real macOS Keychain (opt-in)",
    async () => {
      const env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg") };
      const real = new CredentialStore({ env, platform: "darwin" });
      const baseUrl = `https://keychain-test-${randomBytes(4).toString("hex")}.invalid/api`;
      const token = `gl_mcp_test_${randomBytes(16).toString("hex")}`;
      try {
        const saved = await real.saveToken(baseUrl, token);
        expect(saved.backend).toBe("keychain");
        expect((await real.load(baseUrl)).token).toBe(token);
      } finally {
        await real.clear(baseUrl, { token: true, defaultTitle: true });
      }
      expect((await real.load(baseUrl)).token).toBeUndefined();
    }
  );
});

describe("credential resolution order", () => {
  let home: string;
  let env: NodeJS.ProcessEnv;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "glitch-mcp-resolve-"));
    env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg"), GLITCH_MCP_CREDENTIAL_BACKEND: "file" };
    const store = new CredentialStore({ env, warn: () => {} });
    await store.saveToken(PROD, OTHER_TOKEN);
    await store.saveDefaultTitle(PROD, "title_stored");
  });

  afterEach(async () => {
    await rm(home, { recursive: true, force: true });
  });

  it("uses the stored token and title when the env has none", async () => {
    const { config, credentials } = await LocalCredentials.resolve(baseConfig(), { env });
    expect(config.token).toBe(OTHER_TOKEN);
    expect(config.defaultTitleId).toBe("title_stored");
    expect(credentials.tokenSource).toBe("file");
  });

  it("lets env tokens and titles win over stored ones", async () => {
    const { config, credentials } = await LocalCredentials.resolve(
      baseConfig({ token: TOKEN, defaultTitleId: "title_env" }),
      { env: { ...env, GLITCH_API_TOKEN: TOKEN } }
    );
    expect(config.token).toBe(TOKEN);
    expect(config.defaultTitleId).toBe("title_env");
    expect(credentials.tokenSource).toBe("env");
    expect(credentials.status()).toMatchObject({ token_source: "env", token_env_var: "GLITCH_API_TOKEN", default_title_source: "env" });
    expect(credentials.status()).not.toHaveProperty("token_hint");
  });

  it("does not touch the store at all when env supplies token and title", async () => {
    const store = new CredentialStore({ env, warn: () => {} });
    const load = vi.spyOn(store, "load");
    const { config } = await LocalCredentials.resolve(baseConfig({ token: TOKEN, defaultTitleId: "title_env" }), { env, store });
    expect(load).not.toHaveBeenCalled();
    expect(config.token).toBe(TOKEN);
  });

  it("reads only the non-secret file (no keyring) when env supplies the token", async () => {
    const store = new CredentialStore({ env, warn: () => {} });
    const load = vi.spyOn(store, "load");
    const { config } = await LocalCredentials.resolve(baseConfig({ token: TOKEN }), { env, store });
    expect(load).toHaveBeenCalledWith(PROD, { includeToken: false });
    expect(config.token).toBe(TOKEN);
    expect(config.defaultTitleId).toBe("title_stored");
  });

  it("keeps the store out of the HTTP transport", async () => {
    const { credentials } = await LocalCredentials.resolve(baseConfig(), { env });
    const client = new GlitchClient(baseConfig(), undefined, undefined, { authToken: "caller_token_1234567890", localCredentials: credentials });
    expect(client.localCredentials).toBeUndefined();
  });
});

describe("credential tools", () => {
  let home: string;
  let env: NodeJS.ProcessEnv;
  let mcpClient: Client | undefined;
  let server: ReturnType<typeof createGlitchMcpServer> | undefined;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), "glitch-mcp-tools-"));
    env = { HOME: home, XDG_CONFIG_HOME: join(home, "xdg"), GLITCH_MCP_CREDENTIAL_BACKEND: "file" };
  });

  afterEach(async () => {
    await mcpClient?.close();
    await server?.close();
    mcpClient = undefined;
    server = undefined;
    await rm(home, { recursive: true, force: true });
  });

  async function connect(fetchHandler: Parameters<typeof createFetchMock>[0], configOverrides: Partial<GlitchMcpConfig> = {}, processEnv: NodeJS.ProcessEnv = env) {
    const mock = createFetchMock(fetchHandler);
    const { config, credentials } = await LocalCredentials.resolve(baseConfig(configOverrides), {
      env: processEnv,
      store: new CredentialStore({ env: processEnv, warn: () => {} })
    });
    const glitch = new GlitchClient(config, mock.fetch, undefined, { localCredentials: credentials });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    mcpClient = new Client({ name: "test-client", version: "0.0.0" });
    server = createGlitchMcpServer({ config, client: glitch });
    await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);
    return { mock, glitch, credentials };
  }

  async function call(name: string, args: Record<string, unknown> = {}) {
    return mcpClient!.callTool({ name, arguments: args }) as Promise<{ isError?: boolean; content?: unknown; structuredContent?: Record<string, unknown> }>;
  }

  it("guides the agent to stored credentials when no token is configured", async () => {
    await connect(() => jsonResponse({ message: "Unauthenticated." }, 401));

    const status = await call("glitch_credential_status");
    expect(status.structuredContent?.data).toMatchObject({ token_source: "none", storage_enabled: true });
    expect(textOf(status)).toContain("glitch_save_credentials");

    const titles = await call("glitch_list_titles");
    expect(titles.isError).toBe(true);
    expect(textOf(titles)).toContain("glitch_save_credentials");
    expect(textOf(titles)).toContain("No Glitch token is saved on this machine");
  });

  it("saves a verified token, uses it immediately and never echoes it", async () => {
    const { mock } = await connect((request) => {
      if (request.url.includes("/mcp/v1/auth/status")) {
        return jsonResponse({ data: { authenticated: true } });
      }
      return jsonResponse({ data: { titles: [] } });
    });

    const saved = await call("glitch_save_credentials", { token: TOKEN, default_title_id: "title_abc" });
    expect(saved.isError).toBeFalsy();
    expect(textOf(saved)).not.toContain(TOKEN);
    expect(textOf(saved)).toContain("gl_mcp_…wxyz");
    expect(textOf(saved)).toContain("credentials.json");
    expect(textOf(saved)).toContain("do not ask the developer for it again");

    const stored = await new CredentialStore({ env, warn: () => {} }).load(PROD);
    expect(stored).toMatchObject({ token: TOKEN, defaultTitleId: "title_abc" });

    await call("glitch_list_titles");
    const last = mock.requests.at(-1);
    expect(new Headers(last?.init?.headers).get("authorization")).toBe(`Bearer ${TOKEN}`);

    const status = await call("glitch_credential_status");
    expect(status.structuredContent?.data).toMatchObject({ token_source: "file", token_hint: "gl_mcp_…wxyz", default_title_id: "title_abc", default_title_source: "file" });
    expect(textOf(status)).not.toContain(TOKEN);
  });

  it("refuses to save a token Glitch rejects", async () => {
    await connect(() => jsonResponse({ message: "Unauthenticated." }, 401));
    const saved = await call("glitch_save_credentials", { token: TOKEN });
    expect(saved.isError).toBe(true);
    expect(textOf(saved)).toContain("was not saved");
    expect(textOf(saved)).not.toContain(TOKEN);
    expect((await new CredentialStore({ env, warn: () => {} }).load(PROD)).token).toBeUndefined();
  });

  it("does not echo an invalid token back", async () => {
    await connect(() => jsonResponse({ data: { authenticated: true } }));
    const junk = "not a token with spaces 123456";
    const saved = await call("glitch_save_credentials", { token: junk });
    expect(saved.isError).toBe(true);
    expect(textOf(saved)).not.toContain(junk);
  });

  it("reports that an env token still wins after saving", async () => {
    const processEnv = { ...env, GLITCH_API_TOKEN: TOKEN };
    const { mock } = await connect(() => jsonResponse({ data: { authenticated: true } }), { token: TOKEN }, processEnv);
    const saved = await call("glitch_save_credentials", { token: OTHER_TOKEN, verify: false });
    expect(textOf(saved)).toContain("GLITCH_API_TOKEN");
    expect(textOf(saved)).not.toContain(TOKEN);
    expect(textOf(saved)).not.toContain(OTHER_TOKEN);
    await call("glitch_auth_status");
    expect(new Headers(mock.requests.at(-1)?.init?.headers).get("authorization")).toBe(`Bearer ${TOKEN}`);
    const status = await call("glitch_credential_status");
    expect(status.structuredContent?.data).toMatchObject({ token_source: "env", stored_token_shadowed_by_env: true });
  });

  it("remembers the selected title when the token is stored locally", async () => {
    await new CredentialStore({ env, warn: () => {} }).saveToken(PROD, TOKEN);
    await connect(() => jsonResponse({ data: { title: { id: "title_pick" } } }));
    const selected = await call("glitch_select_title", { title_id: "title_pick" });
    expect(textOf(selected)).toContain("Saved as the default game");
    expect((await new CredentialStore({ env, warn: () => {} }).load(PROD)).defaultTitleId).toBe("title_pick");
  });

  it("does not persist the selected title for env-token users unless asked", async () => {
    const processEnv = { ...env, GLITCH_API_TOKEN: TOKEN };
    await connect(() => jsonResponse({ data: {} }), { token: TOKEN }, processEnv);
    await call("glitch_select_title", { title_id: "title_pick" });
    expect((await new CredentialStore({ env, warn: () => {} }).load(PROD, { includeToken: false })).defaultTitleId).toBeUndefined();
  });

  it("forgets stored credentials only with confirm=true", async () => {
    await new CredentialStore({ env, warn: () => {} }).saveToken(PROD, TOKEN);
    const { mock } = await connect(() => jsonResponse({ message: "Unauthenticated." }, 401));

    const refused = await call("glitch_forget_credentials", {});
    expect(refused.isError).toBe(true);
    expect((await new CredentialStore({ env, warn: () => {} }).load(PROD)).token).toBe(TOKEN);

    const forgotten = await call("glitch_forget_credentials", { confirm: true });
    expect(forgotten.isError).toBeFalsy();
    expect(textOf(forgotten)).not.toContain(TOKEN);
    expect((await new CredentialStore({ env, warn: () => {} }).load(PROD)).token).toBeUndefined();

    await call("glitch_list_titles");
    expect(new Headers(mock.requests.at(-1)?.init?.headers).get("authorization")).toBeNull();
  });

  it("refuses local storage over the HTTP transport", async () => {
    const glitch = new GlitchClient(baseConfig(), createFetchMock(() => jsonResponse({ data: {} })).fetch, undefined, { authToken: "caller_token_1234567890" });
    const definition = glitchToolDefinitions.find((tool) => tool.name === "glitch_save_credentials")!;
    await expect(definition.handler(glitch, { token: TOKEN })).rejects.toThrow(/only available in the local stdio adapter/);
    const status = await glitchToolDefinitions.find((tool) => tool.name === "glitch_credential_status")!.handler(glitch, {});
    expect(status.structuredContent?.data).toMatchObject({ token_source: "authorization_header", storage_enabled: false });
  });
});
