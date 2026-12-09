import { describe, expect, it } from "vitest";
import { matchUnlinked } from "../../src/core/unlinked";
import { SAMPLE_FIXES, SAMPLE_REQUESTS } from "../../src/core/sample";

const candidates = SAMPLE_FIXES.map((f) => ({
	key: f.ref,
	summary: f.summary,
	text: f.description,
}));
// 4.2.0 holds every sample fix except the token lifetime change.
const release = new Set(SAMPLE_FIXES.filter((f) => !f.next).map((f) => f.ref));
const unlinked = SAMPLE_REQUESTS.map((r, i) => ({
	key: `HELP-${i + 1}`,
	summary: r.summary,
	text: r.description,
	reporterName: "Sam",
})).filter((_, i) => SAMPLE_REQUESTS[i].fixes.length === 0);

describe("matchUnlinked", () => {
	it("finds the unlinked sample request waiting on the dark mode fix", () => {
		const [m, ...rest] = matchUnlinked(unlinked, candidates, release);
		expect(rest).toEqual([]);
		expect(m.fixKey).toBe("dark-mode");
		expect(m.requestSummary).toBe("Order history is hard to read at night");
		expect(m.shared.length).toBeGreaterThan(0);
	});

	it("skips a request whose best match ships in another release", () => {
		const resetOnly = new Set(["reset-token"]);
		const reset = [
			{
				key: "HELP-9",
				summary: "Checkout breaks with a big cart",
				text: "More than 50 items in the cart and checkout fails.",
				reporterName: "Sam",
			},
		];
		expect(matchUnlinked(reset, candidates, resetOnly)).toEqual([]);
		expect(matchUnlinked(reset, candidates, release)[0]?.fixKey).toBe(
			"checkout",
		);
	});

	it("ignores unrelated requests", () => {
		const other = [
			{
				key: "HELP-10",
				summary: "Can I change the language of my account?",
				text: "",
				reporterName: "Sam",
			},
		];
		expect(matchUnlinked(other, candidates, release)).toEqual([]);
	});
});
