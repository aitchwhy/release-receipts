# Testing Release Receipts

You need a site with Jira and Jira Service Management, and site admin rights to install. The Codegeist demo sites have both. Rovo is needed only for step 10. No API keys and no outside services. The app is eligible for Runs on Atlassian.

About 5 minutes. The numbers you should see after each step are in bold.

1. **Install.** Open the installation link, choose your site, choose Jira, and approve the permissions.
2. **Pick or create two projects.** You need one Jira project where fixes ship (any software or business project) and one Jira Service Management project (any template). If your site has none, create them first: **Spaces > Create space** (for example a Kanban software space and a blank Jira Service Management space).
3. **Open the app.** In Jira, open **Apps > Release Receipts**. The Settings tab opens on first use.
4. **Load the sample data.** Choose the two projects and click **Load sample data into these projects**. It creates two releases (4.2.0 and 4.3.0, or a suffixed name if those exist), five work items and five customer requests, four of them linked to work items.
5. **See the hold.** Open the **Releases** tab and pick 4.2.0. It is not released yet, so all four linked customers show **Waiting for this release** (**0 ready to tell, 4 waiting**).
6. **Release it.** Click **Release 4.2.0 now** (or release it in Jira under Releases). Three customers turn **Ready to tell**, each with a drafted reply (**3 ready to tell, 1 waiting on another fix**). The password reset request stays **Waiting on another fix**, because one of its two fixes ships only in 4.3.0.
7. **Release event.** Open one of the ready requests: it has an internal note from Release Receipts, left by the release event (customers cannot see it; the note can take up to a minute).
8. **Send a reply.** Back in Release Receipts, edit a draft if you like and click **Send reply**. The request now shows a customer-visible comment and moves to **Told**. With **Resolve the request after sending** ticked, it is also moved to a done status when its workflow allows that in one step (in our test service space it stayed To Do). Its Release Receipts panel shows the receipt (on a request, click the Release Receipts icon under the title to open the panel). Send cannot be repeated. Counts: **2 ready to tell, 1 already told**.
9. **May also be waiting.** Below the cards for 4.2.0, Release Receipts lists open requests nobody linked whose words match a fix in this release: on a fresh site, **1 request**, "Order history is hard to read at night", which looks like the dark mode work item (shared words: order, history, page). Click **Link to ...**: the request joins 4.2.0 as **Ready to tell**. (The same suggestion appears on the request itself, in its Release Receipts panel, as **Already fixed?**.)
10. **Ask Rovo.** Open Rovo chat, pick the **Release Receipts** agent and ask: "Which customers are waiting on 4.2.0?" or "Draft the release receipts for 4.2.0". It answers with the counts, the held customer and the reason, and the unlinked request that may also be waiting. To send from chat, ask "Send the receipt for HELP-7" (use one of your ready request keys): the agent is instructed to show the reply and wait for your yes before it sends. Its send action refuses a request that still waits on a fix or was already told.
11. **Your own data.** Link any customer request to a bug with the "Relates" link, put the bug in a release, and release it. The request shows up in that release.

MCP: if your site admin has turned on the Atlassian MCP server for Forge apps, the same five tools are available to MCP clients as "Release Receipts".
