export async function loadInChunks<Item, Result>(
	items: Item[],
	size: number,
	load: (chunk: Item[]) => Promise<Result[]>,
): Promise<Result[]> {
	const results: Result[] = [];
	for (let index = 0; index < items.length; index += size) {
		results.push(...(await load(items.slice(index, index + size))));
	}
	return results;
}
