import { afterEach, expect, jest, test } from "bun:test";
import {
	fetchKickFollows,
	fetchTwitchStatuses,
} from "$shared/worker/cross-platform-follows/cross-platform-follows.fetchers.ts";
import { isAllowedCredentialRequest } from "$shared/worker/credentials/credential.scopes.ts";
import { FollowsRequests } from "$shared/worker/cross-platform-follows/follows-requests.ts";

const logger = { warn: () => {}, debug: () => {} } as never;
const active = () => false;

const originalFetch = globalThis.fetch;
const originalChrome = globalThis.chrome;
afterEach(() => {
	jest.useRealTimers();
	globalThis.chrome = originalChrome;
	globalThis.fetch = originalFetch;
});

function channels(count: number) {
	return Array.from({ length: count }, (_, i) => ({ login: `name${i}`, displayName: `Name${i}`, avatarUrl: null }));
}

test("Kick requests 20 follows, uses the server cursor and never grants arbitrary parameters", async () => {
	const urls: string[] = [];
	const base = "https://kick.com/api/v2/channels/followed";
	const vault = {
		fetch: async (_scope: string, url: string) => {
			urls.push(url);
			const start = urls.length === 1;
			return {
				ok: true,
				response: Response.json({ channels: [{ channel_slug: start ? "a" : "b" }], nextCursor: start ? 13 : null }),
			};
		},
	};
	const result = await fetchKickFollows(vault as never, new FollowsRequests("kick", logger), active);
	expect(result.ok && result.channels.map((c) => c.login)).toEqual(["a", "b"]);
	expect(urls).toEqual([`${base}?cursor=0&limit=20`, `${base}?cursor=13&limit=20`]);
	for (const url of urls) expect(isAllowedCredentialRequest("kick:follows", url)).toBe(true);
	for (const suffix of ["&limit=21", "&limit=20&extra=1", "&limit=20#foo"]) {
		expect(isAllowedCredentialRequest("kick:follows", `${base}?cursor=0${suffix}`)).toBe(false);
	}
});

test("a looping Kick cursor stops before requesting the same page twice and does not return a partial list", async () => {
	let attempts = 0;
	const vault = {
		fetch: async () => {
			attempts++;
			return {
				ok: true,
				response: Response.json({
					channels: [{ channel_slug: "a" }],
					nextCursor: attempts === 1 ? 10 : attempts === 2 ? 0 : null,
				}),
			};
		},
	};
	const result = await fetchKickFollows(vault as never, new FollowsRequests("kick", logger), active);
	expect(result.ok).toBe(false);
	expect(attempts).toBe(2);
});

test("Twitch checks all 1001 logins in three HTTP requests, including the final single operation", async () => {
	const groups: number[][] = [];
	globalThis.fetch = (async (_url, init) => {
		const body = JSON.parse(String(init?.body));
		const batch = Array.isArray(body) ? body : [body];
		groups.push(batch.map((op) => op.variables.logins.length));
		const replies = batch.map((op) => ({
			data: { users: op.variables.logins.map((login: string) => ({ login, stream: null })) },
		}));
		return Response.json(Array.isArray(body) ? replies : replies[0]);
	}) as typeof fetch;
	const input = channels(1001);
	const result = await fetchTwitchStatuses(input, new FollowsRequests("twitch", logger), active);
	expect(result.ok && result.statuses.map((s) => s.login)).toEqual(input.map((c) => c.login));
	expect(groups).toEqual([[100, 100, 100, 100, 100], [100, 100, 100, 100, 100], [1]]);
});

test("a missing operation in a Twitch batch leaves the successful statuses available as a partial update", async () => {
	globalThis.fetch = (async () =>
		Response.json([{ data: { users: [{ login: "name1", stream: null }] } }])) as unknown as typeof fetch;
	const result = await fetchTwitchStatuses(channels(101), new FollowsRequests("twitch", logger), active);
	expect(result).toMatchObject({ ok: true, partial: true, statuses: [{ login: "name1" }] });
});

test("a Twitch 429 stops the remaining batches", async () => {
	let calls = 0;
	globalThis.fetch = (async () => {
		calls++;
		return Response.json({}, { status: 429, headers: { "Retry-After": "120" } });
	}) as unknown as typeof fetch;
	const result = await fetchTwitchStatuses(channels(1000), new FollowsRequests("twitch", logger), active);
	expect(result.ok).toBe(false);
	expect(calls).toBe(1);
});

test("disabling sharing during a Twitch request cancels further batches and discards the result", async () => {
	let count = 0;
	globalThis.fetch = (async () => {
		count++;
		return Response.json([{ data: { users: [{ login: "name1", stream: null }] } }]);
	}) as unknown as typeof fetch;
	const result = await fetchTwitchStatuses(channels(501), new FollowsRequests("twitch", logger), () => count > 0);
	expect(result.ok).toBe(false);
	expect(count).toBe(1);
});

test("Kick diagnostics show the operation, HTTP error and wait without recording session or response data", async () => {
	const messages: string[] = [];
	const requests = new FollowsRequests("kick", { warn: (message: string) => messages.push(message) } as never);
	const vault = {
		fetch: async () => ({
			ok: true,
			response: Response.json(
				{ error: "private-response" },
				{ status: 429, headers: { "retry-after": "90", "set-cookie": "private-cookie" } },
			),
		}),
	};
	await fetchKickFollows(vault as never, requests, active);
	expect(messages.join(" ")).toContain("kick list: HTTP 429, retry in 90s");
	expect(messages.join(" ")).not.toMatch(/private|cursor|kick\.com/);
});

test.each(["180", "Mon, 01 Jan 2024 00:03:00 GMT"])(
	"honors Retry-After %s across worker restarts and keeps the other platform active",
	async (header) => {
		jest.useFakeTimers();
		jest.setSystemTime(new Date("2024-01-01T00:00:00Z"));
		const store: Record<string, number> = {};
		globalThis.chrome = {
			storage: {
				session: { get: async () => store, set: async (data: Record<string, number>) => Object.assign(store, data) },
			},
		} as never;
		const requests = new FollowsRequests("kick", logger);
		await requests.record("list", 429, new Headers({ "retry-after": header }));
		jest.advanceTimersByTime(179_999);
		const resumed = new FollowsRequests("kick", logger);
		expect(await resumed.paused()).toBe(true);
		expect(await new FollowsRequests("twitch", logger).paused()).toBe(false);
		jest.advanceTimersByTime(1);
		expect(await resumed.paused()).toBe(false);
	},
);

test("repeated challenges back off even without a Retry-After header", async () => {
	jest.useFakeTimers();
	const requests = new FollowsRequests("kick", logger);
	const headers = new Headers({ "cf-mitigated": "challenge" });
	await requests.record("statuses", 403, headers);
	expect(await requests.paused()).toBe(true);
	jest.advanceTimersByTime(60_000);
	expect(await requests.paused()).toBe(false);
	await requests.record("statuses", 403, headers);
	jest.advanceTimersByTime(60_000);
	expect(await requests.paused()).toBe(true);
});
