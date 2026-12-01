/** A Jira fix version as Release Receipts needs it. */
export interface Release {
	id: string;
	name: string;
	projectId: string;
	released: boolean;
	releaseDate?: string; // YYYY-MM-DD
	description?: string;
}

/** A work item (usually a bug) that ships in a release. */
export interface FixItem {
	key: string;
	summary: string;
	issueType: string;
	/** Fix versions on the item, with their released flag. */
	fixVersions: Pick<Release, "id" | "name" | "released" | "releaseDate">[];
	/** Keys of linked customer requests (JSM). */
	requestKeys: string[];
}

/** A customer request in a Jira Service Management project. */
export interface CustomerRequest {
	key: string;
	summary: string;
	statusName: string;
	/** Jira status category key: 'new' | 'indeterminate' | 'done'. */
	statusCategory: string;
	reporterName: string;
	reporterAccountId?: string;
	projectKey: string;
	/** Keys of every linked non-request work item (the fixes this customer waits on). */
	fixKeys: string[];
}

/** Proof that a customer was told about a shipped fix. */
export interface Receipt {
	requestKey: string;
	versionId: string;
	versionName: string;
	sentAt: string; // ISO timestamp
	sentBy: string; // display name of the agent who approved it
	commentId?: string;
	fixKeys: string[];
}

export type EntryState =
	/** Every fix this customer waits on has shipped; a reply is drafted. */
	| "ready"
	/** Some fixes shipped, others have not; hold the reply. */
	| "waiting"
	/** A receipt was already sent. */
	| "notified";

export interface PlanEntry {
	request: CustomerRequest;
	state: EntryState;
	/** Fixes for this request that ship in the planned release. */
	shippedHere: FixItem[];
	/** Fixes for this request that shipped in an earlier release. */
	shippedBefore: FixItem[];
	/** Fixes still unreleased (blocks the reply). */
	pending: FixItem[];
	/** True when the request is already resolved; the reply is still useful but optional. */
	requestClosed: boolean;
	receipt?: Receipt;
	draft?: string;
}

export interface ReleasePlan {
	release: Release;
	entries: PlanEntry[];
	counts: Record<EntryState, number>;
	/** Fix items in the release with no linked customer request. */
	unlinkedFixes: number;
	totalFixes: number;
}
