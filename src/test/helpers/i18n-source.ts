import en from "$shared/i18n/en.json";
import { readFileSync } from "node:fs";
import { type Expression, type Node, SyntaxKind } from "typescript/ast";
import * as is from "typescript/ast/is";
import { API } from "typescript/async";

const ROOT = `${import.meta.dir}/../../..`;
const TRANSLATE = new Set(["t", "rich"]);
const TEXT_ATTRIBUTES = new Set(["aria-label", "title", "placeholder", "alt", "label", "content"]);
const TEXT_PROPERTIES = new Set([
	"title",
	"description",
	"hint",
	"label",
	"placeholder",
	"section",
	"actionLabel",
	"addLabel",
	"itemLabel",
	"previewLabel",
	"uploadedLabel",
	"orderError",
	"confirmationTitle",
	"confirmationMessage",
	"confirmationNote",
	"confirmText",
	"term",
	"detail",
	"tooltip",
]);
const ALLOWED_TEXT = new Set([
	"Enhancer",
	"Enhancer Canary",
	"Twitch",
	"Kick",
	"Discord",
	"GitHub",
	"TwitchTracker",
	"Sullygnome",
	"contact@enhancer.at",
	"https://example.com/%username%",
	"example.com",
	"MB",
	"CSV",
	"TXT",
	"LETS GO",
	"GG",
]);
const DEMO_CONTENT = /^src\/pages\/welcome\/scenes\//;
const TEXT_OPERATORS = new Set([SyntaxKind.PlusToken, SyntaxKind.BarBarToken, SyntaxKind.QuestionQuestionToken]);
const IGNORED_FILES = [
	/^src\/test\//,
	/^src\/types\//,
	/^src\/shared\/i18n\//,
	/^src\/shared\/worker\//,
	/\.constants\.ts$/,
];

export type SourceIssue = { file: string; line: number; text: string };

export type SourceReport = {
	untranslated: SourceIssue[];
	evaluatedOnImport: SourceIssue[];
	dynamicKeys: SourceIssue[];
	usedKeys: Set<string>;
};

export function baseKey(key: string): string {
	return key.replace(/_(zero|one|two|few|many|other)$/, "");
}

export function tokensOf(text: string): string[] {
	return [...text.matchAll(/\{(\w+)\}|<(\w+)>/g)].map((match) => match[0]).sort();
}

function isUntranslatedText(text: string): boolean {
	const trimmed = text.trim();
	return /\p{L}{2}/u.test(trimmed) && !ALLOWED_TEXT.has(trimmed);
}

function literalsOf(node: Expression): Expression[] {
	if (is.isParenthesizedExpression(node)) return literalsOf(node.expression);
	if (is.isConditionalExpression(node)) return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
	if (is.isBinaryExpression(node)) {
		const operator = node.operatorToken.kind;
		if (operator === SyntaxKind.AmpersandAmpersandToken) return literalsOf(node.right);
		if (!TEXT_OPERATORS.has(operator)) return [];
		return [...literalsOf(node.left), ...literalsOf(node.right)];
	}
	return [node];
}

function textOf(node: Expression): string | null {
	if (is.isStringLiteralLikeNode(node)) return node.text;
	if (is.isTemplateExpression(node))
		return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ");
	return null;
}

function runsOnImport(node: Node): boolean {
	for (let parent = node.parent; parent; parent = parent.parent) {
		if (is.isFunctionLike(parent)) return false;
		if (is.isPropertyDeclaration(parent)) {
			return parent.modifiers?.some((modifier) => modifier.kind === SyntaxKind.StaticKeyword) === true;
		}
	}
	return true;
}

export async function inspectSource(filters: string[] = []): Promise<SourceReport> {
	const report: SourceReport = { untranslated: [], evaluatedOnImport: [], dynamicKeys: [], usedKeys: new Set() };
	const keys = new Set(Object.keys(en).map(baseKey));
	const files = (await Array.fromAsync(new Bun.Glob("src/**/*.{ts,tsx}").scan(ROOT)))
		.map((path) => path.replaceAll("\\", "/"))
		.filter((file) => !IGNORED_FILES.some((pattern) => pattern.test(file)))
		.filter((file) => filters.length === 0 || filters.some((filter) => file.includes(filter)));
	// One request at a time takes seconds on a busy computer and runs into the test timeout.
	await using api = new API();
	const sources = await Promise.all(
		files.map((file) => api.createSourceFile(file, readFileSync(`${ROOT}/${file}`, "utf8"))),
	);

	for (const [index, { sourceFile: source }] of sources.entries()) {
		const file = files[index];
		const issue = (node: Node, text: string): SourceIssue => ({
			file,
			line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
			text: text.replace(/\s+/g, " ").trim(),
		});
		const checkText = (expression: Expression) => {
			if (DEMO_CONTENT.test(file) && runsOnImport(expression)) return;
			for (const literal of literalsOf(expression)) {
				const text = textOf(literal);
				if (text !== null && isUntranslatedText(text)) report.untranslated.push(issue(literal, text));
			}
		};
		const visit = (node: Node) => {
			if (is.isStringLiteralLikeNode(node) && keys.has(node.text)) report.usedKeys.add(node.text);
			if (is.isJsxText(node) && isUntranslatedText(node.text)) report.untranslated.push(issue(node, node.text));
			if (is.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
				if (is.isStringLiteral(node.initializer)) checkText(node.initializer);
				else if (is.isJsxExpression(node.initializer) && node.initializer.expression)
					checkText(node.initializer.expression);
			}
			if (
				is.isJsxExpression(node) &&
				node.expression &&
				(is.isJsxElement(node.parent) || is.isJsxFragment(node.parent))
			) {
				checkText(node.expression);
			}
			if (is.isPropertyAssignment(node) && TEXT_PROPERTIES.has(node.name.getText())) checkText(node.initializer);
			if (is.isCallExpression(node) && is.isIdentifier(node.expression) && TRANSLATE.has(node.expression.text)) {
				if (runsOnImport(node)) report.evaluatedOnImport.push(issue(node, node.getText()));
				for (const literal of node.arguments[0] ? literalsOf(node.arguments[0]) : []) {
					if (is.isTemplateExpression(literal)) report.dynamicKeys.push(issue(node, node.getText()));
				}
			}
			node.forEachChild(visit);
		};
		visit(source);
	}
	return report;
}

if (import.meta.main) {
	const report = await inspectSource(process.argv.slice(2));
	for (const kind of ["untranslated", "evaluatedOnImport", "dynamicKeys"] as const) {
		console.log(`${kind}: ${report[kind].length}`);
		for (const { file, line, text } of report[kind]) console.log(`  ${file}:${line} ${text}`);
	}
	if (process.argv.length === 2) {
		const unused = [...new Set(Object.keys(en).map(baseKey))].filter((key) => !report.usedKeys.has(key));
		console.log(`unused keys: ${unused.length}`);
		for (const key of unused) console.log(`  ${key}`);
	}
}
