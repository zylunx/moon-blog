import assert from "node:assert/strict";
const origin = "http://localhost:4321";
const routes = [
	"/",
	"/archives/",
	"/hot/",
	"/must-read/",
	"/tags/",
	"/categories/",
	"/rss/",
	"/equipment/",
	"/about/",
	"/link/",
	"/recentcomments/",
	"/update/",
	"/stats/",
	"/cc/",
	"/cookies/",
	"/search?q=Astro",
	"/posts",
	"/rss.xml",
	"/nonexistent-404-test",
];
const overview = await fetch(origin + "/api/overview?section=categories").then((r) => r.json());
assert.ok(overview.stats && Array.isArray(overview.recent));
assert.ok(!JSON.stringify(overview).includes("author_email"));
if (overview.recent.length) routes.push("/posts/" + encodeURIComponent(overview.recent[0].slug));
const home = await fetch(origin).then((r) => r.text());
for (const section of ["tags", "categories"]) {
	const slug = home.match(new RegExp('href="/' + section + '/([^/"]+)/"'))?.[1];
	if (slug)
		routes.push(
			"/" + section + "/" + slug + "/",
			"/" + section.slice(0, -1).replace("categorie", "category") + "/" + slug,
		);
}
for (let index = 0; index < routes.length; index += 4)
	await Promise.all(
		routes.slice(index, index + 4).map(async (path) => {
			const res = await fetch(origin + path),
				html = await res.text();
			assert.equal(res.status, path.endsWith("404-test") ? 404 : 200, path);
			assert.doesNotMatch(html, /<title>Error<\/title>/, path);
			assert.match(html, path === "/rss.xml" ? /<rss / : /id="mast"/, path);
			console.log(res.status, path);
		}),
	);
async function send(path, body, site = origin) {
	return fetch(origin + path, {
		method: "POST",
		headers: { origin: site, "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
}
assert.equal((await send("/api/chat", { question: "" })).status, 400);
assert.equal((await send("/api/chat", { question: "Moon" }, "https://example.invalid")).status, 403);
assert.equal((await send("/api/chat", { question: "Moon" }).then((r) => r.json())).search, "Moon");
assert.equal((await send("/api/visit", { slug: "__invalid-moon-post__" })).status, 404);
console.log("本地页面、统计和离线问答检查通过");
