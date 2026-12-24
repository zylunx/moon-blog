/**
 * Shared option lists and defaults for the Moon AI writing assistant plugin.
 *
 * This module must stay free of runtime-only imports (such as
 * `virtual:emdash/env`) so both the Astro config descriptor (`moon-ai.ts`)
 * and the plugin runtime (`moon-ai-runtime.ts`) can import it.
 */

export type MoonAiProvider = "workers-ai" | "openai-compatible";

export type MoonAiThinking = "default" | "none" | "low" | "medium" | "high" | "max";

/**
 * How a Workers AI model accepts thinking controls:
 * - `none`: model has no thinking mode; never send thinking parameters.
 * - `deepseek`: `reasoning_effort` accepts none / low / high / max.
 * - `qwen`: `reasoning_effort` accepts low / medium / xhigh; disable via
 *   `chat_template_kwargs.enable_thinking = false`.
 * - `toggle`: only an on/off switch via `chat_template_kwargs.enable_thinking`.
 * - `effort`: unknown/custom model; pass `reasoning_effort` through as-is.
 */
export type WorkersAiThinkingMode = "none" | "deepseek" | "qwen" | "toggle" | "effort";

export type WorkersAiModelOption = {
	value: string;
	label: string;
	thinking: WorkersAiThinkingMode;
};

export const DEFAULT_WORKERS_AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export const CUSTOM_MODEL_VALUE = "custom";

export const WORKERS_AI_MODELS: readonly WorkersAiModelOption[] = [
	{
		value: DEFAULT_WORKERS_AI_MODEL,
		label: "Llama 3.3 70B（默认 · 快速通用）",
		thinking: "none",
	},
	{
		value: "@cf/zai-org/glm-4.7-flash",
		label: "GLM-4.7-Flash（中文友好 · 可开关思考）",
		thinking: "toggle",
	},
	{
		value: "@cf/qwen/qwen3.8-27b",
		label: "Qwen 3.8 27B（中文友好 · 思考三档）",
		thinking: "qwen",
	},
	{
		value: "@cf/deepseek-ai/deepseek-v4.1-flash-1214",
		label: "DeepSeek V4.1 Flash（可思考 · 四档）",
		thinking: "deepseek",
	},
	{
		value: "@cf/meta/llama-4-scout-17b-16e-instruct",
		label: "Llama 4 Scout 17B",
		thinking: "none",
	},
	{
		value: "@cf/mistralai/mistral-small-3.1-24b-instruct",
		label: "Mistral Small 3.1 24B",
		thinking: "none",
	},
];

export const MODEL_OPTIONS: Array<{ value: string; label: string }> = [
	...WORKERS_AI_MODELS.map(({ value, label }) => ({ value, label })),
	{ value: CUSTOM_MODEL_VALUE, label: "自定义模型 ID（在下方填写）" },
];

export const THINKING_OPTIONS: Array<{ value: MoonAiThinking; label: string }> = [
	{ value: "default", label: "默认（不发送思考参数）" },
	{ value: "none", label: "关闭（none）" },
	{ value: "low", label: "低（low）" },
	{ value: "medium", label: "中（medium）" },
	{ value: "high", label: "高（high）" },
	{ value: "max", label: "最高（max）" },
];

export const THINKING_VALUES: readonly MoonAiThinking[] = THINKING_OPTIONS.map(
	(option) => option.value,
);
