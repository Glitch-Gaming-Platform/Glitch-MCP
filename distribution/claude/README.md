# Glitch MCP — Claude remote connector

This package declares only Glitch's hosted HTTPS OAuth server. It does not
bundle the local npm adapter, skills, hooks, agents, or an executable server.
The directory listing slug is `glitch-mcp`. It is a review candidate, not a
claim of Anthropic approval.

## Capabilities and data practices

The [repository README](../../README.md#hosted-connector-data-sources-opt-outs-and-consequential-actions)
describes Glitch's public-source-only external business contact collection
policy (Steam support metadata, developer websites, public creator profiles
and linked pages). CRM enrichment, including Apollo-sourced records, must
meet the same public-source restriction. User-provided account and campaign
records are separately authorized. The designated support and contact removal
address is development@glitch.fun. The README also explains campaign
unsubscribe behavior, limits,
and all consequential action categories. The connector reads contact and
campaign data; sends emails and playtest messages; can activate automated
outreach; publishes/schedules posts and edits game pages; deletes templates,
feedback and questions; archives games; changes or cancels billing plans
(which can charge saved cards); changes roles, invitations, game permissions,
runtime tokens and connected accounts. Some authorized sales tools export
contact records to CSV. Access is scoped by the authenticated user and role.

## Setup and examples

Connect to https://api.glitch.fun/mcp with OAuth, then choose an authorized game.

- Compare my game with similar Steam releases.
- Show wishlist and session trends for my game over the last 30 days.
- Find Twitch-active games similar to mine, without sending outreach.

For an authentication problem reconnect with the intended Glitch account.
For permission errors verify the game access and business role in the Glitch
dashboard. Contact development@glitch.fun for support or contact removal requests.
Privacy: https://www.glitch.fun/privacy.

## Review readiness checklist (December 2026)

- [x] Manifest, remote MCP configuration, documentation and support links.
- [x] Disclose send, publish, delete, payment and access-changing capabilities.
- [x] State known contact sources and existing privacy-request address.
- [x] Identify the intended lawful basis and research/partnership purpose.
  See [preliminary legitimate interests assessment](legitimate-interests-assessment.md).
- [ ] Complete necessity and balancing review, confirm source rights and
  verify removal and suppression across campaigns, or restrict the contact tools.
- [ ] Verify payment-plan changes have human-in-the-loop safeguards accepted
  by Anthropic, or exclude financial transaction tools from the directory
  profile. Do not claim that confirmation alone meets the policy.
- [ ] Refresh the portal's captured tool list against the actual remote catalog;
  audit annotations (including open-world and destructive operations), names,
  descriptions, returned personal data, error handling and response limits.
- [ ] Verify a dedicated sample-data reviewer account and run every exposed
  tool in an isolated test environment; do not send real outreach or charge cards.
- [ ] Confirm privacy disclosures cover the MCP data flow and third-party
  sources; verify support, source permissions, retention and removal procedures.
- [ ] Assess whether token-issuing, media generation, ad-related and financial
  capabilities fit the directory policy; restrict the exposed surface if needed.
- [ ] Resubmit only when the review representations are accurate.

References: https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy
and https://code.claude.com/docs/en/plugins/manifest-reference.
