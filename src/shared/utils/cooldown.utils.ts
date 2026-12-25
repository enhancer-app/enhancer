import { useEffect, useState } from "preact/hooks";

const MAX_TIMEOUT_MS = 2_147_483_647;

export function unlockDelay(end: number, now: number): number {
	return Math.min(Math.max(end - now, 0), MAX_TIMEOUT_MS);
}

export function useLocked(until: string | null): boolean {
	const [now, setNow] = useState(() => Date.now());
	const end = until ? Date.parse(until) : 0;
	const locked = end > now;
	useEffect(() => {
		if (!locked) return;
		const arm = () => window.setTimeout(check, unlockDelay(end, Date.now()));
		const check = () => {
			if (Date.now() >= end) setNow(Date.now());
			else timer = arm();
		};
		let timer = arm();
		return () => window.clearTimeout(timer);
	}, [locked, end]);
	return locked;
}
