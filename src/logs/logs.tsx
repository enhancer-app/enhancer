import "../consent/consent.css";

import { RuntimeWorkerClient } from "$shared/worker/runtime-worker.client.ts";
import { render } from "preact";
import { useState } from "react";

const LOGO = "/assets/enhancer/logo-128.png";
const client = new RuntimeWorkerClient();

function App() {
	const [loading, setLoading] = useState(false);
	const [status, setStatus] = useState<{ message: string; error: boolean } | null>(null);

	const download = async () => {
		setLoading(true);
		setStatus(null);
		try {
			const logs = (await client.send("getLogs")) ?? [];
			const exportData = {
				meta: {
					version: __version__,
					environment: __environment__,
					channel: __channel__,
					exportedAt: new Date().toISOString(),
					sources: { background: true },
				},
				logs,
			};
			const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `enhancer-logs-background-${new Date().toISOString().split("T")[0]}.json`;
			link.click();
			URL.revokeObjectURL(url);
			setStatus({ message: `Exported ${logs.length} log entries`, error: false });
		} catch {
			setStatus({ message: "Failed to export logs", error: true });
		} finally {
			setLoading(false);
		}
	};

	return (
		<main className="consent consent-narrow" aria-labelledby="logs-title">
			<header className="consent-head">
				<img className="logo" src={LOGO} width={24} height={24} alt="" />
				<span>Enhancer</span>
			</header>
			<h1 id="logs-title">Background logs</h1>
			<div className="consent-body">
				<p>
					These logs come from the part of Enhancer that runs outside Twitch and Kick. Add the file to your report
					together with the logs you exported from the Twitch or Kick tab.
				</p>
			</div>
			{status && (
				<p className={status.error ? "consent-error" : "consent-note"} role="status">
					{status.message}
				</p>
			)}
			<div className="consent-actions">
				<button type="button" className="button" disabled={loading} onClick={download}>
					{loading ? "Exporting..." : "Download logs"}
				</button>
			</div>
		</main>
	);
}

render(<App />, document.getElementById("app")!);
