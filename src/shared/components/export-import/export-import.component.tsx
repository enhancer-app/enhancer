import { PLATFORM_NAMES } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { getLanguage, rich, t } from "$shared/i18n/i18n.ts";
import { Logger } from "$shared/logger/logger.ts";
import {
	fetchAllPages,
	importInBatches,
	isPlainObject,
	keepLegacyPins,
	readBackupPins,
} from "$shared/utils/backup.utils.ts";
import type WorkerService from "$shared/worker/worker.service.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { CommonEvents } from "$types/platforms/common.events.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type { PlatformSettings } from "$types/shared/worker/settings-worker.types.ts";
import type { PlatformType, WatchtimeRecord } from "$types/shared/worker/worker.types.ts";
import type { Emitter } from "nanoevents";
import { useEffect, useState } from "preact/hooks";
import styled from "styled-components";

const logger = new Logger({ context: "export-import" });

const Container = styled.div`
	display: flex;
	flex-direction: row;
	align-items: center;
	justify-content: space-between;
	gap: 24px;
	width: 100%;
	background: var(--settings-surface);
	border: 1px solid var(--settings-border);
	border-radius: 12px;
	padding: 16px;
`;

const InfoSection = styled.div`
	display: flex;
	flex-direction: column;
	gap: 3px;
	flex: 1;
	min-width: 0;
`;

const InfoTitle = styled.span`
	color: var(--settings-text-strong);
	font-size: 13px;
	font-weight: 500;
`;

const InfoDescription = styled.span`
	color: var(--settings-text-muted);
	font-size: 11.5px;
	line-height: 1.5;
`;

const PlatformTag = styled.span`
	color: var(--settings-accent-text);
	font-weight: 600;
`;

const ButtonGroup = styled.div`
	display: flex;
	gap: 8px;
	flex-shrink: 0;
`;

const ActionButton = styled.button`
	background: var(--settings-control-background);
	border: 1px solid var(--settings-control-border);
	color: var(--settings-text);
	padding: 8px 18px;
	border-radius: 8px;
	font-size: 12px;
	font-weight: 500;
	cursor: pointer;
	transition:
		border-color 0.15s ease,
		color 0.15s ease,
		background 0.15s ease;
	min-width: 104px;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;

	&:hover:not(:disabled) {
		border-color: var(--settings-accent);
		color: var(--settings-accent-text);
		background: var(--settings-control-hover);
	}

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`;

const FileInput = styled.input`
	display: none;
`;

const StatusOverlay = styled.div<{ type: "success" | "error" }>`
	position: fixed;
	bottom: 20px;
	inset-inline-end: 20px;
	padding: 12px 20px;
	border-radius: 10px;
	font-size: 13px;
	font-weight: 500;
	z-index: 10001;
	box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
	animation: slideIn 0.3s ease;

	background: var(--settings-surface-raised);

	color: ${(props) => (props.type === "success" ? "#66bb6a" : "#ff5252")};

	border: 1px solid ${(props) => (props.type === "success" ? "rgba(102, 187, 106, 0.3)" : "rgba(255, 82, 82, 0.3)")};

	@keyframes slideIn {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}
`;

export interface ExportImportMetadata {
	version: string;
	platform: PlatformType;
	exportDate: string;
}

export interface ExportImportData {
	meta: ExportImportMetadata;
	settings: Record<string, unknown>;
	globalSettings?: Partial<GlobalSettings>;
	watchtime: WatchtimeRecord[];
	/** Logins. Older files do not have them. */
	pins?: string[];
}

interface ExportImportComponentProps {
	platform: PlatformType;
	workerService: WorkerService;
	emitter: Emitter<CommonEvents>;
}

export function ExportImportComponent({ platform, workerService, emitter }: ExportImportComponentProps) {
	const [loading, setLoading] = useState(false);
	const [status, setStatus] = useState<{ message: string; type: "success" | "error" } | null>(null);

	useEffect(() => {
		if (!status) return;

		const timer = setTimeout(() => {
			setStatus(null);
		}, 5000);

		return () => clearTimeout(timer);
	}, [status]);

	const showStatus = (message: string, type: "success" | "error") => {
		setStatus({ message, type });
	};

	const fetchAllWatchtime = (): Promise<WatchtimeRecord[]> => {
		const pageSize = 1000;
		return fetchAllPages((page) => workerService.send("getPaginatedWatchtime", { platform, page, pageSize }), pageSize);
	};

	const exportData = async () => {
		setLoading(true);
		setStatus(null);
		try {
			const settings = await workerService.send("getSettings", { platform });
			const globalSettings = await workerService.send("getGlobalSettings", {});
			if (!settings || !globalSettings) throw new Error("Settings unavailable: the background worker did not respond");
			const pins = await workerService.send("getChannelPins", { platform });
			if (!pins) throw new Error("Pins unavailable: the background worker did not respond");
			const watchtime = await fetchAllWatchtime();

			const backup: ExportImportData = {
				meta: {
					version: window.enhancer.version,
					platform,
					exportDate: new Date().toISOString(),
				},
				settings,
				globalSettings,
				watchtime,
				pins: pins.logins,
			};

			const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `enhancer-${platform}-backup-${new Date().toISOString().split("T")[0]}.json`;
			a.click();
			URL.revokeObjectURL(url);

			showStatus(t("panel.backup.exported", { platform: PLATFORM_NAMES[platform] }), "success");
		} catch (error) {
			logger.error("Export error:", error);
			showStatus(t("panel.backup.exportFailed"), "error");
		} finally {
			setLoading(false);
		}
	};

	const importData = async (file: File) => {
		setLoading(true);
		setStatus(null);
		try {
			const text = await file.text();

			// Parse JSON with specific error handling
			let data: ExportImportData;
			try {
				data = JSON.parse(text);
			} catch {
				showStatus(t("panel.backup.invalidJson"), "error");
				return;
			}

			// Validate metadata
			if (!data.meta) {
				showStatus(t("panel.backup.missingMetadata"), "error");
				return;
			}

			if (data.meta.platform !== platform) {
				showStatus(
					t("panel.backup.platformMismatch", {
						backupPlatform: PLATFORM_NAMES[data.meta.platform] ?? String(data.meta.platform),
						platform: PLATFORM_NAMES[platform],
					}),
					"error",
				);
				return;
			}

			// Validate structure
			if (!data.settings && !data.globalSettings && !data.watchtime && !data.pins) {
				showStatus(t("panel.backup.noData"), "error");
				return;
			}

			let importedSettings = 0;
			let importedWatchtime = 0;
			let failedWatchtime = 0;
			let importedPins = 0;
			let failedPins = 0;

			if (data.settings !== undefined && !isPlainObject(data.settings)) {
				showStatus(t("panel.backup.malformedSettings"), "error");
				return;
			}
			if (data.pins !== undefined && !Array.isArray(data.pins)) {
				showStatus(t("panel.backup.malformedPins"), "error");
				return;
			}

			// Import settings
			if (data.settings) {
				try {
					let settings = data.settings;
					if (platform === "twitch") {
						const current = await workerService.send("getSettings", { platform });
						if (!current) throw new Error("The background worker did not respond");
						settings = keepLegacyPins(settings, current as TwitchSettings);
					}
					const response = await workerService.send("updateSettings", {
						platform,
						settings: settings as unknown as PlatformSettings,
					});
					if (!response) throw new Error("The background worker did not respond");
					importedSettings = Object.keys(data.settings).length;
					emitter.emit("extension:settings-refresh");
				} catch (error) {
					logger.error("Failed to import settings:", error);
					showStatus(t("panel.backup.settingsImportFailed"), "error");
					return;
				}
			}

			if (data.globalSettings && typeof data.globalSettings === "object") {
				try {
					const { crossPlatformFollowsSyncEnabled, ...changes } = data.globalSettings;
					// Sharing follows needs the consent dialog, so a backup can only turn it off.
					const settings: Partial<GlobalSettings> =
						crossPlatformFollowsSyncEnabled === false ? { ...changes, crossPlatformFollowsSyncEnabled } : changes;
					const response = await workerService.send("updateGlobalSettings", { settings });
					if (!response) throw new Error("The background worker did not respond");
					importedSettings += Object.keys(settings).length;
				} catch (error) {
					logger.error("Failed to import shared settings:", error);
					showStatus(t("panel.backup.sharedSettingsImportFailed"), "error");
					return;
				}
			}

			// Pins are merged, so an import never removes a channel pinned since the export.
			if (data.pins) {
				const { logins, invalid } = readBackupPins(data.pins);
				failedPins = invalid;
				if (logins.length > 0) {
					const response = await workerService.send("addChannelPins", { platform, logins }).catch((error) => {
						logger.error("Failed to import pins:", error);
						return null;
					});
					if (response) importedPins = logins.length;
					else failedPins += logins.length;
				}
			}

			// Import watchtime records in batches with error handling
			if (data.watchtime && Array.isArray(data.watchtime)) {
				const recordsToImport = data.watchtime.filter((record) => record.platform === platform);

				const result = await importInBatches(recordsToImport, 50, async (record) => {
					const response = await workerService.send("importWatchtime", {
						platform,
						username: record.username,
						time: record.time,
						firstUpdate: record.firstUpdate,
						lastUpdate: record.lastUpdate,
					});
					if (!response) logger.error(`Failed to import record for ${record.username}: no answer`);
					return response;
				});
				importedWatchtime = result.imported;
				failedWatchtime = result.failed;
			}

			// Emit watchtime refresh event if any watchtime records were imported
			if (importedWatchtime > 0) {
				emitter.emit("extension:watchtime-refresh");
			}

			// Show detailed status
			const parts = [];
			if (importedSettings > 0) {
				parts.push(t("panel.backup.importedSettings", { count: importedSettings }));
			}
			if (importedWatchtime > 0) {
				parts.push(t("panel.backup.importedWatchtime", { count: importedWatchtime }));
			}
			if (importedPins > 0) {
				parts.push(t("panel.backup.importedPins", { count: importedPins }));
			}

			const messages = [];
			if (parts.length > 0) {
				const summary = new Intl.ListFormat(getLanguage(), { type: "unit", style: "short" }).format(parts);
				messages.push(t("panel.backup.imported", { summary }));
			}
			if (failedWatchtime > 0) {
				messages.push(t("panel.backup.failedWatchtime", { count: failedWatchtime }));
			}
			if (failedPins > 0) {
				messages.push(t("panel.backup.failedPins", { count: failedPins }));
			}

			const message = messages.join(". ") || t("panel.backup.nothingImported");
			const type = failedWatchtime > 0 || failedPins > 0 ? "error" : "success";
			showStatus(message, type);
		} catch (error) {
			logger.error("Import error:", error);
			showStatus(t("panel.backup.importFailed"), "error");
		} finally {
			setLoading(false);
		}
	};

	const handleFileSelect = (event: Event) => {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) {
			importData(file);
		}
		input.value = "";
	};

	return (
		<Container>
			<InfoSection>
				<InfoTitle>{t("panel.backup.title")}</InfoTitle>
				<InfoDescription>
					{rich("panel.backup.description", { platform: <PlatformTag>{PLATFORM_NAMES[platform]}</PlatformTag> })}
				</InfoDescription>
			</InfoSection>

			<ButtonGroup>
				<ActionButton onClick={exportData} disabled={loading}>
					{loading ? t("panel.backup.processing") : t("panel.backup.export")}
				</ActionButton>

				<FileInput
					type="file"
					id={`import-${platform}`}
					accept=".json"
					onChange={handleFileSelect}
					disabled={loading}
				/>

				<ActionButton onClick={() => document.getElementById(`import-${platform}`)?.click()} disabled={loading}>
					{loading ? t("panel.backup.processing") : t("panel.backup.import")}
				</ActionButton>
			</ButtonGroup>

			{status && <StatusOverlay type={status.type}>{status.message}</StatusOverlay>}
		</Container>
	);
}
