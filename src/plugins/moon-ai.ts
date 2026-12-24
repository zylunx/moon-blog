import type { PluginDescriptor } from "emdash";
import {
	DEFAULT_WORKERS_AI_MODEL,
	MODEL_OPTIONS,
	THINKING_OPTIONS,
} from "./moon-ai-options";

export function moonAiPlugin(): PluginDescriptor {
	return {
		id: "moon-ai",
		displayName: "Moon AI 写作助手",
		description:
			"使用 Cloudflare Workers AI 或任意 OpenAI 兼容接口生成标题、摘要、标签和润色建议。",
		version: "0.2.0",
		format: "standard",
		entrypoint: "./src/plugins/moon-ai-runtime.ts",
		capabilities: [
			"admin.editor-draft:read",
			"admin.editor-draft:patch",
			"network:request:unrestricted",
		],
		settingsSchema: {
			provider: {
				type: "select",
				label: "模型来源",
				description: "使用 Cloudflare Workers AI 内置绑定，或任意 OpenAI 兼容的第三方接口。",
				default: "workers-ai",
				options: [
					{ value: "workers-ai", label: "Cloudflare Workers AI（内置绑定）" },
					{
						value: "openai-compatible",
						label: "OpenAI 兼容接口（第三方 Base URL + API Key）",
					},
				],
			},
			model: {
				type: "select",
				label: "模型",
				description:
					"Workers AI 使用的模型；使用第三方接口时请选择「自定义模型 ID」并在下方填写。",
				default: DEFAULT_WORKERS_AI_MODEL,
				options: MODEL_OPTIONS,
			},
			customModel: {
				type: "string",
				label: "自定义模型 ID",
				description:
					"模型选择「自定义模型 ID」或使用第三方接口时填写，例如 deepseek-chat、gpt-4o-mini、qwen-plus。",
			},
			thinking: {
				type: "select",
				label: "思考强度",
				description:
					"「默认」不发送思考参数。Workers AI 内置模型会按各自能力自动适配：DeepSeek 支持关闭/低/高/最高（中映射为高），Qwen 支持低/中/高/最高（高与最高映射为 xhigh，关闭用 enable_thinking=false），GLM 仅支持开启/关闭思考；不支持思考的模型会忽略此项。第三方接口直接发送 reasoning_effort，不兼容时请改回「默认」，或用下方额外参数按服务商文档配置。",
				default: "default",
				options: THINKING_OPTIONS,
			},
			temperature: {
				// Stored as text because EmDash's number setting renders an input
				// without a decimal `step`, which blocks values like 0.7.
				type: "string",
				label: "温度（Temperature）",
				description:
					"0 到 2 之间的数字，可填小数（如 0.7），越高越发散，越低越稳定；留空则不发送，使用模型默认值。部分推理模型不支持自定义温度。",
			},
			baseUrl: {
				type: "url",
				label: "第三方 Base URL",
				description:
					"仅第三方接口使用。填写到 /v1 一级，例如 https://api.deepseek.com/v1 或 https://api.openai.com/v1，插件会自动拼接 /chat/completions。",
				placeholder: "https://api.deepseek.com/v1",
			},
			apiKey: {
				type: "secret",
				label: "第三方 API Key",
				description:
					"仅第三方接口使用。以加密形式保存，需要配置 EMDASH_ENCRYPTION_KEY，保存后不再显示明文。",
			},
			extraParams: {
				type: "string",
				label: "额外请求参数（JSON，可选）",
				description:
					'合并进模型请求体，用于服务商特有参数，例如 {"enable_thinking": true} 或 {"chat_template_kwargs": {"enable_thinking": false}}。不要填写 model、messages。',
				multiline: true,
			},
		},
		editorPanels: [
			{
				id: "writing-assistant",
				title: "✨ AI 写作助手",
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
