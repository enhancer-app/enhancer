import "./consent.css";

import { t } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { applyAccentVariables } from "$shared/theme/accent.ts";
import { RuntimeWorkerClient } from "$shared/worker/runtime-worker.client.ts";
import { Fragment, render } from "preact";
import { useEffect, useRef, useState } from "react";
import { followsSyncConfirmation } from "../welcome/welcome.content.ts";

applyAccentVariables();

const LOGO = "/assets/enhancer/logo-mark.svg";
const client = new RuntimeWorkerClient();

function App() {
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);
	const confirmation = followsSyncConfirmation();
	const confirmRef = useRef<HTMLButtonElement>(null);

	useEffect(() => confirmRef.current?.focus(), []);

	const confirm = async () => {
		setSaving(true);
		setFailed(false);
		try {
			await client.send("updateGlobalSettings", { settings: { crossPlatformFollowsSyncEnabled: true } });
			window.close();
		} catch {
			setFailed(true);
		} finally {
			setSaving(false);
		}
	};

	if (!confirmation) return null;
	return (
		<main className="consent" aria-labelledby="consent-title">
			<header className="consent-head">
				<img className="logo" src={LOGO} width={24} height={24} alt="" />
				<span>Enhancer</span>
			</header>
			<h1 id="consent-title">{confirmation.confirmationTitle}</h1>
			<div className="consent-body">
				{confirmation.confirmationMessage && <p>{confirmation.confirmationMessage}</p>}
				{confirmation.confirmationFacts?.length ? (
					<dl className="consent-facts">
						{confirmation.confirmationFacts.map((fact) => (
							<Fragment key={fact.term}>
								<dt>{fact.term}</dt>
								<dd>{fact.detail}</dd>
							</Fragment>
						))}
					</dl>
				) : null}
				{confirmation.confirmationNote && <p className="consent-note">{confirmation.confirmationNote}</p>}
			</div>
			{failed && (
				<p className="consent-error" role="alert">
					{t("welcome.feature.saveFailed")}
				</p>
			)}
			<div className="consent-actions">
				<button type="button" className="button button-ghost" onClick={() => window.close()}>
					{t("common.cancel")}
				</button>
				<button type="button" className="button" ref={confirmRef} disabled={saving} onClick={confirm}>
					{confirmation.confirmText ?? t("welcome.feature.turnOn")}
				</button>
			</div>
		</main>
	);
}

void loadPageLanguage().then(() => {
	document.title = followsSyncConfirmation()?.confirmationTitle ?? "Enhancer";
	render(<App />, document.getElementById("app")!);
});
