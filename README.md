# Release Receipts

When a fix ships, tell every customer who reported it. Nobody is told "fixed" until all of their fixes are out.

An Atlassian Forge app for Jira and Jira Service Management, built for Codegeist 2026.

* **Releases page** (Apps > Release Receipts): pick a release and see every customer request linked to its fixes: ready to tell, waiting on another fix, or already told. Each ready request has a drafted reply you can edit, then send as a customer-visible comment, optionally resolving the request.
* **Release event:** when a version is released, each request whose fixes have all shipped gets an internal note, so it surfaces in the agent's queue.
* **Issue panel:** on a request, which linked fixes shipped and whether the customer was told; on a bug, which customers wait on it.
* **Receipts:** every sent reply is stamped on the request as an issue property, so a reply is never sent twice.
* **May also be waiting:** on a release, open requests nobody linked whose words match one of its fixes; one click links them.
* **Rovo agent:** "Which customers are waiting on 4.2.0?", "Draft the release receipts", "Send the receipt for HELP-12" (after the person says yes). Its send action refuses a request that still waits on a fix or was already told.
* **Already fixed?:** on a request with no linked fix, the panel suggests shipped or planned work items that look like the same problem, and links one in a click.
* **MCP:** the agent's five actions are also exposed with `rovo:mcp`. [`skills/release-receipts/SKILL.md`](skills/release-receipts/SKILL.md) tells a third-party agent how to use them.
* **Runs on Atlassian:** no egress, no outside services (`forge eligibility`).

Testing it on your own site: [docs/judges-setup.md](docs/judges-setup.md).

## Development

```sh
pnpm install
pnpm test            # unit tests
pnpm typecheck
just forge deploy    # Forge CLI on Node 24
pnpm test:live       # end-to-end against the deployed development app on a real site (see scripts/live-setup.sh)
# The live-check web trigger exists only in development deploys: scripts/with-live-check.sh adds it.
```
