import { GLITCH_MCP_VERSION } from "./version.js";
import { GlitchMcpConfig } from "./config.js";
import { GlitchMcpError } from "./errors.js";

export interface RequestOptions {
  readonly method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  readonly query?: Record<string, unknown> | undefined;
  readonly body?: unknown;
  /** Optional per-request timeout for long-running public generation tools. */
  readonly timeoutMs?: number;
}

export interface GlitchEnvelope<T> {
  readonly data: T;
}

export type FetchLike = (input: URL | RequestInfo, init?: RequestInit) => Promise<Response>;

/**
 * Small, documented HTTP client for the hosted Glitch MCP facade.
 *
 * This client deliberately knows nothing about internal planner code. It only
 * handles transport concerns: auth headers, query strings, timeouts, response
 * envelopes, and sanitized error mapping.
 */
export class GlitchHttpClient {
  private readonly config: GlitchMcpConfig;
  private readonly fetchFn: FetchLike;

  constructor(config: GlitchMcpConfig, fetchFn: FetchLike = fetch) {
    this.config = config;
    this.fetchFn = fetchFn;
  }

  async get<T>(path: string, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>(path, query ? { method: "GET", query } : { method: "GET" });
  }

  async post<T>(path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      ...(body === undefined ? {} : { body }),
      ...(query ? { query } : {})
    });
  }

  async postWithTimeout<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
    return this.request<T>(path, { method: "POST", body, timeoutMs });
  }

  async put<T>(path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>(path, {
      method: "PUT",
      ...(body === undefined ? {} : { body }),
      ...(query ? { query } : {})
    });
  }

  async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PATCH",
      ...(body === undefined ? {} : { body })
    });
  }

  async delete<T>(path: string, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>(path, query ? { method: "DELETE", query } : { method: "DELETE" });
  }

  async deleteWithBody<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, { method: "DELETE", body });
  }

  /**
   * PUT raw bytes to an absolute URL (e.g. an S3 pre-signed part URL).
   *
   * Unlike request(), this does NOT prepend the API base URL and does NOT attach
   * the Glitch Authorization header — pre-signed URLs carry their own auth and
   * must be sent without it. Returns the raw Response so callers can read the
   * ETag header. The per-call timeout is applied via AbortController.
   */
  async getPublic(absoluteUrl: string, timeoutMs = this.config.timeoutMs): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await this.fetchFn(absoluteUrl, {
        method: "GET",
        redirect: "follow",
        headers: {
          "User-Agent": `glitch-mcp/${GLITCH_MCP_VERSION}`,
          "X-Glitch-MCP-Client": this.config.clientName
        },
        signal: controller.signal
      });
    } catch (error) {
      if (isAbortError(error)) {
        throw new GlitchMcpError("upstream_timeout", "The public hosted-site verification timed out.", { status: 408 });
      }
      throw new GlitchMcpError("upstream_error", "Unable to reach the public hosted website.");
    } finally {
      clearTimeout(timer);
    }
  }

  async putBinary(absoluteUrl: string, body: Uint8Array, contentType = "application/octet-stream"): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const init: RequestInit = {
        method: "PUT",
        headers: { "Content-Type": contentType },
        // Uint8Array is a valid BodyInit (BufferSource) at runtime; the cast
        // sidesteps the TS 5.7 Uint8Array<ArrayBufferLike> generic mismatch.
        body: body as unknown as BodyInit,
        signal: controller.signal
      };
      const response = await this.fetchFn(absoluteUrl, init);
      if (!response.ok) {
        throw new GlitchMcpError(
          "upstream_error",
          `Pre-signed upload failed with status ${response.status}.`
        );
      }
      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * PUT a file-backed Blob to an absolute pre-signed URL (store distribution
   * artifacts up to 5 GB).
   *
   * Like putBinary this never attaches the Glitch Authorization header and never
   * prepends the API base URL. The Blob is streamed by fetch with an exact
   * Content-Length, so a multi-gigabyte artifact is never held in memory.
   * Only the headers the pre-signed URL was signed with are forwarded; any
   * auth-, cookie- or length-shaped header in `headers` is dropped.
   */
  async putPresigned(
    absoluteUrl: string,
    body: Blob,
    headers: Record<string, string>,
    timeoutMs: number,
    signal?: AbortSignal
  ): Promise<Response> {
    let url: URL;
    try {
      url = new URL(absoluteUrl);
    } catch {
      throw new GlitchMcpError("upstream_error", "Glitch returned an invalid pre-signed upload URL.");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new GlitchMcpError("upstream_error", "Glitch returned a pre-signed upload URL with an unsupported scheme.");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(timeoutMs, this.config.timeoutMs));
    const onAbort = () => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url.toString(), {
        method: "PUT",
        headers: safePresignedHeaders(headers),
        body,
        signal: controller.signal
      });
      if (!response.ok) {
        throw new GlitchMcpError(
          "upstream_error",
          `Pre-signed upload failed with status ${response.status}. The link may have expired; create the artifact again to get a new one.`,
          { status: response.status, retryable: response.status >= 500 || response.status === 403 }
        );
      }
      return response;
    } catch (error) {
      if (error instanceof GlitchMcpError) {
        throw error;
      }
      if (isAbortError(error)) {
        throw new GlitchMcpError("upstream_timeout", "The artifact upload timed out or was cancelled.", { status: 408, retryable: true });
      }
      throw new GlitchMcpError("upstream_error", "Unable to reach the pre-signed artifact upload URL.", { retryable: true });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  /**
   * POST multipart/form-data (file uploads).
   *
   * The FormData body is passed straight to fetch so the runtime sets the
   * multipart boundary; we never set Content-Type ourselves for these requests.
   */
  async postMultipart<T>(path: string, form: FormData, query?: Record<string, unknown>): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body: form,
      ...(query ? { query } : {})
    });
  }

  /**
   * Open a long-lived stream (Server-Sent Events) and return the raw Response.
   *
   * Unlike request(), this does not impose the per-call timeout (streams are
   * meant to stay open) and does not parse the body; the caller reads it. Aborting
   * is the caller's responsibility via the provided signal. Non-2xx responses are
   * mapped to a sanitized GlitchMcpError so callers can fall back to polling.
   */
  async openStream(path: string, query?: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: "text/event-stream",
      "User-Agent": `glitch-mcp/${GLITCH_MCP_VERSION}`,
      "X-Glitch-MCP-Version": GLITCH_MCP_VERSION,
      "X-Glitch-MCP-Client": this.config.clientName
    };
    if (this.config.token) {
      headers.Authorization = `Bearer ${this.config.token}`;
    }

    let response: Response;
    try {
      response = await this.fetchFn(this.urlFor(path, query), {
        method: "GET",
        headers,
        ...(signal ? { signal } : {})
      });
    } catch (error) {
      if (isAbortError(error)) {
        throw new GlitchMcpError("upstream_timeout", "The Glitch event stream was aborted.", { status: 408 });
      }
      throw new GlitchMcpError("upstream_error", "Unable to open the Glitch event stream.");
    }

    if (!response.ok) {
      throw errorForResponse(response, await readJson(response));
    }

    return response;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? this.config.timeoutMs);
    const isMultipart = typeof FormData !== "undefined" && options.body instanceof FormData;

    try {
      const init: RequestInit = {
        method: options.method || "GET",
        headers: this.headers(options.body, isMultipart),
        signal: controller.signal
      };

      if (options.body !== undefined) {
        init.body = isMultipart ? (options.body as FormData) : JSON.stringify(options.body);
      }

      const response = await this.fetchFn(this.urlFor(path, options.query), init);

      return await this.parseResponse<T>(response);
    } catch (error) {
      if (error instanceof GlitchMcpError) {
        throw error;
      }

      if (isAbortError(error)) {
        throw new GlitchMcpError("upstream_timeout", "The hosted Glitch MCP service timed out.", {
          status: 408
        });
      }

      throw new GlitchMcpError("upstream_error", "Unable to reach the hosted Glitch MCP service.");
    } finally {
      clearTimeout(timeout);
    }
  }

  private urlFor(path: string, query?: Record<string, unknown>): URL {
    const base = this.config.apiBaseUrl.replace(/\/+$/, "");
    const normalizedPath = path.replace(/^\/+/, "");
    const url = new URL(`${base}/${normalizedPath}`);

    for (const [key, rawValue] of Object.entries(query || {})) {
      if (rawValue === undefined || rawValue === null || rawValue === "") {
        continue;
      }

      if (Array.isArray(rawValue)) {
        for (const item of rawValue) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(rawValue));
      }
    }

    return url;
  }

  private headers(body: unknown, isMultipart = false): HeadersInit {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": `glitch-mcp/${GLITCH_MCP_VERSION}`,
      "X-Glitch-MCP-Version": GLITCH_MCP_VERSION,
      "X-Glitch-MCP-Client": this.config.clientName
    };

    // For multipart bodies fetch must set Content-Type (with the boundary) itself.
    if (body !== undefined && !isMultipart) {
      headers["Content-Type"] = "application/json";
    }

    if (this.config.token) {
      headers.Authorization = `Bearer ${this.config.token}`;
    }

    return headers;
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    const payload = await readJson(response);

    if (!response.ok) {
      throw errorForResponse(response, payload);
    }

    if (isEnvelope<T>(payload)) {
      return payload.data;
    }

    return payload as T;
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

function isEnvelope<T>(payload: unknown): payload is GlitchEnvelope<T> {
  return typeof payload === "object" && payload !== null && "data" in payload;
}

function errorForResponse(response: Response, payload: unknown): GlitchMcpError {
  const objectPayload = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : {};
  const retryAfter = response.headers.get("retry-after");
  const message = stringValue(objectPayload.message) || stringValue(objectPayload.error) || response.statusText || "Glitch MCP request failed.";
  const details = {
    status: response.status,
    ...(typeof objectPayload.code === "string" && /^[a-zA-Z0-9_.:-]{1,120}$/.test(objectPayload.code) ? { upstreamCode: objectPayload.code } : {}),
    ...(retryAfter ? { retryAfterSeconds: Number.parseInt(retryAfter, 10) } : {}),
    ...(typeof objectPayload.resume_trial_url === "string" ? { resumeTrialUrl: objectPayload.resume_trial_url } : typeof objectPayload.billing_url === "string" ? { billingUrl: objectPayload.billing_url } : {}),
    ...(typeof objectPayload.dashboard_url === "string" ? { dashboardUrl: objectPayload.dashboard_url } : {}),
    ...(typeof objectPayload.errors === "object" && objectPayload.errors !== null ? { fieldErrors: objectPayload.errors as Record<string, unknown> } : {}),
    ...(typeof objectPayload.retryable === "boolean" ? { retryable: objectPayload.retryable } : {}),
    ...(typeof objectPayload.remediation === "string" && objectPayload.remediation.trim() ? { remediation: objectPayload.remediation.slice(0, 1000) } : {}),
    ...(errorContext(objectPayload) ? { upstreamContext: errorContext(objectPayload) as Record<string, unknown> } : {})
  };

  if ((response.status === 403 || response.status === 409) && objectPayload.code === "human_approval_required") {
    return new GlitchMcpError("human_approval_required", message, details);
  }

  switch (response.status) {
    case 400:
    case 422:
      return new GlitchMcpError("validation_error", message, details);
    case 401:
      return new GlitchMcpError("authentication_required", message, details);
    case 402:
      return new GlitchMcpError("subscription_required", message, details);
    case 403:
      return new GlitchMcpError("permission_denied", message, details);
    case 404:
      return new GlitchMcpError("not_found", message, details);
    case 409:
      return new GlitchMcpError("conflict", message, details);
    case 429:
      return new GlitchMcpError("rate_limited", message, details);
    default:
      return new GlitchMcpError("upstream_error", message, details);
  }
}

/** Headers that must never be forwarded to a pre-signed storage URL. */
const PRESIGNED_BLOCKED_HEADERS = new Set(["authorization", "cookie", "proxy-authorization", "host", "content-length", "transfer-encoding"]);

function safePresignedHeaders(headers: Record<string, string>): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers || {})) {
    if (typeof value !== "string" || PRESIGNED_BLOCKED_HEADERS.has(name.toLowerCase())) {
      continue;
    }
    safe[name] = value;
  }
  return safe;
}

/**
 * Top-level error fields some Glitch endpoints return instead of a `context`
 * object (for example business account archive blockers or the arguments an
 * operation needs). Only these known, non-secret keys are kept.
 */
const TOP_LEVEL_CONTEXT_KEYS = [
  "blockers",
  "required_arguments",
  "optional_arguments",
  "token_community_id",
  "subscription_ids",
  "subscribe_url"
] as const;

function errorContext(payload: Record<string, unknown>): Record<string, unknown> | undefined {
  const explicit = safeContext(payload.context);
  if (explicit) {
    return explicit;
  }
  const picked: Record<string, unknown> = {};
  for (const key of TOP_LEVEL_CONTEXT_KEYS) {
    if (payload[key] !== undefined && payload[key] !== null) {
      picked[key] = payload[key];
    }
  }
  return Object.keys(picked).length ? safeContext(picked) : undefined;
}

/**
 * Structured error context (for example distribution preflight issues or the
 * id of a conflicting submission). Kept only when it is a small plain object.
 */
function safeContext(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  try {
    return JSON.stringify(value).length <= 16_000 ? (value as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
