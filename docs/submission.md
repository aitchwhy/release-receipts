# Devpost submission: Release Receipts

Every field of the Codegeist 2026 form, ready to paste. Fill the bracketed links once they exist.

**Verify before submitting (not pasted):** a passing `pnpm test:live` run; then by hand on the demo site: Send from the UI as a user (customer-visible comment, resolve in the same click), Link this fix joining the release, the Rovo agent answering the two starter questions, an MCP client listing the tools (MCP bonus only), and timing the sample load and the judge walkthrough. Update the timings below with the measured numbers and remove any claim that fails.

## Project name

Release Receipts

## Elevator pitch (tagline)

When a fix ships, draft a reply to every customer who reported it. Nobody is told "fixed" until all of their fixes are out.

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

Picture a customer who reports a bug. Support links the request to the engineering ticket and says "we're on it". Weeks later the fix ships in a Jira release. Engineering has moved on, and unless someone on the support team checks the release, the customer never hears. They find out when they try again, or they write in again.

Jira already holds what is needed to close that loop: the release knows which bugs it fixed, and the bugs are linked to the requests that reported them. A Jira Automation rule can comment on linked issues when a version is released. It does not check whether the customer is still waiting on a second fix, it does not let a support agent read and edit the reply before the customer sees it, and it keeps no record of who was told. Release Receipts does those three things.

### What it does

Release Receipts sits between a Jira project where developers ship and a Jira Service Management project where customers report problems.

* **Release view.** Pick a release and see every customer request linked to its fixes, in three states:
  * **Ready to tell:** every fix this customer waits on has shipped. A reply is drafted from your team's template with the customer's first name, what they reported, the release, the date and what changed.
  * **Waiting:** the release is not out yet, or the request is linked to two bugs and only one has shipped. The reply is held, and the card shows which fix it waits on and in which release.
  * **Told:** the reply went out, with when, by whom and in which release.
* **Approve and send.** The agent edits the draft if they want and clicks Send. The reply is posted as a customer-visible comment, the request can be resolved in the same click, and a receipt is stamped on the request. Each send checks that receipt first, so a request already told is not told again.
* **Release event.** When a version is released in Jira, each request that just became ready gets an internal note ("every fix this customer waits on has shipped; a reply is drafted"), so the agent sees it on the request. Customers cannot see the note.
* **Issue panel.** On a customer request: which linked fixes shipped, which are planned for which release, and whether the customer was told. On a bug: which customers wait on it and which of them were told.
* **Already fixed?** On a customer request with no shipped fix, the panel suggests work items in a release that look like the same problem, with the words they share. One click links one, and the request joins that release.
* **Rovo agent.** Ask "Which customers are waiting on 4.2.0?" or "Draft the release receipts for 4.2.0". The agent reads the same plan through four reusable actions (list releases, waiting customers, a request's receipt, likely fixes) and drafts replies. Sending stays with a person.
* **MCP.** The same four actions are exposed through `rovo:mcp`. Where a site admin has turned on the Atlassian MCP server for Forge apps, a team's own AI assistant can use them.
* **Sample data.** One button creates two releases (4.2.0 and 4.3.0), five work items and five customer requests with their links, in a Jira project and a Service Management project you pick. The whole loop can be tried in a few minutes.

### How we built it

* Forge app on Node.js 24 in TypeScript, with UI Kit for the page and the issue panel so it looks like Jira.
* Jira and Jira Service Management REST APIs: enhanced JQL search, bulk issue fetch, versions, issue links, customer-visible comments (the `sd.public.comment` property), transitions, and issue properties to hold the receipts.
* A product event trigger on `avi:jira:released:version`.
* Rovo: `rovo:agent` with four `action` modules (all `GET`), and the same actions in `rovo:mcp`.
* Forge storage for team settings (projects, reply template).
* "Already fixed?" matching is TF-IDF over word stems: free, explainable, and it runs on any site without an AI service.
* The planning logic is one pure function with its own unit tests. All Jira access goes through one small client backed by Forge's `requestJira`.
* The end-to-end tests call a protected web trigger in the deployed app, which runs the same code inside Forge against a real Atlassian site: create the sample data, hold replies while unreleased, release the version, wait for the real release event to leave its notes, send a reply, and check that a second send is refused.

### Challenges we ran into

* **Partial fixes.** A request can be linked to several bugs that ship in different releases. Telling that customer "fixed" after the first one is wrong. The planner looks at every fix a request waits on, inside and outside the release, before it calls the request ready.
* **Not twice.** Several agents may open the same release. The receipt lives on the request itself, where the page, the panel and the Rovo agent all read it, and every send checks it before posting.
* **Customer-visible replies.** The app posts through the platform comment API with the Service Management visibility property, so the same call works for the agent who approves a reply and for the app's own internal notes.

### Accomplishments that we're proud of

* The hold. A reply waits until every linked fix has shipped.
* A judge or a new team can try the whole loop with the sample data in a few minutes.
* End-to-end tests against a real site and the real release event.

### What we learned

* The useful moment is the release event. Acting then, with a reply a person approves, was the design bet.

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
