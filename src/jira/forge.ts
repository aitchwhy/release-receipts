import api, { assumeTrustedRoute } from "@forge/api";
import type { JiraClient } from "./client";

/**
 * Jira client inside the Forge runtime. `user` acts as the person using the app
 * (their permissions, their name on comments); `app` acts as the app itself
 * (event triggers, Rovo-free background work).
 */
export function forgeJira(as: "user" | "app"): JiraClient {
	return {
		async request(method, path, body) {
			const requester = as === "user" ? api.asUser() : api.asApp();
			const res = await requester.requestJira(assumeTrustedRoute(path), {
				method,
				headers: {
					Accept: "application/json",
					"Content-Type": "application/json",
				},
				body: body === undefined ? undefined : JSON.stringify(body),
			});
			const text = await res.text();
			let parsed: unknown = null;
			if (text) {
				try {
					parsed = JSON.parse(text);
				} catch {
					parsed = text;
				}
			}
			return { status: res.status, body: parsed };
		},
	};
}
