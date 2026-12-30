import { GlitchMcpConfig } from "./config.js";
import { GlitchMcpError, titleRequiredError } from "./errors.js";
import { FetchLike, GlitchHttpClient } from "./http.js";
import type { LocalCredentials } from "./localCredentials.js";
import { SseMessage, parseSseStream } from "./sse.js";

/** Sent on presign/initiate calls so the backend may route direct uploads to Azure Blob. */
export const DIRECT_UPLOAD_CAPABILITIES = ["upload_headers", "azure_block"];

export type JsonObject = Record<string, unknown>;

export interface TitleSelectionStore {
  get(): string | undefined;
  set(titleId: string): void;
}

function deploymentFailure(build: JsonObject, buildId: string): {
  message: string;
  details: {
    buildId: string;
    failureStage?: string;
    deploymentErrorCode?: string;
    retryable?: boolean;
  };
} {
  const errorCode = stringOrUndefined(build.error_code) || "deployment_failed";
  const failureStage = stringOrUndefined(build.failure_stage) || stringOrUndefined(build.failed_at_step);
  const errorMessage = stringOrUndefined(build.error_message)
    || stringOrUndefined(build.error_log)
    || stringOrUndefined(build.error)
    || `Game build ${buildId} failed during deployment.`;
  const remediation = stringOrUndefined(build.remediation);
  const retryable = typeof build.retryable === "boolean" ? build.retryable : undefined;
  const parts = [
    `Game build ${buildId} failed.`,
    `Code: ${errorCode}.`,
    failureStage ? `Stage: ${failureStage}.` : undefined,
    `Retryable: ${retryable === true ? "yes" : retryable === false ? "no" : "unknown"}.`,
    `Message: ${errorMessage}`,
    remediation ? `Next step: ${remediation}` : undefined
  ].filter((value): value is string => Boolean(value));

  return {
    message: parts.join(" "),
    details: {
      buildId,
      ...(failureStage ? { failureStage } : {}),
      deploymentErrorCode: errorCode,
      ...(retryable === undefined ? {} : { retryable })
    }
  };
}

function stringOrUndefined(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/**
 * In-memory title selection for stdio sessions.
 *
 * Remote hosted MCP deployments should generally rely on OAuth scopes and
 * explicit title_id arguments. The local stdio proxy can safely keep a selected
 * title for the lifetime of one developer's MCP process.
 */
export class MemoryTitleSelectionStore implements TitleSelectionStore {
  private selectedTitleId?: string;

  get(): string | undefined {
    return this.selectedTitleId;
  }

  set(titleId: string): void {
    this.selectedTitleId = titleId;
  }
}

export interface GlitchClientOptions {
  /**
   * Per-session bearer token that overrides config.token.
   *
   * The Streamable HTTP transport sets this from each incoming request's
   * Authorization header so a hosted, multi-tenant deployment forwards the
   * caller's own credential instead of a single shared operator token. The
   * stdio proxy leaves this undefined and falls back to config.token.
   */
  readonly authToken?: string;

  /**
   * Whether glitch_upload_file may read files from the local disk.
   *
   * Defaults to config.allowLocalFileReads, then false. The stdio transport
   * passes true (developer's own machine); the shared HTTP transport leaves it
   * false so it never reads the server's filesystem from a tool argument.
   */
  readonly allowLocalFileReads?: boolean;

  /**
   * Local credential store for this stdio process. Enables the credential tools
   * (status, save, forget). Never set for the shared HTTP transport, and ignored
   * when authToken is set.
   */
  readonly localCredentials?: LocalCredentials;
}

export class GlitchClient {
  private config: GlitchMcpConfig;
  private http: GlitchHttpClient;
  private readonly fetchFn: FetchLike | undefined;
  private readonly titles: TitleSelectionStore;

  /** Local credential store (stdio only); undefined over HTTP. */
  readonly localCredentials: LocalCredentials | undefined;

  /** Whether the upload tool may read local file paths in this session. */
  readonly canReadLocalFiles: boolean;

  /** Optional real-path roots that local file uploads must stay inside. */
  readonly uploadAllowedRoots: readonly string[];

  constructor(
    config: GlitchMcpConfig,
    fetchFn?: FetchLike,
    titles: TitleSelectionStore = new MemoryTitleSelectionStore(),
    options: GlitchClientOptions = {}
  ) {
    // A per-request auth token always takes precedence over the static config
    // token so the same adapter code is safe in single-tenant stdio mode and
    // multi-tenant hosted HTTP mode.
    this.config = options.authToken ? { ...config, token: options.authToken } : config;
    this.fetchFn = fetchFn;
    this.http = new GlitchHttpClient(this.config, fetchFn);
    this.localCredentials = options.authToken ? undefined : options.localCredentials;
    this.titles = titles;
    this.canReadLocalFiles = options.allowLocalFileReads ?? this.config.allowLocalFileReads ?? false;
    this.uploadAllowedRoots = this.config.uploadAllowedRoots || [];
  }

  /** Whether any bearer token is configured for this session. */
  get hasToken(): boolean {
    return Boolean(this.config.token);
  }

  /** Where developers create Glitch MCP tokens: the game's MCP page, or the MCP home. */
  mcpTokenPageUrl(titleId?: string): string {
    const base = this.config.dashboardBaseUrl.replace(/\/+$/, "");
    return titleId ? `${base}/mcp/titles/${encodeURIComponent(titleId)}` : `${base}/mcp`;
  }

  /** API base URL this client talks to (not secret). */
  get apiBaseUrl(): string {
    return this.config.apiBaseUrl;
  }

  /**
   * Switch this local session to a newly saved token (and optional default
   * title) without restarting the MCP process. Only used with localCredentials.
   */
  applyLocalCredentials(): void {
    if (!this.localCredentials) {
      return;
    }
    this.config = this.localCredentials.applyTo(this.config);
    this.http = new GlitchHttpClient(this.config, this.fetchFn);
  }

  /** Check a candidate token against the hosted service without switching to it. */
  async authStatusWithToken(token: string, titleId?: string): Promise<JsonObject> {
    const probe = new GlitchHttpClient({ ...this.config, token }, this.fetchFn);
    return probe.get<JsonObject>("/mcp/v1/auth/status", { title_id: titleId });
  }

  get selectedTitleId(): string | undefined {
    return this.titles.get() || this.config.defaultTitleId;
  }

  dashboardUrl(kind: "title" | "run" | "action" | "billing" | "deploy" | "hosting" | "distribution" | "leaderboards" | "achievements" | "reports" | "playtesting", input: { titleId: string; runId?: string; actionId?: string; reportPath?: string }): string {
    const base = this.config.dashboardBaseUrl.replace(/\/+$/, "");
    const titlePath = `${base}/agents/titles/${encodeURIComponent(input.titleId)}`;

    switch (kind) {
      case "reports":
        return `${base}/reports/${encodeURIComponent(input.titleId)}/title${input.reportPath ? `/${encodeURIComponent(input.reportPath)}` : ""}`;
      case "run":
        return input.runId ? `${titlePath}?run=${encodeURIComponent(input.runId)}` : titlePath;
      case "action":
        return input.actionId ? `${titlePath}?action=${encodeURIComponent(input.actionId)}` : titlePath;
      case "billing":
        // The MCP title page holds the single $10/month Glitch MCP checkout.
        return `${base}/mcp/titles/${encodeURIComponent(input.titleId)}`;
      case "deploy":
        // Game uploads. Glitch Hosting is a separate product with its own page.
        return `${base}/games/admin/${encodeURIComponent(input.titleId)}/deploy`;
      case "hosting":
        return `${base}/games/admin/${encodeURIComponent(input.titleId)}/hosting`;
      case "distribution":
        return `${base}/games/admin/${encodeURIComponent(input.titleId)}/distribution`;
      case "leaderboards":
      case "achievements":
        return `${base}/games/admin/${encodeURIComponent(input.titleId)}/${kind}`;
      case "playtesting":
        return `${base}/playtesting/${encodeURIComponent(input.titleId)}/view`;
      case "title":
      default:
        return titlePath;
    }
  }

  resolveTitleId(inputTitleId?: string): string {
    const titleId = inputTitleId || this.titles.get() || this.config.defaultTitleId;
    if (!titleId) {
      throw titleRequiredError();
    }
    return titleId;
  }

  async authStatus(titleId?: string): Promise<JsonObject> {
    return this.http.get<JsonObject>("/mcp/v1/auth/status", { title_id: titleId });
  }

  async listTitles(includeArchived = false): Promise<JsonObject> {
    return this.http.get<JsonObject>("/mcp/v1/titles", { include_archived: includeArchived });
  }

  async selectTitle(titleId: string): Promise<JsonObject> {
    const context = await this.titleContext(titleId);
    this.titles.set(titleId);
    return {
      selected_title_id: titleId,
      context
    };
  }

  async influencerCampaignOperation(titleId: string, operation: string, args: JsonObject): Promise<JsonObject> {
    const path = `/mcp/v1/titles/${segment(titleId)}/influencer-campaigns/${segment(operation)}`;
    // Sourcing research uses POST with a read-only backend ability so array IDs
    // are passed as JSON rather than ambiguous query-string encodings.
    return ["list", "get", "templates.list", "templates.get", "invitations.list", "replies.list", "replies.get",
      "influencers.list", "influencers.get", "influencers.results", "proposals.list", "onboarding.get", "links.list", "email_sender.get"].includes(operation)
      ? this.http.get<JsonObject>(path, args)
      : this.http.post<JsonObject>(path, args);
  }

  async titleContext(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/context`);
  }

  /** Public genre taxonomy used by the game-design blueprint generator. */
  async listGameGenres(): Promise<unknown[]> {
    return this.http.get<unknown[]>("/util/genres");
  }

  /**
   * Generate a public mechanics/core-loop blueprint.
   *
   * OpenAI-backed generation can take longer than ordinary API requests, so
   * this call receives at least two minutes while preserving a larger caller
   * configured timeout.
   */
  async generateGameDesignBlueprint(body: JsonObject): Promise<JsonObject> {
    return this.http.postWithTimeout<JsonObject>(
      "/tools/game-design/blueprint",
      body,
      Math.max(this.config.timeoutMs, 120_000)
    );
  }

  async analyticsCapabilities(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/analytics/capabilities`);
  }

  /**
   * Several reports run per call (a whole family when report_keys is omitted), so this call
   * receives at least two minutes while preserving a larger caller-configured timeout.
   */
  async analyticsQuery(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.postWithTimeout<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/analytics/query`,
      body,
      Math.max(this.config.timeoutMs, 120_000)
    );
  }

  async steamResearch(titleId: string, operation: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/steam/research/${segment(operation)}`, body);
  }

  async marketResearch(titleId: string, operation: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/market-research/${segment(operation)}`, body);
  }

  /** Steam Financial API status, reports, sales line items or wishlist rows synced into Glitch. */
  async steamFinancials(titleId: string, view: "status" | "reports" | "sales" | "wishlists", query?: Record<string, unknown>): Promise<JsonObject> {
    const suffix = view === "status" ? "" : `/${view}`;
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/steam-financials${suffix}`, query);
  }

  /** Queue a refresh of Steam Financial API data. Pulls data only; cannot change the stored key. */
  async syncSteamFinancials(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/steam-financials/sync`, body);
  }

  /** Verify and store the title's Steam Financial API key (encrypted; never returned). */
  async setSteamFinancialKey(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/steam-financials/key`, { ...body, confirm: true });
  }

  /** Remove the title's Steam Financial API key; purge_data also deletes the stored history. */
  async removeSteamFinancialKey(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/steam-financials/key`, { ...body, confirm: true });
  }

  async gameMonetization(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/monetization`);
  }

  async updateGameMonetization(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/monetization`, body);
  }

  async gameDiscounts(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/discounts`);
  }

  async scheduleGameDiscount(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/discounts`, body);
  }

  async endGameDiscount(titleId: string, discountId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/discounts/${segment(discountId)}/end`, { confirm: true });
  }

  async gamePage(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/page`);
  }

  async updateGamePage(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.patch<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/page`, body);
  }

  async setGameGenres(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/page/genres`, body);
  }

  async setGameGallery(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/page/gallery`, body);
  }

  async setGameImages(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/page/images`, body);
  }

  async verifyTrialActivity(titleId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>('/mcp/v1/titles/' + segment(titleId) + '/billing/verify-activity', {});
  }

  async billingStatus(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/billing`);
  }

  /** Cancel the game's Glitch MCP plan. A free trial ends with no charge; a paid plan stops now. */
  async cancelMcpSubscription(titleId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/billing/cancel`, { confirm: true });
  }

  /** Keep a canceled Glitch MCP free trial while it is still running. */
  async resumeMcpSubscription(titleId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/billing/resume`, {});
  }

  async redeemTrialCode(code: string, titleId?: string): Promise<JsonObject> {
    return this.http.post<JsonObject>("/mcp/v1/promo-trial/redeem", titleId ? { code, title_id: titleId } : { code });
  }

  // --- Managed game website hosting ---
  async hostingDashboard(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/hosting`);
  }

  async hostingChannelAnalytics(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/hosting/analytics/channels`, query);
  }

  async createHostingSite(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/hosting/sites`, body);
  }

  async updateHostingSite(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}`, body);
  }

  async hostingReleases(titleId: string, siteId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(
      `/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/releases`,
      query
    );
  }

  async createHostingRelease(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/releases`,
      body
    );
  }

  async promoteHostingRelease(titleId: string, siteId: string, releaseId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/releases/${segment(releaseId)}/promote`,
      {}
    );
  }

  async waitForHostingPublicRoute(
    hostname: string,
    expectedSiteId: string,
    timeoutMs = 60_000,
    pollIntervalMs = 2_000
  ): Promise<JsonObject> {
    const normalizedHost = hostname.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
    if (!normalizedHost || normalizedHost.includes("/") || !normalizedHost.includes(".")) {
      throw new GlitchMcpError("validation_error", "Glitch returned an invalid hosted-game hostname.");
    }

    const deadline = Date.now() + Math.max(1_000, timeoutMs);
    let lastStatus: number | undefined;
    let lastSiteHeader: string | null = null;

    while (Date.now() < deadline) {
      try {
        const response = await this.http.getPublic(
          `https://${normalizedHost}/`,
          Math.min(15_000, Math.max(1_000, deadline - Date.now()))
        );
        lastStatus = response.status;
        lastSiteHeader = response.headers.get("x-glitch-hosting-site");

        if (response.ok && lastSiteHeader === expectedSiteId) {
          return {
            url: `https://${normalizedHost}/`,
            status: response.status,
            hosting_site_id: lastSiteHeader,
            hosting_release_id: response.headers.get("x-glitch-hosting-release") || undefined
          };
        }
      } catch (error) {
        if (error instanceof GlitchMcpError && error.code !== "upstream_timeout" && error.code !== "upstream_error") {
          throw error;
        }
      }

      if (Date.now() < deadline) {
        await sleep(Math.min(pollIntervalMs, Math.max(1, deadline - Date.now())));
      }
    }

    throw new GlitchMcpError(
      "upstream_error",
      `Glitch promoted the hosting release, but public verification did not prove that https://${normalizedHost}/ is routing to hosting site ${expectedSiteId}. Last HTTP status: ${lastStatus ?? "unreachable"}; hosting site header: ${lastSiteHeader || "missing"}. Retry publishing the same release after routing finishes propagating; do not create a duplicate release.`
    );
  }

  async connectHostingDomain(titleId: string, siteId: string, hostname: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/domains`, { hostname });
  }

  async verifyHostingDomain(titleId: string, siteId: string, domainId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/domains/${segment(domainId)}/verify`,
      {}
    );
  }

  async hostingAiInstructions(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/ai-instructions`,
      body
    );
  }

  async listHostingServices(titleId: string, siteId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/services`);
  }

  async estimateHostingServices(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/services/estimate`, body);
  }

  async applyHostingServices(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/services/apply`, body);
  }

  async checkHostingDomainAvailability(titleId: string, hostname: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/domains/check`, { hostname });
  }

  async purchaseHostingDomain(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/domains/purchase`,
      body
    );
  }

  async changeHostingPlan(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/billing/checkout`, body);
  }

  async confirmHostingCheckout(titleId: string, checkoutSessionId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/hosting/billing/confirm`, {
      checkout_session_id: checkoutSessionId,
      confirm: true
    });
  }

  async listHostingDatabases(titleId: string, siteId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases`,
      query
    );
  }

  async getHostingDatabase(titleId: string, siteId: string, databaseId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases/${segment(databaseId)}`
    );
  }

  async createHostingDatabase(titleId: string, siteId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases`,
      body
    );
  }

  async updateHostingDatabase(titleId: string, siteId: string, databaseId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases/${segment(databaseId)}`,
      body
    );
  }

  async retryHostingDatabase(titleId: string, siteId: string, databaseId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases/${segment(databaseId)}/retry`,
      body
    );
  }

  async deleteHostingDatabase(titleId: string, siteId: string, databaseId: string, confirmation: string): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/hosting/sites/${segment(siteId)}/databases/${segment(databaseId)}`,
      { confirmation, confirm: true }
    );
  }

  async waitForDeploymentReady(titleId: string, buildId: string, timeoutMs: number, pollIntervalMs: number): Promise<JsonObject> {
    const startedAt = Date.now();

    while (Date.now() - startedAt <= timeoutMs) {
      const deployments = await this.listDeployments(titleId, { per_page: 100 });
      const build = collectionItems(deployments).find((item) => String(item.id || "") === buildId);
      if (build) {
        const status = String(build.status || "").toLowerCase();
        if (status === "ready") {
          return build;
        }
        if (status === "failed") {
          const failure = deploymentFailure(build, buildId);
          throw new GlitchMcpError(
            "upstream_error",
            failure.message,
            failure.details
          );
        }
        if (status === "inactive") {
          throw new GlitchMcpError(
            "conflict",
            `Game build ${buildId} is inactive, not processing or ready. Verify that this is the intended finished build before requesting an allowed activation transition.`,
            { buildId }
          );
        }
      }

      await sleep(pollIntervalMs);
    }

    throw new GlitchMcpError(
      "upstream_timeout",
      `Timed out waiting for game build ${buildId} to become ready. The build was not re-uploaded or activated; resume polling this same build id and inspect its processing_stage and deployment_heartbeat_at.`,
      { status: 408, buildId, retryable: true }
    );
  }

  async waitForHostingReleaseReady(
    titleId: string,
    siteId: string,
    releaseId: string,
    timeoutMs: number,
    pollIntervalMs: number
  ): Promise<JsonObject> {
    const startedAt = Date.now();

    while (Date.now() - startedAt <= timeoutMs) {
      const releases = await this.hostingReleases(titleId, siteId, { per_page: 100 });
      const release = collectionItems(releases).find((item) => String(item.id || "") === releaseId);
      if (release) {
        const status = String(release.status || "").toLowerCase();
        if (["ready", "active", "inactive"].includes(status)) {
          return release;
        }
        if (status === "failed") {
          throw new GlitchMcpError(
            "upstream_error",
            String(release.error_message || `Hosting release ${releaseId} failed during processing.`)
          );
        }
      }

      await sleep(pollIntervalMs);
    }

    throw new GlitchMcpError("upstream_timeout", `Timed out waiting for hosting release ${releaseId} to become ready.`, { status: 408 });
  }

  // --- Multi-store distribution (Games admin > Distribution) ---
  // distribution:read, distribution:submit and distribution:connections abilities.
  private distributionPath(titleId: string, suffix = ""): string {
    return `/mcp/v1/titles/${segment(titleId)}/distribution${suffix}`;
  }

  async distributionOverview(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(this.distributionPath(titleId));
  }

  async distributionPlatforms(titleId: string): Promise<JsonObject[]> {
    const data = await this.http.get<unknown>(this.distributionPath(titleId, "/platforms"));
    return collectionItems(data);
  }

  /** Credentials are write-only: the backend stores them encrypted and never returns them. */
  async connectDistributionStore(titleId: string, platform: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(this.distributionPath(titleId, `/connections/${segment(platform)}`), body);
  }

  async updateDistributionStore(titleId: string, platform: string, body: JsonObject): Promise<JsonObject> {
    return this.http.patch<JsonObject>(this.distributionPath(titleId, `/connections/${segment(platform)}`), body);
  }

  async testDistributionStore(titleId: string, platform: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, `/connections/${segment(platform)}/test`), {});
  }

  async distributionStoreApps(titleId: string, platform: string): Promise<JsonObject[]> {
    const data = await this.http.get<unknown>(this.distributionPath(titleId, `/connections/${segment(platform)}/apps`));
    return collectionItems(data);
  }

  async distributionArtifacts(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(this.distributionPath(titleId, "/artifacts"));
  }

  /**
   * Returns { artifact, upload_url, upload_method, upload_headers, upload_provider, expires_in_seconds }.
   * Declares the direct-upload capabilities, so the URL may be S3 or Azure Blob: always PUT with
   * exactly the returned upload_headers.
   */
  async createDistributionArtifact(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, "/artifacts"), { ...body, capabilities: DIRECT_UPLOAD_CAPABILITIES });
  }

  async distributionArtifactFromBuild(titleId: string, gameBuildId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, "/artifacts/from-build"), { game_build_id: gameBuildId });
  }

  async completeDistributionArtifact(titleId: string, artifactId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, `/artifacts/${segment(artifactId)}/complete`), {});
  }

  /**
   * PUT a local artifact to the pre-signed storage URL returned by
   * createDistributionArtifact. Never sends the Glitch Authorization header.
   */
  async uploadDistributionArtifactFile(
    uploadUrl: string,
    file: Blob,
    headers: Record<string, string>,
    options: { timeoutMs: number; signal?: AbortSignal }
  ): Promise<void> {
    await this.http.putPresigned(uploadUrl, file, headers, options.timeoutMs, options.signal);
  }

  async distributionSubmissions(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(this.distributionPath(titleId, "/submissions"), query);
  }

  /** A non-dry-run push requires confirm=true; the backend rejects it with confirmation_required otherwise. */
  async createDistributionSubmission(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, "/submissions"), body);
  }

  async distributionSubmission(titleId: string, submissionId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(this.distributionPath(titleId, `/submissions/${segment(submissionId)}`));
  }

  async distributionSubmissionAction(
    titleId: string,
    submissionId: string,
    action: "cancel" | "retry" | "refresh" | "result",
    body: JsonObject = {}
  ): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, `/submissions/${segment(submissionId)}/${action}`), body);
  }

  async distributionReports(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(this.distributionPath(titleId, "/reports"), query);
  }

  async syncDistributionReports(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(this.distributionPath(titleId, "/reports/sync"), body);
  }

  async marketingCapabilities(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>("/mcp/v1/titles/" + segment(titleId) + "/marketing/capabilities");
  }

  async marketingOperation(titleId: string, operation: string, args: JsonObject, confirm = false): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      "/mcp/v1/titles/" + segment(titleId) + "/marketing/operations/" + segment(operation),
      { arguments: args, confirm }
    );
  }

  async socialCapabilities(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/social/capabilities`);
  }

  /** Authoritative title-scoped schemas, abilities, units, mutation metadata and provider facts. */
  async microtransactionCapabilities(titleId: string): Promise<JsonObject> {
    const data = await this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/microtransactions/capabilities`);
    if (!data || data.title_id !== titleId || !Array.isArray(data.operations) || data.operations.length === 0) {
      throw new GlitchMcpError("upstream_error", "The commerce server returned an invalid or empty capability catalog for this title.");
    }
    return data;
  }

  async preorderCapabilities(titleId: string): Promise<JsonObject> {
    const data = await this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/preorders/capabilities`);
    if (!data || !Array.isArray(data.operations) || data.operations.length === 0) {
      throw new GlitchMcpError("upstream_error", "The preorder server returned an invalid or empty capability catalog for this title.");
    }
    return data;
  }

  async preorderOperation(titleId: string, operation: string, args: JsonObject): Promise<JsonObject> {
    const data = await this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/preorders/operations/${segment(operation)}`,
      { arguments: args }
    );
    if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).length === 0) {
      throw new GlitchMcpError("upstream_error", "The preorder server returned an empty operation result. Inspect the existing offer or order before retrying a mutation.");
    }
    return data;
  }

  /** Never substitutes runtime title tokens for MCP authorization; host enforces every title/ability. */
  async microtransactionOperation(titleId: string, operation: string, args: JsonObject, _legacyConfirm?: boolean): Promise<JsonObject> {
    const data = await this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/microtransactions/operations/${segment(operation)}`,
      { arguments: args }
    );
    if (!data || data.operation !== operation || !data.result || typeof data.result !== "object" || Array.isArray(data.result) || Object.keys(data.result).length === 0) {
      throw new GlitchMcpError("upstream_error", "The commerce server did not return the expected non-empty operation result. Do not assume the action completed; inspect its existing resource or idempotency key before retrying.");
    }
    if (operation === "providers.onboarding") {
      try {
        const value = (data.result as JsonObject).onboarding_url;
        if (typeof value !== "string") throw new Error();
        const url = new URL(value);
        if (url.protocol !== "https:" || url.hostname !== "connect.stripe.com" || url.username || url.password || (url.port && url.port !== "443")) throw new Error();
      } catch {
        throw new GlitchMcpError("upstream_error", "The provider returned an unexpected onboarding URL; do not open it or assume onboarding completed.");
      }
    }
    return data;
  }

  /** Existing Media pipeline with explicit commerce title/actor ownership; never creates a social post. */
  async uploadMicrotransactionMedia(titleId: string, input: { bytes: Uint8Array; fileName: string; mimeType: string }): Promise<JsonObject> {
    const form = new FormData();
    form.append("media", new Blob([input.bytes as BlobPart], { type: input.mimeType }), input.fileName);
    return this.http.postMultipart<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/microtransactions/media`, form);
  }

  async socialOperation(titleId: string, operation: string, args: JsonObject, confirm = false): Promise<JsonObject> {
    return this.http.post<JsonObject>(
      `/mcp/v1/titles/${segment(titleId)}/social/operations/${segment(operation)}`,
      { arguments: args, confirm }
    );
  }

  /** Business accounts (communities) this credential can manage; a title token sees only its game's account. */
  async listBusinessAccounts(): Promise<JsonObject> {
    return this.http.get<JsonObject>("/mcp/v1/business-accounts");
  }

  /** Authoritative business account operation catalog, roles and the caller's permissions. */
  async businessAccountCapabilities(communityId: string): Promise<JsonObject> {
    assertBusinessAccountId(communityId);
    return this.http.get<JsonObject>(`/mcp/v1/business-accounts/${segment(communityId)}/capabilities`);
  }

  async businessAccountOperation(communityId: string, operation: string, args: JsonObject, confirm = false): Promise<JsonObject> {
    assertBusinessAccountId(communityId);
    return this.http.post<JsonObject>(
      `/mcp/v1/business-accounts/${segment(communityId)}/operations/${segment(operation)}`,
      { arguments: args, confirm }
    );
  }

  /** Dashboard page for a business account (manage, billing, ...). */
  businessAccountDashboardUrl(communityId: string, page: "manage" | "billing" | "subscribe" = "manage"): string {
    const base = this.config.dashboardBaseUrl.replace(/\/+$/, "");
    return `${base}/communities/${encodeURIComponent(communityId)}/${page}`;
  }

  async startRun(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runs`, body);
  }

  async getRun(titleId: string, runId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runs/${segment(runId)}`);
  }

  async waitForRun(titleId: string, runId: string, timeoutMs: number, pollIntervalMs: number): Promise<JsonObject> {
    const startedAt = Date.now();
    let lastRun: JsonObject | undefined;

    while (Date.now() - startedAt <= timeoutMs) {
      lastRun = await this.getRun(titleId, runId);
      if (runIsSettled(lastRun)) {
        return {
          timed_out: false,
          run: lastRun
        };
      }

      await sleep(pollIntervalMs);
    }

    return {
      timed_out: true,
      run: lastRun,
      message: `Timed out waiting for run ${runId}. Use glitch_get_agent_run or glitch_wait_for_agent_run to continue polling.`
    };
  }

  async runEvents(titleId: string, runId: string, query: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runs/${segment(runId)}/events`, query);
  }

  /**
   * Open the run's SSE stream and forward each event to onMessage.
   *
   * Resolves with the settled run payload when a `settled` event arrives, or
   * undefined if the stream closes/times out first. Throws GlitchMcpError if the
   * stream cannot be opened (e.g. an older backend without the endpoint) so the
   * caller can fall back to polling.
   */
  async streamRunEvents(
    titleId: string,
    runId: string,
    options: { signal?: AbortSignal; afterSeq?: number; onMessage?: (message: SseMessage) => void | Promise<void> } = {}
  ): Promise<JsonObject | undefined> {
    const query = options.afterSeq ? { after_seq: options.afterSeq } : undefined;
    const response = await this.http.openStream(
      `/mcp/v1/titles/${segment(titleId)}/runs/${segment(runId)}/stream`,
      query,
      options.signal
    );

    let settledRun: JsonObject | undefined;
    await parseSseStream(
      response,
      async (message) => {
        await options.onMessage?.(message);
        if (message.event === "settled") {
          settledRun = message.data;
        }
        if (message.event === "error") {
          throw new GlitchMcpError("upstream_error", String(message.data.message || "Glitch event stream error."));
        }
      },
      options.signal
    );

    return settledRun;
  }

  /**
   * Wait for a run to settle, streaming live events when possible.
   *
   * Prefers the SSE stream (forwarding each event to onEvent for live progress)
   * and transparently falls back to polling if streaming is unavailable or the
   * stream ends before the run settles.
   */
  async waitForRunStreaming(
    titleId: string,
    runId: string,
    options: {
      timeoutMs: number;
      pollIntervalMs: number;
      signal?: AbortSignal;
      onEvent?: (message: SseMessage) => void | Promise<void>;
    }
  ): Promise<JsonObject> {
    const deadline = Date.now() + options.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const settled = await this.streamRunEvents(titleId, runId, {
        signal: controller.signal,
        ...(options.onEvent ? { onMessage: options.onEvent } : {})
      });
      if (settled) {
        return { timed_out: false, run: settled };
      }
    } catch {
      // Streaming unavailable or interrupted — fall back to polling below.
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }

    const remaining = Math.max(0, deadline - Date.now());
    if (remaining <= 0) {
      const run = await this.getRun(titleId, runId);
      return runIsSettled(run) ? { timed_out: false, run } : { timed_out: true, run };
    }

    return this.waitForRun(titleId, runId, remaining, options.pollIntervalMs);
  }

  async finalReport(titleId: string, runId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runs/${segment(runId)}/report`);
  }

  async artifacts(titleId: string, runId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runs/${segment(runId)}/artifacts`);
  }

  async pendingActions(titleId: string, query: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/actions`, query);
  }

  async approveAction(titleId: string, actionId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/actions/${segment(actionId)}/approve`, body);
  }

  async rejectAction(titleId: string, actionId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/actions/${segment(actionId)}/reject`, body);
  }

  async executeAction(titleId: string, actionId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/actions/${segment(actionId)}/execute`, body);
  }

  async guidance(titleId: string, query: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/guidance`, query);
  }

  async answerGuidance(titleId: string, guidanceId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/guidance/${segment(guidanceId)}/answer`, body);
  }

  async createUploadUrl(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/uploads`, body);
  }

  /**
   * Upload a file directly to the MCP facade using multipart/form-data.
   *
   * The hosted facade re-checks the title scope, subscription, and allowed mime
   * types, and stores the file behind the prompt-injection boundary.
   */
  async uploadFile(
    titleId: string,
    input: { bytes: Uint8Array; fileName: string; mimeType: string; agentRunId?: string }
  ): Promise<JsonObject> {
    const form = new FormData();
    const blob = new Blob([input.bytes as BlobPart], { type: input.mimeType });
    form.append("file", blob, input.fileName);
    if (input.agentRunId) {
      form.append("agent_run_id", input.agentRunId);
    }
    return this.http.postMultipart<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/files`, form);
  }

  /**
   * Upload a developer-selected screenshot, clip, trailer, or marketing export as
   * first-class Glitch Media. Saved original assets immediately enter the
   * scheduler library when requested; optional AI enrichment runs in the
   * background and does not gate scheduling.
   */
  async uploadMediaAsset(
    titleId: string,
    input: {
      bytes: Uint8Array;
      fileName: string;
      mimeType: string;
      agentRunId?: string;
      createTitleUpdate?: boolean;
      titlePromotionScheduleId?: string;
      platforms?: readonly string[];
      sourceMetadata?: JsonObject;
    }
  ): Promise<JsonObject> {
    const form = new FormData();
    const blob = new Blob([input.bytes as BlobPart], { type: input.mimeType });
    form.append("media", blob, input.fileName);
    if (input.agentRunId) {
      form.append("agent_run_id", input.agentRunId);
    }
    if (input.createTitleUpdate !== undefined) {
      form.append("create_title_update", input.createTitleUpdate ? "1" : "0");
    }
    if (input.titlePromotionScheduleId) {
      form.append("title_promotion_schedule_id", input.titlePromotionScheduleId);
    }
    if (input.platforms?.length) {
      form.append("platforms", JSON.stringify(input.platforms));
    }
    if (input.sourceMetadata) {
      form.append("source_metadata", JSON.stringify(input.sourceMetadata));
    }
    return this.http.postMultipart<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/media`, form);
  }

  /*
   * Game services (public title API, scoped by the configured title token/JWT).
   *
   * Unlike the /mcp/v1 agent surface above, these hit the same title-scoped
   * routes a game client uses (title_or_jwt auth), so the MCP/agent can operate
   * multiplayer, cloud save, progression, and deployments for the game
   * associated with the current title token. Player-scoped calls take a
   * player_id / install_id in the body just like the SDK.
   */

  // --- Multiplayer ---
  /** Developer view of the game's lobbies (open ones unless state is given), with host epoch and migration info. */
  async listMultiplayerLobbies(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/multiplayer/lobbies`, query);
  }

  async getMultiplayerSettings(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/multiplayer/settings`);
  }

  async updateMultiplayerSettings(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/multiplayer/settings`, { ...body, confirm: true });
  }

  async getMultiplayerHealth(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/multiplayer/health`, query);
  }

  async issueTestIceServers(titleId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/multiplayer/test-ice-servers`, {});
  }

  async createMultiplayerLobby(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/multiplayer/lobbies`, body);
  }

  async browseMultiplayerServers(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/multiplayer/servers`, query);
  }

  async listMultiplayerRealms(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/multiplayer/realms`, query);
  }

  /** Public web analytics token and embed code for the game's website. */
  async webTrackingToken(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/webTrackingToken`);
  }

  // --- Runtime title tokens (install / deploy / hosting) ---
  async listRuntimeTokens(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runtime-tokens`, query);
  }

  async createRuntimeToken(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runtime-tokens`, { ...body, confirm: true });
  }

  async revokeRuntimeToken(titleId: string, tokenId: string): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/runtime-tokens/${segment(tokenId)}`, { confirm: true });
  }

  // --- Playtesting ---
  async getPlaytestSettings(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtest-settings`);
  }

  async updatePlaytestSettings(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtest-settings`, { ...body, confirm: true });
  }

  async listPlaytests(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests`, query);
  }

  async getPlaytest(titleId: string, playtestId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/${segment(playtestId)}`);
  }

  async findPlaytesters(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/testers`, query);
  }

  async invitePlaytester(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/invite`, { ...body, confirm: true });
  }

  async reviewPlaytestRequest(titleId: string, playtestId: string, decision: "approve" | "decline"): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/${segment(playtestId)}/review`, { decision, confirm: true });
  }

  async updatePlaytestQuestions(titleId: string, playtestId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/${segment(playtestId)}/questions`, { ...body, confirm: true });
  }

  async getPlaytestResults(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/results`, query);
  }

  async listPlaytestMessages(titleId: string, playtestId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/${segment(playtestId)}/messages`, query);
  }

  async sendPlaytestMessage(titleId: string, playtestId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtests/${segment(playtestId)}/messages`, { ...body, confirm: true });
  }

  async createPlaytestQuestion(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtest-questions`, { ...body, confirm: true });
  }

  async updatePlaytestQuestion(titleId: string, questionId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtest-questions/${segment(questionId)}`, { ...body, confirm: true });
  }

  async deletePlaytestQuestion(titleId: string, questionId: string): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/playtest-questions/${segment(questionId)}`, { confirm: true });
  }

  // --- Anonymous feedback forms ---
  async listFeedbackForms(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms`);
  }

  async getFeedbackForm(titleId: string, formId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms/${segment(formId)}`);
  }

  async createFeedbackForm(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms`, { ...body, confirm: true });
  }

  async updateFeedbackForm(titleId: string, formId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms/${segment(formId)}`, { ...body, confirm: true });
  }

  async deleteFeedbackForm(titleId: string, formId: string): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms/${segment(formId)}`, { confirm: true });
  }

  async getFeedbackResponses(titleId: string, formId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms/${segment(formId)}/responses`, query);
  }

  async deleteFeedbackResponse(titleId: string, formId: string, responseId: string): Promise<JsonObject> {
    return this.http.deleteWithBody<JsonObject>(`/mcp/v1/titles/${segment(titleId)}/feedback-forms/${segment(formId)}/responses/${segment(responseId)}`, { confirm: true });
  }

  // --- Installs (the key used by cloud save, leaderboards, achievements) ---
  async createInstall(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/installs`, body);
  }

  async validateInstall(titleId: string, installId: string, body?: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/validate`, body);
  }

  // --- Cloud save ---
  async listCloudSaves(titleId: string, installId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/saves`, query);
  }

  async storeCloudSave(titleId: string, installId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/saves`, body);
  }

  async resolveCloudSaveConflict(titleId: string, installId: string, saveId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/saves/${segment(saveId)}/resolve`, body);
  }

  // --- Progression: shared submit + leaderboards + achievements ---
  async listProgressionDefinitions(titleId: string, resource: "stats" | "seasons"): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/progression/${resource}`);
  }

  async writeProgressionDefinition(titleId: string, resource: "leaderboards" | "achievements" | "stats" | "seasons",
    action: "create" | "update" | "delete", body: JsonObject, id?: string): Promise<JsonObject> {
    const path = `/titles/${segment(titleId)}/progression/${resource}${id ? `/${segment(id)}` : ""}`;
    if (action === "delete") return this.http.deleteWithBody<JsonObject>(path, body);
    if (action === "update") return this.http.put<JsonObject>(path, body);
    return this.http.post<JsonObject>(path, body);
  }

  async createProgressionTestInstall(titleId: string): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/progression/test-install`, { confirm: true });
  }

  async listPlayerStats(titleId: string, installId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/stats`);
  }

  async uploadAchievementIcon(titleId: string, input: { bytes: Uint8Array; fileName: string; mimeType: string }): Promise<JsonObject> {
    const form = new FormData();
    form.append("media", new Blob([input.bytes as BlobPart], { type: input.mimeType }), input.fileName);
    form.append("confirm", "1");
    return this.http.postMultipart<JsonObject>(`/titles/${segment(titleId)}/progression/icons`, form);
  }

  async submitProgression(titleId: string, installId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/submit`, body);
  }

  async listLeaderboardDefinitions(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/progression/leaderboards`);
  }

  async readLeaderboard(titleId: string, apiKey: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/leaderboards/${segment(apiKey)}`, query);
  }

  async listAchievementDefinitions(titleId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/progression/achievements`);
  }

  async listPlayerAchievements(titleId: string, installId: string): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/installs/${segment(installId)}/achievements`);
  }

  // --- Deployments ---
  async listDeployments(titleId: string, query?: JsonObject): Promise<JsonObject> {
    return this.http.get<JsonObject>(`/titles/${segment(titleId)}/deployments`, query);
  }

  async updateDeploymentStatus(titleId: string, buildId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.put<JsonObject>(`/titles/${segment(titleId)}/deployments/${segment(buildId)}/status`, body);
  }

  // --- Multipart build upload (S3 multipart or Azure Blob block upload) ---
  /**
   * Declares the direct-upload capabilities, so the backend may answer with an Azure block upload
   * (provider "azure", upload_id "azblk_…", max_part_size_bytes, max_parts) instead of S3.
   */
  async initiateDeploymentUpload(titleId: string, body?: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/deployments/multipart/initiate`, { ...(body ?? {}), capabilities: DIRECT_UPLOAD_CAPABILITIES });
  }

  async getDeploymentPartUrls(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/deployments/multipart/urls`, body);
  }

  async completeDeploymentUpload(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/deployments/multipart/complete`, body);
  }

  async confirmDeployment(titleId: string, body: JsonObject): Promise<JsonObject> {
    return this.http.post<JsonObject>(`/titles/${segment(titleId)}/deployments/confirm`, body);
  }

  /**
   * PUT one part to its S3 pre-signed URL and return the ETag S3 assigns.
   * The ETag (quoted) is required, in PartNumber order, to complete the upload.
   */
  async uploadDeploymentPart(presignedUrl: string, bytes: Uint8Array): Promise<string> {
    const response = await this.http.putBinary(presignedUrl, bytes, "application/zip");
    const etag = response.headers.get("etag");
    if (!etag) {
      throw new GlitchMcpError("upstream_error", "S3 did not return an ETag for the uploaded part.");
    }
    return etag;
  }

  /**
   * PUT one block to its Azure Put Block SAS URL (the block id is part of the URL). Azure parts
   * need no ETag: the upload is completed with part numbers only.
   */
  async uploadDeploymentBlock(blockUrl: string, bytes: Uint8Array): Promise<void> {
    await this.http.putBinary(blockUrl, bytes, "application/octet-stream");
  }

  /**
   * PUT a whole object to a single pre-signed URL (the local/dev fallback the
   * initiate endpoint returns as { upload_url, is_local }). No ETag is required.
   */
  async putDeploymentObject(presignedUrl: string, bytes: Uint8Array): Promise<void> {
    await this.http.putBinary(presignedUrl, bytes, "application/zip");
  }
}

/**
 * Run states that should stop a wait loop.
 *
 * This is the union of the hosted Glitch backend's TERMINAL and PAUSED run
 * statuses (see McpAgentController). Keep it in sync so glitch_wait_for_agent_run
 * returns promptly for runs that are stopped or paused for user input instead of
 * polling until timeout.
 */
const SETTLED_RUN_STATUSES = [
  // Terminal
  "completed",
  "failed",
  "blocked",
  "canceled",
  "cancelled",
  "stopped",
  // Paused for the user
  "needs_guidance",
  "needs_approval",
  "waiting",
  "paused"
];

export function isRunSettled(status: string): boolean {
  return SETTLED_RUN_STATUSES.includes(status.toLowerCase());
}

/**
 * Decide whether a run payload represents a settled run.
 *
 * Prefers the backend-provided is_settled flag (authoritative, drift-proof) and
 * falls back to matching the status string when an older backend omits it.
 */
export function runIsSettled(run: JsonObject): boolean {
  if (typeof run.is_settled === "boolean") {
    return run.is_settled;
  }
  if (run.is_terminal === true || run.is_paused === true) {
    return true;
  }
  return isRunSettled(String(run.status || ""));
}

const BUSINESS_ACCOUNT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Business account ids are UUIDs; reject anything else before it reaches a URL. */
export function isBusinessAccountId(value: unknown): value is string {
  return typeof value === "string" && BUSINESS_ACCOUNT_ID_PATTERN.test(value);
}

function assertBusinessAccountId(value: string): void {
  if (!isBusinessAccountId(value)) {
    throw new GlitchMcpError(
      "validation_error",
      "community_id must be a business account UUID. Call glitch_list_business_accounts to get it."
    );
  }
}

export function segment(value: string): string {
  return encodeURIComponent(value);
}

function collectionItems(payload: unknown): JsonObject[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is JsonObject => typeof item === "object" && item !== null && !Array.isArray(item));
  }
  if (typeof payload === "object" && payload !== null) {
    const items = (payload as JsonObject).data;
    if (Array.isArray(items)) {
      return items.filter((item): item is JsonObject => typeof item === "object" && item !== null && !Array.isArray(item));
    }
  }
  return [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
