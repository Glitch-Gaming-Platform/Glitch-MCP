# Authentication And Title Access

Glitch MCP is designed for a paid hosted service. Developers can install the public adapter, but every meaningful call is authorized and billed by Glitch servers.

## Recommended Flow: Title MCP Token

The implemented public distribution path uses the local MCP adapter plus the hosted Glitch API facade.

1. Developer subscribes in the Glitch browser UI.
2. Developer opens the title security/subscription interface.
3. Glitch creates a title-scoped MCP token and shows the full token once.
4. Developer sets `GLITCH_API_TOKEN` and `GLITCH_TITLE_ID` in Codex, Cursor, Claude Code, or another MCP client, or saves the token once on their machine with `npx -y glitch-mcp login` (or lets the AI call `glitch_save_credentials` during setup) so it never has to be pasted again.
5. The public adapter calls `https://api.glitch.fun/api/mcp/v1`.
6. Every MCP tool call re-checks auth, subscription, title access, scope, risk, and rate limits.

The token stores only a hash server-side, includes an audit user, and is revocable without exposing private planner, route, billing, or executor code.

## Hosted connector OAuth

For ChatGPT and Claude, connect to `https://api.glitch.fun/mcp` and sign in to Glitch. The production authorization server at `https://api.glitch.fun` publishes protected-resource and authorization-server metadata, supports PKCE S256, CIMD, DCR, refresh tokens, and resource binding. The OAuth scope is `mcp:use`. The hosted connector exposes a granular set of game marketing tools, distinct from the full title-token adapter. Account access and plan eligibility are enforced server-side.

The public OpenAI package is maintained in [distribution/openai](../distribution/openai/README.md). No user or service credential belongs in the manifest.

## Optional OAuth (local Node adapter, off by default)

The HTTP transport can advertise OAuth so MCP clients discover an authorization server instead of pasting a token. OAuth is **opt-in** — bearer-token auth keeps working unchanged when it is disabled.

Enable it with:

```bash
export GLITCH_MCP_OAUTH_ENABLED=true
export GLITCH_MCP_OAUTH_ISSUER="https://auth.glitch.fun"        # authorization server
export GLITCH_MCP_OAUTH_RESOURCE_URL="https://mcp.glitch.fun/mcp" # this resource server
export GLITCH_MCP_OAUTH_SCOPES="runs:read,runs:create,actions:read"
```

When enabled, `glitch-mcp http`:

- serves OAuth 2.0 Protected Resource Metadata (RFC 9728) at `/.well-known/oauth-protected-resource`, and
- answers unauthenticated `POST /mcp` with `401` and `WWW-Authenticate: Bearer resource_metadata="…"` so clients can begin the OAuth flow.

Token verification still happens at the hosted Glitch facade — the adapter only forwards the bearer. If Glitch deploys a managed gateway, keep it on the same API domain (e.g. `https://api.glitch.fun/mcp`) with the REST facade at `https://api.glitch.fun/api/mcp/v1`.

## HTTP Transport Hardening

- `GLITCH_MCP_ALLOWED_HOSTS` — comma-separated hostnames allowed for DNS-rebinding protection when binding to `0.0.0.0`/`::`.
- `GLITCH_MCP_RATE_LIMIT_PER_MINUTE` — optional in-memory edge rate limit per credential (per bearer token, else per IP). `0`/unset disables it; the hosted facade remains the authoritative limiter.
- `GLITCH_MCP_ALLOW_LOCAL_FILE_READS` — override whether `glitch_upload_file` may read local `file_path`s. Defaults on for stdio, off for the shared HTTP server.
- `GLITCH_MCP_UPLOAD_ALLOWED_ROOTS` — optional comma-separated directory allow-list for stdio `file_path` uploads. When set, the adapter resolves real paths and refuses files outside those roots.

## How The Adapter Resolves The Token Per Transport

The adapter never trusts a credential locally — it forwards one to the hosted facade, which performs every check.

- **stdio mode** (one developer, one process): the token comes from `GLITCH_API_TOKEN` / `GLITCH_MCP_TOKEN` when set; otherwise from the token saved on this machine for the configured `GLITCH_API_BASE_URL` (by `glitch-mcp login` or the `glitch_save_credentials` tool), read from the macOS Keychain, the Linux Secret Service, a Windows DPAPI-encrypted value, or a 0600 file under `$XDG_CONFIG_HOME/glitch-mcp/` (`%APPDATA%\glitch-mcp\` on Windows). It is sent as `Authorization: Bearer <token>` on every hosted call. The default title follows the same order (`GLITCH_TITLE_ID`, then the saved default). Env values always win, so existing configurations are unchanged. `GLITCH_MCP_CREDENTIAL_BACKEND=none` turns local storage off.
- **Streamable HTTP mode** (`glitch-mcp http`, multi-caller): the adapter reads the **incoming request's** `Authorization: Bearer` header and forwards *that* token to Glitch for the duration of the request. This makes the HTTP transport multi-tenant safe — each caller authenticates as themselves rather than sharing the operator's configured token. If a request omits the header, HTTP always returns 401; it never inherits a server operator token.

In both modes the resolved bearer is the only thing sent upstream; the facade re-checks subscription, title scope, abilities, risk, and rate limits on every call.

### Token alias shadowing (diagnose without changing credentials)

`loadConfig` preserves the existing expression
`optionalNonEmpty(GLITCH_API_TOKEN || GLITCH_MCP_TOKEN)`. A truthy
`GLITCH_API_TOKEN` wins **before trimming**. If both aliases contain different
tokens, the API alias shadows the MCP alias; changing only the latter may have
no effect. An absent/empty-string API alias permits the MCP alias, while a
whitespace-only API alias is truthy but trims to no token and still prevents that
fallback. This is existing behavior, not a newly introduced precedence rule.

In an authorized read-only diagnostic, inspect the effective environment of the
actual adapter process/connection, not a different project or a conventional
server name. Report only metadata such as alias presence, whether the selected
value trims empty, whether both nonempty normalized values differ, and the name
of the selected alias. If both differ, warn: **GLITCH_API_TOKEN shadows
GLITCH_MCP_TOKEN; verify the intended credential source with the owner.** Never
print either value, prefixes, hashes/fingerprints, lengths, or a copied config/env
dump. Do not inspect unrelated credentials, rewrite global/project config, swap
secrets, or automatically change precedence/retry with another identity on 403.
No runtime warning or new diagnostic endpoint is added by this docs/test update.

Tool availability is not credential scope: initialization/discovery can expose
commerce tools even when that connection's credential lacks `commerce:read` or
the requested title. Preserve the fresh 403 status/code and selected-connection
metadata for authorization-scope diagnosis. This is independent of anonymous
hosted sandbox entry and must never cause admin JWTs to be added to guest games.

### Commerce REST-first runtime

Prefer the direct fetch/HTTP example in `glitch://microtransactions/setup`; no npm
or SDK installation is required. Guest catalog, checkout-session creation and
restore-session creation use `credentials:'omit'` and no Authorization header.
Browsers supply Origin automatically: never attempt to set it in browser fetch.
The real origin must be approved and session `return_origin` must match it.
Sandbox catalog/new checkout also require enabled matching sandbox settings.

Hosted account creation/login and payment work remain inside Glitch. Game code
can read limited session status with `X-Checkout-Token`, then exchange a checked
one-use event code at `/handoffs/claim`. Keep the resulting own-player token in
memory and send it only in per-request Authorization for that title/environment;
never ship an account JWT, MCP token or provider credential in game code. The
optional SDK must obey the same separation without changing global auth. Existing
unrelated install/heartbeat credentials remain untouched.

## Title MCP Token Properties

Title MCP tokens are not bypass tokens. They are scoped service credentials that still require active subscription state.

Recommended key properties:

- Created from Glitch UI by a title owner or workspace admin.
- Scoped to one title by default.
- Optional multi-title keys only for workspace admins.
- Expire by default after 30 or 90 days.
- Shown once.
- Stored hashed server-side.
- Revocable from the title billing/security page.
- Audited on every tool call.
- Never grant raw database, prompt, planner, or executor access.

Implemented abilities:

```text
titles:read
titles:write
context:read
billing:read
runs:read
runs:create
events:read
reports:read
reports:identity
artifacts:read
guidance:read
guidance:answer
actions:read
actions:approve
actions:execute
uploads:create
deployments:read
deployments:create
deployments:activate
hosting:read
hosting:deploy
hosting:promote
hosting:databases:read
hosting:databases:write
hosting:services:read
hosting:services:write
hosting:billing
distribution:read
distribution:submit
distribution:connections
social:read
social:write
social:publish
social:engage
social:message
social:accounts
social:sync
social:reports
```

Token presets:

```text
readonly  = read/report/artifact/action/guidance inspection + deployment/hosting/database inspection + distribution:read + social:read + social:reports; identity details redacted
operator  = readonly + runs:create + guidance:answer + uploads:create + build/site deployment + social:write + social:sync; no paid Hosting changes, store pushes (distribution:submit) or store credentials; identity details redacted
developer = all MCP abilities, including reports:identity
```

`actions:approve` and `actions:execute` are deliberately separate abilities so teams can create non-executing tokens for agents that only inspect reports.

Hosting abilities are deliberately split:

- `hosting:read` — account, site, release, domain, analytics, catalog, and AI-instruction reads.
- `hosting:deploy` — create/update sites and create releases.
- `hosting:promote` — publish/rollback releases and connect/verify owned domains.
- `hosting:databases:read` — safe database metadata only; never passwords or full connection strings.
- `hosting:databases:write` — create, resize, retry, and delete managed databases. Community billing permission and explicit confirmations are still required.
- `hosting:services:read` — inspect and estimate complex Hosting service stacks without creating resources.
- `hosting:services:write` — queue metered multi-service releases after exact estimated-floor confirmation. It never grants secret-value access.
- `hosting:billing` — change Hosting plans, purchase managed domains, and confirm secure checkout. Community billing permission, current-price confirmation, and proration acknowledgement remain mandatory.

Store distribution abilities:

- `distribution:read` — overview, store catalog, store app list, artifacts, submissions, and reports.
- `distribution:submit` (developer preset only, like `deployments:activate`) — test store connections, upload and prepare artifacts, create submissions (a real push still needs `confirm=true`), cancel, retry, refresh, report handoff results, and queue report syncs.
- `distribution:connections` — connect stores and change their settings. Store credentials are write-only: stored encrypted and never returned.

The `operator` preset cannot purchase domains, change subscriptions, create paid
databases, or activate releases. Use a custom least-privilege token when an
automation needs only one of those capabilities.

`reports:read` grants aggregate and report access but recursively removes raw
user, install, device, session, fingerprint, IP, user-agent, cookie, and similar
identity fields. Grant `reports:identity` only to credentials that are allowed
to inspect row-level identity details. Signed-in Glitch users and developer
tokens receive identity detail; readonly and operator presets do not.

## Environment Variables

```bash
export GLITCH_API_BASE_URL="https://api.glitch.fun/api"
export GLITCH_API_TOKEN="gl_mcp_..."
export GLITCH_TITLE_ID="title_..."
export GLITCH_DASHBOARD_URL="https://www.glitch.fun"
```

`GLITCH_TITLE_ID` is a convenience only. Tools still accept explicit `title_id`. The adapter also supports legacy aliases `GLITCH_MCP_URL`, `GLITCH_MCP_TOKEN`, and `GLITCH_MCP_DEFAULT_TITLE_ID`.

## Server-Side Checks

Every hosted Glitch MCP request should verify:

```text
token/session is valid
token/session has not expired
workspace is active
title belongs to workspace
user or key has title access
the game has Glitch MCP access ($10/month plan or any paid Glitch plan)
scope allows the requested tool
rate limit has not been exceeded
connected account requirements are satisfied
risk level is allowed by title policy
human approval exists when required
```

## Error Contracts

The hosted service should return clear, structured errors:

```json
{
  "message": "Glitch MCP is $10/month per game, with a 3-day free trial for new customers (card required, cancel anytime during the trial and you are not charged). Every paid Glitch plan (including the one-time $10 distribution fee) also includes it. Subscribe for this game to unlock every MCP tool, including Glitch Agent runs.",
  "code": "mcp_subscription_required",
  "billing_url": "https://www.glitch.fun/mcp/titles/title_123"
}
```

HTTP status mapping:

```text
401 authentication_required
402 subscription_required
403 permission_denied
404 not_found
409 conflict
422 validation_error
429 rate_limited
5xx upstream_error
```

The public adapter maps these to sanitized MCP tool errors.

## Token Rotation

Recommended Glitch UI actions:

- Create key.
- Revoke key.
- Rotate key.
- View last used time.
- View last used client.
- View scope list.
- View recent MCP calls.
- Alert on first use from a new geography or client family.

## Lost Or Leaked Token

1. Revoke key from Glitch UI.
2. Review recent MCP audit log.
3. Rotate connected platform credentials if a risky action executed.
4. Create a new key with the minimum scope required.
5. Prefer OAuth for future use.


## Public Claude / remote MCP connector

Endpoint: https://api.glitch.fun/mcp (Streamable HTTP, POST).
Use a per-user Glitch user bearer token or a title-scoped MCP token.
The HTTP endpoint validates each bearer with the hosted Glitch API,
including on initialize and tools/list. Revoked, invalid or missing
credentials are rejected. Never share an operator token between users.

In Claude: add a custom connector named Glitch at the endpoint above.
Under Authentication select No sign in and configure the fixed
request header Authorization: Bearer YOUR_GLITCH_MCP_TOKEN.
This is API-key/bearer authentication, not OAuth. A browser-based
Glitch OAuth issuer is not yet part of this endpoint;
do not select Claude's automatic OAuth sign-in.

If the Glitch token is title-scoped, it remains bound to that title and
its abilities; other titles cannot be accessed by changing tool arguments.
Revoke the token using Glitch's title security interface when access
is no longer desired.

Production deployment uses the existing backend API container's loopback
MCP adapter behind Nginx, with no newly exposed external port.
Local filesystem uploads are permanently disabled for remote HTTP.


### Connector gateway integration test

Run `npm run test:http-integration` from `Glitch-MCP` to start a disposable HTTP gateway and a simulated Glitch API. It checks missing/invalid/revoked credentials, isolation of two callers, MCP initialize and tools/list, malformed JSON, and no token reflection. This test does not prove that production is deployed or that a browser-based OAuth login works.

For Claude custom connectors, select **No sign in**, then provide an `Authorization` request header with `Bearer <your own Glitch MCP token>`. The URL is `https://api.glitch.fun/mcp`. A true OAuth sign-in requires a separately implemented, properly configured Glitch authorization server and must not be advertised until verified.
