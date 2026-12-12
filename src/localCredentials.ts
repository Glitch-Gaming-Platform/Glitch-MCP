import { GlitchMcpConfig } from "./config.js";
import { CredentialStore, LoadedCredentials, SaveTokenResult, SecretBackendName, normalizeTitleId, normalizeToken, redactToken } from "./credentialStore.js";

export type TokenSource = "env" | SecretBackendName | "none";
export type TitleSource = "env" | "file" | "none";

export interface CredentialStatus {
  readonly api_base_url: string;
  readonly token_source: TokenSource;
  /** Which environment variable supplied the token, when token_source is env. */
  readonly token_env_var?: "GLITCH_API_TOKEN" | "GLITCH_MCP_TOKEN";
  /** Redacted token hint (for stored tokens only). Never the token. */
  readonly token_hint?: string;
  readonly default_title_id?: string;
  readonly default_title_source: TitleSource;
  readonly storage_enabled: boolean;
  readonly storage_backend_preference: string;
  readonly credentials_file: string;
  /** A stored token that is not used because an env token wins. */
  readonly stored_token_shadowed_by_env?: boolean;
  readonly stored_token_location?: string;
}

/**
 * Credential state for one local stdio process: what came from the environment,
 * what came from the local store, and the operations that change the store.
 *
 * Resolution order: an explicit env var (GLITCH_API_TOKEN / GLITCH_MCP_TOKEN,
 * GLITCH_TITLE_ID / GLITCH_MCP_DEFAULT_TITLE_ID) always wins, then the stored
 * credential for this API base URL, then nothing (the agent asks once and saves).
 *
 * Only created for stdio and `doctor`. The shared HTTP transport never reads or
 * writes the server machine's credential store.
 */
export class LocalCredentials {
  readonly store: CredentialStore;
  readonly apiBaseUrl: string;
  private readonly envToken: string | undefined;
  private readonly envTokenVar: "GLITCH_API_TOKEN" | "GLITCH_MCP_TOKEN" | undefined;
  private readonly envTitleId: string | undefined;
  private storedToken: string | undefined;
  private storedTokenBackend: SecretBackendName | undefined;
  private storedTitleId: string | undefined;
  private storedHint: string | undefined;

  private constructor(store: CredentialStore, config: GlitchMcpConfig, env: NodeJS.ProcessEnv, stored: LoadedCredentials) {
    this.store = store;
    this.apiBaseUrl = config.apiBaseUrl;
    this.envToken = config.token;
    this.envTokenVar = config.token ? (env.GLITCH_API_TOKEN ? "GLITCH_API_TOKEN" : "GLITCH_MCP_TOKEN") : undefined;
    this.envTitleId = config.defaultTitleId;
    this.storedToken = stored.token;
    this.storedTokenBackend = stored.tokenBackend;
    this.storedTitleId = stored.defaultTitleId;
    this.storedHint = stored.tokenHint;
  }

  /**
   * Load stored credentials and return the effective config. When the env
   * already supplies both a token and a title the store is not touched at all,
   * and when it supplies a token only the OS keyring is not queried.
   */
  static async resolve(
    config: GlitchMcpConfig,
    options: { env?: NodeJS.ProcessEnv; store?: CredentialStore } = {}
  ): Promise<{ config: GlitchMcpConfig; credentials: LocalCredentials }> {
    const env = options.env ?? process.env;
    const store = options.store ?? new CredentialStore({ env });
    let stored: LoadedCredentials = {};
    if (store.enabled && !(config.token && config.defaultTitleId)) {
      try {
        stored = await store.load(config.apiBaseUrl, { includeToken: !config.token });
      } catch {
        // A broken store must never stop the adapter from starting.
        stored = {};
      }
    }
    const credentials = new LocalCredentials(store, config, env, stored);
    return { config: credentials.applyTo(config), credentials };
  }

  /** The config with the effective token and default title filled in. */
  applyTo(config: GlitchMcpConfig): GlitchMcpConfig {
    const { token: _token, defaultTitleId: _title, ...rest } = config;
    const token = this.activeToken;
    const titleId = this.activeTitleId;
    return {
      ...rest,
      ...(token ? { token } : {}),
      ...(titleId ? { defaultTitleId: titleId } : {})
    };
  }

  get activeToken(): string | undefined {
    return this.envToken ?? this.storedToken;
  }

  get activeTitleId(): string | undefined {
    return this.envTitleId ?? this.storedTitleId;
  }

  get tokenSource(): TokenSource {
    if (this.envToken) return "env";
    if (this.storedToken && this.storedTokenBackend) return this.storedTokenBackend;
    return "none";
  }

  get titleFromEnv(): boolean {
    return Boolean(this.envTitleId);
  }

  status(): CredentialStatus {
    const source = this.tokenSource;
    const storedHint = this.storedToken ? redactToken(this.storedToken) : this.storedHint;
    return {
      api_base_url: this.apiBaseUrl,
      token_source: source,
      ...(this.envTokenVar ? { token_env_var: this.envTokenVar } : {}),
      // Env token values are never summarized (see docs/auth.md alias diagnostics).
      ...(source !== "env" && source !== "none" && storedHint ? { token_hint: storedHint } : {}),
      ...(this.activeTitleId ? { default_title_id: this.activeTitleId } : {}),
      default_title_source: this.envTitleId ? "env" : this.storedTitleId ? "file" : "none",
      storage_enabled: this.store.enabled,
      storage_backend_preference: this.store.preference,
      credentials_file: this.store.filePath,
      ...(source === "env" && (this.storedToken || this.storedHint) ? { stored_token_shadowed_by_env: true } : {}),
      ...(source !== "env" && source !== "none" ? { stored_token_location: this.store.describeLocation(source, this.apiBaseUrl) } : {})
    };
  }

  /**
   * Store a token. Returns whether it is now the active token (false when an env
   * token wins for this process).
   */
  async saveToken(rawToken: string): Promise<SaveTokenResult & { readonly active: boolean; readonly tokenHint: string }> {
    const token = normalizeToken(rawToken);
    const result = await this.store.saveToken(this.apiBaseUrl, token);
    this.storedToken = token;
    this.storedTokenBackend = result.backend;
    this.storedHint = redactToken(token);
    return { ...result, active: !this.envToken, tokenHint: redactToken(token) ?? "…(hidden)" };
  }

  async saveDefaultTitle(titleId: string): Promise<{ readonly active: boolean }> {
    const normalized = normalizeTitleId(titleId);
    await this.store.saveDefaultTitle(this.apiBaseUrl, normalized);
    this.storedTitleId = normalized;
    return { active: !this.envTitleId };
  }

  async forget(options: { defaultTitle: boolean }): Promise<{ removedToken: boolean; removedDefaultTitle: boolean; envTokenStillActive: boolean }> {
    const result = await this.store.clear(this.apiBaseUrl, { token: true, defaultTitle: options.defaultTitle });
    const hadStored = Boolean(this.storedToken || this.storedHint);
    this.storedToken = undefined;
    this.storedTokenBackend = undefined;
    this.storedHint = undefined;
    if (options.defaultTitle) {
      this.storedTitleId = undefined;
    }
    return {
      removedToken: result.removedToken || hadStored,
      removedDefaultTitle: result.removedDefaultTitle,
      envTokenStillActive: Boolean(this.envToken)
    };
  }
}
