import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";
import { moonAiPlugin } from "./src/plugins/moon-ai";

export default defineConfig({
	output: "server",
	i18n: {
		defaultLocale: "zh-CN",
		locales: ["zh-CN"],
	},
	adapter: cloudflare({ imageService: "passthrough" }),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		define: { "import.meta.env.MOON_LOCAL": JSON.stringify(process.env.MOON_OFFLINE === "1") },
		css: {
			// Keep light-dark() native so the footer theme switcher works in
			// production. For older browsers, Lightning CSS otherwise rewrites
			// it into variables that follow only prefers-color-scheme, which the
			// :root.light / :root.dark color-scheme rules in Base.astro can't
			// reach. Browsers without light-dark() get the light fallback in
			// tokens.css.
			lightningcss: { exclude: Features.LightDark },
		},
	},
	integrations: [
		react(),
		emdash({
			...(process.env.MOON_OFFLINE === "1" ? { fonts: false } : {}),
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [
				moonAiPlugin(),
				...[
					["moon-theme", "Moon 主题"],
					["moon-statistics", "Moon 统计"],
					["moon-community", "Moon 社区"],
					["moon-chat", "Moon 访客问答"],
				].map(([id, displayName]) => ({
					id,
					displayName,
					format: /** @type {const} */ ("native"),
					version: "1.0.0",
					entrypoint: "./src/plugins/" + id + ".ts",
				})),
			],
		}),
	],
	fonts:
		process.env.MOON_OFFLINE === "1"
			? []
			: [
					{
						provider: fontProviders.google(),
						name: "Inter",
						cssVariable: "--font-body",
						weights: [400, 500, 600, 700],
						fallbacks: ["sans-serif"],
					},
					{
						provider: fontProviders.google(),
						name: "JetBrains Mono",
						cssVariable: "--font-mono",
						weights: [400, 500],
						fallbacks: ["monospace"],
					},
				],
	devToolbar: { enabled: false },
});
