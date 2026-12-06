import { describe, expect, it } from "vitest";
import { adfToText, rankSimilar, stem, terms } from "../../src/core/similar";
import { SAMPLE_FIXES, SAMPLE_REQUESTS } from "../../src/core/sample";

const fixes = SAMPLE_FIXES.map((f) => ({
	key: f.ref,
	text: `${f.summary} ${f.description}`,
}));

describe("terms", () => {
	it("drops stop words and short tokens, and stems", () => {
		expect(stem("expired")).toBe("expir");
		expect(stem("invoices")).toBe("invoic");
		expect(terms("The password reset link always says expired")).toEqual([
			"password",
			"reset",
			"link",
			"says",
			"expir",
		]);
	});
});

describe("rankSimilar", () => {
	it("finds the matching fix for each sample customer request", () => {
		const top = (i: number) =>
			rankSimilar(
				`${SAMPLE_REQUESTS[i].summary} ${SAMPLE_REQUESTS[i].description}`,
				fixes,
			)[0]?.key;
		expect(top(2)).toBe("vat"); // "Wrong VAT on our November invoice"
		expect(["reset-mail", "reset-token"]).toContain(top(3)); // password reset
		expect(top(0)).toBe("checkout"); // bulk order checkout error
		expect(top(4)).toBe("dark-mode"); // the unlinked sample request
	});

	it("explains a match with the shared words", () => {
		const [m] = rankSimilar("Wrong VAT rate on invoice", fixes);
		expect(m.key).toBe("vat");
		expect(m.shared).toEqual(expect.arrayContaining(["vat", "invoic"]));
	});

	it("returns nothing for unrelated text", () => {
		expect(
			rankSimilar("Can I change the language of my account?", fixes),
		).toEqual([]);
		expect(rankSimilar("", fixes)).toEqual([]);
	});
});

describe("adfToText", () => {
	it("flattens document nodes", () => {
		expect(
			adfToText({
				type: "doc",
				content: [
					{
						type: "paragraph",
						content: [
							{ type: "text", text: "Hello" },
							{ type: "text", text: "world" },
						],
					},
				],
			}),
		).toBe("Hello world");
	});
});

describe("rankSimilar ties", () => {
	it("puts the newer of two identical work items first", () => {
		const text = "Add a dark mode to the order history page";
		const ranked = rankSimilar("order history too bright at night, dark mode", [
			{ key: "SHOP-9", text },
			{ key: "SHOP-12", text },
			{ key: "SHOP-3", text: "Fix checkout rounding" },
		]);
		expect(ranked.map((m) => m.key).slice(0, 2)).toEqual(["SHOP-12", "SHOP-9"]);
	});
});
