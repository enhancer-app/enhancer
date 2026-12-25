import en from "$shared/i18n/locales/en.json";
import { readFileSync } from "node:fs";
import ts from "typescript";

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
	"MB",
	"CSV",
	"TXT",
	"LETS GO",
	"GG",
]);
const DEMO_CONTENT = /^src\/pages\/welcome\/scenes\//;
const TEXT_OPERATORS = new Set([
	ts.SyntaxKind.PlusToken,
	ts.SyntaxKind.BarBarToken,
	ts.SyntaxKind.QuestionQuestionToken,
]);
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

function literalsOf(node: ts.Expression): ts.Expression[] {
	if (ts.isParenthesizedExpression(node)) return literalsOf(node.expression);
	if (ts.isConditionalExpression(node)) return [...literalsOf(node.whenTrue), ...literalsOf(node.whenFalse)];
	if (ts.isBinaryExpression(node)) {
		const operator = node.operatorToken.kind;
		if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return literalsOf(node.right);
		if (!TEXT_OPERATORS.has(operator)) return [];
		return [...literalsOf(node.left), ...literalsOf(node.right)];
	}
	return [node];
}

function textOf(node: ts.Expression): string | null {
	if (ts.isStringLiteralLike(node)) return node.text;
	if (ts.isTemplateExpression(node))
		return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(" ");
	return null;
}

function runsOnImport(node: ts.Node): boolean {
	for (let parent = node.parent; parent; parent = parent.parent) {
		if (ts.isFunctionLike(parent)) return false;
		if (ts.isPropertyDeclaration(parent)) {
			return parent.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword) === true;
		}
	}
	return true;
}

export async function inspectSource(filters: string[] = []): Promise<SourceReport> {
	const report: SourceReport = { untranslated: [], evaluatedOnImport: [], dynamicKeys: [], usedKeys: new Set() };
	const keys = new Set(Object.keys(en).map(baseKey));

	for await (const path of new Bun.Glob("src/**/*.{ts,tsx}").scan(ROOT)) {
		const file = path.replaceAll("\\", "/");
		if (IGNORED_FILES.some((pattern) => pattern.test(file))) continue;
		if (filters.length > 0 && !filters.some((filter) => file.includes(filter))) continue;
		const source = ts.createSourceFile(file, readFileSync(`${ROOT}/${file}`, "utf8"), ts.ScriptTarget.Latest, true);
		const issue = (node: ts.Node, text: string): SourceIssue => ({
			file,
			line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
			text: text.replace(/\s+/g, " ").trim(),
		});
		const checkText = (expression: ts.Expression) => {
			if (DEMO_CONTENT.test(file) && runsOnImport(expression)) return;
			for (const literal of literalsOf(expression)) {
				const text = textOf(literal);
				if (text !== null && isUntranslatedText(text)) report.untranslated.push(issue(literal, text));
			}
		};
		const visit = (node: ts.Node) => {
			if (ts.isStringLiteralLike(node) && keys.has(node.text)) report.usedKeys.add(node.text);
			if (ts.isJsxText(node) && isUntranslatedText(node.text)) report.untranslated.push(issue(node, node.text));
			if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
				if (ts.isStringLiteral(node.initializer)) checkText(node.initializer);
				else if (ts.isJsxExpression(node.initializer) && node.initializer.expression)
					checkText(node.initializer.expression);
			}
			if (
				ts.isJsxExpression(node) &&
				node.expression &&
				(ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
			) {
				checkText(node.expression);
			}
			if (ts.isPropertyAssignment(node) && TEXT_PROPERTIES.has(node.name.getText())) checkText(node.initializer);
			if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && TRANSLATE.has(node.expression.text)) {
				if (runsOnImport(node)) report.evaluatedOnImport.push(issue(node, node.getText()));
				for (const literal of node.arguments[0] ? literalsOf(node.arguments[0]) : []) {
					if (ts.isTemplateExpression(literal)) report.dynamicKeys.push(issue(node, node.getText()));
				}
			}
			ts.forEachChild(node, visit);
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
