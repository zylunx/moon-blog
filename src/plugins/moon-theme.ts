import { definePlugin } from "emdash";
export function createPlugin() {
	return definePlugin({
		id: "moon-theme",
		version: "1.0.0",
		capabilities: [],
		admin: {
			settingsSchema: {
				avatar: { type: "url", label: "作者头像地址" },
				social: { type: "url", label: "社交主页" },
				subscribe: { type: "url", label: "公众号订阅地址" },
				reward: { type: "url", label: "打赏二维码地址" },
				skills: { type: "string", label: "技能与兴趣", multiline: true },
				footer: { type: "string", label: "页脚文字" },
				showSponsors: { type: "boolean", label: "展示赞助卡片", default: true },
				showStats: { type: "boolean", label: "展示侧栏统计", default: true },
			},
		},
	});
}
