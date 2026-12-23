# Glitch MCP — Claude remote connector

Glitch helps game developers research their market and market their own games
from Claude: Steam market research, game analytics, influencer campaigns,
social posts, playtests and business account management. This package
declares only Glitch's hosted OAuth server at `https://api.glitch.fun/mcp`.

## Business contact data: sources, legal basis and removal

Some tools return named people's business contact details: creators'
professional email addresses and social profiles in influencer campaigns, and
studio contacts in market research (with CSV export for accounts with sales
access). The people listed did not sign up to Glitch, so here is where the data
comes from and how to get removed.

**Sources.** Glitch collects these contacts from:

- Steam store pages, including the support email a developer publishes for their game;
- developer and publisher websites;
- public creator profiles on Twitch and YouTube, and the social and link-in-bio pages they link to;
- Apollo.io, a business contact data provider, used to enrich studio contacts.

**Legal basis.** Glitch holds this data under legitimate interests (Article
6(1)(f) of the GDPR and UK GDPR): helping game developers find relevant
creators and studios for business partnerships. The contacts are business
contact details that creators and studios publish for enquiries or that a
business data provider supplies; Glitch uses them only for game-industry
research and business outreach.

**Removal.** A listed person can have their details removed by emailing
**development@glitch.fun** with the subject "Business contact removal" and the
email address or profile to remove. Glitch deletes the contact record and adds
the address to its block list, so Glitch will not email it again. The
unsubscribe link in any Glitch campaign email also stops all further outreach
to that address (see below).

## Outreach opt-outs

Influencer campaigns send invitations and follow-ups from Glitch on the
developer's behalf to creators they have not worked with before. Every
invitation and follow-up email includes an unsubscribe link. **Unsubscribed
contacts are skipped:** unsubscribing adds the address to Glitch's global block
list, which every Glitch email path checks before sending, so no campaign from
any developer emails it again. The creator's pending email and X (Twitter) DM
follow-ups in other campaigns stop too, and the connector refuses replies to an
unsubscribed creator. Addresses that bounce or report spam are blocked the same
way.

## What the connector can do

The connector reads game, market, creator, playtest, analytics, social, billing
and account records. With the developer's approval in the conversation
(`confirm=true`), it can also send emails and playtest messages, activate
automated outreach, publish or schedule posts, edit game pages, delete
templates, feedback and questions, archive games, change or cancel billing plans
(which can charge the saved card), and change roles, invitations, game access,
runtime tokens and connected accounts. Access is limited to the signed-in
user's games and business role.

## Setup and examples

Connect to https://api.glitch.fun/mcp with OAuth, then choose a game.

- Compare my game with similar Steam releases.
- Show wishlist and session trends for my game over the last 30 days.
- Find Twitch-active games similar to mine, without sending outreach.

For an authentication problem, reconnect with the intended Glitch account. For
permission errors, check the game access and business role in the Glitch
dashboard. Support and contact removal: development@glitch.fun.
Privacy policy: https://www.glitch.fun/privacy.
