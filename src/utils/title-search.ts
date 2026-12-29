import { env } from "virtual:emdash/env";
import { live } from "./metrics";

// SQLite FTS can miss substrings inside unsegmented Chinese titles.
// Read the published title only, not any changes waiting in a draft.
export async function titleMatches(query: string, limit = 30) {
	if (!/\p{Script=Han}/u.test(query) || query.length > 220 || !env?.DB) return [];
	const db = env.DB as D1Database;
	const title = "coalesce(json_extract(r.data,'$.title'),p.title)";
	const result = await db
		.prepare(
			"SELECT p.slug," +
				title +
				" title FROM ec_posts p LEFT JOIN revisions r ON r.id=p.live_revision_id WHERE " +
				live +
				" AND instr(lower(" +
				title +
				"),lower(?))>0 ORDER BY p.published_at DESC LIMIT ?",
		)
		.bind(query, limit)
		.all<{ slug: string; title: string }>();
	return result.results;
}
