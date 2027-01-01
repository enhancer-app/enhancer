import "./welcome.css";
import "./scenes/scenes.css";

import { rich, t, textDirection } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { applyAccentVariables } from "$shared/theme/accent.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type {
	WelcomeConfirmation,
	WelcomeFeature,
	WelcomeFeatureId,
	WelcomeFeatureState,
	WelcomePlatform,
} from "$types/welcome/welcome.types.ts";
import { Fragment, render } from "preact";
import type { ComponentType } from "react";
import { useEffect, useRef, useState } from "react";
import type { SceneProps } from "./scenes/scene.tsx";
import { TwAttachmentsScene } from "./scenes/tw-attachments.tsx";
import { TwEmoteBarScene } from "./scenes/tw-emotebar.tsx";
import { TwGroupingScene } from "./scenes/tw-grouping.tsx";
import { TwHomeScene } from "./scenes/tw-home.tsx";
import { TwLatencyScene } from "./scenes/tw-latency.tsx";
import { KickIcon, TwitchIcon } from "./scenes/channels.tsx";
import { TwitchFollowsScene } from "./scenes/twitch-follows.tsx";
import { features, followsSyncConfirmation, links } from "./welcome.content.ts";
import { markTourSeen, readFeatureState, writeFeature, writeGlobalSettings } from "./welcome.settings.ts";

applyAccentVariables();

type SceneComponent = ComponentType<SceneProps>;

const LOGO = "/assets/enhancer/logo-mark.svg";
const ADVANCE_AFTER_ENABLE_MS = 900;
const TOTAL = features.length + 2;

const scenes: Record<WelcomeFeatureId, SceneComponent> = {
	follows: TwitchFollowsScene,
	home: TwHomeScene,
	attachments: TwAttachmentsScene,
	latency: TwLatencyScene,
	emotebar: TwEmoteBarScene,
	grouping: TwGroupingScene,
};

const slideTitle = (index: number) => {
	if (index === 0) return rich("welcome.intro.title", { em: (text) => text }).join("");
	if (index === TOTAL - 1) return t("welcome.done.stepName");
	const feature = features[index - 1];
	return feature ? t(feature.titleKey) : "";
};

function SceneSlot({ scene: Scene }: { scene: SceneComponent }) {
	const ref = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	return (
		<div ref={ref} className="scene-slot">
			<Scene playing={visible} fit />
		</div>
	);
}

const accent = (text: string) => <em>{text}</em>;

function PlatformTags({ platforms }: { platforms: WelcomePlatform[] }) {
	return (
		<ul className="platforms" aria-label={t("welcome.feature.availableOn")}>
			{platforms.map((platform) => (
				<li key={platform}>
					{platform === "Twitch" ? <TwitchIcon /> : <KickIcon />}
					{platform}
				</li>
			))}
		</ul>
	);
}

function Arrow({ direction }: { direction: "left" | "right" }) {
	return (
		<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
			<path d={direction === "left" ? "M19 12H5M11 6l-6 6 6 6" : "M5 12h14M13 6l6 6-6 6"} />
		</svg>
	);
}

function Check() {
	return (
		<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
			<path d="M5 12.5l4.5 4.5L19 7.5" />
		</svg>
	);
}

function CloseIcon() {
	return (
		<svg className="ob-close-icon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
			<path d="M6 6l12 12M18 6L6 18" />
		</svg>
	);
}

function ExitActions() {
	return (
		<div className="ob-exit-actions">
			<a className="ob-exit-button" href={links.twitch} onClick={() => void markTourSeen()}>
				<TwitchIcon size={16} />
				{t("welcome.exit.openTwitch")}
			</a>
			<a className="ob-exit-button" href={links.kick} onClick={() => void markTourSeen()}>
				<KickIcon size={16} />
				{t("welcome.exit.openKick")}
			</a>
			<button type="button" className="ob-exit-button" onClick={closePage}>
				<CloseIcon />
				{t("welcome.exit.closePage")}
			</button>
		</div>
	);
}

async function closePage() {
	await markTourSeen();
	const tab = await chrome.tabs.getCurrent().catch(() => undefined);
	if (tab?.id !== undefined) await chrome.tabs.remove(tab.id);
	else window.close();
}

function IntroSlide({ onStart }: { onStart: () => void }) {
	return (
		<>
			<div className="ob-copy">
				<div className="ob-platforms" aria-hidden="true">
					<TwitchIcon size={26} />
					<img src={LOGO} width={48} height={48} alt="" />
					<KickIcon size={24} />
				</div>
				<h1>{rich("welcome.intro.title", { em: accent })}</h1>
				<p className="section-lede">{t("welcome.intro.lede")}</p>
			</div>
			<div className="ob-cta">
				<button type="button" className="button" onClick={onStart}>
					<span>
						{t("welcome.intro.start")} <span className="ob-start-arrow">→</span>
					</span>
				</button>
			</div>
			<div className="ob-exit">
				<p>{t("welcome.intro.notInterested")}</p>
				<ExitActions />
			</div>
		</>
	);
}

type FeatureSlideProps = {
	feature: WelcomeFeature;
	state: WelcomeFeatureState;
	onToggle: (feature: WelcomeFeature, value: boolean) => Promise<boolean>;
};

function FeatureSlide({ feature, state, onToggle }: FeatureSlideProps) {
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);
	const enabled = state[feature.id] === true;

	const toggle = async (value: boolean) => {
		setSaving(true);
		setFailed(false);
		const saved = await onToggle(feature, value);
		setSaving(false);
		setFailed(!saved);
	};

	return (
		<>
			<div className="ob-copy">
				<PlatformTags platforms={feature.platforms} />
				<h2>{t(feature.titleKey)}</h2>
				<p className="section-lede">{t(feature.descriptionKey)}</p>
				{feature.noteKey && <p className={`ob-note${feature.warning ? " ob-note-warn" : ""}`}>{t(feature.noteKey)}</p>}
				<div className="ob-cta">
					{enabled ? (
						<>
							<span className="ob-enabled">
								<Check />
								{t("welcome.feature.statusOn")}
							</span>
							<button type="button" className="ob-link" disabled={saving} onClick={() => toggle(false)}>
								{t("welcome.feature.turnOff")}
							</button>
						</>
					) : (
						<button type="button" className="button" disabled={saving} onClick={() => toggle(true)}>
							{t("welcome.feature.turnOn")}
						</button>
					)}
				</div>
				{failed && (
					<p className="ob-error" role="alert">
						{t("welcome.feature.saveFailed")}
					</p>
				)}
			</div>
			<div className={`ob-stage ob-stage-${feature.id}`}>
				<SceneSlot scene={scenes[feature.id]} />
			</div>
		</>
	);
}

type ConfirmDialogProps = {
	confirmation: WelcomeConfirmation;
	saving: boolean;
	failed: boolean;
	onCancel: () => void;
	onConfirm: () => void;
};

function ConfirmDialog({ confirmation, saving, failed, onCancel, onConfirm }: ConfirmDialogProps) {
	const confirmRef = useRef<HTMLButtonElement>(null);

	useEffect(() => confirmRef.current?.focus(), []);

	return (
		<div className="ob-modal-backdrop">
			<button
				type="button"
				className="ob-modal-scrim"
				tabIndex={-1}
				aria-label={t("common.cancel")}
				onClick={onCancel}
			/>
			<div className="ob-modal" role="alertdialog" aria-modal="true" aria-labelledby="ob-modal-title">
				<h3 id="ob-modal-title">{confirmation.confirmationTitle}</h3>
				<div className="ob-modal-body">
					{confirmation.confirmationMessage && <p>{confirmation.confirmationMessage}</p>}
					{confirmation.confirmationFacts?.length ? (
						<dl className="ob-modal-facts">
							{confirmation.confirmationFacts.map((fact) => (
								<Fragment key={fact.term}>
									<dt>{fact.term}</dt>
									<dd>{fact.detail}</dd>
								</Fragment>
							))}
						</dl>
					) : null}
					{confirmation.confirmationNote && <p className="ob-modal-note">{confirmation.confirmationNote}</p>}
				</div>
				{failed && (
					<p className="ob-error" role="alert">
						{t("welcome.feature.saveFailed")}
					</p>
				)}
				<div className="ob-modal-actions">
					<button type="button" className="button button-ghost" onClick={onCancel}>
						{t("common.cancel")}
					</button>
					<button type="button" className="button" ref={confirmRef} disabled={saving} onClick={onConfirm}>
						{confirmation.confirmText ?? t("welcome.feature.turnOn")}
					</button>
				</div>
			</div>
		</div>
	);
}

function DoneSlide({ state, onGoTo }: { state: WelcomeFeatureState; onGoTo: (index: number) => void }) {
	return (
		<>
			<div className="ob-copy">
				<h1>{rich("welcome.done.title", { em: accent })}</h1>
				<p className="section-lede">{t("welcome.done.lede")}</p>
			</div>
			<ul className="ob-summary">
				{features.map((feature, index) => {
					const on = state[feature.id] === true;
					return (
						<li key={feature.id} className={on ? "is-on" : undefined}>
							<span className="ob-summary-dot" aria-hidden="true" />
							<span>{t(feature.titleKey)}</span>
							<span className="ob-summary-state">
								{on ? t("welcome.done.featureOn") : t("welcome.done.featureOff")}
							</span>
							<button type="button" className="ob-link" onClick={() => onGoTo(index + 1)}>
								{t("welcome.done.changeFeature")}
							</button>
						</li>
					);
				})}
			</ul>
			<ExitActions />
		</>
	);
}

function App() {
	const [current, setCurrent] = useState(0);
	const [back, setBack] = useState(false);
	const [state, setState] = useState<WelcomeFeatureState>({});
	const [followsSync, setFollowsSync] = useState(false);
	const [pending, setPending] = useState<Partial<GlobalSettings> | null>(null);
	const [pendingSaving, setPendingSaving] = useState(false);
	const [pendingFailed, setPendingFailed] = useState(false);
	const advanceTimer = useRef<number>(undefined);

	const refresh = async () => {
		const snapshot = await readFeatureState(features);
		setState(snapshot.state);
		setFollowsSync(snapshot.followsSync);
	};

	useEffect(() => {
		readFeatureState(features)
			.then((snapshot) => {
				setState(snapshot.state);
				setFollowsSync(snapshot.followsSync);
			})
			.catch(() => {});
	}, []);

	useEffect(() => {
		if (current === TOTAL - 1) void markTourSeen();
	}, [current]);

	const goTo = (index: number) => {
		window.clearTimeout(advanceTimer.current);
		const next = Math.max(0, Math.min(TOTAL - 1, index));
		setBack(next < current);
		setCurrent(next);
	};
	const goBy = (delta: number) => goTo(current + delta);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (pending) {
				if (event.key === "Escape") setPending(null);
				return;
			}
			if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) return;
			const forward = textDirection() === "rtl" ? -1 : 1;
			if (event.key === "ArrowRight") goBy(forward);
			if (event.key === "ArrowLeft") goBy(-forward);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	});

	const advanceIf = (value: boolean) => {
		if (value) advanceTimer.current = window.setTimeout(() => goBy(1), ADVANCE_AFTER_ENABLE_MS);
	};

	const applyGlobal = async (changes: Partial<GlobalSettings>, value: boolean) => {
		try {
			await writeGlobalSettings(changes);
			await refresh();
		} catch {
			return false;
		}
		advanceIf(value);
		return true;
	};

	const followsSyncChanges = (feature: WelcomeFeature, value: boolean): Partial<GlobalSettings> => {
		const key = feature.setting.key as keyof GlobalSettings;
		const others = features.filter((item) => item.needsFollowsSync && item !== feature);
		if (value && !followsSync) {
			const othersOff = Object.fromEntries(others.map((item) => [item.setting.key, false]));
			return { ...othersOff, crossPlatformFollowsSyncEnabled: true, [key]: true };
		}
		const keepsSync = others.some((item) => state[item.id]);
		if (!value && !keepsSync) {
			return { [key]: value, crossPlatformFollowsSyncEnabled: false };
		}
		return { [key]: value };
	};

	const toggle = async (feature: WelcomeFeature, value: boolean) => {
		if (!feature.needsFollowsSync) {
			try {
				await writeFeature(feature, value);
			} catch {
				return false;
			}
			setState((previous) => ({ ...previous, [feature.id]: value }));
			advanceIf(value);
			return true;
		}
		const changes = followsSyncChanges(feature, value);
		if (!changes.crossPlatformFollowsSyncEnabled) return applyGlobal(changes, value);
		setPendingFailed(false);
		setPending(changes);
		return true;
	};

	const confirmPending = async () => {
		if (!pending) return;
		setPendingSaving(true);
		const saved = await applyGlobal(pending, true);
		setPendingSaving(false);
		if (saved) setPending(null);
		else setPendingFailed(true);
	};

	const feature = features[current - 1];
	const isDone = current === TOTAL - 1;
	const confirmation = pending ? followsSyncConfirmation() : undefined;
	const centered = current === 0 || isDone;

	return (
		<div className="ob">
			<div className="ob-glow" aria-hidden="true" />
			<header className="ob-head">
				<span className="brand">
					<img className="logo" src={LOGO} width={28} height={28} alt="" />
					<span>Enhancer</span>
				</span>
				<span className="ob-step" dir="ltr" aria-live="polite">
					{`${current + 1} / ${TOTAL}`}
				</span>
				{!isDone && (
					<button type="button" className="ob-skip" onClick={() => goTo(TOTAL - 1)}>
						{t("welcome.skip")}
					</button>
				)}
			</header>

			<main key={current} className="ob-main">
				<section
					className={`ob-slide${centered ? " ob-slide-center" : ""}${back ? " is-back" : ""}`}
					aria-label={slideTitle(current)}
				>
					{current === 0 && <IntroSlide onStart={() => goBy(1)} />}
					{feature && <FeatureSlide feature={feature} state={state} onToggle={toggle} />}
					{isDone && <DoneSlide state={state} onGoTo={goTo} />}
				</section>
			</main>

			<nav className="ob-foot" aria-label={t("welcome.navigation.label")}>
				<button
					type="button"
					className="ob-arrow"
					aria-label={t("common.previous")}
					disabled={current === 0}
					onClick={() => goBy(-1)}
				>
					<Arrow direction="left" />
				</button>
				<ol className="ob-dots">
					{Array.from({ length: TOTAL }, (_, index) => {
						const dotFeature = features[index - 1];
						const classes = [index === current && "is-active", dotFeature && state[dotFeature.id] && "is-on"]
							.filter(Boolean)
							.join(" ");
						return (
							<li key={index}>
								<button
									type="button"
									className={classes || undefined}
									aria-label={t("welcome.navigation.goToStep", { title: slideTitle(index) })}
									aria-current={index === current ? "step" : undefined}
									onClick={() => goTo(index)}
								/>
							</li>
						);
					})}
				</ol>
				<button
					type="button"
					className="ob-arrow ob-arrow-next"
					aria-label={t("common.next")}
					disabled={isDone}
					onClick={() => goBy(1)}
				>
					<Arrow direction="right" />
				</button>
			</nav>

			{confirmation && (
				<ConfirmDialog
					confirmation={confirmation}
					saving={pendingSaving}
					failed={pendingFailed}
					onCancel={() => setPending(null)}
					onConfirm={confirmPending}
				/>
			)}
		</div>
	);
}

void loadPageLanguage().then(() => {
	document.title = t("welcome.pageTitle");
	render(<App />, document.getElementById("app")!);
});
