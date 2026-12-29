import { env } from "virtual:emdash/env";

let ready: Promise<unknown> | undefined;
export async function database() {
	const db = env?.DB as D1Database;
	if (!db) throw new Error("D1 unavailable");
	// Only the Moon tables are written here. CMS tables remain managed by EmDash.
	ready ??= db
		.batch(
			[
				"CREATE TABLE IF NOT EXISTS moon_visits(day TEXT, entry TEXT, visitor TEXT, views INTEGER NOT NULL, PRIMARY KEY(day,entry,visitor))",
				"CREATE TABLE IF NOT EXISTS moon_budget(day TEXT, visitor TEXT, used INTEGER NOT NULL, PRIMARY KEY(day,visitor))",
				"CREATE TABLE IF NOT EXISTS moon_salt(id INTEGER PRIMARY KEY, secret TEXT NOT NULL)",
				"INSERT OR IGNORE INTO moon_salt VALUES(1,hex(randomblob(32)))",
			].map((sql) => db.prepare(sql)),
		)
		.catch((e) => {
			ready = undefined;
			throw e;
		});
	await ready;
	return db;
}
export const day = (offset = 0) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
export function sameSite(r: Request) {
	return (
		r.headers.get("origin") === new URL(r.url).origin &&
		r.headers.get("content-type")?.split(";")[0] === "application/json"
	);
}
export async function identity(db: D1Database, r: Request, period: string) {
	const salt = await db.prepare("SELECT secret FROM moon_salt WHERE id=1").first<string>("secret");
	const bytes = new TextEncoder().encode(
		[salt, period, r.headers.get("cf-connecting-ip") ?? "local"].join("|"),
	);
	return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 16))
		.map((x) => x.toString(16).padStart(2, "0"))
		.join("");
}
export const live =
	"p.status='published' AND p.deleted_at IS NULL AND p.published_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export const response = (data: unknown, status = 200) =>
	Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
