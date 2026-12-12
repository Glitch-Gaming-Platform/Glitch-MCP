import * as z from "zod/v4";
import { GlitchMcpError, confirmationRequiredError, isGlitchMcpError } from "./errors.js";
import type { GlitchClient, JsonObject } from "./glitchClient.js";
import type { LocalCredentials } from "./localCredentials.js";
import { normalizeToken } from "./credentialStore.js";
import { toolSuccess } from "./result.js";
import type { GlitchToolDefinition } from "./tools.js";

/**
 * Tools that let an agent check, save and forget the developer's Glitch token in
 * the local credential store (stdio only). Token values are never returned:
 * results carry a redacted hint such as gl_mcp_…abcd at most.
 */

const statusInput = z.object({
  verify: z.boolean().default(false).describe("Also ask the hosted Glitch service whether the active token works (one auth status call).")
}).strict();

const saveInput = z.object({
  token: z.string().min(1).max(8300).optional().describe("The Glitch MCP token the developer created or pasted. Stored in the OS credential store, never echoed back."),
  default_title_id: z.string().trim().min(1).max(160).regex(/^[A-Za-z0-9_.:-]+$/, "Use a Glitch id, UUID, slug, or title key without spaces.").optional()
    .describe("Optional game to use when a tool call omits title_id. Stored for this API base URL."),
  verify: z.boolean().default(true).describe("Check the token with the hosted Glitch service first and refuse to save a token Glitch rejects. Default true.")
}).strict();

const forgetInput = z.object({
  forget_default_title: z.boolean().default(true).describe("Also forget the stored default title id. Default true."),
  confirm: z.boolean().default(false).describe("Must be true. The developer will have to provide a token again afterwards.")
}).strict();

function requireLocal(client: GlitchClient): LocalCredentials {
  const local = client.localCredentials;
  if (!local) {
    throw new GlitchMcpError(
      "configuration_error",
      "Local credential storage is only available in the local stdio adapter (npx glitch-mcp). Over HTTP the token comes from this connection's Authorization header and nothing is stored."
    );
  }
  return local;
}

function sourceLabel(source: string): string {
  switch (source) {
    case "env": return "the MCP client config (environment variable)";
    case "keychain": return "the macOS Keychain";
    case "secret-service": return "the Secret Service keyring";
    case "dpapi": return "the credentials file, encrypted with Windows DPAPI";
    case "file": return "the local credentials file (mode 0600)";
    default: return "nowhere (no token yet)";
  }
}

export const credentialToolDefinitions: GlitchToolDefinition[] = [
  {
    name: "glitch_credential_status",
    title: "Glitch Credential Status",
    description: "Check which Glitch token this MCP uses and where it comes from (env from the MCP client config, keychain, secret-service, dpapi or file), with a redacted hint (never the token), the API base URL and the stored default title. Call this FIRST before asking the developer for a token: if token_source is not none, a token is already saved and must not be requested again. Works without a token and without a plan. Changes nothing.",
    inputSchema: statusInput.shape,
    validationSchema: statusInput,
    readOnlyHint: true,
    idempotentHint: true,
    handler: async (client, input) => {
      const parsed = statusInput.parse(input);
      const local = client.localCredentials;
      if (!local) {
        return toolSuccess({
          title: "Glitch credential status",
          summary: "This is the HTTP transport: the token comes from this connection's Authorization header and nothing is stored on the server.",
          data: { api_base_url: client.apiBaseUrl, token_source: "authorization_header", storage_enabled: false }
        });
      }
      const status = local.status();
      let verification: JsonObject | undefined;
      if (parsed.verify && client.hasToken) {
        try {
          const auth = await client.authStatus();
          verification = { ok: true, authenticated: (auth as { authenticated?: unknown }).authenticated ?? null };
        } catch (error) {
          verification = { ok: false, code: isGlitchMcpError(error) ? error.code : "upstream_error" };
        }
      }
      const summary = status.token_source === "none"
        ? `No Glitch token is saved for ${status.api_base_url}. Ask the developer once for their Glitch MCP token (they create it at ${client.mcpTokenPageUrl(status.default_title_id)}), then call glitch_save_credentials. Or have them run \`npx -y glitch-mcp login\` in a terminal so the token never goes through chat.`
        : `A Glitch token is configured from ${sourceLabel(status.token_source)}${status.token_hint ? ` (${status.token_hint})` : ""}. Do not ask the developer for it again.`
          + (status.stored_token_shadowed_by_env ? " A stored token also exists, but the env token in the MCP client config wins." : "");
      return toolSuccess({
        title: "Glitch credential status",
        summary,
        data: { ...status, ...(verification ? { verification } : {}) } as unknown as JsonObject
      });
    }
  },
  {
    name: "glitch_save_credentials",
    title: "Save Glitch Credentials",
    description: "Save the developer's Glitch MCP token (and optionally a default title id) on this machine so it is reused on every later run and reconnect; never ask for it again afterwards. Use it right after the developer creates or pastes a token during setup. The token goes to the OS credential store (macOS Keychain, Linux Secret Service, Windows DPAPI) or, when none is available, a 0600 file under the user's config dir, keyed by API base URL. It is checked with Glitch first (verify=true) and takes effect immediately in this session unless GLITCH_API_TOKEN/GLITCH_MCP_TOKEN in the MCP client config overrides it. The result shows where it was saved and a redacted hint; never repeat the token in chat. Local stdio only.",
    inputSchema: saveInput.shape,
    validationSchema: saveInput,
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    handler: async (client, input) => {
      const parsed = saveInput.parse(input);
      const local = requireLocal(client);
      if (!parsed.token && !parsed.default_title_id) {
        throw new GlitchMcpError("validation_error", "Provide token, default_title_id, or both.");
      }

      const notes: string[] = [];
      const saved: JsonObject = {};

      if (parsed.token) {
        const token = normalizeToken(parsed.token);
        let verified: boolean | "unknown" = "unknown";
        if (parsed.verify) {
          try {
            const auth = await client.authStatusWithToken(token, parsed.default_title_id);
            if ((auth as { authenticated?: unknown }).authenticated === false) {
              throw new GlitchMcpError("authentication_required", "rejected");
            }
            verified = true;
          } catch (error) {
            if (isGlitchMcpError(error) && error.code === "authentication_required") {
              throw new GlitchMcpError(
                "authentication_required",
                "Glitch rejected this token (invalid, revoked or expired), so it was not saved. Ask the developer to copy a current Glitch MCP token and try again.",
                { remediation: `Create a token at ${client.mcpTokenPageUrl(parsed.default_title_id)}.` }
              );
            }
            if (isGlitchMcpError(error) && (error.code === "subscription_required" || error.code === "permission_denied")) {
              verified = true;
              notes.push(`Glitch accepted the token but returned ${error.code}; it was saved anyway.`);
            } else {
              notes.push("Glitch could not be reached to verify the token; it was saved unverified.");
            }
          }
        }
        const result = await local.saveToken(token);
        saved.token = {
          backend: result.backend,
          location: result.location,
          token_hint: result.tokenHint,
          verified,
          active_in_this_session: result.active,
          ...(result.fallbackReason ? { fallback_reason: result.fallbackReason } : {})
        };
        notes.unshift(`Saved the Glitch token (${result.tokenHint}) to ${result.location}. It is used automatically on every future run; do not ask the developer for it again.`);
        if (result.fallbackReason) {
          notes.push(`The OS credential store was not usable (${result.fallbackReason}), so the file backend was used.`);
        }
        if (!result.active) {
          notes.push(`${local.status().token_env_var ?? "GLITCH_API_TOKEN"} in this MCP server's client config still takes precedence. Remove it there to use the saved token.`);
        }
      }

      if (parsed.default_title_id) {
        const title = await local.saveDefaultTitle(parsed.default_title_id);
        saved.default_title_id = { title_id: parsed.default_title_id, location: local.store.filePath, active_in_this_session: title.active };
        notes.push(title.active
          ? `Default game set to ${parsed.default_title_id}.`
          : `Saved ${parsed.default_title_id} as the default game, but GLITCH_TITLE_ID in the MCP client config still wins.`);
      }

      client.applyLocalCredentials();
      return toolSuccess({
        title: "Glitch credentials saved",
        summary: notes.join(" "),
        data: { saved, status: local.status() as unknown as JsonObject }
      });
    }
  },
  {
    name: "glitch_forget_credentials",
    title: "Forget Glitch Credentials",
    description: "Delete the Glitch token stored on this machine for the current API base URL (from the OS credential store and the credentials file) and, by default, the stored default title. Use only when the developer asks to sign out, switch accounts or remove the token. A token set in the MCP client config (GLITCH_API_TOKEN) is not touched. Needs confirm=true. Does not revoke the token in Glitch. Local stdio only.",
    inputSchema: forgetInput.shape,
    validationSchema: forgetInput,
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    handler: async (client, input) => {
      const parsed = forgetInput.parse(input);
      const local = requireLocal(client);
      if (!parsed.confirm) {
        throw confirmationRequiredError("Forgetting the stored Glitch token");
      }
      const result = await local.forget({ defaultTitle: parsed.forget_default_title });
      client.applyLocalCredentials();
      const parts = [
        result.removedToken ? `Removed the stored Glitch token for ${local.apiBaseUrl}.` : `No stored Glitch token was found for ${local.apiBaseUrl}.`,
        ...(result.removedDefaultTitle ? ["Removed the stored default title."] : []),
        ...(result.envTokenStillActive ? ["The token in the MCP client config (env) is still in use."] : []),
        "This does not revoke the token in Glitch; revoke it from the Glitch MCP page if it may have leaked."
      ];
      return toolSuccess({
        title: "Glitch credentials forgotten",
        summary: parts.join(" "),
        data: { ...result, status: local.status() as unknown as JsonObject } as unknown as JsonObject
      });
    }
  }
];

/**
 * Add local, actionable next steps to authentication errors so agents look in
 * the credential store before asking for a token, and replace a bad stored one.
 */
export function withCredentialRemediation(client: GlitchClient, error: unknown): unknown {
  if (!isGlitchMcpError(error) || error.code !== "authentication_required" || !client.localCredentials) {
    return error;
  }
  const local = client.localCredentials;
  const source = local.tokenSource;
  const page = client.mcpTokenPageUrl(local.activeTitleId);
  const ours = source === "none"
    ? `No Glitch token is saved on this machine. Ask the developer once for their Glitch MCP token (create it at ${page}) and call glitch_save_credentials; it is stored securely and reused on every later run. Or have them run \`npx -y glitch-mcp login\` in a terminal.`
    : source === "env"
      ? `The token from ${local.status().token_env_var ?? "GLITCH_API_TOKEN"} in the MCP client config was rejected. Update it there, or remove it and save a new token with glitch_save_credentials.`
      : `The saved Glitch token (${sourceLabel(source)}) was rejected; it may be revoked or expired. Ask the developer for a new token (${page}) and call glitch_save_credentials to replace it.`;
  if (error.message.includes("rejected this token")) {
    return error;
  }
  const remediation = error.details.remediation ? `${ours} ${error.details.remediation}` : ours;
  return new GlitchMcpError(error.code, error.message, { ...error.details, remediation: remediation.slice(0, 1500) });
}
