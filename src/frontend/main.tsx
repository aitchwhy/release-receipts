import React, { useEffect, useState } from "react";
import ForgeReconciler, {
	Box,
	Button,
	ButtonGroup,
	Checkbox,
	EmptyState,
	Heading,
	Inline,
	Link,
	LoadingButton,
	Lozenge,
	SectionMessage,
	Select,
	Spinner,
	Stack,
	Strong,
	Tab,
	TabList,
	TabPanel,
	Tabs,
	Text,
	TextArea,
	Toggle,
	Label,
	xcss,
} from "@forge/react";
import { call } from "./api";
import type { PlanEntry, Release, ReleasePlan } from "../core/types";

/** Today in the user's own time zone (YYYY-MM-DD), the date Jira's Release button would use. */
function localToday(): string {
	const d = new Date();
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface Project {
	key: string;
	name: string;
}
interface Config {
	devProjectKey?: string;
	serviceProjectKey?: string;
	template: string;
	noteOnRelease: boolean;
}
interface Setup {
	config: Config;
	defaultTemplate: string;
	devProjects: Project[];
	serviceProjects: Project[];
}

const card = xcss({
	borderColor: "color.border",
	borderWidth: "border.width",
	borderStyle: "solid",
	borderRadius: "radius.large",
	padding: "space.200",
	backgroundColor: "elevation.surface.raised",
});

const stat = xcss({
	borderRadius: "radius.large",
	padding: "space.150",
	backgroundColor: "color.background.neutral",
	minWidth: "140px",
});

const STATE_LABEL: Record<
	PlanEntry["state"],
	{ text: string; appearance: "success" | "moved" | "default" }
> = {
	ready: { text: "Ready to tell", appearance: "success" },
	waiting: { text: "Waiting on another fix", appearance: "moved" },
	notified: { text: "Told", appearance: "default" },
};

function Stat({ label, value }: { label: string; value: number }) {
	return (
		<Box xcss={stat}>
			<Stack space="space.050">
				<Heading size="large">{String(value)}</Heading>
				<Text>{label}</Text>
			</Stack>
		</Box>
	);
}

function EntryCard({
	entry,
	versionId,
	onSent,
}: {
	entry: PlanEntry;
	versionId: string;
	onSent: (key: string) => void;
}) {
	const [draft, setDraft] = useState(entry.draft ?? "");
	const [resolve, setResolve] = useState(!entry.requestClosed);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string>();
	// Waiting because this release is not out yet, or because another fix is still pending elsewhere.
	const waitsOnThisRelease = entry.pending.some((f) =>
		f.fixVersions.some((v) => v.id === versionId),
	);
	const label =
		entry.state === "waiting" && waitsOnThisRelease
			? { text: "Waiting for this release", appearance: "moved" as const }
			: STATE_LABEL[entry.state];

	async function send() {
		setSending(true);
		setError(undefined);
		const res = await call<{ ok: boolean; error?: string }>("sendReceipt", {
			requestKey: entry.request.key,
			versionId,
			body: draft,
			resolve,
		});
		setSending(false);
		if (res.ok) onSent(entry.request.key);
		else setError(res.error ?? "Sending failed.");
	}

	return (
		<Box xcss={card}>
			<Stack space="space.150">
				<Inline space="space.100" alignBlock="center" spread="space-between">
					<Inline space="space.100" alignBlock="center">
						<Link href={`/browse/${entry.request.key}`} openNewTab>
							{entry.request.key}
						</Link>
						<Strong>{entry.request.summary}</Strong>
					</Inline>
					<Lozenge
						appearance={label.appearance}
						isBold={entry.state === "ready"}
					>
						{label.text}
					</Lozenge>
				</Inline>
				<Text>
					Customer: <Strong>{entry.request.reporterName || "unknown"}</Strong> ·
					Request status: {entry.request.statusName}
				</Text>
				<Stack space="space.050">
					{entry.shippedHere.map((f) => (
						<Text key={f.key}>
							✅ Shipped in this release: {f.key} {f.summary}
						</Text>
					))}
					{entry.shippedBefore.map((f) => (
						<Text key={f.key}>
							✅ Shipped earlier (
							{f.fixVersions
								.filter((v) => v.released)
								.map((v) => v.name)
								.join(", ")}
							): {f.key} {f.summary}
						</Text>
					))}
					{entry.pending.map((f) => (
						<Text key={f.key}>
							⏳ Not shipped yet (
							{f.fixVersions.map((v) => v.name).join(", ") ||
								"no release planned"}
							): {f.key} {f.summary}
						</Text>
					))}
				</Stack>
				{entry.state === "ready" && (
					<Stack space="space.100">
						<Label labelFor={`draft-${entry.request.key}`}>
							Reply to the customer (you can edit it)
						</Label>
						<TextArea
							id={`draft-${entry.request.key}`}
							value={draft}
							onChange={(e) => setDraft(e.target.value)}
							minimumRows={8}
							resize="vertical"
						/>
						<Inline space="space.200" alignBlock="center">
							<LoadingButton
								appearance="primary"
								isLoading={sending}
								onClick={send}
								isDisabled={!draft.trim()}
							>
								Send reply
							</LoadingButton>
							<Checkbox
								isChecked={resolve}
								onChange={() => setResolve(!resolve)}
								label={
									entry.requestClosed
										? "Request already resolved"
										: "Resolve the request after sending"
								}
								isDisabled={entry.requestClosed}
							/>
						</Inline>
						{error && (
							<SectionMessage appearance="error">{error}</SectionMessage>
						)}
					</Stack>
				)}
				{entry.state === "waiting" && (
					<SectionMessage appearance="information">
						{waitsOnThisRelease
							? "Holding the reply until this release is published."
							: 'Holding the reply: one of this customer\'s fixes ships in a later release, so "fixed" would be only half true. It becomes ready when the last fix ships.'}
					</SectionMessage>
				)}
				{entry.state === "notified" && entry.receipt && (
					<Text>
						Told on {new Date(entry.receipt.sentAt).toLocaleString()} by{" "}
						{entry.receipt.sentBy}, release {entry.receipt.versionName}.
					</Text>
				)}
			</Stack>
		</Box>
	);
}

interface UnlinkedMatch {
	requestKey: string;
	requestSummary: string;
	reporterName: string;
	fixKey: string;
	fixSummary: string;
	shared: string[];
}

/** Open requests nobody linked that look like a fix in this release: one click links them. */
function MayAlsoBeWaiting({
	versionId,
	reloadKey,
	onLinked,
}: {
	versionId: string;
	reloadKey: number;
	onLinked: () => void;
}) {
	const [matches, setMatches] = useState<UnlinkedMatch[]>();
	const [linking, setLinking] = useState<string>();
	const [error, setError] = useState<string>();

	useEffect(() => {
		setMatches(undefined);
		call<UnlinkedMatch[]>("getUnlinked", { versionId })
			.then(setMatches)
			.catch(() => setMatches([]));
	}, [versionId, reloadKey]);

	async function link(m: UnlinkedMatch) {
		setLinking(m.requestKey);
		setError(undefined);
		const res = await call<{ ok: boolean; error?: string }>("linkRequest", {
			requestKey: m.requestKey,
			fixKey: m.fixKey,
		});
		setLinking(undefined);
		if (res.ok) onLinked();
		else setError(res.error ?? "Could not link.");
	}

	if (!matches) return <Spinner label="Looking for unlinked requests" />;
	if (!matches.length) return null;
	return (
		<Stack space="space.150">
			<Heading size="small">
				{`May also be waiting: ${matches.length} open request${matches.length === 1 ? "" : "s"} nobody linked`}
			</Heading>
			<Text>
				These requests have no linked fix, but their words match a fix in this
				release. Check, then link: the customer joins this release's list.
			</Text>
			{matches.map((m) => (
				<Box key={m.requestKey} xcss={card}>
					<Stack space="space.100">
						<Inline space="space.100" alignBlock="center">
							<Link href={`/browse/${m.requestKey}`} openNewTab>
								{m.requestKey}
							</Link>
							<Strong>{m.requestSummary}</Strong>
						</Inline>
						<Text>
							Customer: <Strong>{m.reporterName || "unknown"}</Strong> · Looks
							like {m.fixKey} {m.fixSummary} (shared words:{" "}
							{m.shared.slice(0, 5).join(", ")})
						</Text>
						<Box>
							<LoadingButton
								isLoading={linking === m.requestKey}
								onClick={() => link(m)}
							>
								{`Link to ${m.fixKey}`}
							</LoadingButton>
						</Box>
					</Stack>
				</Box>
			))}
			{error && <SectionMessage appearance="error">{error}</SectionMessage>}
		</Stack>
	);
}

function ReleaseView({ setup }: { setup: Setup }) {
	const projectKey = setup.config.devProjectKey!;
	const [releases, setReleases] = useState<Release[]>();
	const [versionId, setVersionId] = useState<string>();
	const [plan, setPlan] = useState<ReleasePlan>();
	const [loading, setLoading] = useState(false);
	const [releasing, setReleasing] = useState(false);
	const [error, setError] = useState<string>();
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		call<Release[]>("listReleases", { projectKey })
			.then((list) => {
				setReleases(list);
				const firstReleased = list.find((r) => r.released) ?? list[0];
				if (firstReleased) setVersionId(firstReleased.id);
			})
			.catch((e) => setError(String(e)));
	}, [projectKey]);

	async function loadPlan(id: string) {
		setLoading(true);
		setError(undefined);
		try {
			setPlan(await call<ReleasePlan>("getPlan", { versionId: id }));
			setReloadKey((k) => k + 1);
		} catch (e) {
			setError(String(e));
		}
		setLoading(false);
	}

	useEffect(() => {
		if (versionId) void loadPlan(versionId);
	}, [versionId]);

	async function releaseNow() {
		if (!versionId) return;
		setReleasing(true);
		await call("releaseNow", { versionId, releaseDate: localToday() });
		const list = await call<Release[]>("listReleases", { projectKey });
		setReleases(list);
		setReleasing(false);
		await loadPlan(versionId);
	}

	if (error) return <SectionMessage appearance="error">{error}</SectionMessage>;
	if (!releases) return <Spinner label="Loading releases" />;
	if (!releases.length)
		return (
			<EmptyState
				header={`No releases in ${projectKey} yet`}
				description="Create a version in Jira (Releases), or load the sample data from the Settings tab."
			/>
		);

	const options = releases.map((r) => ({
		label: `${r.name} ${r.released ? `· released ${r.releaseDate ?? ""}` : "· unreleased"}`,
		value: r.id,
	}));

	return (
		<Stack space="space.300">
			<Inline space="space.200" alignBlock="end">
				<Box xcss={xcss({ width: "360px" })}>
					<Label labelFor="release">Release</Label>
					<Select
						inputId="release"
						options={options}
						value={options.find((o) => o.value === versionId)}
						onChange={(o: { value: string }) => setVersionId(o.value)}
					/>
				</Box>
				<Button onClick={() => versionId && loadPlan(versionId)}>
					Refresh
				</Button>
			</Inline>
			{loading && <Spinner label="Reading the release" />}
			{plan && !loading && (
				<Stack space="space.300">
					{!plan.release.released && (
						<SectionMessage
							appearance="warning"
							title={`${plan.release.name} is not released yet`}
							actions={[]}
						>
							<Stack space="space.100">
								<Text>
									Customers are only told once the release is published. Release
									it in Jira, or here:
								</Text>
								<Box>
									<LoadingButton isLoading={releasing} onClick={releaseNow}>
										Release {plan.release.name} now
									</LoadingButton>
								</Box>
							</Stack>
						</SectionMessage>
					)}
					<Inline space="space.200" shouldWrap>
						<Stat label="ready to tell" value={plan.counts.ready} />
						<Stat
							label={
								plan.release.released
									? "waiting on another fix"
									: "waiting for this release"
							}
							value={plan.counts.waiting}
						/>
						<Stat label="already told" value={plan.counts.notified} />
						<Stat
							label={`of ${plan.totalFixes} fixes have no customer`}
							value={plan.unlinkedFixes}
						/>
					</Inline>
					{plan.entries.length === 0 ? (
						<EmptyState
							header="No customer is waiting on this release"
							description="Link customer requests to the bugs they report (Relates), and they show up here when the fix ships."
						/>
					) : (
						plan.entries.map((e) => (
							<EntryCard
								key={e.request.key}
								entry={e}
								versionId={plan.release.id}
								onSent={() => loadPlan(plan.release.id)}
							/>
						))
					)}
					<MayAlsoBeWaiting
						versionId={plan.release.id}
						reloadKey={reloadKey}
						onLinked={() => loadPlan(plan.release.id)}
					/>
				</Stack>
			)}
		</Stack>
	);
}

function SettingsView({
	setup,
	onSaved,
}: {
	setup: Setup;
	onSaved: (c: Config) => void;
}) {
	const [dev, setDev] = useState(setup.config.devProjectKey);
	const [svc, setSvc] = useState(setup.config.serviceProjectKey);
	const [template, setTemplate] = useState(setup.config.template);
	const [noteOnRelease, setNoteOnRelease] = useState(
		setup.config.noteOnRelease,
	);
	const [saving, setSaving] = useState(false);
	const [seeding, setSeeding] = useState(false);
	const [message, setMessage] = useState<{
		kind: "success" | "error";
		text: string;
	}>();

	const devOptions = setup.devProjects.map((p) => ({
		label: `${p.name} (${p.key})`,
		value: p.key,
	}));
	const svcOptions = setup.serviceProjects.map((p) => ({
		label: `${p.name} (${p.key})`,
		value: p.key,
	}));

	async function save() {
		setSaving(true);
		const res = await call<{ ok: boolean; error?: string; config?: Config }>(
			"saveConfig",
			{
				devProjectKey: dev,
				serviceProjectKey: svc,
				template,
				noteOnRelease,
			},
		);
		setSaving(false);
		if (res.ok && res.config) {
			setMessage({ kind: "success", text: "Saved." });
			onSaved(res.config);
		} else setMessage({ kind: "error", text: res.error ?? "Could not save." });
	}

	async function seed() {
		if (!dev || !svc) return;
		setSeeding(true);
		setMessage(undefined);
		const res = await call<{
			ok: boolean;
			error?: string;
			result?: {
				release: { name: string };
				fixes: string[];
				requests: string[];
			};
		}>("loadSampleData", {
			devProjectKey: dev,
			serviceProjectKey: svc,
			releaseDate: localToday(),
		});
		setSeeding(false);
		if (res.ok && res.result) {
			setMessage({
				kind: "success",
				text: `Created release ${res.result.release.name}, ${res.result.fixes.length} fixes and ${res.result.requests.length} customer requests. Open the Releases tab.`,
			});
			onSaved({
				...setup.config,
				devProjectKey: dev,
				serviceProjectKey: svc,
				template,
				noteOnRelease,
			});
		} else
			setMessage({
				kind: "error",
				text: res.error ?? "Could not create the sample data.",
			});
	}

	return (
		<Stack space="space.300">
			<Box xcss={card}>
				<Stack space="space.200">
					<Heading size="small">Projects</Heading>
					<Box>
						<Label labelFor="dev">
							Where your developers ship fixes (releases live here)
						</Label>
						<Select
							inputId="dev"
							options={devOptions}
							value={devOptions.find((o) => o.value === dev)}
							onChange={(o: { value: string }) => setDev(o.value)}
						/>
					</Box>
					<Box>
						<Label labelFor="svc">
							Where your customers report problems (Jira Service Management)
						</Label>
						<Select
							inputId="svc"
							options={svcOptions}
							value={svcOptions.find((o) => o.value === svc)}
							onChange={(o: { value: string }) => setSvc(o.value)}
						/>
					</Box>
					{setup.serviceProjects.length === 0 && (
						<SectionMessage appearance="warning">
							No Jira Service Management project on this site yet. Create one
							(any template), then reload.
						</SectionMessage>
					)}
				</Stack>
			</Box>
			<Box xcss={card}>
				<Stack space="space.200">
					<Heading size="small">Reply template</Heading>
					<Text>
						Placeholders: {"{customer}"} first name, {"{request}"} request
						title, {"{release}"} release name, {"{date}"} release date,{" "}
						{"{fixes}"} what changed, {"{agent}"} your name.
					</Text>
					<TextArea
						value={template}
						onChange={(e) => setTemplate(e.target.value)}
						minimumRows={10}
						resize="vertical"
					/>
					<Box>
						<Button
							appearance="subtle"
							onClick={() => setTemplate(setup.defaultTemplate)}
						>
							Reset to the default
						</Button>
					</Box>
					<Inline space="space.100" alignBlock="center">
						<Toggle
							id="note"
							isChecked={noteOnRelease}
							onChange={() => setNoteOnRelease(!noteOnRelease)}
						/>
						<Label labelFor="note">
							When a release is published, leave an internal note on each
							request that is ready (customers never see it)
						</Label>
					</Inline>
				</Stack>
			</Box>
			<ButtonGroup>
				<LoadingButton
					appearance="primary"
					isLoading={saving}
					onClick={save}
					isDisabled={!dev || !svc}
				>
					Save
				</LoadingButton>
				<LoadingButton
					isLoading={seeding}
					onClick={seed}
					isDisabled={!dev || !svc}
				>
					Load sample data into these projects
				</LoadingButton>
			</ButtonGroup>
			{message && (
				<SectionMessage appearance={message.kind}>
					{message.text}
				</SectionMessage>
			)}
		</Stack>
	);
}

function App() {
	const [setup, setSetup] = useState<Setup>();
	const [error, setError] = useState<string>();
	const [tab, setTab] = useState(0);
	// Bumped on every save or sample load, so the Releases tab reloads its data.
	const [epoch, setEpoch] = useState(0);

	useEffect(() => {
		call<Setup>("getSetup")
			.then((s) => {
				setSetup(s);
				if (!s.config.devProjectKey || !s.config.serviceProjectKey) setTab(1);
			})
			.catch((e) => setError(String(e)));
	}, []);

	if (error) return <SectionMessage appearance="error">{error}</SectionMessage>;
	if (!setup) return <Spinner label="Loading" />;
	const ready =
		!!setup.config.devProjectKey && !!setup.config.serviceProjectKey;

	return (
		<Stack space="space.300">
			<Stack space="space.100">
				<Text>
					When a fix ships, tell every customer who reported it. Nobody is told
					"fixed" until all of their fixes are out.
				</Text>
			</Stack>
			<Tabs id="tabs" selected={tab} onChange={(i: number) => setTab(i)}>
				<TabList>
					<Tab>Releases</Tab>
					<Tab>Settings</Tab>
				</TabList>
				<TabPanel>
					<Box xcss={xcss({ paddingTop: "space.200", width: "100%" })}>
						{ready ? (
							<ReleaseView
								key={`${setup.config.devProjectKey}-${epoch}`}
								setup={setup}
							/>
						) : (
							<EmptyState
								header="Pick your projects first"
								description="Open Settings to choose the projects, or load the sample data."
							/>
						)}
					</Box>
				</TabPanel>
				<TabPanel>
					<Box xcss={xcss({ paddingTop: "space.200", width: "100%" })}>
						<SettingsView
							setup={setup}
							onSaved={(config) => {
								setSetup({ ...setup, config });
								setEpoch((n) => n + 1);
							}}
						/>
					</Box>
				</TabPanel>
			</Tabs>
		</Stack>
	);
}

ForgeReconciler.render(
	<React.StrictMode>
		<App />
	</React.StrictMode>,
);
