---
description: Check Glitch MCP authentication and title access.
argument-hint: [title_id]
---

Use Glitch MCP tool `glitch_auth_status` to check whether the current token can access Glitch MCP.

Arguments I provided: $ARGUMENTS

If I provided a title id, pass it as `title_id`. Otherwise call the tool without `title_id`.
If no token is configured or Glitch rejects it, call `glitch_credential_status` before asking me for a token. If none is saved, ask me for it once (or tell me to run `npx -y glitch-mcp login`) and save it with `glitch_save_credentials`; never repeat it in chat.
Summarize whether authentication works, whether a title is selected, and any next setup step needed.

