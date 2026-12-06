# Testing Release Receipts

You need a site with Jira and Jira Service Management, and site admin rights to install. The Codegeist demo sites have both.

1. **Install.** Open the installation link, choose your site, choose Jira, and approve the permissions.
2. **Pick or create two projects.** You need one Jira project where fixes ship (any software or business project) and one Jira Service Management project (any template). If your site has none, create them first: **Spaces > Create space** (for example a Kanban software space and a blank Jira Service Management space).
3. **Open the app.** In Jira, open **Apps > Release Receipts**. The Settings tab opens on first use.
4. **Load the sample data.** Choose the two projects and click **Load sample data into these projects**. It creates two releases (4.2.0 and 4.3.0, or a suffixed name if those exist), five work items and five customer requests, four of them linked to work items.
5. **See the hold.** Open the **Releases** tab and pick 4.2.0. It is not released yet, so all four linked customers show **Waiting for this release**.
6. **Release it.** Click **Release 4.2.0 now** (or release it in Jira under Releases). Three customers turn **Ready to tell**, each with a drafted reply. The password reset request stays **Waiting on another fix**, because one of its two fixes ships only in 4.3.0.
7. **Release event.** Open one of the ready requests: it has an internal note from Release Receipts, left by the release event (customers cannot see it).
8. **Send a reply.** Back in Release Receipts, edit a draft if you like and click **Send reply**. The request now shows a customer-visible comment and moves to **Told**. With **Resolve the request after sending** ticked, it is also moved to a done status when its workflow allows that in one step (in our test service space it stayed To Do). Its Release Receipts panel shows the receipt (on a request, click the Release Receipts icon under the title to open the panel). Send cannot be repeated.
9. **Already fixed?** Open the sample request "Order history is hard to read at night". It has no linked fix, so its Release Receipts panel suggests the dark mode work item that just shipped in 4.2.0. Click **Link this fix**: the request now appears in 4.2.0 as ready to tell.
10. **Ask Rovo.** Open Rovo chat, pick the **Release Receipts** agent and ask: "Which customers are waiting on 4.2.0?" or "Draft the release receipts for 4.2.0".
11. **Your own data.** Link any customer request to a bug with the "Relates" link, put the bug in a release, and release it. The request shows up in that release.

MCP: if your site admin has turned on the Atlassian MCP server for Forge apps, the same four tools are available to MCP clients as "Release Receipts".
