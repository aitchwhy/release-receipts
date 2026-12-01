import { renderDraft } from "./template";
import type {
	CustomerRequest,
	EntryState,
	FixItem,
	PlanEntry,
	Receipt,
	Release,
	ReleasePlan,
} from "./types";

export interface PlanInput {
	release: Release;
	/** Items whose fix version includes the release. */
	releaseItems: FixItem[];
	/** Every customer request linked to a release item. */
	requests: CustomerRequest[];
	/** Every fix item any of those requests waits on (may include items outside the release). */
	allFixes: FixItem[];
	/** Receipts already sent, keyed by request key. */
	receipts: Record<string, Receipt | undefined>;
	agentName: string;
	template?: string;
}

/** Where a fix stands relative to the release being planned. */
export function fixShipState(
	fix: FixItem,
	release: Release,
): "here" | "before" | "pending" {
	if (fix.fixVersions.some((v) => v.id === release.id)) {
		return release.released ? "here" : "pending";
	}
	if (fix.fixVersions.some((v) => v.released)) return "before";
	return "pending";
}

/**
 * Decide, for each customer waiting on this release, whether they can be told now.
 * A customer is ready only when every linked fix has shipped (in this or an earlier
 * release), so nobody is told "fixed" while half of their problem is still open.
 */
export function planRelease(input: PlanInput): ReleasePlan {
	const { release, releaseItems, requests, allFixes, receipts } = input;
	const fixByKey = new Map<string, FixItem>();
	for (const f of [...allFixes, ...releaseItems]) fixByKey.set(f.key, f);
	const releaseKeys = new Set(releaseItems.map((i) => i.key));

	const entries: PlanEntry[] = [];
	for (const request of requests) {
		const fixes = request.fixKeys
			.map((k) => fixByKey.get(k))
			.filter((f): f is FixItem => !!f);
		if (!fixes.some((f) => releaseKeys.has(f.key))) continue; // not waiting on this release

		const shippedHere: FixItem[] = [];
		const shippedBefore: FixItem[] = [];
		const pending: FixItem[] = [];
		for (const f of fixes) {
			const s = fixShipState(f, release);
			(s === "here"
				? shippedHere
				: s === "before"
					? shippedBefore
					: pending
			).push(f);
		}

		const receipt = receipts[request.key];
		let state: EntryState;
		if (receipt) state = "notified";
		else if (pending.length > 0 || shippedHere.length === 0) state = "waiting";
		else state = "ready";

		const entry: PlanEntry = {
			request,
			state,
			shippedHere,
			shippedBefore,
			pending,
			requestClosed: request.statusCategory === "done",
			receipt,
		};
		if (state === "ready") {
			entry.draft = renderDraft({
				request,
				release,
				fixes: [...shippedHere, ...shippedBefore],
				agentName: input.agentName,
				template: input.template,
			});
		}
		entries.push(entry);
	}

	const order: Record<EntryState, number> = {
		ready: 0,
		waiting: 1,
		notified: 2,
	};
	entries.sort(
		(a, b) =>
			order[a.state] - order[b.state] ||
			a.request.key.localeCompare(b.request.key, "en", { numeric: true }),
	);

	const counts: Record<EntryState, number> = {
		ready: 0,
		waiting: 0,
		notified: 0,
	};
	for (const e of entries) counts[e.state] += 1;

	return {
		release,
		entries,
		counts,
		unlinkedFixes: releaseItems.filter((i) => i.requestKeys.length === 0)
			.length,
		totalFixes: releaseItems.length,
	};
}
