import type { CustomerRequest, FixItem, Release } from "./types";

export const DEFAULT_TEMPLATE = [
	"Hi {customer},",
	"",
	'Good news on "{request}": the fix shipped in {release}{date}.',
	"",
	"{fixes}",
	"",
	"If you still see the problem after updating, reply here and we will pick it up right away.",
	"",
	"Thanks for reporting it,",
	"{agent}",
].join("\n");

export const PLACEHOLDERS = [
	"customer",
	"request",
	"release",
	"date",
	"fixes",
	"agent",
] as const;

export interface DraftInput {
	request: CustomerRequest;
	release: Release;
	fixes: FixItem[];
	agentName: string;
	template?: string;
}

function firstName(full: string): string {
	const trimmed = full.trim();
	if (!trimmed) return "there";
	return trimmed.split(/\s+/)[0];
}

function formatDate(iso?: string): string {
	if (!iso) return "";
	const d = new Date(`${iso}T00:00:00Z`);
	if (Number.isNaN(d.getTime())) return "";
	return ` on ${d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}`;
}

/** Render a customer reply. Unknown placeholders are left as typed. */
export function renderDraft({
	request,
	release,
	fixes,
	agentName,
	template,
}: DraftInput): string {
	const fixLines =
		fixes.length === 1
			? `What changed: ${fixes[0].summary}.`
			: ["What changed:", ...fixes.map((f) => `- ${f.summary}`)].join("\n");
	const values: Record<string, string> = {
		customer: firstName(request.reporterName),
		request: request.summary,
		release: release.name,
		date: formatDate(release.releaseDate),
		fixes: fixLines,
		agent: agentName || "The support team",
	};
	return (template ?? DEFAULT_TEMPLATE).replace(
		/\{(\w+)\}/g,
		(match, name: string) => (name in values ? values[name] : match),
	);
}

/** Placeholders in a template that Release Receipts does not know. */
export function unknownPlaceholders(template: string): string[] {
	const known = new Set<string>(PLACEHOLDERS);
	const found = [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
	return [...new Set(found.filter((n) => !known.has(n)))];
}
