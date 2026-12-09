import Resolver from "@forge/resolver";
import { kvs } from "@forge/kvs";
import { call, type JiraClient } from "./jira/client";
import { forgeJira } from "./jira/forge";
import {
	getReceipt,
	getRelease,
	listReleases,
	loadReleasePlan,
	issuesByKey,
	searchAll,
	sendReceipt,
} from "./core/service";
import { loadSampleData, releaseVersion } from "./core/sample";
import { linkFix, suggestFixes } from "./core/suggest";
import { findUnlinkedWaiting } from "./core/unlinked";
import { DEFAULT_TEMPLATE, unknownPlaceholders } from "./core/template";
import type { ReleasePlan } from "./core/types";

export interface Config {
	devProjectKey?: string;
	serviceProjectKey?: string;
	template: string;
	/** Leave an internal note on each request whose fixes all shipped, when a release is published. */
	noteOnRelease: boolean;
}

const DEFAULT_CONFIG: Config = {
	template: DEFAULT_TEMPLATE,
	noteOnRelease: true,
};

export async function getConfig(): Promise<Config> {
	const stored = (await kvs.get<Partial<Config>>("config")) ?? {};
	return { ...DEFAULT_CONFIG, ...stored };
}

async function myName(client: JiraClient): Promise<string> {
	const me = await call<{ displayName?: string }>(
		client,
		"GET",
		"/rest/api/3/myself",
	);
	return me.displayName ?? "Support";
}

/** Resolve "4.2.0" or a version id to a version id in the configured project. */
async function resolveVersionId(
	client: JiraClient,
	release: string,
	projectKey?: string,
): Promise<string> {
	const trimmed = release.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	const key = projectKey || (await getConfig()).devProjectKey;
	if (!key)
		throw new Error("No project given and Release Receipts is not set up yet.");
	const versions = await listReleases(client, key);
	const match = versions.find(
		(v) => v.name.toLowerCase() === trimmed.toLowerCase(),
	);
	if (!match)
		throw new Error(
			`No release named ${trimmed} in ${key}. Known: ${versions.map((v) => v.name).join(", ")}`,
		);
	return match.id;
}

// ---------------------------------------------------------------- UI resolver

const resolver = new Resolver();

resolver.define("getSetup", async () => {
	const client = forgeJira("user");
	const config = await getConfig();
	const projects = await call<{
		values: { key: string; name: string; projectTypeKey: string }[];
	}>(client, "GET", "/rest/api/3/project/search?maxResults=100&orderBy=name");
	return {
		config,
		defaultTemplate: DEFAULT_TEMPLATE,
		devProjects: projects.values
			.filter((p) => p.projectTypeKey !== "service_desk")
			.map(({ key, name }) => ({ key, name })),
		serviceProjects: projects.values
			.filter((p) => p.projectTypeKey === "service_desk")
			.map(({ key, name }) => ({ key, name })),
	};
});

resolver.define("saveConfig", async ({ payload }) => {
	const current = await getConfig();
	const next: Config = { ...current, ...(payload as Partial<Config>) };
	const unknown = unknownPlaceholders(next.template);
	if (unknown.length)
		return {
			ok: false,
			error: `Unknown placeholder: ${unknown.map((u) => `{${u}}`).join(", ")}`,
		};
	await kvs.set("config", next);
	return { ok: true, config: next };
});

resolver.define("listReleases", async ({ payload }) => {
	const { projectKey } = payload as { projectKey: string };
	return listReleases(forgeJira("user"), projectKey);
});

resolver.define("getPlan", async ({ payload }): Promise<ReleasePlan> => {
	const { versionId } = payload as { versionId: string };
	const client = forgeJira("user");
	const config = await getConfig();
	return loadReleasePlan(client, versionId, {
		agentName: await myName(client),
		template: config.template,
	});
});

resolver.define("sendReceipt", async ({ payload }) => {
	const p = payload as {
		requestKey: string;
		versionId: string;
		body: string;
		resolve?: boolean;
	};
	const client = forgeJira("user");
	try {
		return {
			ok: true,
			...(await sendReceipt(client, { ...p, sentBy: await myName(client) })),
		};
	} catch (e) {
		return { ok: false, error: (e as Error).message };
	}
});

resolver.define("releaseNow", async ({ payload }) => {
	const { versionId, releaseDate } = payload as {
		versionId: string;
		releaseDate?: string;
	};
	await releaseVersion(forgeJira("user"), versionId, releaseDate);
	return { ok: true };
});

resolver.define("loadSampleData", async ({ payload }) => {
	const { devProjectKey, serviceProjectKey, releaseDate } = payload as {
		devProjectKey: string;
		serviceProjectKey: string;
		releaseDate?: string;
	};
	try {
		const result = await loadSampleData(
			forgeJira("user"),
			devProjectKey,
			serviceProjectKey,
			releaseDate,
		);
		await kvs.set("config", {
			...(await getConfig()),
			devProjectKey,
			serviceProjectKey,
		});
		return { ok: true, result };
	} catch (e) {
		return { ok: false, error: (e as Error).message };
	}
});

/** Issue panel: on a customer request, its receipt or what it still waits on; on a fix, who waits on it. */
resolver.define("getIssueView", async ({ context }) => {
	const issueKey = (context as { extension?: { issue?: { key?: string } } })
		.extension?.issue?.key;
	if (!issueKey) return { kind: "none" };
	const client = forgeJira("user");
	const [issue] = await searchAll(client, `key = "${issueKey}"`);
	if (!issue) return { kind: "none" };
	const isRequest = issue.fields.project?.projectTypeKey === "service_desk";
	const linked = (issue.fields.issuelinks ?? [])
		.map((l) => (l.inwardIssue ?? l.outwardIssue)?.key)
		.filter((k): k is string => !!k);
	const others = linked.length ? await issuesByKey(client, linked) : [];

	if (isRequest) {
		const receipt = await getReceipt(client, issueKey);
		const fixes = others
			.filter((o) => o.fields.project?.projectTypeKey !== "service_desk")
			.map((o) => {
				const versions = o.fields.fixVersions ?? [];
				const shipped = versions.find((v) => v.released);
				return {
					key: o.key,
					summary: o.fields.summary ?? o.key,
					shippedIn: shipped?.name,
					plannedFor: shipped ? undefined : versions[0]?.name,
					releaseId: shipped?.id ?? versions[0]?.id,
				};
			});
		const devProjectKey = (await getConfig()).devProjectKey;
		const suggestions =
			!receipt && devProjectKey && !fixes.some((f) => f.shippedIn)
				? await suggestFixes(client, issueKey, devProjectKey).catch(() => [])
				: [];
		return { kind: "request", receipt, fixes, suggestions };
	}

	const requests = await Promise.all(
		others
			.filter((o) => o.fields.project?.projectTypeKey === "service_desk")
			.map(async (o) => ({
				key: o.key,
				summary: o.fields.summary ?? o.key,
				reporter: o.fields.reporter?.displayName ?? "",
				status: o.fields.status?.name ?? "",
				receipt: await getReceipt(client, o.key),
			})),
	);
	const versions = (issue.fields.fixVersions ?? []).map((v) => ({
		id: String(v.id),
		name: v.name,
		released: !!v.released,
	}));
	return { kind: "fix", requests, versions };
});

resolver.define("linkFix", async ({ payload, context }) => {
	const issueKey = (context as { extension?: { issue?: { key?: string } } })
		.extension?.issue?.key;
	const { fixKey } = payload as { fixKey: string };
	if (!issueKey) return { ok: false, error: "No request in context." };
	try {
		await linkFix(forgeJira("user"), issueKey, fixKey);
		return { ok: true };
	} catch (e) {
		return { ok: false, error: (e as Error).message };
	}
});

/** Releases tab: open requests nobody linked that look like a fix in this release. */
resolver.define("getUnlinked", async ({ payload }) => {
	const { versionId } = payload as { versionId: string };
	const { devProjectKey, serviceProjectKey } = await getConfig();
	if (!devProjectKey || !serviceProjectKey) return [];
	return findUnlinkedWaiting(
		forgeJira("user"),
		versionId,
		devProjectKey,
		serviceProjectKey,
	);
});

resolver.define("linkRequest", async ({ payload }) => {
	const { requestKey, fixKey } = payload as {
		requestKey: string;
		fixKey: string;
	};
	try {
		await linkFix(forgeJira("user"), requestKey, fixKey);
		return { ok: true };
	} catch (e) {
		return { ok: false, error: (e as Error).message };
	}
});

export const handler = resolver.getDefinitions();
export { handler as resolver };

// ---------------------------------------------------------------- release event

interface VersionEvent {
	version?: { id: string | number; name: string; released?: boolean };
}

/**
 * When a version is released, tell the support team inside each request whose
 * fixes have now all shipped: an internal note (never visible to the customer),
 * so the waiting request surfaces in the agent's queue with the reply drafted.
 */
export async function onVersionReleased(
	event: VersionEvent,
): Promise<{ notes: string[] }> {
	const config = await getConfig();
	const versionId = event.version?.id;
	if (!versionId || !config.noteOnRelease) return { notes: [] };
	const client = forgeJira("app");
	const plan = await loadReleasePlan(client, String(versionId), {
		agentName: "Release Receipts",
		template: config.template,
	});
	const notes: string[] = [];
	for (const entry of plan.entries) {
		if (entry.state !== "ready") continue;
		const fixes = entry.shippedHere
			.map((f) => `${f.key} ${f.summary}`)
			.join("; ");
		await call(
			client,
			"POST",
			`/rest/api/2/issue/${encodeURIComponent(entry.request.key)}/comment`,
			{
				body: `Release Receipts: every fix this customer waits on has shipped (${plan.release.name}: ${fixes}). A reply is drafted and waiting for approval in Apps > Release Receipts.`,
				properties: [{ key: "sd.public.comment", value: { internal: true } }],
			},
		);
		notes.push(entry.request.key);
	}
	console.log(
		`Release ${plan.release.name}: ${notes.length} request(s) ready, ${plan.counts.waiting} waiting`,
	);
	return { notes };
}

// ---------------------------------------------------------------- Rovo actions

interface ActionPayload {
	projectKey?: string;
	release?: string;
	requestKey?: string;
	reply?: string;
	resolve?: boolean;
}

export async function actionListReleases(payload: ActionPayload) {
	const client = forgeJira("user");
	const key = payload.projectKey || (await getConfig()).devProjectKey;
	if (!key)
		return "Release Receipts is not set up yet. Open Apps > Release Receipts and pick the projects first.";
	const releases = await listReleases(client, key);
	return releases.slice(0, 20).map((r) => ({
		id: r.id,
		name: r.name,
		released: r.released,
		releaseDate: r.releaseDate ?? null,
	}));
}

export async function actionGetWaitingCustomers(payload: ActionPayload) {
	const client = forgeJira("user");
	if (!payload.release)
		return "Which release? Give its name, for example 4.2.0.";
	const versionId = await resolveVersionId(
		client,
		payload.release,
		payload.projectKey,
	);
	const config = await getConfig();
	const plan = await loadReleasePlan(client, versionId, {
		agentName: await myName(client),
		template: config.template,
	});
	return {
		release: {
			name: plan.release.name,
			released: plan.release.released,
			releaseDate: plan.release.releaseDate ?? null,
		},
		counts: plan.counts,
		fixesWithoutCustomers: plan.unlinkedFixes,
		customers: plan.entries.map((e) => ({
			request: e.request.key,
			summary: e.request.summary,
			customer: e.request.reporterName,
			requestStatus: e.request.statusName,
			state: e.state,
			shippedInThisRelease: e.shippedHere.map((f) => `${f.key} ${f.summary}`),
			shippedEarlier: e.shippedBefore.map((f) => `${f.key} ${f.summary}`),
			stillPending: e.pending.map(
				(f) =>
					`${f.key} ${f.summary} (${f.fixVersions.map((v) => v.name).join(", ") || "no release yet"})`,
			),
			receipt: e.receipt
				? {
						sentAt: e.receipt.sentAt,
						sentBy: e.receipt.sentBy,
						release: e.receipt.versionName,
					}
				: null,
			draftReply: e.draft ?? null,
		})),
		mayAlsoBeWaiting: await unlinkedFor(client, versionId, payload.projectKey),
		note: "A reply is sent only when a person approves it: in Apps > Release Receipts, or by confirming the send-release-receipt action. mayAlsoBeWaiting lists open requests nobody linked whose words match a fix in this release; a person should check and link them first.",
	};
}

async function unlinkedFor(
	client: JiraClient,
	versionId: string,
	projectKey?: string,
) {
	const config = await getConfig();
	const dev = projectKey || config.devProjectKey;
	if (!dev || !config.serviceProjectKey) return [];
	return findUnlinkedWaiting(client, versionId, dev, config.serviceProjectKey)
		.then((ms) =>
			ms.map((m) => ({
				request: m.requestKey,
				summary: m.requestSummary,
				customer: m.reporterName,
				looksLike: `${m.fixKey} ${m.fixSummary}`,
				sharedWords: m.shared,
			})),
		)
		.catch(() => []);
}

/**
 * Send one release receipt from Rovo or an MCP client. The agent's instructions
 * require it to show the reply and get the user's yes first. Only a request that
 * is ready (every fix shipped) can be told, and a request already told is refused.
 */
export async function actionSendReleaseReceipt(payload: ActionPayload) {
	if (!payload.requestKey || !payload.release)
		return "Give the request key and the release, for example HELP-12 and 4.2.0.";
	const client = forgeJira("user");
	return sendReadyReceipt(client, await myName(client), payload);
}

/** Send one ready receipt; refuses requests that are waiting or already told. */
async function sendReadyReceipt(
	client: JiraClient,
	agentName: string,
	payload: ActionPayload,
) {
	const requestKey = String(payload.requestKey).trim().toUpperCase();
	const versionId = await resolveVersionId(
		client,
		String(payload.release),
		payload.projectKey,
	);
	const config = await getConfig();
	const plan = await loadReleasePlan(client, versionId, {
		agentName,
		template: config.template,
	});
	const entry = plan.entries.find((e) => e.request.key === requestKey);
	if (!entry)
		return {
			sent: false,
			reason: `${requestKey} is not linked to a fix in ${plan.release.name}.`,
		};
	if (entry.state === "notified")
		return {
			sent: false,
			reason: "Already told; nothing was sent again.",
			receipt: entry.receipt,
		};
	if (entry.state !== "ready")
		return {
			sent: false,
			reason: `Not every fix has shipped. Still pending: ${entry.pending
				.map(
					(f) =>
						`${f.key} (${f.fixVersions.map((v) => v.name).join(", ") || "no release yet"})`,
				)
				.join("; ")}.`,
		};
	const body = payload.reply?.trim() || entry.draft || "";
	try {
		const res = await sendReceipt(client, {
			requestKey,
			versionId,
			body,
			sentBy: agentName,
			resolve: payload.resolve ?? false,
		});
		return {
			sent: !res.alreadySent,
			alreadySent: res.alreadySent,
			resolved: res.resolved ?? false,
			receipt: res.receipt,
			replySent: res.alreadySent ? undefined : body,
		};
	} catch (e) {
		return { sent: false, reason: (e as Error).message };
	}
}

export async function actionGetRequestReceipt(payload: ActionPayload) {
	if (!payload.requestKey)
		return "Which request? Give its key, for example HELP-12.";
	const receipt = await getReceipt(
		forgeJira("user"),
		payload.requestKey.trim().toUpperCase(),
	);
	return (
		receipt ?? {
			requestKey: payload.requestKey,
			told: false,
			note: "No release receipt has been sent for this request.",
		}
	);
}

export async function actionFindLikelyFixes(payload: ActionPayload) {
	if (!payload.requestKey)
		return "Which request? Give its key, for example HELP-12.";
	const devProjectKey = payload.projectKey || (await getConfig()).devProjectKey;
	if (!devProjectKey)
		return "Release Receipts is not set up yet. Open Apps > Release Receipts and pick the projects first.";
	const suggestions = await suggestFixes(
		forgeJira("user"),
		payload.requestKey.trim().toUpperCase(),
		devProjectKey,
		5,
	);
	return suggestions.length
		? {
				requestKey: payload.requestKey,
				suggestions,
				note: "Matches are by shared words; a person should confirm before linking.",
			}
		: {
				requestKey: payload.requestKey,
				suggestions: [],
				note: "No work item with a release looks like this request.",
			};
}

// ---------------------------------------------------------------- live check (tests only)

interface WebtriggerRequest {
	headers?: Record<string, string[]>;
	body?: string;
}

function json(statusCode: number, body: unknown) {
	return {
		statusCode,
		headers: { "Content-Type": ["application/json"] },
		body: JSON.stringify(body),
	};
}

/**
 * Lets the live test suite drive the deployed app against the real site.
 * Answers 404 unless the environment sets LIVE_CHECK_SECRET and the caller
 * sends it; production never sets it.
 */
export async function liveCheck(req: WebtriggerRequest) {
	const secret = process.env.LIVE_CHECK_SECRET;
	const given = req.headers?.["x-live-check"]?.[0];
	if (!secret || !given || given !== secret)
		return json(404, { error: "not found" });
	const input = JSON.parse(req.body || "{}") as {
		op: string;
		[k: string]: unknown;
	};
	const client = forgeJira("app");
	try {
		switch (input.op) {
			case "seed":
				return json(
					200,
					await loadSampleData(
						client,
						String(input.devProjectKey),
						String(input.serviceProjectKey),
					),
				);
			case "plan":
				return json(
					200,
					await loadReleasePlan(client, String(input.versionId), {
						agentName: "Live Check",
						template: (await getConfig()).template,
					}),
				);
			case "release":
				await releaseVersion(client, String(input.versionId));
				return json(200, await getRelease(client, String(input.versionId)));
			case "send":
				return json(
					200,
					await sendReceipt(client, {
						requestKey: String(input.requestKey),
						versionId: String(input.versionId),
						body: String(input.body),
						sentBy: "Live Check",
					}),
				);
			case "comments": {
				const res = await call<{ comments: unknown[] }>(
					client,
					"GET",
					`/rest/api/2/issue/${encodeURIComponent(String(input.issueKey))}/comment?expand=properties`,
				);
				return json(200, res.comments);
			}
			case "configure":
				await kvs.set("config", {
					...(await getConfig()),
					devProjectKey: String(input.devProjectKey),
					serviceProjectKey: String(input.serviceProjectKey),
				});
				return json(200, await getConfig());
			case "unlinked":
				return json(
					200,
					await findUnlinkedWaiting(
						client,
						String(input.versionId),
						String(input.devProjectKey),
						String(input.serviceProjectKey),
					),
				);
			case "sendReady":
				return json(
					200,
					await sendReadyReceipt(client, "Live Check", {
						requestKey: String(input.requestKey),
						release: String(input.versionId),
						reply: input.reply ? String(input.reply) : undefined,
					}),
				);
			case "suggest":
				return json(
					200,
					await suggestFixes(
						client,
						String(input.requestKey),
						String(input.devProjectKey),
					),
				);
			case "projects": {
				const res = await call<{ values: unknown[] }>(
					client,
					"GET",
					"/rest/api/3/project/search?maxResults=100",
				);
				return json(200, res.values);
			}
			default:
				return json(400, { error: `unknown op ${input.op}` });
		}
	} catch (e) {
		return json(500, { error: (e as Error).message });
	}
}
