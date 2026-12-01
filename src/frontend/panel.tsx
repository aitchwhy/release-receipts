import React, { useEffect, useState } from "react";
import ForgeReconciler, {
	Link,
	Lozenge,
	SectionMessage,
	Spinner,
	Stack,
	Text,
	Strong,
	Inline,
	LoadingButton,
	Heading,
} from "@forge/react";
import { call } from "./api";
import type { Receipt } from "../core/types";
import type { FixSuggestion } from "../core/suggest";

type View =
	| { kind: "none" }
	| {
			kind: "request";
			receipt?: Receipt;
			fixes: {
				key: string;
				summary: string;
				shippedIn?: string;
				plannedFor?: string;
			}[];
			suggestions: FixSuggestion[];
	  }
	| {
			kind: "fix";
			versions: { id: string; name: string; released: boolean }[];
			requests: {
				key: string;
				summary: string;
				reporter: string;
				status: string;
				receipt?: Receipt;
			}[];
	  };

function Suggestions({
	suggestions,
	onLinked,
}: {
	suggestions: FixSuggestion[];
	onLinked: () => void;
}) {
	const [busy, setBusy] = useState<string>();
	const [error, setError] = useState<string>();
	if (!suggestions.length) return null;
	async function link(fixKey: string) {
		setBusy(fixKey);
		setError(undefined);
		const res = await call<{ ok: boolean; error?: string }>("linkFix", { fixKey });
		setBusy(undefined);
		if (res.ok) onLinked();
		else setError(res.error ?? "Could not link.");
	}
	return (
		<Stack space="space.100">
			<Heading size="xsmall">Already fixed?</Heading>
			<Text>These work items look like the same problem and already have a release:</Text>
			{suggestions.map((s) => (
				<Inline key={s.key} space="space.100" alignBlock="center" shouldWrap>
					<Lozenge appearance={s.shippedIn ? "success" : "moved"}>
						{s.shippedIn ? `Shipped ${s.shippedIn}` : `Planned ${s.plannedFor ?? ""}`}
					</Lozenge>
					<Link href={`/browse/${s.key}`}>{s.key}</Link>
					<Text>{s.summary}</Text>
					<LoadingButton
						appearance="subtle"
						spacing="compact"
						isLoading={busy === s.key}
						onClick={() => link(s.key)}
					>
						Link this fix
					</LoadingButton>
				</Inline>
			))}
			<Text>Matched on: {[...new Set(suggestions.flatMap((s) => s.shared))].slice(0, 6).join(", ")}</Text>
			{error && <SectionMessage appearance="error">{error}</SectionMessage>}
		</Stack>
	);
}

function RequestView({
	view,
	reload,
}: {
	view: Extract<View, { kind: "request" }>;
	reload: () => void;
}) {
	if (view.receipt) {
		return (
			<SectionMessage appearance="success" title="Customer told">
				<Text>
					{view.receipt.sentBy} told the customer on{" "}
					{new Date(view.receipt.sentAt).toLocaleString()} that the fix shipped
					in {view.receipt.versionName}.
				</Text>
			</SectionMessage>
		);
	}
	if (!view.fixes.length) {
		return (
			<Stack space="space.200">
				<Text>
					No fix is linked to this request yet. Link the bug it is waiting on
					(Relates) and Release Receipts will follow it.
				</Text>
				<Suggestions suggestions={view.suggestions ?? []} onLinked={reload} />
			</Stack>
		);
	}
	const shipped = view.fixes.filter((f) => f.shippedIn).length;
	return (
		<Stack space="space.100">
			<Text>
				<Strong>
					{shipped} of {view.fixes.length}
				</Strong>{" "}
				linked fixes shipped.
				{shipped === view.fixes.length
					? " The reply is ready in Apps > Release Receipts."
					: " The customer is told when the last one ships."}
			</Text>
			{view.fixes.map((f) => (
				<Inline key={f.key} space="space.100" alignBlock="center">
					<Lozenge appearance={f.shippedIn ? "success" : "moved"}>
						{f.shippedIn
							? `Shipped ${f.shippedIn}`
							: f.plannedFor
								? `Planned ${f.plannedFor}`
								: "No release"}
					</Lozenge>
					<Link href={`/browse/${f.key}`}>{f.key}</Link>
					<Text>{f.summary}</Text>
				</Inline>
			))}
			<Suggestions suggestions={view.suggestions ?? []} onLinked={reload} />
		</Stack>
	);
}

function FixView({ view }: { view: Extract<View, { kind: "fix" }> }) {
	if (!view.requests.length)
		return <Text>No customer request is linked to this work item.</Text>;
	const told = view.requests.filter((r) => r.receipt).length;
	return (
		<Stack space="space.100">
			<Text>
				<Strong>{view.requests.length}</Strong> customer request
				{view.requests.length === 1 ? "" : "s"} waiting on this fix · {told}{" "}
				told
				{view.versions.length
					? ` · ships in ${view.versions.map((v) => `${v.name}${v.released ? " (released)" : ""}`).join(", ")}`
					: " · no release set"}
			</Text>
			{view.requests.map((r) => (
				<Inline key={r.key} space="space.100" alignBlock="center">
					<Lozenge appearance={r.receipt ? "success" : "default"}>
						{r.receipt ? "Told" : r.status || "Open"}
					</Lozenge>
					<Link href={`/browse/${r.key}`}>{r.key}</Link>
					<Text>
						{r.summary}
						{r.reporter ? ` · ${r.reporter}` : ""}
					</Text>
				</Inline>
			))}
		</Stack>
	);
}

function Panel() {
	const [view, setView] = useState<View>();
	const [error, setError] = useState<string>();
	const load = () => {
		call<View>("getIssueView")
			.then(setView)
			.catch((e) => setError(String(e)));
	};
	useEffect(load, []);
	if (error) return <SectionMessage appearance="error">{error}</SectionMessage>;
	if (!view) return <Spinner label="Loading" />;
	if (view.kind === "request") return <RequestView view={view} reload={load} />;
	if (view.kind === "fix") return <FixView view={view} />;
	return <Text>Nothing to show.</Text>;
}

ForgeReconciler.render(
	<React.StrictMode>
		<Panel />
	</React.StrictMode>,
);
