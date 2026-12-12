#!/usr/bin/env node
import { installClaudePrompts, installCodexPrompts, installCursorPrompts } from "./codexPrompts.js";
import { loadConfig } from "./config.js";
import { GlitchClient } from "./glitchClient.js";
import { isGlitchMcpError } from "./errors.js";
import { LocalCredentials } from "./localCredentials.js";
import { normalizeToken } from "./credentialStore.js";
import { runHttpServer, runStdioServer } from "./server.js";
import { GLITCH_MCP_VERSION } from "./version.js";

const USAGE = `Glitch MCP ${GLITCH_MCP_VERSION}

Usage:
  glitch-mcp [stdio]
  glitch-mcp http [--host 127.0.0.1] [--port 3333]
  glitch-mcp install-codex-prompts [--codex-home ~/.codex] [--dry-run]
  glitch-mcp install-cursor-prompts [--project-root .] [--target-dir .cursor/commands] [--dry-run]
  glitch-mcp install-claude-prompts [--project-root .] [--target-dir .claude/commands] [--dry-run]
  glitch-mcp login [--title-id <id>] [--no-verify]
  glitch-mcp logout [--keep-title]
  glitch-mcp credentials
  glitch-mcp doctor
  glitch-mcp version

Credentials:
  login asks for your Glitch MCP token (input hidden, or piped on stdin) and saves
  it in the OS credential store (macOS Keychain, Linux Secret Service, Windows
  DPAPI) or a 0600 file, per API base URL. Later runs use it automatically.
  An env token (GLITCH_API_TOKEN / GLITCH_MCP_TOKEN) always wins over a saved one.

Environment:
  GLITCH_API_BASE_URL         Hosted Glitch API MCP facade. Default: https://api.glitch.fun/api
  GLITCH_API_TOKEN            Title-scoped MCP token from Glitch.
  GLITCH_TITLE_ID             Optional default title id for title-scoped tools.
  GLITCH_DASHBOARD_URL        Human dashboard base URL. Default: https://www.glitch.fun
  GLITCH_MCP_TIMEOUT_MS       Hosted API timeout in milliseconds. Default: 30000
  GLITCH_MCP_UPLOAD_ALLOWED_ROOTS
                              Optional comma-separated roots for local file uploads
  GLITCH_MCP_CREDENTIAL_BACKEND
                              auto (default), keychain, secret-service, dpapi, file or none
`;

async function main(argv: string[]): Promise<void> {
  const command = argv[2] || "stdio";

  if (command === "help" || command === "--help" || command === "-h") {
    process.stdout.write(USAGE);
    return;
  }

  if (command === "version" || command === "--version" || command === "-v") {
    process.stdout.write(`${GLITCH_MCP_VERSION}\n`);
    return;
  }

  if (command === "install-codex-prompts" || command === "codex-prompts") {
    const codexHome = valueAfter(argv, "--codex-home");
    const result = await installCodexPrompts({
      ...(codexHome ? { codexHome } : {}),
      dryRun: argv.includes("--dry-run")
    });
    const action = result.dryRun ? "Would install" : "Installed";
    process.stdout.write(`${action} ${result.files.length} Glitch Codex prompts to ${result.targetDir}\n`);
    process.stdout.write(result.files.map((file) => `- /prompts:${file.replace(/\.md$/, "")}`).join("\n"));
    process.stdout.write("\n");
    return;
  }

  if (command === "install-cursor-prompts" || command === "cursor-prompts") {
    const result = await installCursorPrompts(promptInstallOptions(argv));
    printPromptInstallResult(result, "Cursor", "/");
    return;
  }

  if (command === "install-claude-prompts" || command === "claude-prompts") {
    const result = await installClaudePrompts(promptInstallOptions(argv));
    printPromptInstallResult(result, "Claude Code", "/");
    return;
  }

  const envConfig = loadConfig();

  if (command === "login") {
    await runLogin(envConfig, argv);
    return;
  }

  if (command === "logout") {
    const { credentials } = await LocalCredentials.resolve(envConfig);
    const result = await credentials.forget({ defaultTitle: !argv.includes("--keep-title") });
    process.stdout.write(result.removedToken
      ? `Removed the saved Glitch token for ${credentials.apiBaseUrl}.\n`
      : `No saved Glitch token for ${credentials.apiBaseUrl}.\n`);
    if (result.envTokenStillActive) {
      process.stdout.write("A token is still set in the environment (GLITCH_API_TOKEN / GLITCH_MCP_TOKEN).\n");
    }
    return;
  }

  if (command === "credentials" || command === "whoami") {
    const { credentials } = await LocalCredentials.resolve(envConfig);
    process.stdout.write(`${JSON.stringify(credentials.status(), null, 2)}\n`);
    return;
  }

  if (command === "doctor") {
    const { config, credentials } = await LocalCredentials.resolve(envConfig);
    await runDoctor(config, credentials);
    return;
  }

  if (command === "http") {
    const host = valueAfter(argv, "--host") || "127.0.0.1";
    const port = Number.parseInt(valueAfter(argv, "--port") || "3333", 10);
    if (!Number.isFinite(port) || port <= 0) {
      throw new Error("--port must be a positive integer.");
    }

    // The shared HTTP transport never reads the local credential store.
    await runHttpServer({ config: envConfig, host, port });
    process.stderr.write(`Glitch MCP HTTP server listening on http://${host}:${port}/mcp\n`);
    return;
  }

  if (command !== "stdio") {
    throw new Error(`Unknown command: ${command}\n\n${USAGE}`);
  }

  // Resolution order: env token/title, then the stored credential for this API base URL.
  const { config, credentials } = await LocalCredentials.resolve(envConfig);
  await runStdioServer(config, credentials);
}

async function runDoctor(config: ReturnType<typeof loadConfig>, credentials: LocalCredentials): Promise<void> {
  const client = new GlitchClient(config);
  const status = await client.authStatus(config.defaultTitleId);
  const credentialStatus = credentials.status();
  process.stdout.write(
    JSON.stringify(
      {
        ok: true,
        apiBaseUrl: config.apiBaseUrl,
        dashboardBaseUrl: config.dashboardBaseUrl,
        hasToken: Boolean(config.token),
        tokenSource: credentialStatus.token_source,
        ...(credentialStatus.token_hint ? { tokenHint: credentialStatus.token_hint } : {}),
        defaultTitleId: config.defaultTitleId || null,
        credentialsFile: credentialStatus.credentials_file,
        status
      },
      null,
      2
    )
  );
  process.stdout.write("\n");
}

async function runLogin(envConfig: ReturnType<typeof loadConfig>, argv: string[]): Promise<void> {
  const { config, credentials } = await LocalCredentials.resolve(envConfig);
  const titleId = valueAfter(argv, "--title-id");
  const entered = await readSecret("Paste your Glitch MCP token (input hidden), then press Enter: ");
  if (!entered.trim()) {
    throw new Error("No token entered; nothing was saved.");
  }
  const raw = normalizeToken(entered);

  if (!argv.includes("--no-verify")) {
    const client = new GlitchClient(config);
    try {
      await client.authStatusWithToken(raw, titleId);
    } catch (error) {
      if (isGlitchMcpError(error) && error.code === "authentication_required") {
        throw new Error("Glitch rejected this token (invalid, revoked or expired); nothing was saved.");
      }
      if (!(isGlitchMcpError(error) && (error.code === "subscription_required" || error.code === "permission_denied"))) {
        process.stderr.write("Could not reach Glitch to verify the token; saving it unverified.\n");
      }
    }
  }

  const saved = await credentials.saveToken(raw);
  process.stdout.write(`Saved the Glitch token (${saved.tokenHint}) for ${credentials.apiBaseUrl} to ${saved.location}.\n`);
  if (saved.fallbackReason) {
    process.stdout.write(`The OS credential store was not usable (${saved.fallbackReason}).\n`);
  }
  if (titleId) {
    await credentials.saveDefaultTitle(titleId);
    process.stdout.write(`Default game: ${titleId}.\n`);
  }
  if (!saved.active) {
    process.stdout.write("Note: GLITCH_API_TOKEN / GLITCH_MCP_TOKEN is set in this environment and still takes precedence.\n");
  }
}

/** Read a secret from a TTY without echo, or all of stdin when it is piped. */
async function readSecret(prompt: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of stdin) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  process.stderr.write(prompt);
  return new Promise((resolvePromise, reject) => {
    let value = "";
    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          cleanup();
          process.stderr.write("\n");
          resolvePromise(value);
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          process.stderr.write("\n");
          reject(new Error("Cancelled; nothing was saved."));
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += ch;
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
    stdin.resume();
  });
}

function valueAfter(argv: string[], flag: string): string | undefined {
  const index = argv.indexOf(flag);
  if (index === -1) {
    return undefined;
  }

  return argv[index + 1];
}

function promptInstallOptions(argv: string[]) {
  const projectRoot = valueAfter(argv, "--project-root");
  const targetDir = valueAfter(argv, "--target-dir");
  return {
    ...(projectRoot ? { projectRoot } : {}),
    ...(targetDir ? { targetDir } : {}),
    dryRun: argv.includes("--dry-run")
  };
}

function printPromptInstallResult(result: Awaited<ReturnType<typeof installCodexPrompts>>, clientName: string, prefix: string): void {
  const action = result.dryRun ? "Would install" : "Installed";
  process.stdout.write(`${action} ${result.files.length} Glitch ${clientName} prompts to ${result.targetDir}\n`);
  process.stdout.write(result.files.map((file) => `- ${prefix}${file.replace(/\.md$/, "")}`).join("\n"));
  process.stdout.write("\n");
}

main(process.argv).catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
