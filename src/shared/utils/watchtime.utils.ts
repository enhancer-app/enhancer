import { t } from "$shared/i18n/i18n.ts";

export function formatWatchTime(totalMinutes: number): string {
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	return hours > 0 ? t("stream.duration.hoursMinutes", { hours, minutes }) : t("stream.duration.minutes", { minutes });
}
