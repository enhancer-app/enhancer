import { afterEach, beforeEach, expect, test } from "bun:test";
import {
	handlePaintChanged,
	handlePaintDetected,
	PAINT_DETECTION_ANIMATION,
	PAINT_GLOW_FILTER_ID,
} from "$shared/components/paint-glow-filter/paint-glow-filter.component.tsx";

const GLOBALS = ["HTMLElement", "getComputedStyle"] as const;
const originals = new Map(GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));

class FakeElement {
	readonly dataset: Record<string, string> = {};
	readonly properties = new Map<string, string>();
	readonly style = { setProperty: (name: string, value: string) => this.properties.set(name, value) };

	constructor(public paintFilter: string) {}

	get filter(): string {
		if (!("enhancerPaintGlow" in this.dataset)) return this.paintFilter;
		return `${this.properties.get("--enhancer-paint-filter")} url("#${PAINT_GLOW_FILTER_ID}")`;
	}
}

function detect(target: FakeElement, animationName = PAINT_DETECTION_ANIMATION) {
	handlePaintDetected({ animationName, target } as unknown as AnimationEvent);
}

function change(target: FakeElement, propertyName = "background-image") {
	handlePaintChanged({ propertyName, target } as unknown as TransitionEvent);
}

beforeEach(() => {
	Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: FakeElement });
	Object.defineProperty(globalThis, "getComputedStyle", {
		configurable: true,
		value: ({ filter }: FakeElement) => ({ filter }),
	});
});

afterEach(() => {
	for (const [name, original] of originals) {
		if (original) Object.defineProperty(globalThis, name, original);
		else Reflect.deleteProperty(globalThis, name);
	}
});

test("adds the glow after the paint's own filter", () => {
	const element = new FakeElement("drop-shadow(red 0px 0px 1px)");

	detect(element);

	expect(element.filter).toBe('drop-shadow(red 0px 0px 1px) url("#enhancer-paint-glow")');
});

test("does not stack the glow when the paint is replaced", () => {
	const element = new FakeElement("drop-shadow(red 0px 0px 1px)");
	detect(element);

	element.paintFilter = "drop-shadow(blue 0px 0px 2px)";
	change(element);

	expect(element.filter).toBe('drop-shadow(blue 0px 0px 2px) url("#enhancer-paint-glow")');
});

test("keeps the filter list valid for a paint without a shadow", () => {
	const element = new FakeElement("none");

	detect(element);

	expect(element.filter.trim()).toBe('url("#enhancer-paint-glow")');
});

test("ignores other animations on the page", () => {
	const element = new FakeElement("none");

	detect(element, "fade-in");

	expect(element.dataset).toEqual({});
});

test("ignores background transitions on elements without the paint glow", () => {
	const element = new FakeElement("none");

	change(element);

	expect(element.dataset).toEqual({});
});

test("ignores transitions of other properties on a glowing element", () => {
	const element = new FakeElement("drop-shadow(red 0px 0px 1px)");
	detect(element);

	element.paintFilter = "drop-shadow(blue 0px 0px 2px)";
	change(element, "color");

	expect(element.filter).toBe('drop-shadow(red 0px 0px 1px) url("#enhancer-paint-glow")');
});
