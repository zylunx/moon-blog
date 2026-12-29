import type { APIRoute } from "astro";
import { getPluginSettings } from "emdash";
import { database, day, live } from "../../utils/metrics";
// Only published public metadata is exposed. Always resolve titles against the live revision.
const title = "coalesce(json_extract(r.data,'$.title'),p.title)";
const join = " LEFT JOIN revisions r ON r.id=p.live_revision_id ";
const publicPosts = " FROM ec_posts p " + join + " WHERE " + live;
const commentSource =
	" FROM _emdash_comments c LEFT JOIN ec_posts p ON c.collection='posts' AND p.id=c.content_id LEFT JOIN ec_community u ON c.collection='community' AND c.content_id=u.id " +
	join +
	" WHERE c.status='approved' AND ((" +
	live +
	") OR (u.status='published' AND u.deleted_at IS NULL AND u.published_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND u.slug IN ('link','equipment','about')))";
export const GET: APIRoute = async ({ url }) => {
	const db = await database();
	const days = [1, 30, 365].includes(Number(url.searchParams.get("days")))
		? Number(url.searchParams.get("days"))
		: 1;
	const section = url.searchParams.get("section");
	const query = (sql: string, ...args: string[]) => db.prepare(sql).bind(...args);
	const recent = "SELECT p.slug," + title + " title" + publicPosts;
	const sql = [
		query(recent + " ORDER BY p.published_at DESC LIMIT 5"),
		query(recent + " AND p.is_must_read=1 ORDER BY p.published_at DESC LIMIT 5"),
		query(
			"SELECT p.slug," +
				title +
				" title,sum(v.views) views FROM moon_visits v JOIN ec_posts p ON p.id=v.entry " +
				join +
				" WHERE " +
				live +
				" AND v.day>=? GROUP BY p.id ORDER BY views DESC LIMIT 50",
			day(days - 1),
		),
		query(
			"SELECT c.collection,c.content_id,c.id,c.author_name author,substr(c.body,1,140) body,coalesce(p.slug,u.slug) slug,coalesce(" +
				title +
				",u.title) title,c.created_at" +
				commentSource +
				" ORDER BY c.created_at DESC LIMIT 50",
		),
		query("SELECT count(*) total,min(p.published_at) since" + publicPosts),
		query("SELECT count(*) total" + commentSource),
		query(
			"SELECT substr(p.published_at,1,10) day,count(*) n" +
				publicPosts +
				" GROUP BY day ORDER BY day",
		),
		query(
			"SELECT day,sum(views) pv,count(distinct visitor) uv FROM moon_visits WHERE day>=? GROUP BY day ORDER BY day",
			day(29),
		),
		query(
			"SELECT substr(day,1,7) month,sum(views) pv,count(distinct visitor) uv FROM moon_visits WHERE day>=? GROUP BY month ORDER BY month",
			day(365).slice(0, 7),
		),
		query(
			"SELECT count(*) n FROM taxonomies WHERE name='category' UNION ALL SELECT count(*) n FROM taxonomies WHERE name='tag'",
		),
		query(
			"SELECT coalesce(sum(length(json_extract(span.value,'$.text'))),0) words FROM ec_posts p " +
				join +
				", json_each(coalesce(json_extract(r.data,'$.content'),p.content,'[]')) block, json_each(block.value,'$.children') span WHERE " +
				live +
				" AND json_extract(span.value,'$._type')='span'",
		),
	];
	if (section === "tags" || section === "categories")
		sql.push(
			query(
				"SELECT * FROM (SELECT t.id term,p.slug," +
					title +
					" title,row_number() OVER(PARTITION BY t.id ORDER BY p.published_at DESC) n FROM content_taxonomies ct JOIN taxonomies t ON t.id=ct.taxonomy_id JOIN ec_posts p ON p.id=ct.entry_id " +
					join +
					" WHERE " +
					live +
					" AND ct.collection='posts' AND t.name=?) WHERE n<=4",
				section === "tags" ? "tag" : "category",
			),
		);
	const [
		recentRows,
		must,
		hot,
		comments,
		totals,
		count,
		calendar,
		daily,
		monthly,
		terms,
		words,
		topics,
	] = (await db.batch<Record<string, string | number>>(sql)).map((x) => x.results);
	const today = daily.find((r) => r.day === day());
	const stats = {
		文章总数: totals[0].total,
		全站字数: words[0].words,
		分类: terms[0].n,
		标签: terms[1].n,
		评论总数: count[0].total,
		今日访问: today?.pv ?? 0,
	};
	const settings = await getPluginSettings("moon-community");
	return Response.json(
		{
			recent: recentRows,
			must,
			hot,
			comments,
			calendar,
			daily,
			monthly,
			stats,
			topics,
			faces: settings.showFaces !== false,
		},
		{ headers: { "Cache-Control": "public,max-age=30" } },
	);
};
