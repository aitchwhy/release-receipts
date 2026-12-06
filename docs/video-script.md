# Demo video: Release Receipts (2:40, limit under 5:00)

File: `media/release-receipts-demo.mp4`, 1920x1080, H.264/AAC. Upload to YouTube as Public with the title "Release Receipts: tell customers when their fix ships (Codegeist 2026)".

The first 30 seconds give the audience and the problem, then show a release being published and three replies becoming ready.

| # | Time | Screen | Narration (also the burned-in captions) |
|---|------|--------|------------------------------------------|
| 01 | 0:00-0:14 | Releases tab: release 4.2.0 is unreleased and four customers are waiting. | Release Receipts is for support teams on Jira Service Management. When a fix ships, the customer who reported it hears nothing unless someone checks the release. |
| 02 | 0:14-0:43 | Click Release 4.2.0 now: three replies ready, one held because its second fix ships in 4.3.0. | Here, four customers are waiting on release 4.2.0, so every reply is on hold. Release it, and three replies are drafted and ready. The fourth customer is held, because one of their two fixes ships in 4.3.0. Telling them it is fixed now would be half true. |
| 03 | 0:43-1:02 | Settings: pick the two projects, save, load sample data. | Setup is one screen. Pick the project where developers ship fixes, and the service project where customers report problems. For this demo, one click loads sample releases, fixes and customer requests. |
| 04 | 1:02-1:24 | Edit one line of a drafted reply and send it; counts change to 2 ready, 1 told. | Each reply is drafted from the team's template: the customer's name, their request, the release, the date and what changed. The agent can edit it, then sends it. The counts update: one customer told, two still ready. |
| 05 | 1:24-1:47 | The request in Jira Service Management: the reply, the internal note and the receipt panel. | On the request, the customer sees the reply as a comment. Below it is the internal note the release left, telling the agent a reply was ready. Customers never see that note. The Release Receipts panel records who told the customer and when, so nobody is told twice. |
| 06 | 1:47-2:07 | A request with no linked fix: Already fixed? suggests a shipped work item; Link this fix. | Some requests are never linked to a fix. For those, the panel suggests work items that look like the same problem and already have a release. One click links the fix, and the reply is ready. |
| 07 | 2:07-2:31 | Rovo chat with the Release Receipts agent. | The same plan is available in Rovo. Ask the Release Receipts agent who is waiting on a release, and it answers from the app's own actions. Sending stays a human step. MCP clients get the same four read-only tools, with a skill file that explains them. |
| 08 | 2:31-2:40 | End card. | When a fix ships, the customers who reported it hear about it. Release Receipts. |

## How it is made

* Pictures: real window captures of the production install (from the installation link) on the demo site, taken while driving the app on Dec 5, 2026. The title bar is cropped; a red outline marks the control about to be clicked. A live screen recording was not usable: other windows and a system dialog sat on top of the browser, so the video uses the clean window captures instead.
* Masked: the Rovo chat footer shows third-party connector icons; `media/scenes.json` paints that area white.
* Narration: `pulumi env run told/app/local-web -- bash scripts/video/narrate.sh media/build` (OpenAI gpt-4o-mini-tts, synthetic voice, one file per line, a few cents per run). No music.
* Captions and end card: `scripts/video/caption.swift` (this ffmpeg build has no text filters).
* Assembly: `python3 -I scripts/video/assemble.py media/build media/release-receipts-demo.mp4`. Each frame change is tied to a narration line (`"at"` in `media/scenes.json`).
