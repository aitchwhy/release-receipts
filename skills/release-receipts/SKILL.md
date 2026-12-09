---
name: release-receipts
description: Find the Jira Service Management customers waiting on a Jira release and draft the replies that tell them their fix shipped, using the Release Receipts tools on the Atlassian MCP server. Use when someone asks who is waiting on a release, whether a customer was told, or which shipped work item fixes a request.
---

# Release Receipts

Release Receipts is a Forge app for Jira and Jira Service Management. When the app is installed and your site admin has turned on the Atlassian MCP server for Forge apps, it exposes four read-only tools and one tool that sends a reply. Your client may show them with a prefix.

| Tool | Input | Returns |
| --- | --- | --- |
| `list-releases` | `projectKey` (optional) | Releases of the developers' project, newest first, with whether each is released and its date |
| `get-waiting-customers` | `release` (name or id), `projectKey` (optional) | Every customer request linked to a fix in that release, its state and a drafted reply |
| `get-request-receipt` | `requestKey` | Whether that customer was already told, when, by whom and for which release |
| `find-likely-fixes` | `requestKey` | For a request with no linked fix, work items that look like the same problem, with the words they share |
| `send-release-receipt` | `requestKey`, `release`, `reply` (optional), `resolve` (optional) | Posts the approved reply as a customer-visible comment and stamps a receipt. Refuses a request that is not ready or was already told |

Leave `projectKey` empty to use the projects chosen in the app's Settings.

## States

- `ready`: every fix the customer waits on has shipped. `draftReply` holds the reply.
- `waiting`: some fixes have not shipped. `stillPending` lists them. Do not suggest telling this customer.
- `notified`: the customer was already told. `receipt` says when and by whom.

`get-waiting-customers` also returns `mayAlsoBeWaiting`: open requests nobody linked whose words match a fix in the release. Present them as candidates for a person to check and link, never as ready.

## How to answer

1. If no release is named, call `list-releases` and use the newest released one. Say which one you picked.
2. Call `get-waiting-customers`. Give the counts first (ready, waiting, told, may also be waiting), then one line per request: key, customer, state, reason.
3. When asked for replies, show each `draftReply`. You may change tone or length, but keep the release name, the date and what changed exactly as returned. Never invent a fix, a date or a promise.
4. Sending reaches a real customer. Call `send-release-receipt` only for a `ready` request, one at a time, after showing the user the exact reply and getting a clear yes. Pass the approved text as `reply`. People can also approve and send in Jira under Apps > Release Receipts.
5. For a request with no linked fix, call `find-likely-fixes` and present the matches as suggestions for a person to link, not as facts.
