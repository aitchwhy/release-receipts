# Devpost submission: Release Receipts

Every field of the Codegeist 2026 form, ready to paste. Fill the bracketed links once they exist.

## Project name

Release Receipts

## Elevator pitch (tagline)

When a fix ships, tell every customer who reported it. Nobody is told "fixed" until all of their fixes are out.

## Category

Apps for Business Teams (support teams).

## Bonus prizes

* Best Agents (Rovo agent `rovo:agent` with four reusable `action` modules)
* Best app with Atlassian MCP (`rovo:mcp` exposing the same four actions)

## Links

* Installation link: [INSTALL LINK]
* Demo video (YouTube, public): [VIDEO LINK]
* Source code: https://github.com/aitchwhy/release-receipts

## About the project

### Inspiration

A customer reports a bug. Support links the request to the engineering ticket and tells the customer "we're on it". Weeks later the fix ships in a Jira release. Then nothing happens. Engineering moved on, the release notes went to a page nobody reads, and the support agent finds out only when the same customer writes in again, angrier.

The context to close that loop already sits in Jira: the release knows which bugs it fixed, and the bugs are linked to the requests that reported them. Nobody connects the two at the moment it matters.

### What it does

Release Receipts sits between a Jira project where developers ship and a Jira Service Management project where customers report problems.

* **Release view.** Pick a release and see every customer waiting on it, sorted into three states:
  * **Ready to tell:** every fix this customer waits on has shipped. A reply is drafted from your team's template: the customer's name, what they reported, the release, the date and what changed.
  * **Waiting on another fix:** the request is linked to two bugs and only one has shipped. Release Receipts holds the reply, so nobody is told "fixed" while half of their problem is still open, and shows which fix and which release it waits on.
  * **Told:** the reply went out. When, by whom, in which release.
* **Approve and send.** The agent edits the draft if they want and clicks Send. The reply goes out as a customer-visible comment, the request can be resolved in the same click, and a receipt is stamped on the request. A request is never told twice, even if two agents click at once.
* **Release event.** The moment a version is released in Jira, each request that just became ready gets an internal note ("every fix this customer waits on has shipped; a reply is drafted"), so it surfaces in the agent's queue without anyone opening a report.
* **Issue panel.** On a customer request: which linked fixes shipped, which are planned for which release, and whether the customer was told. On a bug: how many customers wait on it and which of them were told.
* **Already fixed?** On a customer request with no linked fix, the panel suggests work items that look like the same problem and already shipped or are planned in a release, with the words they share. One click links them, and that customer joins the release's receipts.
* **Rovo agent.** Ask "Which customers are waiting on 4.2.0?" or "Draft the release receipts for the latest release". The agent reads the same plan through four reusable actions (list releases, waiting customers, a request's receipt, likely fixes) and drafts replies, but sending stays a human decision.
* **MCP.** The same actions are exposed through the Atlassian MCP server, so a team's own AI assistant can ask which customers a release can notify.
* **Sample data.** One button creates a realistic release, five fixes, five customer requests and their links in projects you choose, so you can try the whole loop on a fresh site in two minutes.

### How we built it

* Forge app on Node.js 24, TypeScript throughout, UI Kit for the page and the issue panel, so it looks and behaves like Jira.
* Jira and Jira Service Management REST APIs: enhanced JQL search, versions, issue links, customer-visible comments (`sd.public.comment`), transitions, and issue properties to hold the receipts.
* Product event trigger on `avi:jira:released:version`.
* Rovo: `rovo:agent` with four `action` modules (`GET` verbs), the same actions exposed via `rovo:mcp`.
* "Already fixed?" matching is plain TF-IDF over word stems, so it is fast, free, explainable and works on any site without an AI service.
* Forge storage for team settings (projects, reply template).
* The planning logic is one pure function, tested on its own. Everything that touches Jira runs through one small client that is backed by Forge's `requestJira` in production and drives the deployed app on a real Atlassian site in the end-to-end tests: create sample data, hold replies while unreleased, release the version, wait for the real release event to leave its notes, send a reply, and prove a second send is refused.

### Challenges we ran into

* **Partial fixes.** A customer request can be linked to several bugs that ship in different releases. Telling that customer "fixed" after the first release is worse than saying nothing. The planner looks at every fix a request waits on, inside and outside the release, before it calls a request ready.
* **Never twice.** Two agents can open the same release at once. Each send re-reads the receipt on the request before posting, and the receipt lives on the request itself, where every agent, the panel and the Rovo agent read it.
* **Customer-visible from an app.** Service Management's customer comment endpoint and the platform comment endpoint behave differently for apps and users; the app posts through the platform API with the Service Management visibility property, which works both for the agent who approves a reply and for the app's own release-event notes.

### Accomplishments that we're proud of

* The "waiting on another fix" state. It is the difference between a tool that spams customers and one a support lead can trust.
* A judge, or a new team, can see the whole loop on a blank site in two minutes.
* End-to-end tests that run against a real site and the real release event, not mocks.

### What we learned

* Most of the context a support team needs already exists in Jira. The value is in acting on it at the right moment: the release event.
* A drafted reply that a person approves gets used. An automatic email that nobody reviews gets turned off.

### What's next for Release Receipts

* Per-customer-organization digests ("three of your reported issues shipped this month").
* Marketplace listing.

## How it meets the technology requirement

* Built entirely on Forge (manifest, UI Kit modules, functions, product event trigger, storage).
* Integrates Jira and Jira Service Management: `jira:globalPage`, `jira:issuePanel`, the `avi:jira:released:version` event, the Jira and JSM REST APIs.
* Rovo: `rovo:agent` with four reusable `action` modules, and `rovo:mcp` exposing them as MCP tools.

## Testing instructions for judges

See `docs/judges-setup.md` (pasted into the form).

## Built with

forge, typescript, react, ui-kit, jira, jira-service-management, rovo, mcp, node.js
