# Devpost submission: Release Receipts

Every field of the Codegeist 2026 form, ready to paste. Version 2 (Dec 8, 2026), checked against the code and against production version 2.1.0 on the demo site. Version 1 was submitted on Dec 6.

## Project name

Release Receipts

## Elevator pitch (tagline)

When a Jira release ships a fix, draft a reply to every customer linked to it, hold it until all their fixes are out, and find the requests nobody linked.

## Category

Apps for Business Teams (support teams).

## Bonus prizes

Tick both if the form allows more than one (the rules allow entering several; an entry can win at most one bonus):

* **Best Agents.** A `rovo:agent` with five `action` modules: four that read (releases, waiting customers, a request's receipt, likely fixes) and one that sends a single ready reply. The send action refuses a request that still waits on a fix or was already told.
* **Best app with Atlassian MCP.** `rovo:mcp` exposes the same five actions as MCP tools, and `skills/release-receipts/SKILL.md` tells an MCP client how to use them, including when it may send.

## Links

* Installation link: in Devpost's installation link field (unchanged).
* Demo video (YouTube, public): https://www.youtube.com/watch?v=fxIJD9nDvQA
* Source code: https://github.com/aitchwhy/release-receipts

## About the project

### Judges: start here

* **Install:** the installation link (production version 2.1.0). It needs a site with Jira and Jira Service Management; the Codegeist demo sites have both. No API keys and no outside services: the app is eligible for Runs on Atlassian.
* **Try it in about 5 minutes:** pick two projects, click **Load sample data**, release 4.2.0. The testing instructions list each step and the numbers you should see (3 ready to tell, 1 waiting on another fix, then 1 told).

### Inspiration

A customer reports a bug. Support links the request to the engineering work item and says "we're on it". Weeks later the fix ships in a Jira release, and the customer hears nothing, because nobody in support was watching that release. Sometimes nobody linked the request at all, so nobody could have known.

Support teams keep asking how to do this on the Atlassian Community ([1](https://community.atlassian.com/forums/discussion/2179451/how-do-you-notify-customers-when-fixes-are-released-or-deployed), [2](https://community.atlassian.com/forums/discussion/3030591/how-to-get-automatic-message-to-customer-when-linked-work-will-get-status-released), [3](https://community.atlassian.com/forums/discussion/2751106/comment-on-linked-issues-not-the-issues-in-the-release-when-a-version-is-released)), and the answers are chains of Automation rules.

Jira already holds what is needed: the release knows which bugs it fixed, and the bugs are linked to the requests that reported them. Release Receipts uses that to draft each linked customer's reply when the release ships, and holds it until all their fixes are out.

### What it does

Release Receipts connects a Jira project where developers ship fixes with a Jira Service Management project where customers report problems.

* **Releases tab.** Pick a release and see every customer request linked to its fixes, in three states:
  * **Ready to tell:** every fix the customer waits on has shipped. A reply is drafted from the team's template with the customer's first name, their request, the release, the date and what changed.
  * **Waiting:** the release is not out yet, or the request is linked to more than one bug and not all of them have shipped. The reply is held, and the card shows which fix it waits on and in which release.
  * **Told:** the reply went out, with when, by whom and in which release.
* **Approve and send.** The support agent edits the draft if they want and clicks Send reply. The reply is posted as a customer-visible comment and a receipt is stored on the request. If the request's workflow has a done transition, the same click can resolve it. Each send checks the receipt first, so a request already told is not told again.
* **May also be waiting.** Below the cards, the release lists open requests that nobody linked to a fix but whose words match a fix in this release, with the words they share. One click links the request, and the customer joins the release's list.
* **Release event.** When a version is released in Jira, each request that just became ready gets an internal note saying a reply is drafted. Customers cannot see the note.
* **Issue panel.** On a customer request: which linked fixes shipped, which are planned for which release, and whether the customer was told. A request with no linked fix gets **Already fixed?** suggestions. On a bug: which customers wait on it and which of them were told.
* **Rovo agent.** Ask "Which customers are waiting on 4.2.0?" or "Draft the release receipts for the latest release". The agent answers from the same plan: counts, the reason each customer is held, and who may also be waiting. Ask it to send one receipt and it is instructed to show the reply and wait for your yes; its send action refuses a request that still waits on a fix or was already told, and leaves the same receipt as the page.
* **MCP.** The same five actions are exposed through `rovo:mcp`, with a `SKILL.md` for MCP clients.
* **Sample data.** One button creates two releases (4.2.0 and 4.3.0), five work items and five customer requests with their links, in the two projects you pick, so the whole loop can be tried in a few minutes.

### How it differs

* **From a Jira Automation rule.** A rule that comments on linked issues when a version is released does not, on its own, check whether the customer still waits on a second fix, let a support agent edit the reply first, keep a receipt of who was told, or find requests nobody linked.
* **From replying when the bug is resolved.** A resolved bug is not a shipped fix. Release Receipts acts on the release, so "fixed" means the customer can have it.
* **From release notes.** Release notes broadcast to everyone. A release receipt goes to the person who asked, about their own request, once.

### How we built it

* A Forge app on Node.js 24 in TypeScript, with UI Kit for the page and the issue panel so it looks like Jira.
* Jira and Jira Service Management REST APIs: JQL search, versions, issue links, comments with the `sd.public.comment` property, transitions, and issue properties that hold the receipts.
* A product event trigger on `avi:jira:released:version`.
* Rovo: `rovo:agent` with five `action` modules (four `GET`, one `CREATE`), and the same actions in `rovo:mcp`.
* Forge storage for team settings (projects, reply template, whether to leave internal notes). No egress.
* "Already fixed?" and "May also be waiting" use TF-IDF over word stems. They have no per-call cost, they show why they matched, and they need no AI service.
* The planning logic is one pure function with unit tests. All Jira access goes through one small client.
* End-to-end tests call a protected web trigger in the deployed development app, which runs the same code inside Forge against a real site: create the sample data, hold replies while the release is unreleased, release the version, wait for the real release event to leave its notes, send a reply, check that a second send does not post again, find the unlinked request, and check that the send action's code refuses a half-fixed request.

### Challenges we ran into

* **Partial fixes.** A request can be linked to several bugs that ship in different releases. Telling that customer "fixed" after the first one is wrong. The planner looks at every fix a request waits on, inside and outside the release, before it calls the request ready.
* **Not twice.** Several support agents, or a support agent and the Rovo agent, may act on the same release. The receipt is stored on the request itself, where the page, the panel and the Rovo agent all read it, and each send checks it first, so a second send is refused.
* **Requests nobody linked.** A customer whose request was never linked would never be told. Matching the request's words against the release's fixes finds them, and a person confirms the link.
* **Dates.** A release published in the evening in New York is already the next day in UTC. When you release from the page, it sends your local date, so the reply says the date the team saw.

### Accomplishments that we're proud of

* The end-to-end test drives the deployed development app through the whole loop on a real site and checks the counts at each step: 0 ready and 4 waiting before the release, 3 ready and 1 waiting after it, 2 ready and 1 told after one send, and a second send does not post again. 9 live checks and 15 unit tests.
* A judge with a demo site can try the whole loop from the installation link and the sample data.

### What we learned

The release event is the right moment to act, but the reply should still go through a person, whether they click Send or say yes to the agent. Service workflows also differ: some cannot move a request to done in one step, so resolving had to be optional.

### What's next for Release Receipts

* A digest per customer organization ("three of the issues you reported shipped this month").
* A Marketplace listing.

## How it meets the technology requirement

* Built entirely on Forge: manifest, UI Kit modules, functions, a product event trigger and storage. Eligible for Runs on Atlassian.
* Integrates Jira and Jira Service Management: `jira:globalPage`, `jira:issuePanel`, the `avi:jira:released:version` event, and the Jira and JSM REST APIs.
* Rovo: `rovo:agent` with five reusable `action` modules, and `rovo:mcp` exposing them as MCP tools.

## Testing instructions for judges

Paste `docs/judges-setup.md`.

## Built with

forge, typescript, react, ui-kit, jira, jira-service-management, rovo, mcp, node.js
