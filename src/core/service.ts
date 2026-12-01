import { call, type JiraClient } from "../jira/client";
import { planRelease } from "./planner";
import type {
	CustomerRequest,
	FixItem,
	Receipt,
	Release,
	ReleasePlan,
} from "./types";

/** Issue property that holds the receipt on the customer request (indexed for JQL). */
export const RECEIPT_PROPERTY = "release-receipts";

const FIELDS = [
	"summary",
	"issuetype",
	"fixVersions",
	"issuelinks",
	"project",
	"status",
	"reporter",
];

interface RawVersion {
	id: string;
	name: string;
	projectId: number | string;
	released?: boolean;
	releaseDate?: string;
	description?: string;
}

interface RawLinkedIssue {
	key: string;
}

export interface RawIssue {
	key: string;
	fields: {
		summary?: string;
		issuetype?: { name?: string };
		fixVersions?: RawVersion[];
		issuelinks?: {
			inwardIssue?: RawLinkedIssue;
			outwardIssue?: RawLinkedIssue;
		}[];
		project?: { key?: string; projectTypeKey?: string };
		status?: { name?: string; statusCategory?: { key?: string } };
		reporter?: { displayName?: string; accountId?: string } | null;
	};
}

interface SearchPage {
	issues: RawIssue[];
	nextPageToken?: string;
	isLast?: boolean;
}

function toRelease(v: RawVersion): Release {
	return {
		id: String(v.id),
		name: v.name,
		projectId: String(v.projectId),
		released: !!v.released,
		releaseDate: v.releaseDate,
		description: v.description,
	};
}

function linkedKeys(issue: RawIssue): string[] {
	const keys = (issue.fields.issuelinks ?? [])
		.map((l) => (l.inwardIssue ?? l.outwardIssue)?.key)
		.filter((k): k is string => !!k);
	return [...new Set(keys)];
}

function isRequest(issue: RawIssue): boolean {
	return issue.fields.project?.projectTypeKey === "service_desk";
}

/** Run a JQL search and follow every page (enhanced search API). */
export async function searchAll(
	client: JiraClient,
	jql: string,
	fields = FIELDS,
	cap = 1000,
): Promise<RawIssue[]> {
	const out: RawIssue[] = [];
	let nextPageToken: string | undefined;
	do {
		const page = await call<SearchPage>(
			client,
			"POST",
			"/rest/api/3/search/jql",
			{
				jql,
				fields,
				maxResults: 100,
				...(nextPageToken ? { nextPageToken } : {}),
			},
		);
		out.push(...page.issues);
		nextPageToken =
			page.isLast === false || page.nextPageToken
				? page.nextPageToken
				: undefined;
	} while (nextPageToken && out.length < cap);
	return out;
}

/**
 * Fetch issues by key with Jira's bulk fetch, which skips keys the user cannot
 * see (or that were deleted) instead of failing the whole request like JQL.
 */
export async function issuesByKey(
	client: JiraClient,
	keys: string[],
	fields: string[] = FIELDS,
): Promise<RawIssue[]> {
	const out: RawIssue[] = [];
	for (let i = 0; i < keys.length; i += 100) {
		const chunk = keys.slice(i, i + 100);
		const res = await call<{ issues: RawIssue[] }>(
			client,
			"POST",
			"/rest/api/3/issue/bulkfetch",
			{ issueIdsOrKeys: chunk, fields },
		);
		out.push(...res.issues);
	}
	return out;
}

function toFix(issue: RawIssue, requestKeys: Set<string>): FixItem {
	return {
		key: issue.key,
		summary: issue.fields.summary ?? issue.key,
		issueType: issue.fields.issuetype?.name ?? "Issue",
		fixVersions: (issue.fields.fixVersions ?? []).map((v) => ({
			id: String(v.id),
			name: v.name,
			released: !!v.released,
			releaseDate: v.releaseDate,
		})),
		requestKeys: linkedKeys(issue).filter((k) => requestKeys.has(k)),
	};
}

export async function getRelease(
	client: JiraClient,
	versionId: string,
): Promise<Release> {
	return toRelease(
		await call<RawVersion>(
			client,
			"GET",
			`/rest/api/3/version/${encodeURIComponent(versionId)}`,
		),
	);
}

export async function listReleases(
	client: JiraClient,
	projectKey: string,
): Promise<Release[]> {
	const versions = await call<RawVersion[]>(
		client,
		"GET",
		`/rest/api/3/project/${encodeURIComponent(projectKey)}/versions`,
	);
	return versions
		.map(toRelease)
		.sort(
			(a, b) =>
				Number(a.released) - Number(b.released) ||
				(b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
		);
}

export async function getReceipt(
	client: JiraClient,
	requestKey: string,
): Promise<Receipt | undefined> {
	const res = await client.request(
		"GET",
		`/rest/api/3/issue/${encodeURIComponent(requestKey)}/properties/${RECEIPT_PROPERTY}`,
	);
	if (res.status === 404) return undefined;
	if (res.status < 200 || res.status >= 300)
		throw new Error(
			`Could not read the receipt on ${requestKey} (${res.status})`,
		);
	return (res.body as { value?: Receipt }).value;
}

export interface LoadOptions {
	agentName: string;
	template?: string;
}

/** Gather everything needed to plan one release, from the live site. */
export async function loadReleasePlan(
	client: JiraClient,
	versionId: string,
	opts: LoadOptions,
): Promise<ReleasePlan> {
	const release = await getRelease(client, versionId);
	const releaseRaw = (
		await searchAll(client, `fixVersion = ${release.id} ORDER BY key`)
	).filter((i) => !isRequest(i));

	// Requests linked from items in the release.
	const candidateKeys = [...new Set(releaseRaw.flatMap(linkedKeys))];
	const candidates = candidateKeys.length
		? await issuesByKey(client, candidateKeys)
		: [];
	const requestRaw = candidates.filter(isRequest);
	const requestKeySet = new Set(requestRaw.map((r) => r.key));

	// Every fix those requests wait on, including fixes outside this release.
	const knownRaw = new Map<string, RawIssue>();
	for (const i of [...releaseRaw, ...candidates]) knownRaw.set(i.key, i);
	const missing = [...new Set(requestRaw.flatMap(linkedKeys))].filter(
		(k) => !knownRaw.has(k),
	);
	for (const i of missing.length ? await issuesByKey(client, missing) : [])
		knownRaw.set(i.key, i);

	const requests: CustomerRequest[] = requestRaw.map((r) => ({
		key: r.key,
		summary: r.fields.summary ?? r.key,
		statusName: r.fields.status?.name ?? "Unknown",
		statusCategory: r.fields.status?.statusCategory?.key ?? "new",
		reporterName: r.fields.reporter?.displayName ?? "",
		reporterAccountId: r.fields.reporter?.accountId,
		projectKey: r.fields.project?.key ?? r.key.split("-")[0],
		fixKeys: linkedKeys(r).filter((k) => {
			const linked = knownRaw.get(k);
			return !!linked && !isRequest(linked);
		}),
	}));

	const allFixes = [...knownRaw.values()]
		.filter((i) => !isRequest(i))
		.map((i) => toFix(i, requestKeySet));
	const releaseItems = releaseRaw.map((i) => toFix(i, requestKeySet));

	const receipts: Record<string, Receipt | undefined> = {};
	await Promise.all(
		requests.map(async (r) => {
			receipts[r.key] = await getReceipt(client, r.key);
		}),
	);

	return planRelease({
		release,
		releaseItems,
		requests,
		allFixes,
		receipts,
		agentName: opts.agentName,
		template: opts.template,
	});
}

export interface SendInput {
	requestKey: string;
	versionId: string;
	body: string;
	sentBy: string;
	/** Also resolve the request when the customer-facing workflow allows it. */
	resolve?: boolean;
}

export interface SendResult {
	receipt: Receipt;
	alreadySent: boolean;
	resolved?: boolean;
}

/**
 * Post the approved reply as a public comment on the customer request and stamp
 * the receipt on it. Re-checks the receipt first, so two agents approving the
 * same request never send twice.
 */
export async function sendReceipt(
	client: JiraClient,
	input: SendInput,
): Promise<SendResult> {
	const existing = await getReceipt(client, input.requestKey);
	if (existing) return { receipt: existing, alreadySent: true };

	const body = input.body.trim();
	if (!body) throw new Error("The reply is empty.");
	const release = await getRelease(client, input.versionId);
	if (!release.released)
		throw new Error(`${release.name} is not released yet.`);

	const comment = await call<{ id: string | number }>(
		client,
		"POST",
		// Platform comment API with the JSM visibility property: customer-visible,
		// and it works both as the approving agent (asUser) and as the app (asApp).
		`/rest/api/2/issue/${encodeURIComponent(input.requestKey)}/comment`,
		{
			body,
			properties: [{ key: "sd.public.comment", value: { internal: false } }],
		},
	);

	const fixIssue = await call<RawIssue>(
		client,
		"GET",
		`/rest/api/3/issue/${encodeURIComponent(input.requestKey)}?fields=issuelinks`,
	);
	const receipt: Receipt = {
		requestKey: input.requestKey,
		versionId: release.id,
		versionName: release.name,
		sentAt: new Date().toISOString(),
		sentBy: input.sentBy,
		commentId: String(comment.id),
		fixKeys: linkedKeys(fixIssue),
	};
	await call(
		client,
		"PUT",
		`/rest/api/3/issue/${encodeURIComponent(input.requestKey)}/properties/${RECEIPT_PROPERTY}`,
		receipt,
	);

	let resolved: boolean | undefined;
	if (input.resolve) resolved = await tryResolve(client, input.requestKey);
	return { receipt, alreadySent: false, resolved };
}

/** Move the request to its first "done" transition, if the workflow has one. */
async function tryResolve(client: JiraClient, key: string): Promise<boolean> {
	const t = await call<{
		transitions: { id: string; to?: { statusCategory?: { key?: string } } }[];
	}>(client, "GET", `/rest/api/3/issue/${encodeURIComponent(key)}/transitions`);
	const done = t.transitions.find((x) => x.to?.statusCategory?.key === "done");
	if (!done) return false;
	await call(
		client,
		"POST",
		`/rest/api/3/issue/${encodeURIComponent(key)}/transitions`,
		{ transition: { id: done.id } },
	);
	return true;
}
