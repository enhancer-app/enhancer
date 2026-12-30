import { afterEach, expect, test } from "bun:test";
import { WORKER_ERRORS, accountErrorText } from "$shared/enhancer-account/account-error.ts";
import { setLanguage } from "$shared/i18n/i18n.ts";
import { readdirSync, readFileSync } from "node:fs";

const WORKER_DIR = `${import.meta.dir}/../shared/worker/enhancer-account`;

afterEach(() => setLanguage("en", {}));

test("every translated worker error is still sent by the worker", () => {
	const source = readdirSync(WORKER_DIR)
		.map((file) => readFileSync(`${WORKER_DIR}/${file}`, "utf8"))
		.join("\n");
	const missing = [...WORKER_ERRORS.keys()].filter((message) => !source.includes(`"${message}"`));
	expect(missing).toEqual([]);
	expect(source).toContain("`Request failed with status ${");
	expect(source).toContain("`Token request failed: ${");
});

test("translates known worker errors and passes API messages through", () => {
	setLanguage("pl", {
		"account.error.stateMismatch": "Logowanie wygasło",
		"account.error.requestStatus": "Błąd serwera: {status}",
	});
	expect(accountErrorText("Authorization state mismatch")).toBe("Logowanie wygasło");
	expect(accountErrorText("Request failed with status 503")).toBe("Błąd serwera: 503");
	expect(accountErrorText("Nickname is taken")).toBe("Nickname is taken");
});
