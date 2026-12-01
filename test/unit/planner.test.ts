import { describe, expect, it } from "vitest";
import { fixShipState, planRelease } from "../../src/core/planner";
import { renderDraft, unknownPlaceholders } from "../../src/core/template";
import type { CustomerRequest, FixItem, Release } from "../../src/core/types";

const v42: Release = {
	id: "10042",
	name: "4.2.0",
	projectId: "1",
	released: true,
	releaseDate: "2026-12-10",
};
const v41 = {
	id: "10041",
	name: "4.1.0",
	released: true,
	releaseDate: "2026-11-20",
};
const v43 = { id: "10043", name: "4.3.0", released: false };

function fix(
	key: string,
	versions: FixItem["fixVersions"],
	requestKeys: string[] = [],
): FixItem {
	return {
		key,
		summary: `Fix ${key}`,
		issueType: "Bug",
		fixVersions: versions,
		requestKeys,
	};
}

function req(
	key: string,
	fixKeys: string[],
	statusCategory = "indeterminate",
): CustomerRequest {
	return {
		key,
		summary: `Problem ${key}`,
		statusName: statusCategory === "done" ? "Resolved" : "Waiting for support",
		statusCategory,
		reporterName: "Dana Customer",
		projectKey: "HELP",
		fixKeys,
	};
}

describe("fixShipState", () => {
	it("places a fix relative to the release", () => {
		expect(fixShipState(fix("A-1", [v42]), v42)).toBe("here");
		expect(fixShipState(fix("A-2", [v41]), v42)).toBe("before");
		expect(fixShipState(fix("A-3", [v43]), v42)).toBe("pending");
		expect(fixShipState(fix("A-4", []), v42)).toBe("pending");
		expect(
			fixShipState(fix("A-5", [{ ...v42, released: false }]), {
				...v42,
				released: false,
			}),
		).toBe("pending");
	});
});

describe("planRelease", () => {
	const releaseItems = [
		fix("DEV-1", [v42], ["HELP-1", "HELP-3"]),
		fix("DEV-2", [v42], ["HELP-2"]),
		fix("DEV-3", [v42]),
	];
	const allFixes = [
		...releaseItems,
		fix("DEV-9", [v43], ["HELP-2"]),
		fix("DEV-8", [v41], ["HELP-3"]),
	];
	const requests = [
		req("HELP-1", ["DEV-1"]),
		req("HELP-2", ["DEV-2", "DEV-9"]),
		req("HELP-3", ["DEV-1", "DEV-8"], "done"),
		req("HELP-7", ["DEV-9"]),
	];

	it("marks ready, waiting and notified customers and drafts only the ready ones", () => {
		const plan = planRelease({
			release: v42,
			releaseItems,
			requests,
			allFixes,
			receipts: {},
			agentName: "Sam Support",
		});
		expect(plan.entries.map((e) => [e.request.key, e.state])).toEqual([
			["HELP-1", "ready"],
			["HELP-3", "ready"],
			["HELP-2", "waiting"],
		]);
		expect(plan.counts).toEqual({ ready: 2, waiting: 1, notified: 0 });
		expect(plan.totalFixes).toBe(3);
		expect(plan.unlinkedFixes).toBe(1);

		const help2 = plan.entries.find((e) => e.request.key === "HELP-2")!;
		expect(help2.pending.map((f) => f.key)).toEqual(["DEV-9"]);
		expect(help2.draft).toBeUndefined();

		const help3 = plan.entries.find((e) => e.request.key === "HELP-3")!;
		expect(help3.requestClosed).toBe(true);
		expect(help3.shippedBefore.map((f) => f.key)).toEqual(["DEV-8"]);
		expect(help3.draft).toContain("- Fix DEV-1");
		expect(help3.draft).toContain("- Fix DEV-8");
	});

	it("keeps a sent receipt and never drafts twice", () => {
		const plan = planRelease({
			release: v42,
			releaseItems,
			requests,
			allFixes,
			receipts: {
				"HELP-1": {
					requestKey: "HELP-1",
					versionId: v42.id,
					versionName: "4.2.0",
					sentAt: "2026-12-10T10:00:00Z",
					sentBy: "Sam",
					fixKeys: ["DEV-1"],
				},
			},
			agentName: "Sam Support",
		});
		const help1 = plan.entries.find((e) => e.request.key === "HELP-1")!;
		expect(help1.state).toBe("notified");
		expect(help1.draft).toBeUndefined();
		expect(plan.entries.at(-1)!.request.key).toBe("HELP-1");
	});

	it("holds every reply while the release is still unreleased", () => {
		const plan = planRelease({
			release: { ...v42, released: false },
			releaseItems,
			requests,
			allFixes,
			receipts: {},
			agentName: "Sam",
		});
		expect(plan.counts.ready).toBe(0);
		expect(plan.counts.waiting).toBe(3);
	});
});

describe("renderDraft", () => {
	it("fills every placeholder for one fix", () => {
		const text = renderDraft({
			request: req("HELP-1", ["DEV-1"]),
			release: v42,
			fixes: [fix("DEV-1", [v42])],
			agentName: "Sam Support",
		});
		expect(text).toContain("Hi Dana,");
		expect(text).toContain(
			'Good news on "Problem HELP-1": the fix shipped in 4.2.0 on December 10, 2026.',
		);
		expect(text).toContain("What changed: Fix DEV-1.");
		expect(text.trim().endsWith("Sam Support")).toBe(true);
		expect(text).not.toMatch(/\{\w+\}/);
	});

	it("uses a custom template and leaves unknown placeholders visible", () => {
		const text = renderDraft({
			request: req("HELP-1", []),
			release: { ...v42, releaseDate: undefined },
			fixes: [],
			agentName: "",
			template: "{customer}: {release}{date} {ticket} / {agent}",
		});
		expect(text).toBe("Dana: 4.2.0 {ticket} / The support team");
		expect(unknownPlaceholders("{customer} {ticket} {ticket}")).toEqual([
			"ticket",
		]);
	});
});
