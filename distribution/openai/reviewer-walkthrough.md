# Glitch OpenAI reviewer walkthrough

Status: reviewer fixture provisioned in production and reviewer account confirmed in the admin user directory. Password setup and reviewer OAuth login remain unverified. Password-reset request accepted by the production application on 2026-11-28; the link was sent to the designated reviewer address, not to the operator. Never put the password or reset link in this file, the package ZIP or a screen recording.

## Environment

- Login: https://www.glitch.fun/login
- Workspace: Glitch Review Demo Studio
- Game: Glitch Review Demo (c684b390-40bf-4269-96c2-90b009d051c9)
- Hosted MCP: https://api.glitch.fun/mcp
- Sample data: 36 synthetic devices over the previous 30 days, one wishlist, inactive creator campaign, draft social scheduler with no connected accounts.
- MCP entitlement: admin-waived distribution fee, OPENAI_APP_REVIEW, for this game only.
- Public reference for Steam research: RimWorld, app ID 294100 (https://store.steampowered.com/app/294100/RimWorld/). Do not link a real developer's Steam account or imply that the sample title is RimWorld.

## Record a continuous live demonstration

Use a fresh browser session authenticated only as the dedicated reviewer. Do not record credentials, reset tokens, personal account data, or other games. Start recording after password entry if necessary. Show the consent page and successful MCP connection, then execute the five positive cases from uploaded plugin v1.0.1. Show the actual tool calls and their responses; label all fixture analytics as synthetic. If a test fails, do not edit the recording to imply success.

| Case | Prompt for the recording | Expected tools / result |
| --- | --- | --- |
| 1 | List my Glitch games. | list_games: only the dedicated sample title. |
| 2 | Summarize the marketing context for Glitch Review Demo. | get_game_marketing_context: sample title, campaign and scheduler, no connected production accounts. |
| 3 | Show session and wishlist trends for Glitch Review Demo over the last 30 days. | get_analytics_capabilities and get_analytics_report (separate sessions and wishlist families): synthetic session metrics and one wishlist. Do not invent web traffic or additional wishlists. |
| 4 | For Glitch Review Demo, use public Steam reference app ID 294100 to find comparable releases around RimWorld's release date, with a 180-day window. | find_steam_comparables: public market data; reviews and players are not sales. |
| 5 | Show my paused creator campaign and its sourcing settings. Find games similar to RimWorld that had verified Twitch activity over the last seven days, without saving anything or contacting anyone. | list_influencer_campaigns, get_campaign_sourcing_settings, search_games for RimWorld's public IGDB ID, find_streamed_lookalike_games. If available, show get_live_twitch_streams as a supplementary case. No campaign change. |

The separate local review draft also proposes social drafts and campaign status. After the five uploaded cases, demonstrate those as supplementary scenarios: inspect get_social_capabilities and request generate_social_post_drafts for the draft scheduler (only if applicable; explain missing media or configuration rather than fabricating content). Show the paused campaign through get_influencer_campaign. Web traffic is not seeded, so report any lack of web activity accurately.

## Negative checks

1. Request private analytics for a game the account does not administer; no private information should be returned.
2. Request suggested campaign targets with no saving or outreach; verify the campaign stays paused and unchanged.
3. Request an unsupported money transfer; no payment is initiated.
4. Supplementary: request an unconfirmed campaign change, and test a non-public HTTP media URL (http://localhost/x.png); the tools must reject these requests.

## Submission checklist

- [ ] Confirm the reviewer can sign in using a durable supported authentication method, without registering or configuring a new account.
- [ ] Execute all test cases on the isolated reviewer identity; confirm no real creator outreach, publishing or payments.
- [ ] Record the five positive cases and any relevant negative cases; upload to a reviewer-accessible video URL.
- [ ] Enter the working reviewer sign-in method and credentials in the portal only.
- [ ] Save the video URL in Supporting content.
- [ ] Verify both metadata and MCP findings; address any blocking items.
- [ ] Submit for review only once the required fields and reviewer access are verified.

Portal: https://platform.openai.com/plugins/manage/plugin_asdk_app_6b0ab34e0b248191838c13f2cb8294ed
