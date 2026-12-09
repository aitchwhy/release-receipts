import { type JiraClient } from "../jira/client";
import { searchAll } from "./service";
import { adfToText, rankSimilar } from "./similar";

/**
 * "May also be waiting": open customer requests that nobody linked to a fix,
 * whose best match among the developers' released or planned work items is a
 * fix in this release. Same matching as the request panel's "Already fixed?",
 * run the other way round, so the support team finds customers it forgot to link.
 */

export interface OpenRequest {
	key: string;
	summary: string;
	text: string;
	reporterName: string;
}

export interface FixCandidate {
	key: string;
	summary: string;
	text: string;
}

export interface UnlinkedMatch {
	requestKey: string;
	requestSummary: string;
	reporterName: string;
	fixKey: string;
	fixSummary: string;
	score: number;
	shared: string[];
}

/** Pure ranking: keep a request only when its best match is a fix in this release. */
export function matchUnlinked(
	requests: OpenRequest[],
	candidates: FixCandidate[],
	releaseFixKeys: Set<string>,
	limit = 10,
): UnlinkedMatch[] {
	const byKey = new Map(candidates.map((c) => [c.key, c]));
	const docs = candidates.map((c) => ({
		key: c.key,
		// Summary twice: it is the most telling text, as in "Already fixed?".
		text: `${c.summary} ${c.summary} ${c.text}`,
	}));
	const out: UnlinkedMatch[] = [];
	for (const r of requests) {
		const [best] = rankSimilar(`${r.summary} ${r.text}`, docs, { limit: 1 });
		if (!best || !releaseFixKeys.has(best.key)) continue;
		out.push({
			requestKey: r.key,
			requestSummary: r.summary,
			reporterName: r.reporterName,
			fixKey: best.key,
			fixSummary: byKey.get(best.key)?.summary ?? best.key,
			score: best.score,
			shared: best.shared,
		});
	}
	return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

interface RawText {
	key: string;
	fields: {
		summary?: string;
		description?: unknown;
		fixVersions?: { id: string | number }[];
		issuelinks?: unknown[];
		reporter?: { displayName?: string } | null;
	};
}

export async function findUnlinkedWaiting(
	client: JiraClient,
	versionId: string,
	devProjectKey: string,
	serviceProjectKey: string,
): Promise<UnlinkedMatch[]> {
	const [candidates, open] = await Promise.all([
		searchAll(
			client,
			`project = "${devProjectKey}" AND fixVersion is not EMPTY ORDER BY updated DESC`,
			["summary", "description", "fixVersions"],
			300,
		) as unknown as Promise<RawText[]>,
		searchAll(
			client,
			`project = "${serviceProjectKey}" AND statusCategory != Done ORDER BY created DESC`,
			["summary", "description", "issuelinks", "reporter"],
			200,
		) as unknown as Promise<RawText[]>,
	]);
	const releaseFixKeys = new Set(
		candidates
			.filter((c) =>
				(c.fields.fixVersions ?? []).some((v) => String(v.id) === versionId),
			)
			.map((c) => c.key),
	);
	if (!releaseFixKeys.size) return [];
	return matchUnlinked(
		open
			.filter((r) => !(r.fields.issuelinks ?? []).length)
			.map((r) => ({
				key: r.key,
				summary: r.fields.summary ?? r.key,
				text: adfToText(r.fields.description),
				reporterName: r.fields.reporter?.displayName ?? "",
			})),
		candidates.map((c) => ({
			key: c.key,
			summary: c.fields.summary ?? c.key,
			text: adfToText(c.fields.description),
		})),
		releaseFixKeys,
	);
}
