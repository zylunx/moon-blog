import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig(({ isPreview }) => ({
	worker: {
		name: "moon-blog",
		compatibilityDate: "2026-02-24",
		compatibilityFlags: ["nodejs_compat"],
		entrypoint: "./src/worker.ts",
		// Site imports and exports need Workers Paid; Free's 10 ms CPU limit is unsuitable for media hashing.
		// For larger transfers, optionally set a higher CPU limit and redeploy after changing the plan or setting.
		// limits: {
		// 	cpuMs: 300000,
		// },
		// Worker Previews reject Build Output that declares triggers, so only production builds register the cron.
		triggers: isPreview
			? []
			: [
					triggers.scheduled({
						schedule: "* * * * *",
					}),
				],
		env: {
			AI: bindings.ai({ dev: { remote: true } }),
			DB: bindings.d1({
				name: "moon-blog",
			}),
			MEDIA: bindings.r2({
				name: "moon-blog-media",
			}),
			EMDASH_ROOMS: bindings.durableObject({
				worker: "moon-blog",
				exportName: "EmDashRoom",
			}),
			// Encrypts plugin secret settings (e.g. Moon AI third-party API key).
			// Local dev reads the value from .env; production needs the same
			// secret uploaded via `pnpm exec cf workers secrets update EMDASH_ENCRYPTION_KEY`.
			EMDASH_ENCRYPTION_KEY: bindings.secret(),
			// Sandboxed plugins require Worker Loader, available on Workers paid plans. Uncomment to enable:
			// LOADER: bindings.workerLoader(),
		},
		exports: {
			EmDashRoom: exports.durableObject({
				storage: "sqlite",
			}),
		},
	},
}));
