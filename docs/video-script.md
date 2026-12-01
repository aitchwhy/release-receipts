# Demo video script: Release Receipts (target 2:45, hard limit under 5:00)

Format: screen recording of the real app on the Forge demo site, 1920x1080, captions burned in, voice-over (Hank's voice if he records it, otherwise a clearly synthetic narrator voice), no music. No third-party logos beyond Atlassian's own product UI.

| # | Time | Screen | Voice-over |
|---|------|--------|------------|
| 1 | 0:00-0:15 | Title card: "Release Receipts. When a fix ships, draft a reply to every customer who reported it." | A customer reports a bug. Support links it to engineering and says "we're on it". Weeks later the fix ships. Unless someone in support checks the release, the customer never hears about it. |
| 2 | 0:15-0:35 | Jira: a bug with two linked customer requests; the JSM queue with an old, waiting request. | The context is already in Jira. The release knows which bugs it fixed. The bugs are linked to the requests that reported them. What is missing is the reply at the moment the release ships: one a person approves, held while any fix is still pending, and recorded so nobody is told twice. |
| 3 | 0:35-0:45 | Text: "For support teams on Jira Service Management." | Release Receipts is for support teams who work next to a Jira project where developers ship fixes. |
| 4 | 0:45-1:05 | Apps > Release Receipts, Settings: pick the two projects, click Load sample data, success message. | Setup takes one screen. Pick where fixes ship and where customers report problems. For this demo, one click creates two releases, five work items and five customer requests. |
| 5 | 1:05-1:25 | Releases tab, 4.2.0 unreleased: four customers, all Waiting for this release; warning banner. | Release 4.2.0 is not out yet, so every reply is on hold. Nobody gets told "fixed" before the fix is live. |
| 6 | 1:25-1:45 | Click "Release 4.2.0 now". Counts change: 3 ready, 1 waiting. Zoom on the waiting card: one fix shipped, one planned for 4.3.0. | Release it, and three customers are ready to tell. The fourth reported a problem with two causes. One fix shipped, the other lands in 4.3.0, so Release Receipts holds that reply. Telling them "fixed" now would be half true. |
| 7 | 1:45-2:00 | Open a ready request in JSM: internal note from Release Receipts. | The release event also leaves an internal note on each request that just became ready, so the agent sees it on the request. Customers never see that note. |
| 8 | 2:00-2:20 | Back in the app: edit one line of a draft, click Send reply; card moves to Told. Open the request: customer-visible comment, status Resolved, issue panel shows the receipt. | Each reply is drafted from the team's template: the customer's name, their problem, the release, the date and what changed. The agent edits it if they want and sends. The request is resolved and stamped with a receipt, and a request already told is not told again. |
| 9 | 2:20-2:40 | Rovo chat with the Release Receipts agent: "Which customers are waiting on 4.2.0?" then "Draft the receipts". | The same plan is available in Rovo. Ask which customers are waiting on a release, or have it draft the replies. Sending stays a human decision. The same actions are available to MCP clients too. |
| 10 | 2:40-2:50 | End card: "Release Receipts. Built on Forge for Jira, Jira Service Management and Rovo." | When a fix ships, the customers who reported it hear about it. Release Receipts. |

## Recording notes

* Record each scene as its own clip, from the agent-browser session signed in to the demo site, at 1920x1080 with the Jira sidebar collapsed.
* Captions: the voice-over text, drawn into the page during recording (this ffmpeg build has no text filters), bottom third.
* Keep the real UI timing; cut waits, do not speed up clicks.
* Export H.264 MP4, upload to YouTube as Public with title "Release Receipts: tell customers when their fix ships (Codegeist 2026)".
