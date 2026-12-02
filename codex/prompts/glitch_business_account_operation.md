---
description: Manage a Glitch business account (members, invites, games, game access, templates, billing).
argument-hint: <operation> [arguments]
---

Use Glitch MCP tool `glitch_business_account_operation` to perform the business account change I requested.

Arguments I provided: $ARGUMENTS

If the business account id is unknown, call `glitch_list_business_accounts` first. If the exact operation name or required arguments are unclear, call `glitch_get_business_account_capabilities`. Before any operation that needs `confirm=true` (role changes, removals, invites, game archiving, access revokes, template deletes, billing changes), tell me exactly what will change and wait for my explicit go-ahead. Never enter card details; cards are added on the billing page.
