# Release Receipts privacy policy

Release Receipts is a Forge app that runs on Atlassian's infrastructure. It sends no data outside Atlassian: the app has no external network access and no analytics.

## What it reads

Jira releases, work items, links and comments, and Jira Service Management requests, through the Jira APIs and with the permissions of the person using it (or of the app, when a release event arrives).

## What it stores

* **App settings** in Forge storage: the two chosen project keys, the reply template, and whether to leave an internal note when a release ships.
* **Receipts** as a property on each Jira Service Management request a reply was sent for: release, time, the display name of the person who approved the reply, the comment id and the fix keys. This stays in your Jira site and is deleted with the request.
* **Comments** it posts on requests: an internal note when a release ships and the reply a person approves.

The app keeps no copy of personal data outside your Atlassian site and caches nothing.

## Contact

Questions: open an issue at https://github.com/aitchwhy/release-receipts/issues.
