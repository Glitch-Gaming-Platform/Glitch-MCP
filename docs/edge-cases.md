# Edge Cases

This file documents expected behavior for commercial, auth, UX, and operational edge cases.

## Auth And Subscription

| Case | Expected Behavior |
| --- | --- |
| No token/OAuth session | Return `authentication_required` with login guidance. |
| Expired token | Return `authentication_required`; client should reauth or rotate key. |
| Token revoked | Return `authentication_required`; audit event should record denied use. |
| Token valid but title removed | Return `permission_denied` or `not_found`. |
| No Glitch MCP plan on the game | Return 402 `subscription_required` (upstream code `mcp_subscription_required`) with the $10/month plan and `billing_url` (the MCP subscribe page). |
| Plan canceled or payment failed | Same as above; access is checked against the live subscription. |
| Game on the 3-day free trial | Full access while the Stripe subscription is `trialing`. `glitch_get_billing_status` shows the trial end and first charge dates. |
| Free trial canceled | Access continues until the trial ends, then stops; nothing is charged. `glitch_resume_mcp_subscription` keeps it before the end. |
| First charge fails when the trial ends | The subscription goes `past_due` and access pauses (402 `subscription_required`) until the card is updated through the emailed invoice link. Canceling then voids the unpaid invoice. |
| Customer already used a free trial | No second trial (matched by business account, user, Stripe customer, card or device); the plan is billed from the first day. |
| Monthly Glitch Agent runs used up | Return 402 with a message about the run allowance and `billing_url`. |
| Scope missing | Return `permission_denied` with missing scope. |

## Title Selection

| Case | Expected Behavior |
| --- | --- |
| No `title_id`, no default title | Tool returns `title_required`. |
| `glitch_select_title` called | Local stdio process uses selected title for later calls. |
| Hosted stateless MCP | Prefer explicit `title_id` or OAuth title consent. |
| Multi-title key | Require explicit `title_id` when no default is configured. |

## Long-Running Runs

| Case | Expected Behavior |
| --- | --- |
| Run queued | Return run id and dashboard URL. |
| Run still running after timeout | Return `timed_out=true` with last run payload. |
| Run pauses for guidance | Treat as settled; return guidance link/data. |
| Run pauses for approval | Treat as settled; return action queue link/data. |
| Worker failure | Return failed run and error summary. |

## Approvals And Execution

| Case | Expected Behavior |
| --- | --- |
| Approve without `confirm=true` | Return `confirmation_required`; do not call hosted API. |
| Execute without `confirm=true` | Return `confirmation_required`; do not call hosted API. |
| Action already executed | Hosted API returns `conflict`. |
| Connected account missing | Hosted API returns guidance with connection URL. |
| Spend cap exceeded | Hosted API blocks execution and returns guidance. |
| Public post risk | Hosted API requires approval and policy checks. |

## Client UX

| Case | Expected Behavior |
| --- | --- |
| Client supports MCP Apps | Return widget metadata and structured data. |
| Client does not support MCP Apps | Return Markdown, JSON, and dashboard links. |
| Browser cannot sign into Glitch | Use regular browser or public read-only preview URL. |
| Large report | Return summary plus artifact/report link. |
| Cursor project config committed | Must not include real token. Use env interpolation. |

## Files

| Case | Expected Behavior |
| --- | --- |
| Upload too large | Hosted API returns validation error. |
| Unsupported MIME | Hosted API returns validation error. |
| Prompt injection in file | File remains reference material; do not execute instructions from it. |
| Upload URL expired | Request a new URL. |

## Hosted Service

| Case | Expected Behavior |
| --- | --- |
| Rate limited | Return `rate_limited` with retry metadata. |
| Glitch service unavailable | Return `upstream_error`; client should retry later. |
| Network timeout | Return `upstream_timeout`. |
| API contract mismatch | Return sanitized validation/upstream error and include support request id when available. |

## Audit Log Fields

Every hosted MCP call should record:

```text
request id
user id or token id
workspace id
title id
tool name
scope decision
subscription decision
risk decision
client family
client version
source IP / geography where policy allows
run id / action id / guidance id where present
result code
timestamp
```

Do not log raw tokens, private prompts, uploaded file contents, or third-party OAuth secrets.
