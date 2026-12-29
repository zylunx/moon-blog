import {
	getTaxonomyTermsWithCacheHint,
	getSiteSettingsWithCacheHint,
	getMenuWithCacheHint,
	getPluginSettings,
	getEmDashCollection,
} from "emdash";
import { resolveBlogSiteIdentity } from "./site-identity";
import type { AstroGlobal } from "astro";
export function safeLink(raw: unknown) {
	if (typeof raw !== "string" || /[\s\\]/.test(raw)) return "";
	return /^(https?:\/\/|\/(?!\/)|#)/i.test(raw) ? raw : "";
}
export const pathFor = (slug: string) => "/posts/" + encodeURIComponent(slug);
export const date = (d: Date | null | undefined) => d?.toISOString().slice(0, 10) ?? "";
export function stamp(d: Date | null | undefined) {
	if (!d) return "";
	const n = Math.floor((Date.now() - d.getTime()) / 86400000);
	return n === 0 ? "今天" : n > 0 && n < 7 ? n + "天前" : date(d).slice(5).replace("-", "/");
}
export async function site(astro: AstroGlobal) {
	const [s, m, c, t, profile] = await Promise.all([
		getSiteSettingsWithCacheHint(),
		getMenuWithCacheHint("primary"),
		getTaxonomyTermsWithCacheHint("category", { includeCounts: true }),
		getTaxonomyTermsWithCacheHint("tag", { includeCounts: true }),
		getPluginSettings("moon-theme"),
	]);
	if (astro.cache?.enabled) for (const v of [s, m, c, t]) astro.cache.set(v.cacheHint);
	return {
		...resolveBlogSiteIdentity(s.data),
		menu: m.data?.items ?? [],
		categories: c.data,
		tags: t.data,
		profile,
	};
}
export type Site = Awaited<ReturnType<typeof site>>;
export async function cards(
	astro: AstroGlobal,
	type: "friends" | "equipment" | "sponsors" | "banners" | "music" | "updates",
) {
	const result = await getEmDashCollection(type, { limit: 100, orderBy: { sort_order: "asc" } });
	if (astro.cache?.enabled) astro.cache.set(result.cacheHint);
	return result.entries.map((x) => ({ ...x.data, url: safeLink(x.data.link_url) }));
}
