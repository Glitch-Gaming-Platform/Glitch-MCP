import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { ZodError } from "zod";
import { GlitchMcpError, isGlitchMcpError } from "./errors.js";

export interface ToolSuccessOptions {
  readonly title: string;
  readonly summary?: string;
  readonly data?: Record<string, unknown>;
  readonly links?: ToolLink[];
  readonly uiResourceUri?: string;
  /**
   * Pre-rendered, human-readable markdown body shown in the tool's text content.
   *
   * Clients such as Codex, Cursor, and Claude Code render this text but rarely
   * surface raw structuredContent, so tools pass a presenter-built summary here
   * to give a dashboard-like result inline.
   */
  readonly bodyMarkdown?: string;
}

export interface ToolLink {
  readonly name: string;
  readonly url: string;
  readonly description?: string;
}

/**
 * Build a result that is useful in every MCP client.
 *
 * The text content is intentionally human-readable for terminal-style clients.
 * structuredContent carries the machine-readable payload for clients that can
 * render cards, tables, or MCP Apps widgets.
 */
export function toolSuccess(options: ToolSuccessOptions): CallToolResult {
  const structuredContent: Record<string, unknown> = {
    status: "ok",
    title: options.title,
    ...(options.summary ? { summary: options.summary } : {}),
    ...(options.data ? { data: options.data } : {}),
    ...(options.links ? { links: options.links } : {})
  };

  const content = [
    {
      type: "text" as const,
      text: renderMarkdown(options)
    },
    ...(options.links || []).map((link) => ({
      type: "resource_link" as const,
      uri: link.url,
      name: link.name,
      title: link.name,
      description: link.description,
      mimeType: "text/html"
    }))
  ];

  return {
    content,
    structuredContent,
    ...(options.uiResourceUri ? { _meta: { "ui.resourceUri": options.uiResourceUri } } : {})
  };
}

export function toolError(error: unknown): CallToolResult {
  const normalized = normalizeError(error);
  const links: ToolLink[] = [
    ...(normalized.details.resumeTrialUrl
      ? [{ name: "Resume trial activation", url: normalized.details.resumeTrialUrl }]
      : normalized.details.billingUrl
      ? [{ name: "Subscribe to Glitch MCP ($10/month)", url: normalized.details.billingUrl }]
      : []),
    ...(normalized.details.dashboardUrl
      ? [{ name: "Open Glitch dashboard", url: normalized.details.dashboardUrl }]
      : [])
  ];
  const text = [
    `Glitch MCP error: ${normalized.message}`,
    `Code: ${normalized.code}`,
    ...(normalized.details.upstreamCode ? [`Glitch code: ${normalized.details.upstreamCode}`] : []),
    ...(normalized.details.remediation ? [`Next step: ${normalized.details.remediation}`] : []),
    ...(links.length
      ? ["", "Links:", ...links.map((link) => `- ${link.name}: ${link.url}`)]
      : [])
  ].join("\n");

  return {
    isError: true,
    content: [
      {
        type: "text",
        text
      },
      ...links.map((link) => ({
        type: "resource_link" as const,
        uri: link.url,
        name: link.name,
        title: link.name,
        mimeType: "text/html"
      }))
    ],
    structuredContent: {
      status: "error",
      code: normalized.code,
      message: normalized.message,
      details: normalized.details,
      ...(links.length ? { links } : {})
    }
  };
}

export async function safeTool(handler: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await handler();
  } catch (error) {
    return toolError(error);
  }
}

function normalizeError(error: unknown): GlitchMcpError {
  if (isGlitchMcpError(error)) {
    return error;
  }
  if (error instanceof ZodError) {
    const message = error.issues.map((issue) => {
      const field = issue.path.length ? `${issue.path.join(".")}: ` : "";
      return `${field}${issue.message}`;
    }).join("; ");
    return new GlitchMcpError("validation_error", message || "The tool input is invalid.");
  }

  return new GlitchMcpError("upstream_error", error instanceof Error ? error.message : "Unexpected MCP adapter error.");
}

function renderMarkdown(options: ToolSuccessOptions): string {
  const lines = [`## ${options.title}`];

  if (options.summary) {
    lines.push("", options.summary);
  }

  if (options.bodyMarkdown && options.bodyMarkdown.trim()) {
    lines.push("", options.bodyMarkdown.trim());
  }

  if (options.links?.length) {
    lines.push("", "Links:");
    for (const link of options.links) {
      lines.push(`- ${link.name}: ${link.url}`);
    }
  }

  if (options.data && !options.bodyMarkdown) {
    lines.push("", "Structured data is included in the MCP tool result.");
  }

  return lines.join("\n");
}
