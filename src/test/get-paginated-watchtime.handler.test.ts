import { expect, test } from "bun:test";
import { GetPaginatedWatchtimeHandler } from "$shared/worker/watchtime/get-paginated-watchtime.handler.ts";

test("total counts every record on the platform, not only the returned page", async () => {
	const records = { twitch: 12, kick: 3 };
	const handler = new GetPaginatedWatchtimeHandler(
		{ debug() {}, info() {}, warn() {}, error() {} } as never,
		{
			getAllWatchtimePaginated: async () => [{ id: "twitch:a" }, { id: "twitch:b" }],
			countWatchtime: async (platform: keyof typeof records) => records[platform],
		} as never,
	);

	const response = await handler.handle({ platform: "twitch", page: 3, pageSize: 5 });

	expect(response.data).toHaveLength(2);
	expect(response.total).toBe(12);
});
