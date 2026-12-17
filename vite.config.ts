import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import generateFilePlugin from "vite-plugin-generate-file";
import tsconfigPaths from "vite-tsconfig-paths";
import { getChannel, getManifest, getVersion } from "./manifest.config";

const isDevelopment = process.env.ENVIRONMENT === "development";
// Classic content scripts share one global scope, so minified top-level names would collide.
const CONTENT_SCRIPT_CHUNKS = new Set(["inject", "worker.bridge"]);
const channel = getChannel();
const CHANNEL_ASSETS_DIR = `branding/${channel}`;
const PAGES = ["home", "account", "welcome", "consent", "logs"];
const PAGE_HTML_PATTERN = /^src\/pages\/([^/]+)\/index\.html$/;

export default defineConfig({
	server: {
		port: 3360,
		strictPort: true,
		watch: {
			usePolling: true,
		},
		cors: true,
	},
	define: {
		__environment__: JSON.stringify(process.env.ENVIRONMENT),
		__version__: JSON.stringify(getVersion(channel)),
		__channel__: JSON.stringify(channel),
		__changelog_feed_url__: JSON.stringify(
			process.env.CHANGELOG_FEED_URL ?? "https://changelog.enhancer.at/changelog.json",
		),
	},
	plugins: [
		preact(),
		tsconfigPaths(),
		generateFilePlugin({
			type: "json",
			output: "./manifest.json",
			data: getManifest(isDevelopment, channel),
		}),
		(() => {
			let outDir = "dist";
			return {
				name: "channel-assets",
				configResolved(config) {
					outDir = resolve(config.root, config.build.outDir);
				},
				closeBundle() {
					if (existsSync(CHANNEL_ASSETS_DIR)) cpSync(CHANNEL_ASSETS_DIR, `${outDir}/assets/enhancer`, { recursive: true });
				},
			};
		})(),
		{
			// Vite mirrors the source path of HTML inputs, but the extension serves pages from the dist root.
			name: "flatten-pages",
			enforce: "post",
			generateBundle(_, bundle) {
				for (const file of Object.values(bundle)) {
					const page = PAGE_HTML_PATTERN.exec(file.fileName)?.[1];
					if (page) file.fileName = `${page}.html`;
				}
			},
		},
	],
	build: {
		outDir: "dist",
		sourcemap: isDevelopment,
		minify: !isDevelopment,
		rollupOptions: {
			output: {
				entryFileNames: "[name].js",
				chunkFileNames: "chunks/[name].js",
				assetFileNames: "[name].[ext]",
				banner: (chunk) => (CONTENT_SCRIPT_CHUNKS.has(chunk.name) ? "(() => {" : ""),
				footer: (chunk) => (CONTENT_SCRIPT_CHUNKS.has(chunk.name) ? "})();" : ""),
			},
			input: {
				index: "src/index.ts",
				inject: "src/inject.ts",
				"worker.bridge": "src/shared/worker/worker.bridge.ts",
				"worker.background": "src/shared/worker/worker.background.ts",
				...Object.fromEntries(PAGES.map((page) => [page, `src/pages/${page}/index.html`])),
			},
		},
	},
});
