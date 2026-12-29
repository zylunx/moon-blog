import type { APIRoute } from "astro";
import { getPluginSettings } from "emdash";
import { database, identity, day, sameSite, live, response } from "../../utils/metrics";
export const POST: APIRoute = async ({ request }) => {
	if (
		!sameSite(request) ||
		!request.headers.has("content-length") ||
		Number(request.headers.get("content-length")) > 1024
	)
		return response({}, 403);
	if (
		request.headers.get("dnt") === "1" ||
		(await getPluginSettings("moon-statistics")).enabled === false
	)
		return response({});
	const payload = (await request.json().catch(() => null)) as { slug?: unknown } | null;
	if (typeof payload?.slug !== "string" || payload.slug.length > 256) return response({}, 400);
	const db = await database();
	const entry = payload.slug
		? await db
				.prepare("SELECT id FROM ec_posts p WHERE " + live + " AND slug=?")
				.bind(payload.slug)
				.first<string>("id")
		: "";
	if (entry === null) return response({}, 404);
	const today = day(),
		visitor = await identity(db, request, today.slice(0, 7));
	const sql =
		"INSERT INTO moon_visits VALUES(?,?,?,1) ON CONFLICT(day,entry,visitor) DO UPDATE SET views=views+1 WHERE views<100";
	const [, total] = await db.batch<{ views: number }>([
		db.prepare(sql).bind(today, entry, visitor),
		db.prepare("SELECT SUM(views) AS views FROM moon_visits WHERE entry=?").bind(entry),
	]);
	return response({ views: total.results[0]?.views });
};
