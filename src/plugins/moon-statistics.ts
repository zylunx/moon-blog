import { definePlugin } from "emdash";
export function createPlugin() {
	return definePlugin({
		id: "moon-statistics",
		version: "1.0.0",
		capabilities: [],
		admin: {
			settingsSchema: {
				enabled: { type: "boolean", label: "记录匿名页面访问", default: true },
			},
		},
	});
}
