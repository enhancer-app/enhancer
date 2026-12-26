import { useEffect, useState } from "preact/hooks";

const MAX_TIMEOUT_MS = 2_147_483_647;

export function scheduleUnlock(end: number, onUnlock: () => void): () => void {
	const arm = () => setTimeout(check, Math.min(Math.max(end - Date.now(), 0), MAX_TIMEOUT_MS));
	const check = () => {
		if (Date.now() >= end) onUnlock();
		else timer = arm();
	};
	let timer = arm();
	return () => clearTimeout(timer);
}

export function useLocked(until: string | null): boolean {
	const [now, setNow] = useState(() => Date.now());
	const end = until ? Date.parse(until) : 0;
	const locked = end > now;
	useEffect(() => {
		if (!locked) return;
		return scheduleUnlock(end, () => setNow(Date.now()));
	}, [locked, end]);
	return locked;
}
