# Demo video v2: Release Receipts (target 2:45, limit under 5:00)

Why a v2 (COMP-39): judges "may choose to judge based solely on the text description, images, and video" (2025 rules; 2026 judging gives Presentation 20%). Version 1 is narrated stills and shows neither "May also be waiting" nor the agent sending. The Dec 8 Codegeist update asks videos to "Show your real app working in the Atlassian product" and "Call out how you use Forge, plus any bonus prize features."

Recording: a continuous page recording of the production install (2.1.0) on the demo site, in an agent-browser session signed in once by Hank (`agent-browser --session comp39-atlassian --restore ... record start`). Page only, so no other windows or system dialogs. 1920x1080. Synthetic narration as in v1 (`scripts/video/narrate.sh`), captions burned in, no music, Rovo connector icons masked.

Before recording: fresh sample data in SHOP/HELP (load from Settings), nothing released yet.

| # | Time | Screen | Narration (also the captions) |
|---|------|--------|------------------------------------------|
| 01 | 0:00-0:15 | A customer request in Jira Service Management: "Can't place my bulk order", our reply "we're on it". | A customer reported this bug. Support linked it to the fix and said "we're on it". When the fix ships, who tells them? Usually nobody. |
| 02 | 0:15-0:40 | Apps > Release Receipts, release 4.2.0: 4 waiting. Click Release 4.2.0 now: 3 ready, 1 held. | Release Receipts is a Forge app for support teams. Release 4.2.0 holds the fixes for four customers. Release it, and three replies are drafted. The fourth customer is held: one of their two fixes ships in 4.3.0, so "fixed" would be half true. |
| 03 | 0:40-1:00 | Edit one line, Send reply. Counts change to 2 ready, 1 told. Open the request: the reply, the internal note, the receipt in the panel. | The agent reads the draft, edits it, and sends it. The customer sees the reply on their request, and a receipt records who told them and when, so nobody is told twice. |
| 04 | 1:00-1:20 | Scroll to "May also be waiting": the unlinked "Order history is hard to read at night" matches the dark mode fix. Click Link: it joins the list as ready. | Some customers were never linked to a fix. Release Receipts matches open requests against the fixes in this release, shows the words they share, and links one in a click. |
| 05 | 1:20-1:55 | Rovo chat, Release Receipts agent: "Which customers are waiting on 4.2.0?" Answer. "Send the receipt for HELP-7." The agent shows the reply and asks; "yes"; sent. "Send HELP-9 too." It refuses: still waiting on 4.3.0. | The same plan works in Rovo. The agent lists who is ready, who is held and why, and who may also be waiting. It can send a ready reply after you say yes, and it refuses a customer whose fix has not fully shipped. |
| 06 | 1:55-2:20 | Card listing the Forge modules (text over a dimmed page): UI Kit page and issue panel; version released event trigger; Forge storage; Rovo agent with five actions; rovo:mcp with SKILL.md; eligible for Runs on Atlassian. | Built on Forge: a UI Kit page and issue panel, a trigger on the version released event, and Forge storage. The Rovo agent's five actions are also MCP tools, for the Best Agents and MCP bonus prizes. No outside services. |
| 07 | 2:20-2:38 | Settings: two projects, Load sample data. | To try it, pick your two projects and load the sample data. The whole loop takes about five minutes. |
| 08 | 2:38-2:45 | End card. | When a fix ships, every customer who reported it hears about it. Release Receipts. |

Check after recording: watch at two points in every line; scene 05 must show the real agent answer (if the agent does not ask before sending, re-record with the explicit prompt "Draft it first, I will confirm"); upload as Public with the title "Release Receipts: tell customers when their fix ships (Codegeist 2026)"; then replace the video link on Devpost.
