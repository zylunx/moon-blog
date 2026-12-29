// EmDash dev-only setup. Never send a local development session to a remote host.
const origin = "http://localhost:4321";
const base = origin + "/_emdash/api/";
let cookie = "";
async function api(path, method = "GET", body) {
	const res = await fetch(base + path, {
		method,
		redirect: "error",
		headers: { origin, cookie, "Content-Type": "application/json", "X-EmDash-Request": "1" },
		body: JSON.stringify(body),
	});
	if (!cookie)
		cookie = res.headers
			.getSetCookie()
			.map((v) => v.split(";")[0])
			.join("; ");
	const payload = await res.json();
	if (!res.ok) throw new Error(path + " " + res.status + " " + JSON.stringify(payload.error));
	return payload.data;
}
import { readFile } from "node:fs/promises";
const seed = JSON.parse(await readFile(new URL("../seed/seed.json", import.meta.url), "utf8"));
await api("setup/dev-bypass");
const collections = (await api("schema/collections")).items;
for (const definition of seed.collections) {
	const { fields, commentsEnabled, ...collection } = definition;
	if (!collections.some((c) => c.slug === collection.slug))
		await api("schema/collections", "POST", collection);
	const path = "schema/collections/" + collection.slug + "/fields";
	const present = (await api(path)).items;
	for (const field of fields) {
		const old = present.find((f) => f.slug === field.slug);
		if (!old) await api(path, "POST", field);
		else if (old.type !== field.type)
			throw Error(collection.slug + "." + field.slug + " 类型不匹配，请检查本地模型");
	}
}
for (const slug of ["posts", "community"]) {
	await api("schema/collections/" + slug, "PUT", {
		commentsEnabled: true,
		commentsModeration: "all",
		commentsAutoApproveUsers: false,
	});
}
console.log("本地互动页面已初始化，所有新评论须审核。");

if (process.argv.includes("--demo")) {
	const examples = [
		[
			"moonlight",
			"在城市里拍月亮，先把曝光降下来",
			"相机默认会把夜空提亮，月亮往往只剩一片白。",
			"锁定对焦",
			"长按月亮锁定焦点，再往下拉曝光，直到能看清月海的轮廓。把手机靠在围栏上，用两秒倒计时拍摄。",
		],
		[
			"astro-notes",
			"用 Astro 写博客，哪些交互需要 JavaScript？",
			"从文章目录到图片预览，我给每个交互划了一条边界。",
			"让正文先到达",
			"标题、正文和链接都在服务器渲染。浏览器只负责追踪当前章节，点击图片时再打开灯箱。",
		],
		[
			"reading",
			"重新整理书桌之后，我留下了三样东西",
			"一盏灯，一本正在看的书，一张空白纸。",
			"把书摊开",
			"离开书桌时把书留在下一页。第二天只要坐下就能接着读，省去重新挑书的时间。",
		],
		[
			"color",
			"让文章封面决定页面颜色",
			"封面里的主色可以延伸到标题栏，不过要先保证文字清晰。",
			"把颜色压暗",
			"白字遇到浅色背景很容易看不清。让背景叠一层深色渐变，在无封面时使用统一的主题色。",
		],
		[
			"offline",
			"断网时也能写作的本地工作流",
			"把素材、笔记和预览服务留在本地，写完再发布。",
			"先准备素材",
			"按文章建立目录，图片和草稿放在一起。网络恢复后先上传媒体，再复查文内链接。",
		],
		[
			"window",
			"傍晚六点，窗前的蓝色时刻",
			"太阳落下之后，天色还会在蓝与灰之间停留一会儿。",
			"等一盏灯亮起",
			"选一扇朝西的窗户，固定构图。每隔两分钟拍一次，等街灯亮起，再比较天空和建筑的亮度。",
		],
	];
	const list = await api("content/posts?limit=100");
	for (const [i, [slug, title, excerpt, h, body]] of examples.entries()) {
		const existing = list.items?.find((p) => p.slug === slug);
		if (existing) continue;
		const entry = await api("content/posts", "POST", {
			slug,
			taxonomies: {
				category: [["notes", "development", "notes", "design", "development", "notes"][i]],
				tag: [["creativity", "webdev", "opinion", "creativity", "tools", "opinion"][i]],
			},
			data: {
				title,
				excerpt,
				is_featured: i < 4,
				feature_order: i,
				is_original: true,
				is_must_read: i % 2 === 0,
				content: [excerpt, h, body].map((text, n) => ({
					_type: "block",
					_key: "b" + n,
					style: n === 1 ? "h2" : "normal",
					markDefs: [],
					children: [{ _type: "span", _key: "s" + n, text, marks: [] }],
				})),
			},
		});
		const id = entry.id ?? entry.entry?.id ?? entry.item?.id;
		if (!id) throw new Error(Object.keys(entry).join());
		await api("content/posts/" + id + "/publish", "POST", {
			publishedAt: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
		});
		console.log("本地示例", slug);
	}
}
