import { call, type JiraClient } from "../jira/client";
import { searchAll } from "./service";
import { adfToText, rankSimilar } from "./similar";

export interface FixSuggestion {
	key: string;
	summary: string;
	score: number;
	shared: string[];
	/** Released version the fix shipped in, if any. */
	shippedIn?: string;
	/** Unreleased version the fix is planned for, if any. */
	plannedFor?: string;
}

interface RawFix {
	key: string;
	fields: {
		summary?: string;
		description?: unknown;
		fixVersions?: { name: string; released?: boolean }[];
	};
}

/**
 * For a customer request with no linked fix: work items in the developers'
 * project that already shipped or are planned in a release, ranked by how well
 * they match the request's words.
 */
export async function suggestFixes(
	client: JiraClient,
	requestKey: string,
	devProjectKey: string,
	limit = 3,
): Promise<FixSuggestion[]> {
	const request = await call<RawFix>(
		client,
		"GET",
		`/rest/api/3/issue/${encodeURIComponent(requestKey)}?fields=summary,description`,
	);
	const query = `${request.fields.summary ?? ""} ${adfToText(request.fields.description)}`;
	const candidates = (await searchAll(
		client,
		`project = "${devProjectKey}" AND fixVersion is not EMPTY ORDER BY updated DESC`,
		["summary", "description", "fixVersions"],
		300,
	)) as unknown as RawFix[];
	const byKey = new Map(candidates.map((c) => [c.key, c]));
	const matches = rankSimilar(
		query,
		candidates.map((c) => ({
			key: c.key,
			text: `${c.fields.summary ?? ""} ${c.fields.summary ?? ""} ${adfToText(c.fields.description)}`,
		})),
		{ limit },
	);
	return matches.map((m) => {
		const c = byKey.get(m.key)!;
		const versions = c.fields.fixVersions ?? [];
		const shipped = versions.find((v) => v.released);
		return {
			key: m.key,
			summary: c.fields.summary ?? m.key,
			score: m.score,
			shared: m.shared,
			shippedIn: shipped?.name,
			plannedFor: shipped ? undefined : versions[0]?.name,
		};
	});
}

/** Link a customer request to a fix with the site's "relates" link type. */
export async function linkFix(
	client: JiraClient,
	requestKey: string,
	fixKey: string,
): Promise<void> {
	const types = await call<{ issueLinkTypes: { name: string }[] }>(
		client,
		"GET",
		"/rest/api/3/issueLinkType",
	);
	const names = types.issueLinkTypes.map((t) => t.name);
	const name =
		names.find((n) => n === "Relates") ??
		names.find((n) => /relate/i.test(n)) ??
		names[0];
	await call(client, "POST", "/rest/api/3/issueLink", {
		type: { name },
		inwardIssue: { key: requestKey },
		outwardIssue: { key: fixKey },
	});
}
