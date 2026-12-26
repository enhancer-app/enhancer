import { render } from "preact";

const CONTAINER_ID = "enhancer-paint-glow-container";
export const PAINT_GLOW_FILTER_ID = "enhancer-paint-glow";
export const PAINT_DETECTION_ANIMATION = "enhancer-paint-detected";

function PaintGlowFilterComponent() {
	return (
		<svg width="0" height="0" aria-hidden="true" style={{ position: "absolute", pointerEvents: "none" }}>
			<filter
				id={PAINT_GLOW_FILTER_ID}
				x="-50%"
				y="-100%"
				width="200%"
				height="300%"
				color-interpolation-filters="sRGB"
			>
				<feGaussianBlur in="SourceGraphic" stdDeviation="5" />
				<feComponentTransfer result="glow">
					<feFuncA type="linear" slope="1.5" />
				</feComponentTransfer>
				<feMerge>
					<feMergeNode in="glow" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
		</svg>
	);
}

function refreshPaintGlow(element: HTMLElement): void {
	delete element.dataset.enhancerPaintGlow;
	const paintFilter = getComputedStyle(element).filter;
	element.style.setProperty("--enhancer-paint-filter", paintFilter === "none" ? " " : paintFilter);
	element.dataset.enhancerPaintGlow = "";
}

export function handlePaintDetected({ animationName, target }: AnimationEvent): void {
	if (animationName !== PAINT_DETECTION_ANIMATION || !(target instanceof HTMLElement)) return;
	refreshPaintGlow(target);
}

export function handlePaintChanged({ propertyName, target }: TransitionEvent): void {
	if (propertyName !== "background-image" || !(target instanceof HTMLElement)) return;
	if (target.dataset.enhancerPaintGlow === undefined) return;
	refreshPaintGlow(target);
}

export function mountPaintGlowFilter(): void {
	if (document.getElementById(CONTAINER_ID)) return;
	const container = document.createElement("div");
	container.id = CONTAINER_ID;
	document.body.append(container);
	document.addEventListener("animationstart", handlePaintDetected);
	document.addEventListener("transitionrun", handlePaintChanged);
	render(<PaintGlowFilterComponent />, container);
}
