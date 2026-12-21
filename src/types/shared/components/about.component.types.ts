import type WorkerService from "$shared/worker/worker.service.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";

export type DiagnosticLogsComponentProps = {
	platform: PlatformType;
	workerService: WorkerService;
};

export type EnhancerAboutComponentProps = DiagnosticLogsComponentProps & {
	logoUrl: string;
};
