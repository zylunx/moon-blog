import { definePlugin, type RouteContext } from "emdash";
import { env } from "virtual:emdash/env";
import type { PluginContext } from "emdash/plugin";
import {
	CUSTOM_MODEL_VALUE,
	DEFAULT_WORKERS_AI_MODEL,
	MODEL_OPTIONS,
	THINKING_OPTIONS,
	THINKING_VALUES,
	WORKERS_AI_MODELS,
	type MoonAiProvider,
	type MoonAiThinking,
} from "./moon-ai-options";
const MAX_SOURCE_LENGTH = 12_000;

type Action = "title" | "excerpt" | "tags" | "polish";

type DraftSnapshot = {
	fields?: Record<string, unknown>;
};

type EditorInput = {
	type?: string;
	action_id?: string;
	draft?: DraftSnapshot;
};

type ChatMessage = { role: "system" | "user"; content: string };

type WorkersAiBinding = {
	run(model: string, input: Record<string, unknown>): Promise<unknown>;
};

type ResolvedConfig = {
	provider: MoonAiProvider;
	model: string;
	thinking: MoonAiThinking;
	temperature: number | null;
	baseUrl: string;
	apiKey: string;
	extraParams: Record<string, unknown>;
};

/** Error whose message is safe and useful to show directly in the editor UI. */
class AiError extends Error {}

function errorMessage(error: unknown): string {
	if (error instanceof Error && error.message) return error.message;
	if (typeof error === "string" && error) return error;
	return "未知错误";
}

function userFacingError(error: unknown): string {
	const message = errorMessage(error);
	const name = error instanceof Error ? error.name : "";
	if (
		name === "PluginSettingEncryptionError" ||
		name === "EmDashSecretsError" ||
		message.includes("EMDASH_ENCRYPTION_KEY")
	) {
		return "无法读取插件设置中的 API Key，请确认已配置 EMDASH_ENCRYPTION_KEY 且与保存密钥时一致。";
	}
	return error instanceof AiError ? message : `AI 生成失败：${message}`;
}

function plainText(value: unknown): string {
	if (typeof value === "string") return value;
	if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join("\n");
	if (!value || typeof value !== "object") return "";
	const record = value as Record<string, unknown>;
	if (typeof record.text === "string") return record.text;
	if (record.children) return plainText(record.children);
	return Object.values(record).map(plainText).filter(Boolean).join(" ");
}

function sourceText(fields: Record<string, unknown>): string {
	const title = typeof fields.title === "string" ? fields.title : "";
	const content = plainText(fields.content);
	const excerpt = typeof fields.excerpt === "string" ? fields.excerpt : "";
	return [`标题：${title}`, `摘要：${excerpt}`, `正文：${content}`]
		.join("\n")
		.slice(0, MAX_SOURCE_LENGTH);
}

function actionFrom(input: EditorInput): Action | null {
	const map: Record<string, Action> = {
		generate_title: "title",
		generate_excerpt: "excerpt",
		generate_tags: "tags",
		polish: "polish",
	};
	return input.type === "block_action" && input.action_id ? (map[input.action_id] ?? null) : null;
}

function instructionFor(action: Action): string {
	const instruction: Record<Action, string> = {
		title: "生成 3 个适合中文个人博客的标题，每行一个，不要编号，不要解释。",
		excerpt: "生成一段 80 到 140 字的中文文章摘要，只输出摘要正文。",
		tags: "建议 5 个中文标签，用逗号分隔，只输出标签，不要井号，不要解释。",
		polish: "指出这篇文章最值得改进的 3 个地方，并给出具体改写建议。使用简洁中文。",
	};
	return instruction[action];
}

function messagesFor(action: Action, fields: Record<string, unknown>): ChatMessage[] {
	return [
		{
			role: "system",
			content: "你是 Moon 博客的中文编辑助手。只根据提供的文章内容工作，不要捏造事实。",
		},
		{
			role: "user",
			content: `${instructionFor(action)}\n\n文章内容：\n${sourceText(fields)}`,
		},
	];
}

// ---------------------------------------------------------------------------
// Response text extraction
// ---------------------------------------------------------------------------

function textFromContent(content: unknown): string {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return content
			.map((part) => {
				if (typeof part === "string") return part;
				if (part && typeof part === "object") {
					const record = part as Record<string, unknown>;
					if (typeof record.text === "string") return record.text;
					if (typeof record.content === "string") return record.content;
				}
				return "";
			})
			.join("");
	}
	if (content && typeof content === "object") {
		const record = content as Record<string, unknown>;
		if (typeof record.text === "string") return record.text;
	}
	return "";
}

/**
 * Normalise the text from the shapes returned across Workers AI and
 * OpenAI-compatible endpoints:
 * - `{ response: "..." }` (Workers AI prompt-style models, e.g. Llama 3.3)
 * - `{ choices: [{ message: { content } }] }` (chat completions, also the
 *   newer Workers AI models such as GLM / Qwen / DeepSeek)
 * - `{ output_text }` or `{ output: [{ content: [{ text }] }] }` (Responses API)
 * - `{ result: ... }` (Workers AI REST wrapper, when proxied through a gateway)
 */
function extractResponseText(payload: unknown): string {
	if (!payload) return "";
	if (typeof payload === "string") return payload.trim();
	if (typeof payload !== "object") return "";
	const record = payload as Record<string, unknown>;

	if (typeof record.response === "string" && record.response.trim()) {
		return record.response.trim();
	}

	if (Array.isArray(record.choices)) {
		for (const choice of record.choices) {
			if (!choice || typeof choice !== "object") continue;
			const entry = choice as Record<string, unknown>;
			const message = entry.message;
			if (message && typeof message === "object") {
				const text = textFromContent((message as Record<string, unknown>).content);
				if (text.trim()) return text.trim();
			}
			const direct = textFromContent(entry.text);
			if (direct.trim()) return direct.trim();
		}
	}

	if (typeof record.output_text === "string" && record.output_text.trim()) {
		return record.output_text.trim();
	}
	if (Array.isArray(record.output)) {
		const parts: string[] = [];
		for (const item of record.output) {
			if (!item || typeof item !== "object") continue;
			const content = (item as Record<string, unknown>).content;
			if (typeof content === "string") {
				parts.push(content);
			} else if (Array.isArray(content)) {
				for (const part of content) {
					if (!part || typeof part !== "object") continue;
					const text = (part as Record<string, unknown>).text;
					if (typeof text === "string") parts.push(text);
				}
			}
		}
		const joined = parts.join("").trim();
		if (joined) return joined;
	}

	if (record.result && typeof record.result === "object") {
		const inner = extractResponseText(record.result);
		if (inner) return inner;
	}
	return "";
}

function providerErrorDetail(payload: unknown): string | null {
	if (!payload || typeof payload !== "object") return null;
	const record = payload as Record<string, unknown>;
	const error = record.error;
	if (typeof error === "string" && error) return error.slice(0, 300);
	if (error && typeof error === "object") {
		const message = (error as Record<string, unknown>).message;
		if (typeof message === "string" && message) return message.slice(0, 300);
	}
	if (typeof record.message === "string" && record.message) return record.message.slice(0, 300);
	return null;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function parseExtraParams(raw: string | null): Record<string, unknown> {
	const text = raw?.trim();
	if (!text) return {};
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		throw new AiError("「额外请求参数」不是有效的 JSON，请检查插件设置。");
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
		throw new AiError('「额外请求参数」必须是一个 JSON 对象，例如 {"enable_thinking": true}。');
	}
	return parsed as Record<string, unknown>;
}

function parseTemperature(raw: unknown): number | null {
	if (raw === null || raw === undefined) return null;
	const text =
		typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
	if (!text) return null;
	const value = Number(text);
	if (!Number.isFinite(value) || value < 0 || value > 2) {
		throw new AiError(
			"「温度（Temperature）」设置无效：请填写 0 到 2 之间的数字（如 0.7），或留空使用模型默认值。",
		);
	}
	return value;
}

function resolveModel(provider: MoonAiProvider, model: string, customModel: string): string {
	if (provider === "openai-compatible") {
		if (!customModel) {
			throw new AiError("使用第三方接口时，请在插件设置中填写「自定义模型 ID」。");
		}
		return customModel;
	}
	if (model === CUSTOM_MODEL_VALUE) {
		if (!customModel) {
			throw new AiError("模型选择了「自定义模型 ID」，请在插件设置中填写具体的模型 ID。");
		}
		return customModel;
	}
	return model || DEFAULT_WORKERS_AI_MODEL;
}

async function readConfig(ctx: PluginContext): Promise<ResolvedConfig> {
	const [
		providerRaw,
		modelRaw,
		customModelRaw,
		thinkingRaw,
		temperatureRaw,
		baseUrlRaw,
		apiKeyRaw,
		extraParamsRaw,
	] = await Promise.all([
		ctx.settings.get<unknown>("provider"),
		ctx.settings.get<unknown>("model"),
		ctx.settings.get<unknown>("customModel"),
		ctx.settings.get<unknown>("thinking"),
		ctx.settings.get<unknown>("temperature"),
		ctx.settings.get<unknown>("baseUrl"),
		ctx.settings.get<unknown>("apiKey"),
		ctx.settings.get<unknown>("extraParams"),
	]);

	const provider: MoonAiProvider =
		providerRaw === "openai-compatible" ? "openai-compatible" : "workers-ai";
	const customModel = typeof customModelRaw === "string" ? customModelRaw.trim() : "";
	const model = resolveModel(
		provider,
		typeof modelRaw === "string" ? modelRaw.trim() : "",
		customModel,
	);
	const thinking = THINKING_VALUES.includes(thinkingRaw as MoonAiThinking)
		? (thinkingRaw as MoonAiThinking)
		: "default";
	const temperature = parseTemperature(temperatureRaw);

	return {
		provider,
		model,
		thinking,
		temperature,
		baseUrl: typeof baseUrlRaw === "string" ? baseUrlRaw.trim() : "",
		apiKey: typeof apiKeyRaw === "string" ? apiKeyRaw.trim() : "",
		extraParams: parseExtraParams(typeof extraParamsRaw === "string" ? extraParamsRaw : null),
	};
}

// ---------------------------------------------------------------------------
// Model calls
// ---------------------------------------------------------------------------

/** Qwen 3.8 27B accepts low / medium / xhigh only; `high` and `max` map to xhigh. */
const QWEN_REASONING_EFFORT = {
	low: "low",
	medium: "medium",
	high: "xhigh",
	max: "xhigh",
} as const;

function mergeChatTemplateKwargs(
	input: Record<string, unknown>,
	kwargs: Record<string, unknown>,
): void {
	const existing = input.chat_template_kwargs;
	input.chat_template_kwargs = {
		...(existing && typeof existing === "object" && !Array.isArray(existing)
			? (existing as Record<string, unknown>)
			: {}),
		...kwargs,
	};
}

/**
 * Add each Workers AI model's supported thinking controls to the request.
 * Doing this per model keeps us honest: for example GLM-4.7-Flash only has an
 * on/off switch (no effort levels), and Qwen uses `xhigh` instead of `high`.
 */
function applyWorkersAiThinking(
	input: Record<string, unknown>,
	model: string,
	thinking: MoonAiThinking,
): void {
	if (thinking === "default") return;
	const known = WORKERS_AI_MODELS.find((option) => option.value === model);

	switch (known?.thinking ?? "effort") {
		case "none":
			return;
		case "toggle":
			mergeChatTemplateKwargs(input, { enable_thinking: thinking !== "none" });
			return;
		case "qwen":
			if (thinking === "none") {
				mergeChatTemplateKwargs(input, { enable_thinking: false });
				return;
			}
			input.reasoning_effort =
				QWEN_REASONING_EFFORT[thinking as keyof typeof QWEN_REASONING_EFFORT];
			return;
		case "deepseek":
			input.reasoning_effort = thinking === "medium" ? "high" : thinking;
			return;
		case "effort":
			// Custom model IDs are passed through as-is; the user knows what they picked.
			input.reasoning_effort = thinking;
			return;
	}
}

async function runWorkersAi(config: ResolvedConfig, messages: ChatMessage[]): Promise<string> {
	const binding = (env as Record<string, unknown> | undefined)?.AI as WorkersAiBinding | undefined;
	if (!binding || typeof binding.run !== "function") {
		throw new AiError(
			"未检测到 Cloudflare Workers AI 绑定（AI）。请在 cloudflare.config.ts 中启用 AI 绑定，或在插件设置中改用第三方接口。",
		);
	}

	const input: Record<string, unknown> = {
		...config.extraParams,
		messages,
	};
	if (config.temperature !== null) input.temperature = config.temperature;
	applyWorkersAiThinking(input, config.model, config.thinking);

	const result = await binding.run(config.model, input);
	const text = extractResponseText(result);
	if (!text) throw new AiError("模型没有返回可用文本。");
	return text;
}

function chatCompletionsUrl(raw: string): string {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new AiError("「第三方 Base URL」不是有效的 URL，请检查插件设置。");
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") {
		throw new AiError("「第三方 Base URL」必须以 https:// 或 http:// 开头。");
	}
	const base = url.href.replace(/\/+$/, "");
	return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

function cleanErrorSnippet(raw: string): string {
	const text = raw
		.replace(/<style[\s\S]*?<\/style>/gi, " ")
		.replace(/<script[\s\S]*?<\/script>/gi, " ")
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return text.slice(0, 200);
}

async function runOpenAiCompatible(
	config: ResolvedConfig,
	messages: ChatMessage[],
	ctx: PluginContext,
): Promise<string> {
	if (!config.baseUrl) throw new AiError("请先在插件设置中填写「第三方 Base URL」。");
	if (!config.apiKey) throw new AiError("请先在插件设置中填写「第三方 API Key」。");
	if (!ctx.http) {
		throw new AiError("插件缺少 network:request:unrestricted 权限，无法调用第三方接口。");
	}

	const endpoint = chatCompletionsUrl(config.baseUrl);
	const body: Record<string, unknown> = {
		...config.extraParams,
		model: config.model,
		messages,
		stream: false,
	};
	if (config.temperature !== null) body.temperature = config.temperature;
	if (config.thinking !== "default") body.reasoning_effort = config.thinking;

	let response: Response;
	try {
		response = await ctx.http.fetch(endpoint, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${config.apiKey}`,
			},
			body: JSON.stringify(body),
		});
	} catch (error) {
		throw new AiError(`无法连接第三方接口：${errorMessage(error)}`);
	}

	const raw = await response.text();
	let payload: unknown = null;
	if (raw) {
		try {
			payload = JSON.parse(raw);
		} catch {
			payload = null;
		}
	}

	if (!response.ok) {
		const detail =
			providerErrorDetail(payload) || cleanErrorSnippet(raw) || "无响应内容";
		throw new AiError(`第三方接口返回 ${response.status}：${detail}`);
	}

	const text = extractResponseText(payload);
	if (!text) {
		throw new AiError("第三方接口没有返回可用文本，请检查 Base URL 和模型 ID 是否正确。");
	}
	return text;
}

async function runAi(
	action: Action,
	fields: Record<string, unknown>,
	config: ResolvedConfig,
	ctx: PluginContext,
): Promise<string> {
	const messages = messagesFor(action, fields);
	return config.provider === "openai-compatible"
		? runOpenAiCompatible(config, messages, ctx)
		: runWorkersAi(config, messages);
}

// ---------------------------------------------------------------------------
// Block Kit response helpers
// ---------------------------------------------------------------------------

function assistantBlocks(
	result?: { action: Action; text: string },
	error?: string,
): Record<string, unknown>[] {
	const blocks: Record<string, unknown>[] = [
		{ type: "header", text: "✨ AI 写作助手" },
		{
			type: "section",
			text: "选择一个操作。标题和摘要可以应用到当前草稿，标签与润色会显示为建议。",
		},
		{
			type: "actions",
			elements: [
				{ type: "button", action_id: "generate_title", label: "生成标题", style: "primary" },
				{ type: "button", action_id: "generate_excerpt", label: "生成摘要" },
				{ type: "button", action_id: "generate_tags", label: "建议标签" },
				{ type: "button", action_id: "polish", label: "润色建议" },
			],
		},
	];
	if (result) {
		const label =
			result.action === "title"
				? "标题候选"
				: result.action === "excerpt"
					? "摘要候选"
					: result.action === "tags"
						? "标签建议"
						: "润色建议";
		blocks.push({ type: "divider" });
		blocks.push({ type: "section", text: `${label}\n\n${result.text}` });
	} else if (error) {
		blocks.push({ type: "divider" });
		blocks.push({ type: "section", text: `⚠️ 生成失败\n\n${error}` });
	}
	return blocks;
}

function pickTitle(text: string): string | undefined {
	for (const rawLine of text.split(/\r?\n/)) {
		let line = rawLine.trim().replace(/^#{1,6}\s*/, "").trim();
		// Run cleanup twice so nested forms like `**1. 标题**` or `1. "标题"` are fully unwrapped.
		for (let pass = 0; pass < 2; pass++) {
			line = line
				.replace(/^\*\*(.+)\*\*$/, "$1")
				.replace(/^(["'“‘「『])(.+)(["'”’」』])$/, "$2")
				.replace(/^(?:[-*•·]\s+|\d+[.、)）]\s+|\d+、\s*)/, "")
				.trim();
		}
		if (line) return line;
	}
	return undefined;
}

function patchFor(action: Action, text: string): Record<string, unknown> | undefined {
	if (action === "title") {
		const title = pickTitle(text);
		return title
			? {
					type: "editor-draft-patch",
					operations: [{ op: "set", field: "title", value: title }],
				}
			: undefined;
	}
	if (action === "excerpt") {
		return { type: "editor-draft-patch", operations: [{ op: "set", field: "excerpt", value: text }] };
	}
	return undefined;
}

export function createPlugin() {
	return definePlugin({
		id: "moon-ai",
		version: "0.2.0",
		capabilities: [
			"admin.editor-draft:read",
			"admin.editor-draft:patch",
			"network:request:unrestricted",
		],
		admin: {
			settingsSchema: {
				provider: {
					type: "select",
					label: "模型来源",
					default: "workers-ai",
					options: [
						{ value: "workers-ai", label: "Cloudflare Workers AI（内置绑定）" },
						{ value: "openai-compatible", label: "OpenAI 兼容接口" },
					],
				},
				model: { type: "select", label: "模型", default: DEFAULT_WORKERS_AI_MODEL, options: MODEL_OPTIONS },
				customModel: { type: "string", label: "自定义模型 ID" },
				thinking: { type: "select", label: "思考强度", default: "default", options: THINKING_OPTIONS },
				temperature: { type: "string", label: "温度（Temperature）" },
				baseUrl: { type: "url", label: "第三方 Base URL", placeholder: "https://api.deepseek.com/v1" },
				apiKey: { type: "secret", label: "第三方 API Key" },
				extraParams: { type: "string", label: "额外请求参数（JSON，可选）", multiline: true },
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
		},
		routes: {
			"editor/assist": {
				permission: "content:read",
				handler: async (ctx: RouteContext<EditorInput>) => {
					const input = (ctx.input ?? {}) as EditorInput;
					const action = actionFrom(input);
					if (!action) return { blocks: assistantBlocks() };
					const fields = input.draft?.fields;
					if (!fields) return { blocks: assistantBlocks(), toast: { type: "info", message: "请先点击操作，编辑器会读取当前草稿。" } };
					try {
						const config = await readConfig(ctx);
						const text = await runAi(action, fields, config, ctx);
						return { blocks: assistantBlocks({ action, text }), patch: patchFor(action, text), toast: { type: "success", message: "AI 建议已生成，请检查后应用。" } };
					} catch (error) {
						ctx.log.error("generation failed", { message: errorMessage(error) });
						const message = userFacingError(error);
						return { blocks: assistantBlocks(undefined, message), toast: { type: "error", message } };
					}
				},
			},
		},
	});
}
