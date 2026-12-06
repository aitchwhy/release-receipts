import { call, type JiraClient } from "../jira/client";

/**
 * One-click sample data so anyone (a judge on a blank demo site included) can
 * see the whole loop in two minutes: two releases, four fixes, five customer
 * requests and the links between them, created through the real Jira APIs.
 */

interface Project {
	id: string;
	key: string;
	name: string;
	projectTypeKey: string;
}

export interface SampleResult {
	devProjectKey: string;
	serviceProjectKey: string;
	release: { id: string; name: string };
	nextRelease: { id: string; name: string };
	fixes: string[];
	requests: string[];
	links: number;
}

interface FixSpec {
	ref: string;
	summary: string;
	next?: boolean; // ships in the next release instead
	description: string;
}

interface RequestSpec {
	summary: string;
	description: string;
	fixes: string[];
}

export const SAMPLE_FIXES: FixSpec[] = [
	{
		ref: "checkout",
		summary: "Checkout fails when the cart holds more than 50 items",
		description: "Order service rejects carts above 50 lines with a 500.",
	},
	{
		ref: "vat",
		summary: "Invoice PDF shows the wrong VAT rate for EU customers",
		description:
			"Invoices use the seller country rate instead of the buyer country rate.",
	},
	{
		ref: "reset-mail",
		summary: "Password reset email can arrive after the link has expired",
		description: "Mail queue delay is longer than the token lifetime at peak.",
	},
	{
		ref: "reset-token",
		summary: "Password reset links expire after 5 minutes",
		description: "Raise token lifetime to 60 minutes.",
		next: true,
	},
	{
		ref: "dark-mode",
		summary: "Dark mode for the order history page",
		description: "Internal improvement; no customer request.",
	},
];

export const SAMPLE_REQUESTS: RequestSpec[] = [
	{
		summary: "Can't place my bulk order",
		description:
			"Every time I add our monthly order (about 80 items) checkout shows an error.",
		fixes: ["checkout"],
	},
	{
		summary: "Checkout error 500 on large orders",
		description:
			"Our purchasing team gets a server error when the basket is big.",
		fixes: ["checkout"],
	},
	{
		summary: "Wrong VAT on our November invoice",
		description: "We are based in Germany but the invoice shows 20% VAT.",
		fixes: ["vat"],
	},
	{
		summary: "Password reset link always says expired",
		description:
			"I tried three times, the link is always expired when I click it.",
		fixes: ["reset-mail", "reset-token"],
	},
	{
		summary: "Order history is hard to read at night",
		description: "The order history page is very bright late in the evening. A darker version would help.",
		fixes: [],
	},
];

async function project(client: JiraClient, key: string): Promise<Project> {
	return call<Project>(
		client,
		"GET",
		`/rest/api/3/project/${encodeURIComponent(key)}`,
	);
}

async function uniqueVersionName(
	client: JiraClient,
	projectKey: string,
	base: string,
): Promise<string> {
	const versions = await call<{ name: string }[]>(
		client,
		"GET",
		`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`,
	);
	const names = new Set(versions.map((v) => v.name));
	if (!names.has(base)) return base;
	for (let i = 2; ; i++)
		if (!names.has(`${base}-sample${i}`)) return `${base}-sample${i}`;
}

async function issueTypeFor(
	client: JiraClient,
	projectKey: string,
	preferred: string[],
): Promise<string> {
	const meta = await call<{
		issueTypes?: { id: string; name: string; subtask?: boolean }[];
		values?: { id: string; name: string; subtask?: boolean }[];
	}>(
		client,
		"GET",
		`/rest/api/3/issue/createmeta/${encodeURIComponent(projectKey)}/issuetypes?maxResults=50`,
	);
	const types = (meta.issueTypes ?? meta.values ?? []).filter(
		(t) => !t.subtask,
	);
	for (const name of preferred) {
		const t = types.find((x) => x.name.toLowerCase() === name.toLowerCase());
		if (t) return t.id;
	}
	if (!types.length)
		throw new Error(`No issue types can be created in ${projectKey}.`);
	return types[0].id;
}

async function linkTypeName(client: JiraClient): Promise<string> {
	const res = await call<{ issueLinkTypes: { name: string }[] }>(
		client,
		"GET",
		"/rest/api/3/issueLinkType",
	);
	const names = res.issueLinkTypes.map((t) => t.name);
	return (
		names.find((n) => n === "Relates") ??
		names.find((n) => /relate/i.test(n)) ??
		names[0]
	);
}

function adf(text: string) {
	return {
		type: "doc",
		version: 1,
		content: [{ type: "paragraph", content: [{ type: "text", text }] }],
	};
}

async function createIssue(
	client: JiraClient,
	projectKey: string,
	issueTypeId: string,
	summary: string,
	description: string,
	extra: Record<string, unknown> = {},
): Promise<string> {
	const res = await call<{ key: string }>(client, "POST", "/rest/api/3/issue", {
		fields: {
			project: { key: projectKey },
			issuetype: { id: issueTypeId },
			summary,
			description: adf(description),
			...extra,
		},
	});
	return res.key;
}

/** Create a customer request through the portal API when possible, so it is a real JSM request. */
async function createRequest(
	client: JiraClient,
	serviceProjectKey: string,
	summary: string,
	description: string,
): Promise<string> {
	try {
		const desks = await call<{ values: { id: string; projectKey: string }[] }>(
			client,
			"GET",
			"/rest/servicedeskapi/servicedesk?limit=100",
		);
		const desk = desks.values.find((d) => d.projectKey === serviceProjectKey);
		if (desk) {
			const types = await call<{ values: { id: string; name: string }[] }>(
				client,
				"GET",
				`/rest/servicedeskapi/servicedesk/${desk.id}/requesttype?limit=50`,
			);
			for (const t of types.values) {
				const fields = await call<{
					requestTypeFields: { fieldId: string; required: boolean }[];
				}>(
					client,
					"GET",
					`/rest/servicedeskapi/servicedesk/${desk.id}/requesttype/${t.id}/field`,
				);
				const required = fields.requestTypeFields
					.filter((f) => f.required)
					.map((f) => f.fieldId);
				if (required.every((f) => f === "summary" || f === "description")) {
					const res = await call<{ issueKey: string }>(
						client,
						"POST",
						"/rest/servicedeskapi/request",
						{
							serviceDeskId: desk.id,
							requestTypeId: t.id,
							requestFieldValues: { summary, description },
						},
					);
					return res.issueKey;
				}
			}
		}
	} catch {
		// The portal API can refuse (for example when acting as the app); a plain issue in the service project still works.
	}
	const typeId = await issueTypeFor(client, serviceProjectKey, [
		"Submit a request or incident",
		"Get IT help",
		"Service request",
		"Task",
	]);
	return createIssue(client, serviceProjectKey, typeId, summary, description);
}

export async function loadSampleData(
	client: JiraClient,
	devProjectKey: string,
	serviceProjectKey: string,
	releaseDate?: string,
): Promise<SampleResult> {
	const dev = await project(client, devProjectKey);
	const svc = await project(client, serviceProjectKey);
	if (svc.projectTypeKey !== "service_desk")
		throw new Error(`${svc.key} is not a Jira Service Management project.`);
	if (dev.projectTypeKey === "service_desk")
		throw new Error(
			`${dev.key} is a service project; pick the project your developers work in.`,
		);

	const releaseName = await uniqueVersionName(client, dev.key, "4.2.0");
	const nextName = await uniqueVersionName(client, dev.key, "4.3.0");
	const today = validDate(releaseDate) ?? new Date().toISOString().slice(0, 10);
	const release = await call<{ id: string; name: string }>(
		client,
		"POST",
		"/rest/api/3/version",
		{
			name: releaseName,
			projectId: Number(dev.id),
			description: "Sample release created by Release Receipts",
			releaseDate: today,
			released: false,
		},
	);
	const nextRelease = await call<{ id: string; name: string }>(
		client,
		"POST",
		"/rest/api/3/version",
		{
			name: nextName,
			projectId: Number(dev.id),
			description: "Sample next release created by Release Receipts",
			released: false,
		},
	);

	const bugType = await issueTypeFor(client, dev.key, ["Bug", "Task", "Story"]);
	const storyType = await issueTypeFor(client, dev.key, [
		"Story",
		"Task",
		"Bug",
	]);
	const fixKeys = new Map<string, string>();
	for (const f of SAMPLE_FIXES) {
		const key = await createIssue(
			client,
			dev.key,
			f.ref === "dark-mode" ? storyType : bugType,
			f.summary,
			f.description,
			{
				fixVersions: [{ id: f.next ? nextRelease.id : release.id }],
			},
		);
		fixKeys.set(f.ref, key);
	}

	const linkType = await linkTypeName(client);
	const requestKeys: string[] = [];
	let links = 0;
	for (const r of SAMPLE_REQUESTS) {
		const key = await createRequest(client, svc.key, r.summary, r.description);
		requestKeys.push(key);
		for (const ref of r.fixes) {
			await call(client, "POST", "/rest/api/3/issueLink", {
				type: { name: linkType },
				inwardIssue: { key },
				outwardIssue: { key: fixKeys.get(ref) },
			});
			links += 1;
		}
	}

	return {
		devProjectKey: dev.key,
		serviceProjectKey: svc.key,
		release: { id: String(release.id), name: release.name },
		nextRelease: { id: String(nextRelease.id), name: nextRelease.name },
		fixes: [...fixKeys.values()],
		requests: requestKeys,
		links,
	};
}

/** Mark a version released today (the same as the Release button in Jira). */
export async function releaseVersion(
	client: JiraClient,
	versionId: string,
	releaseDate?: string,
): Promise<void> {
	await call(
		client,
		"PUT",
		`/rest/api/3/version/${encodeURIComponent(versionId)}`,
		{
			released: true,
			releaseDate:
				validDate(releaseDate) ?? new Date().toISOString().slice(0, 10),
		},
	);
}

/** A YYYY-MM-DD date from the user's browser, or undefined to fall back to UTC today. */
function validDate(d?: string): string | undefined {
	return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined;
}
