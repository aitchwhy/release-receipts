# Devpost submission: Release Receipts

Every field of the Codegeist 2026 form, ready to paste. Checked against the code and against the production install on the demo site on Dec 5, 2026.

## Project name

Release Receipts

## Elevator pitch (tagline)

When a fix ships, draft a reply for every customer request linked to it. Nobody is told "fixed" until all of their fixes are out.

## Category

Apps for Business Teams (support teams).

## Bonus prizes

* Best Agents: a Rovo agent (`rovo:agent`) with four reusable `action` modules.
* Best app with Atlassian MCP: `rovo:mcp` exposes the same four actions, with a `SKILL.md` that explains them to an MCP client.

## Links

* Installation link: [INSTALL LINK]
* Demo video (YouTube, public): [VIDEO LINK]
* Source code: https://github.com/aitchwhy/release-receipts

## About the project

### Inspiration

A customer reports a bug. Support links the request to the engineering work item and says "we're on it". Weeks later the fix ships in a Jira release. Unless someone in support checks that release, the customer never hears about it.

Jira already holds what is needed: the release knows which bugs it fixed, and the bugs are linked to the requests that reported them. A Jira Automation rule can comment on linked issues when a version is released. It does not check whether the customer is still waiting on a second fix, it does not let a support agent read and edit the reply first, and it does not store a receipt of who was told. Release Receipts does those three things.

### What it does

Release Receipts connects a Jira project where developers ship fixes with a Jira Service Management project where customers report problems.

* **Releases tab.** Pick a release and see every customer request linked to its fixes, in three states:
  * **Ready to tell:** every fix the customer waits on has shipped. A reply is drafted from the team's template with the customer's first name, their request, the release, the date and what changed.
  * **Waiting:** the release is not out yet, or the request is linked to more than one bug and not all of them have shipped. The reply is held, and the card shows which fix it waits on and in which release.
  * **Told:** the reply went out, with when, by whom and in which release.
* **Approve and send.** The support agent edits the draft if they want and clicks Send reply. The reply is posted as a customer-visible comment and a receipt is stored on the request. If the request's workflow has a done transition, the same click can resolve it. Each send checks the receipt first, so a request already told is not told again.
* **Release event.** When a version is released in Jira, each request that just became ready gets an internal note saying a reply is drafted. Customers cannot see the note.
* **Issue panel.** On a customer request: which linked fixes shipped, which are planned for which release, and whether the customer was told. On a bug: which customers wait on it and which of them were told.
* **Already fixed?** On a customer request with no linked fix, the panel suggests work items in a release that look like the same problem, and shows the words they share. One click links it, and the request then appears in that release.
* **Rovo agent.** Ask "Which customers are waiting on 4.2.0?" or "Draft the release receipts for the latest release". The agent reads the same plan through four read-only actions (list releases, waiting customers, a request's receipt, likely fixes). Sending stays with a person.
* **MCP.** The same four actions are exposed through `rovo:mcp`, and `skills/release-receipts/SKILL.md` tells an MCP client how to use them.
* **Sample data.** One button creates two releases (4.2.0 and 4.3.0), five work items and five customer requests with their links, in the two projects you pick, so the whole loop can be tried in a few minutes.

### How we built it

* A Forge app on Node.js 24 in TypeScript, with UI Kit for the page and the issue panel so it looks like Jira.
* Jira and Jira Service Management REST APIs: JQL search, versions, issue links, comments with the `sd.public.comment` property, transitions, and issue properties that hold the receipts.
* A product event trigger on `avi:jira:released:version`.
* Rovo: `rovo:agent` with four `action` modules, all `GET`, and the same actions in `rovo:mcp`.
* Forge storage for team settings (projects, reply template, whether to leave internal notes).
* "Already fixed?" uses TF-IDF over word stems. It has no per-call cost, it can show why it matched, and it needs no AI service.
* The planning logic is one pure function with unit tests. All Jira access goes through one small client.
* End-to-end tests call a protected web trigger in the deployed development app, which runs the same code inside Forge against a real site: create the sample data, hold replies while the release is unreleased, release the version, wait for the real release event to leave its notes, send a reply, and check that a second send does not post again.

### Challenges we ran into

* **Partial fixes.** A request can be linked to several bugs that ship in different releases. Telling that customer "fixed" after the first one is wrong. The planner looks at every fix a request waits on, inside and outside the release, before it calls the request ready.
* **Not twice.** Several agents may open the same release. The receipt is stored on the request itself, where the page, the panel and the Rovo agent all read it, and each send checks it before posting.
* **Dates.** A release published in the evening in New York is already the next day in UTC. When you release from the page, it sends your local date, so the reply says the date the team saw.
* **Resolving.** Some service workflows have no direct move to a done status. Resolving after sending is a checkbox, and the reply and receipt go out either way.

### Accomplishments that we're proud of

* The end-to-end test runs the real loop on a real site and checks the counts at each step: 0 ready and 4 waiting before the release, 3 ready and 1 waiting after it, then 2 ready and 1 told after one send; a second send does not post again.
* A judge with a demo site can try the whole loop from the installation link and the sample data.

### What we learned

The release event is the right moment to act, but the reply should still go through a person. Service workflows also differ: some cannot move a request to done in one step, so resolving had to be optional.

### What's next for Release Receipts

* A digest per customer organization ("three of the issues you reported shipped this month").
* A Marketplace listing.

## How it meets the technology requirement

* Built entirely on Forge: manifest, UI Kit modules, functions, a product event trigger and storage.
* Integrates Jira and Jira Service Management: `jira:globalPage`, `jira:issuePanel`, the `avi:jira:released:version` event, and the Jira and JSM REST APIs.
* Rovo: `rovo:agent` with four reusable `action` modules, and `rovo:mcp` exposing them as MCP tools.

## Testing instructions for judges

Paste `docs/judges-setup.md`.

## Built with

forge, typescript, react, ui-kit, jira, jira-service-management, rovo, mcp, node.js
