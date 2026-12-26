export type CpuProfile = {
	nodes: { id: number; callFrame: { functionName: string; url: string }; children?: number[] }[];
	samples: number[];
	timeDeltas: number[];
};

/** Milliseconds spent in scripts from `origin`, including the browser functions they call directly. */
export function scriptTime({ nodes, samples, timeDeltas }: CpuProfile, origin: string): number {
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const owned = new Set<number>();
	const visit = (id: number, isParentOwned: boolean) => {
		const { callFrame, children = [] } = byId.get(id)!;
		const isBrowserFunction = callFrame.url === "" && !callFrame.functionName.startsWith("(");
		const isOwned = callFrame.url.startsWith(origin) || (isBrowserFunction && isParentOwned);
		if (isOwned) owned.add(id);
		for (const child of children) visit(child, isOwned);
	};
	if (nodes.length) visit(nodes[0].id, false);
	return samples.reduce((sum, id, index) => (owned.has(id) ? sum + timeDeltas[index] / 1000 : sum), 0);
}
