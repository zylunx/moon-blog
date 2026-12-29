import type { APIRoute } from "astro";
import { database, live, response } from "../../utils/metrics";
export const GET: APIRoute = async () => {
	const db = await database();
	const slug = await db
		.prepare("SELECT slug FROM ec_posts p WHERE " + live + " ORDER BY random() LIMIT 1")
		.first<string>("slug");
	return response({ slug });
};
