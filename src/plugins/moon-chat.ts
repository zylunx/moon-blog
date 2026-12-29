import { definePlugin } from "emdash";
export function createPlugin() {
	return definePlugin({
		id: "moon-chat",
		version: "1.0.0",
		capabilities: [],
		admin: {
			settingsSchema: {
				enabled: { type: "boolean", label: "启用访客问答（需 Workers AI 绑定）", default: true },
				daily: { type: "number", label: "每日全站次数上限", min: 1, max: 20, default: 20 },
				perVisitor: {
					type: "number",
					label: "每位访客每日次数上限",
					min: 1,
					max: 5,
					default: 5,
				},
			},
		},
	});
}
