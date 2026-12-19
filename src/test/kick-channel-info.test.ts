import { expect, test } from "bun:test";
import KickUtils from "$kick/kick.utils.ts";
import ReactUtils from "$shared/utils/react.utils.ts";

function channelContent(slug: string, channelId: number) {
	return {
		__reactFiber$test: { return: { memoizedProps: { slug, channelId } } },
	} as unknown as Element;
}

test("resolves each cached Kick panel against its own channel, even when another main comes first", () => {
	const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
	const first = channelContent("first", 1);
	const second = channelContent("second", 2);
	const utils = new KickUtils(new ReactUtils(), {} as never);
	try {
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: { querySelector: () => second },
		});
		expect(utils.getChannelInfo()?.slug).toBe("second");
		expect(utils.getChannelInfo(first)?.slug).toBe("first");
		expect(utils.getChannelInfo(second)?.slug).toBe("second");
		expect(utils.getChannelInfo({} as Element)).toBeUndefined();
	} finally {
		if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
		else Reflect.deleteProperty(globalThis, "document");
	}
});
