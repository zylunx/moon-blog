import type { PluginDescriptor } from "emdash";

export function moonAiPlugin(): PluginDescriptor {
	return {
		id: "moon-ai",
		displayName: "Moon AI 写作助手",
		description: "使用 Cloudflare Workers AI 生成标题、摘要、标签和润色建议。",
		version: "0.1.0",
		format: "standard",
		entrypoint: "./src/plugins/moon-ai-runtime.ts",
		capabilities: ["admin.editor-draft:read", "admin.editor-draft:patch"],
		editorPanels: [
			{
				id: "writing-assistant",
				title: "AI 写作助手",
				route: "editor/assist",
				collections: ["posts"],
				draft: {
					read: { fields: ["title", "content", "excerpt"] },
					patch: { fields: ["title", "excerpt"] },
				},
			},
		],
	};
}
