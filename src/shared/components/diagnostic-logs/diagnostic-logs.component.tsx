import { t } from "$shared/i18n/i18n.ts";
import { Logger } from "$shared/logger/logger.ts";
import type { DiagnosticLogsComponentProps } from "$types/shared/components/about.component.types.ts";
import { useEffect, useState } from "preact/hooks";
import styled from "styled-components";

const Button = styled.button`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	height: 34px;
	padding: 0 14px;
	border: none;
	border-radius: 8px;
	background: var(--settings-surface-raised);
	box-shadow: inset 0 0 0 1px var(--settings-control-border);
	color: var(--settings-text-primary);
	font: inherit;
	font-size: 13px;
	font-weight: 500;
	white-space: nowrap;
	cursor: pointer;
	transition: background 0.12s ease;

	&:hover:not(:disabled) {
		background: var(--settings-surface-hover);
	}

	&:focus-visible {
		outline: 2px solid var(--settings-accent);
		outline-offset: 2px;
	}

	&:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
`;

const Status = styled.div<{ $error: boolean }>`
	margin-top: 6px;
	color: ${(props) => (props.$error ? "var(--settings-danger)" : "#4ade80")};
	font-size: 12px;
	text-align: end;
`;

export function DiagnosticLogsComponent({ platform, workerService }: DiagnosticLogsComponentProps) {
	const [loading, setLoading] = useState(false);
	const [status, setStatus] = useState<{ message: string; error: boolean } | null>(null);

	useEffect(() => {
		if (!status) return;
		const timer = setTimeout(() => setStatus(null), 5000);
		return () => clearTimeout(timer);
	}, [status]);

	const exportLogs = async () => {
		setLoading(true);
		setStatus(null);
		try {
			const result = await workerService.send("exportDiagnosticLogs", { platform, logs: Logger.getLogs() });
			if (!result?.success) throw new Error();
			setStatus({ message: t("panel.logs.downloadStarted"), error: false });
		} catch {
			setStatus({ message: t("panel.logs.exportFailed"), error: true });
		} finally {
			setLoading(false);
		}
	};

	return (
		<div>
			<Button type="button" data-enhancer-export-logs onClick={exportLogs} disabled={loading}>
				{loading ? t("panel.logs.exporting") : t("panel.logs.export")}
			</Button>
			{status && (
				<Status role="status" $error={status.error}>
					{status.message}
				</Status>
			)}
		</div>
	);
}
