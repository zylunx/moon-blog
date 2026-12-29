import type { PluginDescriptor } from "emdash";

export function moonAiPlugin(): PluginDescriptor {
	return {
		id: "moon-ai",
		displayName: "Moon AI 写作助手",
		description:
			"使用 Cloudflare Workers AI 或任意 OpenAI 兼容接口生成标题、摘要、标签和润色建议。",
		version: "0.2.0",
		format: "native",
		entrypoint: "./src/plugins/moon-ai-runtime.ts",
	};
}