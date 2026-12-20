export type PerformancePatchesOptions = {
	host: string;
	buildKey: string;
	enabled: () => boolean;
	patches: readonly PerformancePatch[];
	onError: (message: string, error: unknown) => void;
};

export type PerformancePatch = {
	attribute: string;
	css: string;
	reapplyOnNavigation?: boolean;
	findTarget: () => Element | null;
	prepare: (target: Element) => PatchBinding | null;
};

export type PatchBinding = {
	measure: Element[];
	scrollContainer?: Element;
	read: () => string | null;
	observe: (observer: MutationObserver, suspend: () => void, signal: AbortSignal) => void;
	applied: () => boolean;
};

export type ActivePatch = {
	target: Element;
	binding: PatchBinding;
	style: HTMLStyleElement;
	observer: MutationObserver;
	controller: AbortController;
};
