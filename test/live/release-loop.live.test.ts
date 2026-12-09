/**
 * Live end-to-end check against the deployed app on a real Atlassian site.
 * No mocks: it calls the app's protected web trigger, which runs the same code
 * as the UI inside Forge, and Jira does the rest (including firing the real
 * "version released" event that the app's trigger handles).
 *
 * Needs: LIVE_CHECK_URL, LIVE_CHECK_SECRET, DEV_PROJECT, SERVICE_PROJECT
 * (scripts/live-setup.sh prints them). Run: pnpm test:live
 */
import { describe, expect, it } from "vitest";
import type { ReleasePlan } from "../../src/core/types";
import type { SampleResult } from "../../src/core/sample";

const URL = process.env.LIVE_CHECK_URL;
const SECRET = process.env.LIVE_CHECK_SECRET;
const DEV = process.env.DEV_PROJECT;
const SVC = process.env.SERVICE_PROJECT;
const configured = !!(URL && SECRET && DEV && SVC);

async function op<T>(body: Record<string, unknown>): Promise<T> {
	const res = await fetch(URL!, {
		method: "POST",
		headers: { "Content-Type": "application/json", "x-live-check": SECRET! },
		body: JSON.stringify(body),
	});
	const text = await res.text();
	if (res.status !== 200)
		throw new Error(`${body.op} -> ${res.status}: ${text.slice(0, 500)}`);
	return JSON.parse(text) as T;
}

interface Comment {
	body: string;
	properties?: { key: string; value: { internal?: boolean } }[];
}

const isInternal = (c: Comment) =>
	c.properties?.some(
		(p) => p.key === "sd.public.comment" && p.value.internal === true,
	) ?? false;

describe.skipIf(!configured)("release loop on the live site", () => {
	let seed: SampleResult;

	it("refuses callers without the secret", async () => {
		const res = await fetch(URL!, {
			method: "POST",
			body: '{"op":"projects"}',
		});
		expect(res.status).toBe(404);
	});

	it("creates the sample release, fixes, requests and links", async () => {
		seed = await op<SampleResult>({
			op: "seed",
			devProjectKey: DEV,
			serviceProjectKey: SVC,
		});
		expect(seed.fixes).toHaveLength(5);
		expect(seed.requests).toHaveLength(5);
		expect(seed.links).toBe(5);
	}, 120_000);

	it("holds every customer while the release is unreleased", async () => {
		const plan = await op<ReleasePlan>({
			op: "plan",
			versionId: seed.release.id,
		});
		expect(plan.release.released).toBe(false);
		expect(plan.entries.map((e) => e.request.key).sort()).toEqual(
			seed.requests.slice(0, 4).sort(),
		);
		expect(plan.counts).toEqual({ ready: 0, waiting: 4, notified: 0 });
		expect(plan.unlinkedFixes).toBe(1);
	}, 60_000);

	it("after release: three customers ready, the half-fixed one still waiting", async () => {
		const release = await op<{ released: boolean }>({
			op: "release",
			versionId: seed.release.id,
		});
		expect(release.released).toBe(true);
		const plan = await op<ReleasePlan>({
			op: "plan",
			versionId: seed.release.id,
		});
		expect(plan.counts).toEqual({ ready: 3, waiting: 1, notified: 0 });
		const waiting = plan.entries.find((e) => e.state === "waiting")!;
		expect(waiting.request.key).toBe(seed.requests[3]);
		expect(waiting.pending.map((f) => f.key)).toEqual([seed.fixes[3]]);
		const ready = plan.entries.find((e) => e.request.key === seed.requests[0])!;
		expect(ready.draft).toContain(`shipped in ${seed.release.name}`);
	}, 60_000);

	it("the release event leaves an internal note on each ready request", async () => {
		const deadline = Date.now() + 90_000;
		let notes: Comment[] = [];
		while (Date.now() < deadline) {
			const comments = await op<Comment[]>({
				op: "comments",
				issueKey: seed.requests[0],
			});
			notes = comments.filter(
				(c) => isInternal(c) && c.body.startsWith("Release Receipts:"),
			);
			if (notes.length) break;
			await new Promise((r) => setTimeout(r, 5_000));
		}
		expect(notes).toHaveLength(1);
		const waitingComments = await op<Comment[]>({
			op: "comments",
			issueKey: seed.requests[3],
		});
		expect(
			waitingComments.filter((c) => c.body.startsWith("Release Receipts:")),
		).toHaveLength(0);
	}, 120_000);

	it("sends a customer-visible reply once, stamps the receipt, and never sends twice", async () => {
		const body = `Hi, your fix shipped in ${seed.release.name}. (live check ${Date.now()})`;
		const first = await op<{
			alreadySent: boolean;
			receipt: { versionName: string };
		}>({
			op: "send",
			requestKey: seed.requests[0],
			versionId: seed.release.id,
			body,
		});
		expect(first.alreadySent).toBe(false);
		expect(first.receipt.versionName).toBe(seed.release.name);

		const again = await op<{ alreadySent: boolean }>({
			op: "send",
			requestKey: seed.requests[0],
			versionId: seed.release.id,
			body,
		});
		expect(again.alreadySent).toBe(true);

		const comments = await op<Comment[]>({
			op: "comments",
			issueKey: seed.requests[0],
		});
		const replies = comments.filter((c) => c.body === body);
		expect(replies).toHaveLength(1);
		expect(isInternal(replies[0])).toBe(false);

		const plan = await op<ReleasePlan>({
			op: "plan",
			versionId: seed.release.id,
		});
		expect(plan.counts).toEqual({ ready: 2, waiting: 1, notified: 1 });
	}, 120_000);
	it("finds the unlinked request that may also be waiting on the release", async () => {
		const matches = await op<{ requestKey: string; fixKey: string }[]>({
			op: "unlinked",
			versionId: seed.release.id,
			devProjectKey: DEV,
			serviceProjectKey: SVC,
		});
		expect(matches).toContainEqual(
			expect.objectContaining({
				requestKey: seed.requests[4],
				fixKey: seed.fixes[4],
			}),
		);
		for (const linked of seed.requests.slice(0, 4))
			expect(matches.map((m) => m.requestKey)).not.toContain(linked);
	}, 60_000);

	it("the agent's send action refuses a half-fixed request and sends a ready one once", async () => {
		const held = await op<{ sent: boolean; reason?: string }>({
			op: "sendReady",
			requestKey: seed.requests[3],
			versionId: seed.release.id,
		});
		expect(held.sent).toBe(false);
		expect(held.reason).toContain(seed.fixes[3]);

		const first = await op<{ sent: boolean; replySent?: string }>({
			op: "sendReady",
			requestKey: seed.requests[1],
			versionId: seed.release.id,
		});
		expect(first.sent).toBe(true);
		expect(first.replySent).toContain(seed.release.name);

		const again = await op<{ sent: boolean; reason?: string }>({
			op: "sendReady",
			requestKey: seed.requests[1],
			versionId: seed.release.id,
		});
		expect(again.sent).toBe(false);
		const plan = await op<ReleasePlan>({
			op: "plan",
			versionId: seed.release.id,
		});
		expect(plan.counts).toEqual({ ready: 1, waiting: 1, notified: 2 });
	}, 120_000);

	it("suggests the shipped or planned fix for an unlinked request", async () => {
		const suggestions = await op<{ key: string; shared: string[] }[]>({
			op: "suggest",
			requestKey: seed.requests[4],
			devProjectKey: DEV,
		});
		expect(suggestions[0]?.key).toBe(seed.fixes[4]);
		expect(suggestions[0].shared).toEqual(expect.arrayContaining(["order"]));
	}, 60_000);
});
