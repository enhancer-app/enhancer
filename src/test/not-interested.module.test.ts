import { afterEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: NotInterestedModule } = await import("$twitch/modules/not-interested/not-interested.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const GLOBALS = ["document", "Element", "CSS"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

afterEach(() => {
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class FakeElement {
	readonly href = "https://www.twitch.tv/posty";
	readonly attributes: Record<string, string> = {};
	readonly listeners = new Set<(event: unknown) => void>();
	isConnected = true;
	textContent = "";

	constructor(private readonly section?: FakeElement) {}

	closest(selector: string) {
		return selector === ".side-nav-section" ? this.section : this;
	}

	setAttribute(name: string, value: string) {
		this.attributes[name] = value;
	}

	addEventListener(_type: string, listener: (event: unknown) => void) {
		this.listeners.add(listener);
	}

	removeEventListener(_type: string, listener: (event: unknown) => void) {
		this.listeners.delete(listener);
	}

	append() {}

	remove() {
		this.isConnected = false;
	}
}

type MenuNode = { props: { title?: string; onNotInterested?: () => void } } | null;

function setup({ cookie = "login=viewer", recommended = true } = {}) {
	const settings = { sidebarNotInterestedEnabled: true };
	const styles: FakeElement[] = [];
	const rendered: MenuNode[] = [];
	const inputs: Record<string, string>[] = [];
	const globals = {
		document: {
			cookie,
			body: new FakeElement(),
			head: { append: (style: FakeElement) => void styles.push(style) },
			createElement: () => new FakeElement(),
		},
		Element: FakeElement,
		CSS: { escape: (value: string) => value },
	};
	for (const name of GLOBALS) Object.defineProperty(globalThis, name, { configurable: true, value: globals[name] });
	spyOn(preact, "render").mockImplementation((node) => void rendered.push(node as MenuNode));

	const stream = { modelTrackingID: "tracking", user: { id: "1", login: "posty", displayName: "Posty" } };
	const client = {
		mutate: async ({ variables }: { variables: { input: Record<string, string> } }) => {
			inputs.push(variables.input);
			return { data: { addRecommendationFeedback: { recommendationFeedback: { id: "feedback" } } } };
		},
	};
	const module = new NotInterestedModule(
		{} as never,
		{} as never,
		{ get: () => settings } as never,
		{} as never,
		{} as never,
		{} as never,
		{} as never,
		{ getSidebarRecommendation: () => (recommended ? stream : undefined), getApolloClient: () => client } as never,
		{} as never,
	);

	const sidebar = new FakeElement();
	const section = new FakeElement();
	const [attach, refreshSettings] = module.config.appliers.map(({ callback }) => callback as (value?: unknown) => void);
	attach([sidebar]);
	const rightClick = (shiftKey = false) => {
		let prevented = false;
		const event = { shiftKey, clientX: 0, clientY: 0, target: new FakeElement(section) };
		for (const listener of sidebar.listeners) listener({ ...event, preventDefault: () => (prevented = true) });
		return prevented;
	};
	const turn = (on: boolean) => {
		settings.sidebarNotInterestedEnabled = on;
		refreshSettings();
	};
	return { module, sidebar, section, styles, rendered, inputs, rightClick, turn };
}

test("opens the menu only for a recommended channel of a signed-in viewer", () => {
	const { rightClick, rendered } = setup();
	expect(rightClick()).toBe(true);
	expect(rendered.at(-1)?.props.title).toBe("Posty");
	expect(rightClick(true)).toBe(false);
	expect(setup({ recommended: false }).rightClick()).toBe(false);
	expect(setup({ cookie: "language=en; login=" }).rightClick()).toBe(false);
});

test("hides the channel only in its own section and sends its ID to Twitch", () => {
	const { rightClick, rendered, section, styles, inputs, turn } = setup();
	rightClick();
	rendered.at(-1)?.props.onNotInterested?.();
	expect(section.attributes).toHaveProperty("data-enhancer-recommendations");
	expect(styles[0].textContent).toContain('[data-enhancer-recommendations] a[href="/posty" i]');
	expect(inputs).toMatchObject([{ category: "NOT_INTERESTED", itemID: "1", itemType: "CHANNEL" }]);
	turn(false);
});

test("turning the setting off gives the browser menu back and shows hidden channels", () => {
	const { module, sidebar, rightClick, rendered, styles, turn } = setup();
	rightClick();
	rendered.at(-1)?.props.onNotInterested?.();
	expect(module.config.enabled?.()).toBe(false);

	turn(false);
	expect(sidebar.listeners.size).toBe(0);
	expect(styles[0].isConnected).toBe(false);
	expect(module.config.enabled?.()).toBe(false);

	turn(true);
	expect(module.config.enabled?.()).toBe(true);
});
