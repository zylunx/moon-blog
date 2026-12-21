import { env } from "virtual:emdash/env";
import type { SandboxedPlugin } from "emdash/plugin";

const MODEL = "@cf/meta/llama-3.1-8b-instruct";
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

type AiResult = { response?: string };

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

function promptFor(action: Action, source: string): string {
	const instruction: Record<Action, string> = {
		title: "生成 3 个适合中文个人博客的标题，每行一个，不要编号，不要解释。",
		excerpt: "生成一段 80 到 140 字的中文文章摘要，只输出摘要正文。",
		tags: "建议 5 个中文标签，用逗号分隔，只输出标签，不要井号，不要解释。",
		polish: "指出这篇文章最值得改进的 3 个地方，并给出具体改写建议。使用简洁中文。",
	};
	return [
		"你是 Moon 博客的中文编辑助手。只根据提供的文章内容工作，不要捏造事实。",
		instruction[action],
		"文章内容：",
		source,
	].join("\n\n");
}

function responseText(result: AiResult): string {
	return typeof result.response === "string" ? result.response.trim() : "";
}

function assistantBlocks(result?: { action: Action; text: string }): Record<string, unknown>[] {
	const blocks: Record<string, unknown>[] = [
		{ type: "header", text: "AI 写作助手" },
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
		blocks.push({ type: "divider" });
		blocks.push({
			type: "section",
			text: `${result.action === "title" ? "标题候选" : result.action === "excerpt" ? "摘要候选" : result.action === "tags" ? "标签建议" : "润色建议"}\n\n${result.text}`,
		});
	}
	return blocks;
}

async function runAi(action: Action, fields: Record<string, unknown>): Promise<string> {
	const binding = (env as Record<string, unknown> | undefined)?.AI as
		| { run(model: string, input: { messages: Array<{ role: string; content: string }> }): Promise<AiResult> }
		| undefined;
	if (!binding) throw new Error("Cloudflare Workers AI 绑定尚未配置");
	const result = await binding.run(MODEL, {
		messages: [{ role: "user", content: promptFor(action, sourceText(fields)) }],
	});
	const text = responseText(result);
	if (!text) throw new Error("AI 没有返回可用内容");
	return text;
}

function patchFor(action: Action, text: string): Record<string, unknown> | undefined {
	if (action === "title") {
		const title = text.split("\n").map((line) => line.replace(/^\s*[-*\d.、)]+\s*/, "").trim()).find(Boolean);
		return title ? { type: "editor-draft-patch", operations: [{ op: "set", field: "title", value: title }] } : undefined;
	}
	if (action === "excerpt") {
		return { type: "editor-draft-patch", operations: [{ op: "set", field: "excerpt", value: text }] };
	}
	return undefined;
}

const plugin: SandboxedPlugin = {
	routes: {
		"editor/assist": {
			permission: "content:read",
			handler: async (routeCtx) => {
				const input = (routeCtx.input ?? {}) as EditorInput;
				const action = actionFrom(input);
				if (!action) return { blocks: assistantBlocks() };
				const fields = input.draft?.fields;
				if (!fields) {
					return {
						blocks: assistantBlocks(),
						toast: { type: "info", message: "请先点击操作，编辑器会读取当前草稿。" },
					};
				}
				try {
					const text = await runAi(action, fields);
					return {
						blocks: assistantBlocks({ action, text }),
						patch: patchFor(action, text),
						toast: { type: "success", message: "AI 建议已生成，请检查后应用。" },
					};
				} catch (error) {
					console.error("[moon-ai] generation failed", error);
					return {
						blocks: assistantBlocks(),
						toast: { type: "error", message: "AI 暂时不可用，请检查 Cloudflare AI 绑定。" },
					};
				}
			},
		},
	},
};

export default plugin;
