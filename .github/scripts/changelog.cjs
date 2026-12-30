const LEVELS = ["patch", "minor", "major"];
const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n?---\r?\n?([\s\S]*)$/;
const RELEASE_PATTERN = /^\s*["']?enhancer["']?\s*:\s*(patch|minor|major)\s*$/m;
const DISCORD_HEADINGS = {
	"Major Changes": "Breaking changes",
	"Minor Changes": "New",
	"Patch Changes": "Fixes and improvements",
};
const CREDIT_PATTERN = / \((?=\[#\d+\]|by \[@)(?:\[#\d+\]\([^)\s]+\))? ?(?:by \[@.+?\]\([^)\s]+\))?\)$/;

const isChangesetFile = (path) => /^\.changeset\/[^/]+\.md$/.test(path) && path !== ".changeset/README.md";

const parseChangeset = (content) => {
	const match = content.match(FRONTMATTER_PATTERN);
	if (!match) return null;
	const summary = match[2].trim().replace(/^pr:\s*#?\d+\s*\n/i, "").trim();
	return { level: match[1].match(RELEASE_PATTERN)?.[1] ?? null, summary };
};

const highestLevel = (levels) =>
	levels.reduce((highest, level) => (LEVELS.indexOf(level) > LEVELS.indexOf(highest) ? level : highest), null);

const changelogSection = (changelog, version) => {
	const lines = (changelog ?? "").split("\n");
	const start = lines.findIndex((line) => line.trim() === `## ${version}`);
	if (start === -1) return null;
	const end = lines.findIndex((line, index) => index > start && /^## /.test(line));
	return (
		lines
			.slice(start + 1, end === -1 ? undefined : end)
			.join("\n")
			.trim() || null
	);
};

const renderChangesets = (changesets) =>
	[...LEVELS]
		.reverse()
		.map((level) => {
			const lines = changesets.filter((changeset) => changeset.level === level && changeset.summary);
			if (!lines.length) return null;
			const heading = `### ${level[0].toUpperCase()}${level.slice(1)} Changes`;
			return [heading, "", ...lines.map(({ summary }) => `- ${summary.replace(/\n/g, "\n  ")}`)].join("\n");
		})
		.filter(Boolean)
		.join("\n\n");

const parseGroups = (section) => {
	const groups = [];
	for (const line of section.split("\n")) {
		const heading = line.match(/^### (.+)$/)?.[1];
		const entries = groups.at(-1)?.entries;
		if (heading) groups.push({ heading, entries: [] });
		else if (line.startsWith("- ")) entries?.push(line.replace(CREDIT_PATTERN, ""));
		else if (line.trim() && entries?.length) entries.push(`${entries.pop()}\n${line}`);
	}
	return groups;
};

const countEntries = (groups) => groups.reduce((count, { entries }) => count + entries.length, 0);

const renderGroups = (groups, total) => {
	const text = groups
		.filter(({ entries }) => entries.length)
		.map(({ heading, entries }) => `**${DISCORD_HEADINGS[heading] ?? heading}**\n\n${entries.join("\n")}`)
		.join("\n\n")
		.replace(/\]\((https?:\/\/[^)\s]+)\)/g, "](<$1>)");
	const hidden = total - countEntries(groups);
	return hidden ? `${text}\n- ...and ${hidden} more`.trim() : text;
};

// Drops whole entries from the end, because a message cut inside a link embeds a wrong page.
const toDiscord = (section, { maxLength = Infinity, maxFixes = Infinity } = {}) => {
	const groups = parseGroups(section);
	const total = countEntries(groups);
	const fixes = groups.find(({ heading }) => heading === "Patch Changes");
	if (fixes) fixes.entries = fixes.entries.slice(0, maxFixes);
	let text = renderGroups(groups, total);
	while (text.length > maxLength && countEntries(groups)) {
		groups.findLast(({ entries }) => entries.length).entries.pop();
		text = renderGroups(groups, total);
	}
	return text;
};

module.exports = {
	isChangesetFile,
	parseChangeset,
	highestLevel,
	changelogSection,
	renderChangesets,
	toDiscord,
};
