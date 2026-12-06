/**
 * "Already fixed?" matching: rank fix items by how well their text matches a
 * customer request, with TF-IDF cosine similarity over simple word stems.
 * Deterministic, no AI service, explainable (returns the shared words).
 */

const STOP = new Set(
	`a about above after again against all am an and any are as at be because been before being below between both but by can
cannot could did do does doing down during each few for from further had has have having he her here hers him his how i if in
into is it its itself just me more most my no nor not now of off on once only or other our out over own same she should so some
such than that the their them then there these they this those through to too under until up very was we were what when where
which while who whom why will with would you your yours get got getting also still please hi hello thanks thank issue problem
error bug customer customers user users when every always never time times try tried trying see seeing seems work works working`.split(
		/\s+/,
	),
);

export function stem(word: string): string {
	let w = word;
	if (/(sses|xes|ches|shes)$/.test(w)) w = w.slice(0, -2);
	else {
		for (const suffix of ["ations", "ation", "ings", "ing", "ies", "ied", "ed", "s", "ly"]) {
			if (w.length > suffix.length + 3 && w.endsWith(suffix) && !w.endsWith("ss")) {
				w = w.slice(0, -suffix.length) + (suffix === "ies" || suffix === "ied" ? "y" : "");
				break;
			}
		}
	}
	// "expire", "expired" and "expires" all meet at "expir".
	if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
	return w;
}

export function terms(text: string): string[] {
	return (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
		.filter((t) => t.length >= 3 && !STOP.has(t) && !/^\d+$/.test(t))
		.map(stem);
}

export interface Candidate {
	key: string;
	text: string;
}

export interface Match {
	key: string;
	score: number;
	shared: string[];
}

export function rankSimilar(
	query: string,
	candidates: Candidate[],
	opts: { limit?: number; minScore?: number } = {},
): Match[] {
	const limit = opts.limit ?? 3;
	const minScore = opts.minScore ?? 0.12;
	const docs = candidates.map((c) => ({ key: c.key, terms: terms(c.text) }));
	const q = terms(query);
	if (!q.length || !docs.length) return [];

	const df = new Map<string, number>();
	for (const d of docs)
		for (const t of new Set(d.terms)) df.set(t, (df.get(t) ?? 0) + 1);
	const n = docs.length;
	const idf = (t: string) => Math.log((n + 1) / ((df.get(t) ?? 0) + 1)) + 1;

	const vec = (ts: string[]) => {
		const tf = new Map<string, number>();
		for (const t of ts) tf.set(t, (tf.get(t) ?? 0) + 1);
		const v = new Map<string, number>();
		for (const [t, c] of tf) v.set(t, (1 + Math.log(c)) * idf(t));
		return v;
	};
	const norm = (v: Map<string, number>) =>
		Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1;

	const qv = vec(q);
	const qn = norm(qv);
	const matches: Match[] = [];
	for (const d of docs) {
		const dv = vec(d.terms);
		let dot = 0;
		const shared: string[] = [];
		for (const [t, w] of qv) {
			const x = dv.get(t);
			if (x) {
				dot += w * x;
				shared.push(t);
			}
		}
		const score = dot / (qn * norm(dv));
		if (score >= minScore)
			matches.push({
				key: d.key,
				score: Math.round(score * 1000) / 1000,
				shared,
			});
	}
	return matches
		.sort((a, b) => b.score - a.score || newerFirst(a.key, b.key))
		.slice(0, limit);
}

/** Equal scores: the newer work item (higher number in its key) first. */
function newerFirst(a: string, b: string): number {
	const num = (k: string) => Number(k.split("-").pop()) || 0;
	return num(b) - num(a) || a.localeCompare(b);
}

/** Flatten Atlassian Document Format (or a plain string) to text. */
export function adfToText(node: unknown): string {
	if (!node) return "";
	if (typeof node === "string") return node;
	if (Array.isArray(node)) return node.map(adfToText).join(" ");
	if (typeof node === "object") {
		const n = node as { text?: string; content?: unknown };
		return [n.text ?? "", adfToText(n.content)].join(" ").trim();
	}
	return "";
}
