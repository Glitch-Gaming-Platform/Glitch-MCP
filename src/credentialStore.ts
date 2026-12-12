import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import { access, chmod, mkdir, open, readFile, rename, stat, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, dirname, isAbsolute, join } from "node:path";
import { GlitchMcpError } from "./errors.js";

/**
 * Local credential storage for the stdio adapter.
 *
 * The Glitch MCP token is a long-lived secret. Before this module the only place
 * it could live was the MCP client's config (for example the "env" block in
 * ~/.claude.json), so an agent that guided a developer through setup had nowhere
 * to keep a token the developer pasted and asked for it again on every run.
 *
 * Storage order (GLITCH_MCP_CREDENTIAL_BACKEND=auto, the default):
 * - macOS: the login Keychain through /usr/bin/security.
 * - Linux/BSD: the Secret Service (GNOME Keyring, KWallet) through `secret-tool`,
 *   when it is installed and a D-Bus session exists.
 * - Windows: the token is encrypted with DPAPI (current user) by PowerShell's
 *   ConvertFrom-SecureString and the ciphertext is kept in the credentials file.
 * - Otherwise, or when the OS store fails: a JSON file with mode 0600 in a 0700
 *   directory under the user's config dir.
 *
 * Only OS command-line tools are used (no native npm modules). Commands always run
 * through execFile (no shell) and secrets are sent on stdin, never in argv.
 *
 * Non-secret settings (the default title id and a redacted token hint) always go in
 * the credentials file, keyed by API base URL so staging and production never mix.
 * Nothing here ever writes a token to stdout/stderr or into an error message.
 */

export const CREDENTIAL_SERVICE = "glitch-mcp";
export const API_TOKEN_KIND = "api_token";
const FILE_VERSION = 1;
const COMMAND_TIMEOUT_MS = 15_000;
const MAC_SECURITY = "/usr/bin/security";

export type SecretBackendName = "keychain" | "secret-service" | "dpapi" | "file";
export type CredentialBackendPreference = "auto" | SecretBackendName | "none";

export interface CommandResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export interface CommandOptions {
  /** Written to the child's stdin, then stdin is closed. This is how secrets travel. */
  readonly input?: string;
  readonly timeoutMs?: number;
}

export type CommandRunner = (command: string, args: readonly string[], options?: CommandOptions) => Promise<CommandResult>;

/** Runs a command without a shell. Never rejects; a missing binary is exit code 127. */
export const defaultCommandRunner: CommandRunner = (command, args, options = {}) =>
  new Promise((resolve) => {
    const child = execFile(
      command,
      [...args],
      { timeout: options.timeoutMs ?? COMMAND_TIMEOUT_MS, maxBuffer: 1024 * 1024, windowsHide: true, encoding: "utf8" },
      (error, stdout, stderr) => {
        let code = 0;
        if (error) {
          const raw = (error as NodeJS.ErrnoException).code as unknown;
          code = typeof raw === "number" ? raw : raw === "ENOENT" ? 127 : 1;
        }
        resolve({ code, stdout: String(stdout ?? ""), stderr: String(stderr ?? "") });
      }
    );
    child.stdin?.on("error", () => {
      // EPIPE when the command exits before reading stdin; the exit code reports it.
    });
    child.stdin?.end(options.input ?? "");
  });

export interface CredentialStoreOptions {
  readonly env?: NodeJS.ProcessEnv;
  readonly platform?: NodeJS.Platform;
  readonly runner?: CommandRunner;
  /** Receives warnings for stderr. Messages never contain secrets. */
  readonly warn?: (message: string) => void;
  /** Path of the macOS `security` binary. Tests point this at a stub; default /usr/bin/security. */
  readonly macSecurityPath?: string;
}

export interface LoadedCredentials {
  readonly token?: string;
  /** Where the token was read from. */
  readonly tokenBackend?: SecretBackendName;
  readonly defaultTitleId?: string;
  /** Redacted hint saved next to the token, available without reading the secret. */
  readonly tokenHint?: string;
  readonly updatedAt?: string;
}

export interface SaveTokenResult {
  readonly backend: SecretBackendName;
  /** Human description of where the token now lives (never the token). */
  readonly location: string;
  /** Set when the preferred OS store failed and the file backend was used instead. */
  readonly fallbackReason?: string;
}

export interface ClearResult {
  readonly removedToken: boolean;
  readonly removedDefaultTitle: boolean;
}

interface ProfileEntry {
  token_storage?: SecretBackendName;
  token?: string;
  token_dpapi?: string;
  token_hint?: string;
  default_title_id?: string;
  updated_at?: string;
}

interface CredentialFile {
  version: number;
  note?: string;
  profiles: Record<string, ProfileEntry>;
}

/** OS keyring that stores a secret under (service, account). */
interface KeyringBackend {
  readonly name: "keychain" | "secret-service";
  available(): Promise<boolean>;
  get(account: string): Promise<string | undefined>;
  /** Throws when the secret could not be stored and read back. */
  set(account: string, label: string, secret: string): Promise<void>;
  delete(account: string): Promise<boolean>;
}

/** Encrypts the secret for the current OS user; the ciphertext goes in the file. */
interface SealerBackend {
  readonly name: "dpapi";
  available(): Promise<boolean>;
  seal(secret: string): Promise<string>;
  unseal(sealed: string): Promise<string | undefined>;
}

const TOKEN_PATTERN = /^[A-Za-z0-9._~+/=|:-]+$/;
const TITLE_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,160}$/;

/**
 * Trim and validate a token before it is stored. Accepts an optional "Bearer "
 * prefix. Errors never repeat the value.
 */
export function normalizeToken(raw: string): string {
  let token = raw.trim();
  const bearer = /^Bearer\s+(.+)$/i.exec(token);
  if (bearer?.[1]) {
    token = bearer[1].trim();
  }
  if (token.length < 8 || token.length > 8192 || !TOKEN_PATTERN.test(token)) {
    throw new GlitchMcpError(
      "validation_error",
      "That does not look like a Glitch MCP token. Copy the full token shown once when it was created in Glitch (letters, digits and . _ ~ + / = | : - only, no spaces)."
    );
  }
  return token;
}

export function normalizeTitleId(raw: string): string {
  const titleId = raw.trim();
  if (!TITLE_ID_PATTERN.test(titleId)) {
    throw new GlitchMcpError("validation_error", "default title id must be a Glitch id, UUID or slug without spaces.");
  }
  return titleId;
}

/**
 * Short, non-reversible hint for a token: a known prefix (e.g. "gl_mcp_") and the
 * last four characters, like "gl_mcp_…abcd". Short tokens are fully masked.
 */
export function redactToken(token: string | undefined): string | undefined {
  if (!token) {
    return undefined;
  }
  if (token.length < 16) {
    return "…(hidden)";
  }
  const prefixMatch = /^(?:[A-Za-z]{1,8}_){1,3}/.exec(token);
  const prefix = prefixMatch && prefixMatch[0].length <= 12 && prefixMatch[0].length <= token.length - 12 ? prefixMatch[0] : "";
  return `${prefix}…${token.slice(-4)}`;
}

/** Path of the credentials file: XDG_CONFIG_HOME or ~/.config on POSIX, %APPDATA% on Windows. */
export function credentialFilePath(env: NodeJS.ProcessEnv = process.env, platform: NodeJS.Platform = process.platform): string {
  if (platform === "win32") {
    const appData = env.APPDATA && env.APPDATA.trim() ? env.APPDATA : join(env.USERPROFILE || homedir(), "AppData", "Roaming");
    return join(appData, "glitch-mcp", "credentials.json");
  }
  const xdg = env.XDG_CONFIG_HOME?.trim();
  const base = xdg && isAbsolute(xdg) ? xdg : join(env.HOME && env.HOME.trim() ? env.HOME : homedir(), ".config");
  return join(base, "glitch-mcp", "credentials.json");
}

export function parseBackendPreference(value: string | undefined): CredentialBackendPreference {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) {
    return "auto";
  }
  const aliases: Record<string, CredentialBackendPreference> = {
    auto: "auto",
    keychain: "keychain",
    macos: "keychain",
    "secret-service": "secret-service",
    secret_service: "secret-service",
    libsecret: "secret-service",
    dpapi: "dpapi",
    windows: "dpapi",
    file: "file",
    none: "none",
    off: "none",
    disabled: "none"
  };
  const preference = aliases[normalized];
  if (!preference) {
    throw new GlitchMcpError(
      "configuration_error",
      "GLITCH_MCP_CREDENTIAL_BACKEND must be one of auto, keychain, secret-service, dpapi, file or none."
    );
  }
  return preference;
}

/** Account name used in OS stores: kind plus the normalized API base URL. */
export function credentialAccount(apiBaseUrl: string, kind = API_TOKEN_KIND): string {
  return `${kind}@${profileKey(apiBaseUrl)}`;
}

function profileKey(apiBaseUrl: string): string {
  try {
    const url = new URL(apiBaseUrl);
    return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
  } catch {
    return apiBaseUrl.trim().replace(/\/+$/, "");
  }
}

function hostOf(apiBaseUrl: string): string {
  try {
    return new URL(apiBaseUrl).host;
  } catch {
    return apiBaseUrl;
  }
}

/** Account/label values are written inside double quotes for `security -i`. */
function assertQuotable(value: string): void {
  if (!/^[\x20-\x7e]+$/.test(value) || value.includes("\"") || value.includes("\\")) {
    throw new Error("Credential account name contains characters the OS store cannot accept.");
  }
}

/**
 * macOS Keychain through /usr/bin/security.
 *
 * Trade-off: `security add-generic-password` only takes the password as the `-w`
 * argument (or from a TTY prompt, which a background MCP server cannot answer),
 * and argv is visible to other processes of the same user through `ps`. To keep
 * the token out of argv the whole add command is sent on stdin to `security -i`
 * (interactive mode, which reads commands from stdin and keeps no history file
 * when stdin is not a terminal). The token charset is validated so it can be
 * quoted safely. Because `security -i` exits 0 even when a command fails, every
 * write is read back and compared; a mismatch counts as a failure and the
 * adapter falls back to the file backend. Items created by /usr/bin/security
 * trust that binary, so later reads do not raise a Keychain prompt.
 */
class MacKeychainBackend implements KeyringBackend {
  readonly name = "keychain" as const;

  constructor(private readonly runner: CommandRunner, private readonly security: string = MAC_SECURITY) {}

  async available(): Promise<boolean> {
    try {
      await access(this.security, fsConstants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  async get(account: string): Promise<string | undefined> {
    const result = await this.runner(this.security, ["find-generic-password", "-s", CREDENTIAL_SERVICE, "-a", account, "-w"]);
    if (result.code !== 0) {
      return undefined;
    }
    const value = result.stdout.trim();
    return value || undefined;
  }

  async set(account: string, label: string, secret: string): Promise<void> {
    assertQuotable(account);
    assertQuotable(label);
    if (!TOKEN_PATTERN.test(secret)) {
      throw new Error("Token contains characters that cannot be stored safely.");
    }
    const command = `add-generic-password -U -s "${CREDENTIAL_SERVICE}" -a "${account}" -l "${label}" -w "${secret}"\n`;
    const result = await this.runner(this.security, ["-i"], { input: command });
    if (result.code !== 0) {
      throw new Error(`macOS Keychain refused the item (security exit ${result.code}).`);
    }
    const stored = await this.get(account);
    if (stored !== secret) {
      throw new Error("macOS Keychain did not keep the item (read-back check failed; the keychain may be locked).");
    }
  }

  async delete(account: string): Promise<boolean> {
    const result = await this.runner(this.security, ["delete-generic-password", "-s", CREDENTIAL_SERVICE, "-a", account]);
    return result.code === 0;
  }
}

/** Freedesktop Secret Service through `secret-tool` (libsecret). The secret goes on stdin. */
class SecretToolBackend implements KeyringBackend {
  readonly name = "secret-service" as const;
  private binary: string | undefined | null = null;

  constructor(private readonly runner: CommandRunner, private readonly env: NodeJS.ProcessEnv) {}

  async available(): Promise<boolean> {
    if (!this.env.DBUS_SESSION_BUS_ADDRESS) {
      return false;
    }
    return Boolean(await this.resolveBinary());
  }

  private async resolveBinary(): Promise<string | undefined> {
    if (this.binary === null) {
      this.binary = await findExecutable("secret-tool", this.env);
    }
    return this.binary;
  }

  async get(account: string): Promise<string | undefined> {
    const binary = await this.resolveBinary();
    if (!binary) return undefined;
    const result = await this.runner(binary, ["lookup", "service", CREDENTIAL_SERVICE, "account", account]);
    if (result.code !== 0) {
      return undefined;
    }
    const value = result.stdout.trim();
    return value || undefined;
  }

  async set(account: string, label: string, secret: string): Promise<void> {
    const binary = await this.resolveBinary();
    if (!binary) {
      throw new Error("secret-tool is not installed.");
    }
    const result = await this.runner(binary, ["store", `--label=${label}`, "service", CREDENTIAL_SERVICE, "account", account], { input: secret });
    if (result.code !== 0) {
      throw new Error(`Secret Service refused the item (secret-tool exit ${result.code}).`);
    }
    const stored = await this.get(account);
    if (stored !== secret) {
      throw new Error("Secret Service did not keep the item (read-back check failed; the keyring may be locked).");
    }
  }

  async delete(account: string): Promise<boolean> {
    const binary = await this.resolveBinary();
    if (!binary) return false;
    const result = await this.runner(binary, ["clear", "service", CREDENTIAL_SERVICE, "account", account]);
    return result.code === 0;
  }
}

/**
 * Windows DPAPI through PowerShell. ConvertFrom-SecureString without -Key uses
 * DPAPI bound to the current Windows user, so only that user on that machine can
 * decrypt the ciphertext stored in the credentials file. Secrets and ciphertext
 * travel on stdin/stdout only.
 */
class WindowsDpapiBackend implements SealerBackend {
  readonly name = "dpapi" as const;

  constructor(private readonly runner: CommandRunner, private readonly env: NodeJS.ProcessEnv) {}

  private powershell(): string {
    const root = this.env.SystemRoot || this.env.windir || "C:\\Windows";
    return join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  }

  async available(): Promise<boolean> {
    try {
      await access(this.powershell(), fsConstants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async seal(secret: string): Promise<string> {
    const script = "$ErrorActionPreference='Stop'; $s=[Console]::In.ReadToEnd().Trim(); "
      + "$ss=ConvertTo-SecureString -String $s -AsPlainText -Force; [Console]::Out.Write((ConvertFrom-SecureString -SecureString $ss))";
    const result = await this.runner(this.powershell(), ["-NoProfile", "-NonInteractive", "-Command", script], { input: secret });
    const sealed = result.stdout.trim();
    if (result.code !== 0 || !/^[0-9a-fA-F]+$/.test(sealed)) {
      throw new Error(`Windows DPAPI encryption failed (powershell exit ${result.code}).`);
    }
    const roundTrip = await this.unseal(sealed);
    if (roundTrip !== secret) {
      throw new Error("Windows DPAPI round-trip check failed.");
    }
    return sealed;
  }

  async unseal(sealed: string): Promise<string | undefined> {
    const script = "$ErrorActionPreference='Stop'; $e=[Console]::In.ReadToEnd().Trim(); "
      + "$ss=ConvertTo-SecureString -String $e; [Console]::Out.Write(([System.Net.NetworkCredential]::new('', $ss)).Password)";
    const result = await this.runner(this.powershell(), ["-NoProfile", "-NonInteractive", "-Command", script], { input: sealed });
    if (result.code !== 0) {
      return undefined;
    }
    const value = result.stdout.trim();
    return value || undefined;
  }
}

async function findExecutable(name: string, env: NodeJS.ProcessEnv): Promise<string | undefined> {
  for (const dir of (env.PATH || "").split(delimiter)) {
    if (!dir || !isAbsolute(dir)) continue;
    const candidate = join(dir, name);
    try {
      await access(candidate, fsConstants.X_OK);
      return candidate;
    } catch {
      // keep looking
    }
  }
  return undefined;
}

/**
 * Per-API-base-URL credential storage. See the module comment for backends.
 */
export class CredentialStore {
  readonly preference: CredentialBackendPreference;
  readonly filePath: string;
  private readonly platform: NodeJS.Platform;
  private readonly warnFn: (message: string) => void;
  private readonly keyring: KeyringBackend | undefined;
  private readonly sealer: SealerBackend | undefined;

  constructor(options: CredentialStoreOptions = {}) {
    const env = options.env ?? process.env;
    const runner = options.runner ?? defaultCommandRunner;
    this.platform = options.platform ?? process.platform;
    this.preference = parseBackendPreference(env.GLITCH_MCP_CREDENTIAL_BACKEND);
    this.filePath = credentialFilePath(env, this.platform);
    this.warnFn = options.warn ?? ((message) => process.stderr.write(`glitch-mcp: ${message}\n`));

    const wantsKeychain = this.preference === "keychain" || (this.preference === "auto" && this.platform === "darwin");
    const wantsSecretService = this.preference === "secret-service"
      || (this.preference === "auto" && this.platform !== "darwin" && this.platform !== "win32");
    const wantsDpapi = this.preference === "dpapi" || (this.preference === "auto" && this.platform === "win32");

    this.keyring = wantsKeychain
      ? new MacKeychainBackend(runner, options.macSecurityPath)
      : wantsSecretService
        ? new SecretToolBackend(runner, env)
        : undefined;
    this.sealer = wantsDpapi ? new WindowsDpapiBackend(runner, env) : undefined;
  }

  /** False when GLITCH_MCP_CREDENTIAL_BACKEND=none. */
  get enabled(): boolean {
    return this.preference !== "none";
  }

  /** Human-readable location for a backend, safe to show to the developer. */
  describeLocation(backend: SecretBackendName, apiBaseUrl: string): string {
    switch (backend) {
      case "keychain":
        return `macOS Keychain (service "${CREDENTIAL_SERVICE}", account "${credentialAccount(apiBaseUrl)}")`;
      case "secret-service":
        return `Secret Service keyring (service "${CREDENTIAL_SERVICE}", account "${credentialAccount(apiBaseUrl)}")`;
      case "dpapi":
        return `${this.filePath} (encrypted with Windows DPAPI for the current user)`;
      case "file":
      default:
        return `${this.filePath} (file readable only by you, mode 0600)`;
    }
  }

  /**
   * Read stored credentials for an API base URL. With includeToken=false only the
   * credentials file is read, so no OS store is touched.
   */
  async load(apiBaseUrl: string, options: { includeToken?: boolean } = {}): Promise<LoadedCredentials> {
    if (!this.enabled) {
      return {};
    }
    const file = await this.readFile();
    const entry = file?.profiles[profileKey(apiBaseUrl)];
    const base: { -readonly [K in keyof LoadedCredentials]: LoadedCredentials[K] } = {};
    if (entry?.default_title_id && TITLE_ID_PATTERN.test(entry.default_title_id)) base.defaultTitleId = entry.default_title_id;
    if (entry?.token_hint) base.tokenHint = entry.token_hint;
    if (entry?.updated_at) base.updatedAt = entry.updated_at;

    if (options.includeToken === false) {
      return base;
    }

    const token = await this.loadToken(apiBaseUrl, entry);
    if (token) {
      base.token = token.value;
      base.tokenBackend = token.backend;
    }
    return base;
  }

  private async loadToken(apiBaseUrl: string, entry: ProfileEntry | undefined): Promise<{ value: string; backend: SecretBackendName } | undefined> {
    if (entry?.token_storage === "file" && entry.token && TOKEN_PATTERN.test(entry.token)) {
      return { value: entry.token, backend: "file" };
    }
    if (entry?.token_storage === "dpapi" && entry.token_dpapi) {
      if (this.sealer && (await this.sealer.available())) {
        const value = await this.sealer.unseal(entry.token_dpapi);
        if (value && TOKEN_PATTERN.test(value)) {
          return { value, backend: "dpapi" };
        }
      }
      this.warnFn(`could not decrypt the stored Glitch token in ${this.filePath}; save it again with glitch_save_credentials.`);
      return undefined;
    }
    // The OS keyring is only queried when the file says a token was saved there,
    // so developers who never saved a token never trigger a keyring lookup (or a
    // locked-keychain prompt) at startup.
    if (entry?.token_storage && entry.token_storage === this.keyring?.name && (await this.keyring.available())) {
      const value = await this.keyring.get(credentialAccount(apiBaseUrl));
      if (value && TOKEN_PATTERN.test(value)) {
        return { value, backend: this.keyring.name };
      }
      this.warnFn(`the Glitch token saved in the ${this.keyring.name === "keychain" ? "macOS Keychain" : "Secret Service keyring"} could not be read; save it again with glitch_save_credentials or \`glitch-mcp login\`.`);
    }
    return undefined;
  }

  /** Store a token for an API base URL. Falls back to the file backend under auto. */
  async saveToken(apiBaseUrl: string, rawToken: string): Promise<SaveTokenResult> {
    this.assertEnabled();
    const token = normalizeToken(rawToken);
    const key = profileKey(apiBaseUrl);
    const account = credentialAccount(apiBaseUrl);
    const label = `Glitch MCP token (${hostOf(apiBaseUrl)})`;
    let fallbackReason: string | undefined;

    if (this.preference !== "file") {
      try {
        if (this.keyring) {
          if (!(await this.keyring.available())) {
            throw new Error(this.keyring.name === "keychain"
              ? "macOS Keychain (/usr/bin/security) is not available."
              : "secret-tool is not installed or no D-Bus session is running.");
          }
          await this.keyring.set(account, label, token);
          await this.updateProfile(key, (entry) => {
            delete entry.token;
            delete entry.token_dpapi;
            entry.token_storage = this.keyring!.name;
            entry.token_hint = redactToken(token)!;
          });
          return { backend: this.keyring.name, location: this.describeLocation(this.keyring.name, apiBaseUrl) };
        }
        if (this.sealer) {
          if (!(await this.sealer.available())) {
            throw new Error("Windows PowerShell is not available for DPAPI encryption.");
          }
          const sealed = await this.sealer.seal(token);
          await this.updateProfile(key, (entry) => {
            delete entry.token;
            entry.token_dpapi = sealed;
            entry.token_storage = "dpapi";
            entry.token_hint = redactToken(token)!;
          });
          return { backend: "dpapi", location: this.describeLocation("dpapi", apiBaseUrl) };
        }
      } catch (error) {
        const reason = error instanceof Error ? error.message : "the OS credential store failed.";
        if (this.preference !== "auto") {
          throw new GlitchMcpError("configuration_error", `Could not store the token: ${reason}`);
        }
        fallbackReason = reason;
        this.warnFn(`${reason} Storing the Glitch token in ${this.filePath} (mode 0600) instead.`);
      }
    }

    await this.updateProfile(key, (entry) => {
      delete entry.token_dpapi;
      entry.token = token;
      entry.token_storage = "file";
      entry.token_hint = redactToken(token)!;
    });
    return {
      backend: "file",
      location: this.describeLocation("file", apiBaseUrl),
      ...(fallbackReason ? { fallbackReason } : {})
    };
  }

  /** Store (or with undefined, remove) the default title id for an API base URL. */
  async saveDefaultTitle(apiBaseUrl: string, titleId: string | undefined): Promise<void> {
    this.assertEnabled();
    const normalized = titleId === undefined ? undefined : normalizeTitleId(titleId);
    await this.updateProfile(profileKey(apiBaseUrl), (entry) => {
      if (normalized) {
        entry.default_title_id = normalized;
      } else {
        delete entry.default_title_id;
      }
    });
  }

  /** Remove the stored token (from every backend) and optionally the default title. */
  async clear(apiBaseUrl: string, options: { token?: boolean; defaultTitle?: boolean } = {}): Promise<ClearResult> {
    this.assertEnabled();
    const clearToken = options.token ?? true;
    const clearTitle = options.defaultTitle ?? false;
    let removedToken = false;
    let removedDefaultTitle = false;

    if (clearToken && this.preference !== "file" && this.keyring && (await this.keyring.available())) {
      removedToken = await this.keyring.delete(credentialAccount(apiBaseUrl));
    }

    const key = profileKey(apiBaseUrl);
    const file = await this.readFile();
    if (file?.profiles[key]) {
      await this.updateProfile(key, (entry) => {
        if (clearToken) {
          if (entry.token || entry.token_dpapi || entry.token_storage) {
            removedToken = removedToken || Boolean(entry.token || entry.token_dpapi);
          }
          delete entry.token;
          delete entry.token_dpapi;
          delete entry.token_storage;
          delete entry.token_hint;
        }
        if (clearTitle && entry.default_title_id) {
          removedDefaultTitle = true;
          delete entry.default_title_id;
        }
      });
    }
    return { removedToken, removedDefaultTitle };
  }

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new GlitchMcpError(
        "configuration_error",
        "Local credential storage is turned off (GLITCH_MCP_CREDENTIAL_BACKEND=none). Set GLITCH_API_TOKEN in the MCP client config instead."
      );
    }
  }

  /**
   * Read the credentials file. Returns undefined when it is missing, unreadable,
   * malformed, or (on POSIX) readable by group/others or owned by someone else.
   */
  private async readFile(): Promise<CredentialFile | undefined> {
    let info;
    try {
      info = await stat(this.filePath);
    } catch {
      return undefined;
    }
    if (!info.isFile()) {
      this.warnFn(`ignoring ${this.filePath}: not a regular file.`);
      return undefined;
    }
    if (this.platform !== "win32") {
      if ((info.mode & 0o077) !== 0) {
        this.warnFn(
          `ignoring ${this.filePath}: permissions ${(info.mode & 0o777).toString(8).padStart(4, "0")} let other users read it. `
          + `Run: chmod 600 "${this.filePath}" (and consider replacing the token).`
        );
        return undefined;
      }
      if (typeof process.getuid === "function" && info.uid !== process.getuid()) {
        this.warnFn(`ignoring ${this.filePath}: it is owned by another user.`);
        return undefined;
      }
    }
    try {
      const parsed = JSON.parse(await readFile(this.filePath, "utf8")) as unknown;
      if (!parsed || typeof parsed !== "object" || typeof (parsed as CredentialFile).profiles !== "object" || (parsed as CredentialFile).profiles === null) {
        throw new Error("bad shape");
      }
      return parsed as CredentialFile;
    } catch {
      this.warnFn(`ignoring ${this.filePath}: it is not a valid Glitch MCP credentials file.`);
      return undefined;
    }
  }

  private async updateProfile(key: string, mutate: (entry: ProfileEntry) => void): Promise<void> {
    const file: CredentialFile = (await this.readFile()) ?? { version: FILE_VERSION, profiles: {} };
    const entry: ProfileEntry = { ...(file.profiles[key] ?? {}) };
    mutate(entry);
    const hasContent = Boolean(entry.token || entry.token_dpapi || entry.token_storage || entry.default_title_id);
    if (hasContent) {
      entry.updated_at = new Date().toISOString();
      file.profiles[key] = entry;
    } else {
      delete file.profiles[key];
    }
    file.version = FILE_VERSION;
    file.note = "Managed by glitch-mcp. Tokens may be stored in the OS credential store instead of this file. Do not share or commit this file.";
    if (Object.keys(file.profiles).length === 0) {
      await unlink(this.filePath).catch(() => undefined);
      return;
    }
    await this.writeFileAtomic(`${JSON.stringify(file, null, 2)}\n`);
  }

  /** Write via temp file + rename, directory 0700, file 0600. */
  private async writeFileAtomic(contents: string): Promise<void> {
    const dir = dirname(this.filePath);
    await mkdir(dir, { recursive: true, mode: 0o700 });
    if (this.platform !== "win32") {
      const info = await stat(dir);
      if ((info.mode & 0o077) !== 0) {
        await chmod(dir, 0o700);
      }
    }
    const temp = join(dir, `.credentials.${process.pid}.${randomBytes(6).toString("hex")}.tmp`);
    const handle = await open(temp, "wx", 0o600);
    try {
      await handle.writeFile(contents, "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      if (this.platform !== "win32") {
        await chmod(temp, 0o600);
      }
      await rename(temp, this.filePath);
    } catch (error) {
      await unlink(temp).catch(() => undefined);
      throw error;
    }
  }
}
