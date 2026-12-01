/**
 * The one seam between Release Receipts and Jira. In Forge it is backed by
 * `api.asUser()/asApp().requestJira`; in live tests by fetch with an API token
 * against the same real site. Nothing is simulated.
 */
export interface JiraResponse {
	status: number;
	body: unknown;
}

export interface JiraClient {
	request(
		method: "GET" | "POST" | "PUT" | "DELETE",
		path: string,
		body?: unknown,
	): Promise<JiraResponse>;
}

export class JiraError extends Error {
	constructor(
		readonly status: number,
		readonly path: string,
		readonly detail: unknown,
	) {
		super(`Jira ${status} on ${path}: ${summarize(detail)}`);
	}
}

function summarize(detail: unknown): string {
	if (detail && typeof detail === "object") {
		const d = detail as {
			errorMessages?: string[];
			errors?: Record<string, string>;
			message?: string;
		};
		const parts = [
			...(d.errorMessages ?? []),
			...Object.values(d.errors ?? {}),
		];
		if (d.message) parts.push(d.message);
		if (parts.length) return parts.join("; ");
	}
	return typeof detail === "string"
		? detail.slice(0, 300)
		: (JSON.stringify(detail)?.slice(0, 300) ?? "");
}

/** Send a request and throw a readable error on any non-2xx status. */
export async function call<T>(
	client: JiraClient,
	method: "GET" | "POST" | "PUT" | "DELETE",
	path: string,
	body?: unknown,
): Promise<T> {
	const res = await client.request(method, path, body);
	if (res.status < 200 || res.status >= 300)
		throw new JiraError(res.status, path, res.body);
	return res.body as T;
}
