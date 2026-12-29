import { definePlugin } from "emdash";
export function createPlugin() {
	return definePlugin({
		id: "moon-community",
		version: "1.0.0",
		capabilities: ["users:read"],
		admin: {
			settingsSchema: {
				application: { type: "string", label: "友链申请留言模板", multiline: true },
				showFaces: { type: "boolean", label: "显示已审核评论的昵称头像", default: true },
			},
		},
		hooks: {
			"comment:moderate": {
				exclusive: true,
				handler: async () => ({ status: "pending" as const, reason: "所有公开留言由站长审核" }),
			},
		},
	});
}
