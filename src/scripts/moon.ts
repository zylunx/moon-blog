const $ = <T extends HTMLElement = HTMLElement>(s: string, scope: Document | HTMLElement = document) =>
	scope.querySelector<T>(s);
const all = <T extends HTMLElement = HTMLElement>(s: string, scope: Document | HTMLElement = document) =>
	Array.from(scope.querySelectorAll<T>(s));
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "") => {
	const node = document.createElement(tag);
	node.textContent = text;
	return node;
};
const link = (href: string, text: string) => {
	const a = el("a", text);
	a.href = href;
	return a;
};
const postPath = (slug: string) => "/posts/" + encodeURIComponent(slug);
const root = document.documentElement;
const slug = document.body.dataset.post;
const get = (key: string) => {
	try {
		return localStorage.getItem("moon." + key);
	} catch {
		return null;
	}
};
const save = (key: string, value: string) => {
	try {
		localStorage.setItem("moon." + key, value);
	} catch {}
};
let timer = 0;
function toast(message: string) {
	const node = $("#toast")!;
	node.textContent = message;
	node.hidden = false;
	clearTimeout(timer);
	timer = window.setTimeout(() => (node.hidden = true), 2400);
}
function openDialog(id: string) {
	const d = $<HTMLDialogElement>("#" + id);
	if (!d) return;
	if (!d.open) {
		$("dialog[open]")?.closest("dialog")?.close();
		d.showModal();
	}
	$("input", d)?.focus();
}
async function post(
	path: string,
	value: unknown,
): Promise<{
	answer?: string;
	search?: string;
	sources?: { title: string; slug: string }[];
	views?: number;
}> {
	return (
		await fetch("/api/" + path, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(value),
		})
	).json() as Promise<{
		answer?: string;
		search?: string;
		sources?: { title: string; slug: string }[];
		views?: number;
	}>;
}
all<HTMLDialogElement>("dialog").forEach((d) =>
	d.addEventListener("click", (e) => {
		const box = d.getBoundingClientRect();
		if (
			e.target === d &&
			(e.clientX < box.left ||
				e.clientX > box.right ||
				e.clientY < box.top ||
				e.clientY > box.bottom)
		)
			d.close();
	}),
);
const now = new Date().getHours();
const hello = $("#hello");
if (hello)
	hello.textContent =
		now < 6
			? "夜深了，早点休息吧"
			: now < 12
				? "早上好，今天也要开心"
				: now < 18
					? "下午的工作开始啦"
					: "晚上好，放松一下吧";
if (slug) save("read." + slug, "1");
all("[data-story]").forEach((a) => {
	if (get("read." + a.dataset.story)) $("[data-unread]", a)?.remove();
});
root.classList.toggle("hide-aside", get("aside") === "1");
let keys = get("keys") !== "off";
const menu = $("#context")!;
let selection = "";
document.addEventListener("contextmenu", (e) => {
	if (
		e.shiftKey ||
		!(e.target instanceof Element) ||
		e.target.closest("input,textarea,dialog,[contenteditable],img,video,audio,a") ||
		matchMedia("(pointer:coarse)").matches
	)
		return;
	e.preventDefault();
	selection = window.getSelection()?.toString() ?? "";
	menu.hidden = false;
	menu.style.left = Math.max(0, Math.min(innerWidth - menu.offsetWidth - 8, e.clientX)) + "px";
	menu.style.top = Math.max(0, Math.min(innerHeight - menu.offsetHeight - 8, e.clientY)) + "px";
});
const bar = $("#mast")!,
	progress = $(".progress")!;
function scrollState() {
	const past = scrollY > 70;
	bar.classList.toggle("scrolled", past);
	progress.hidden = !past;
	progress.textContent = String(
		Math.min(100, Math.round((scrollY * 100) / Math.max(1, root.scrollHeight - innerHeight))),
	);
	menu.hidden = true;
}
scrollState();
addEventListener("scroll", scrollState, { passive: true });
const slides = all(".slide");
let current = 0;
function slide(index: number) {
	current = (index + slides.length) % slides.length;
	slides.forEach((s, i) => {
		s.classList.toggle("active", current === i);
		s.tabIndex = current === i ? 0 : -1;
		s.setAttribute("aria-hidden", String(i !== current));
	});
	all("[data-slide]").forEach((s, i) => s.classList.toggle("active", current === i));
}
if (slides.length > 1) {
	const host = $(".carousel")!;
	if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
		setInterval(() => {
			if (!document.hidden && !host.matches(":hover,:focus-within") && !$("dialog[open]"))
				slide(current + 1);
		}, 5800);
	let x = 0;
	host.addEventListener("touchstart", (e) => (x = e.touches[0].clientX), { passive: true });
	host.addEventListener("touchend", (e) => {
		const dx = x - e.changedTouches[0].clientX;
		if (Math.abs(dx) > 45) slide(current - Math.sign(dx));
	});
}
const prose = $("[data-post-content]");
const toc = $(".toc");
if (prose) {
	const headings = all("h2,h3", prose);
	if (toc && headings.length) {
		toc.hidden = false;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const e of entries)
					if (e.isIntersecting)
						all("a", toc).forEach((a) =>
							a.classList.toggle("current", a.getAttribute("href") === "#" + e.target.id),
						);
			},
			{ rootMargin: "-8% 0px -62%" },
		);
		headings.forEach((h, i) => {
			h.id ||= "chapter-" + i;
			const a = link("#" + h.id, h.innerText);
			if (h.tagName === "H3") a.style.paddingLeft = "14px";
			toc.appendChild(a);
			observer.observe(h);
		});
	}
	all("pre", prose).forEach((pre) => {
		const code = pre.innerText;
		const b = el("button", "复制");
		b.onclick = () => copy(code);
		pre.appendChild(b);
	});
	const pic = $<HTMLImageElement>(".post-hero img");
	if (!pic && $(".post-hero .art"))
		$("#post")!.style.setProperty(
			"--accent",
			getComputedStyle($(".post-hero .art")!).getPropertyValue("--tint"),
		);
	if (pic && !$("#post")?.dataset.color)
		pic.decode()
			.then(() => {
				const canvas = el("canvas");
				canvas.width = canvas.height = 12;
				const ctx = canvas.getContext("2d")!;
				ctx.drawImage(pic, 0, 0, 12, 12);
				const pixels = ctx.getImageData(0, 0, 12, 12).data;
				const rgb = [0, 0, 0];
				for (let i = 0; i < pixels.length; i += 4)
					for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c];
				$("#post")!.style.setProperty(
					"--accent",
					"rgb(" + rgb.map((n) => Math.round(n / 210)).join(",") + ")",
				);
			})
			.catch(() => {});
}
function comment(text: string, parent?: string) {
	const field = $<HTMLTextAreaElement>("#comments textarea");
	if (!field) {
		toast("此页没有开放留言");
		return;
	}
	const form = field.form!;
	$("[name=parentId]", form)?.remove();
	$(".cancel-reply", form)?.remove();
	if (parent) {
		const id = el("input");
		id.type = "hidden";
		id.name = "parentId";
		id.value = parent;
		const cancel = el("button", "取消回复");
		cancel.type = "button";
		cancel.className = "cancel-reply";
		cancel.onclick = () => {
			id.remove();
			cancel.remove();
		};
		form.insertBefore(id, form.firstChild);
		form.insertBefore(cancel, id);
	}
	field.value = text + field.value;
	field.focus();
	field.scrollIntoView({ block: "center" });
}
$("#comments form")?.addEventListener("reset", () => $(".cancel-reply")?.click());
all(".ec-comment[data-comment-id]").forEach((c) => {
	const b = el("button", "回复");
	b.onclick = () => comment("", c.dataset.commentId);
	$(".ec-comment-header", c)?.appendChild(b);
});
async function copy(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast("已复制");
	} catch {
		toast("浏览器无法访问剪贴板");
	}
}
const player = $<HTMLAudioElement>("#player audio");
function play(audio?: HTMLAudioElement | null) {
	if (!audio) return toast("暂无音频");
	if (audio.paused) audio.play().catch(() => toast("音频暂时不可用"));
	else audio.pause();
}
let speaking = false;
function speak() {
	if (!prose || !("speechSynthesis" in window)) return toast("此页或浏览器不支持朗读");
	speechSynthesis.cancel();
	speaking = !speaking;
	const btn = $('[data-action="speak"]')!;
	btn.textContent = speaking ? "■ 停止朗读" : "▶ 全文朗读";
	if (!speaking) return;
	const lines = prose.innerText.match(/[^。！？\n]{1,120}[。！？]?/g) ?? [];
	function next() {
		if (!speaking) return;
		const line = lines.shift();
		if (!line) {
			speaking = false;
			btn.textContent = "▶ 全文朗读";
			return;
		}
		const utter = new SpeechSynthesisUtterance(line);
		utter.lang = "zh-CN";
		utter.onend = next;
		speechSynthesis.speak(utter);
	}
	next();
}
addEventListener("pagehide", () => {
	if (speaking) speechSynthesis.cancel();
});
async function act(action: string, button?: HTMLElement) {
	switch (action) {
		case "top":
			scrollTo(0, 0);
			break;
		case "more":
			$(".categories nav")?.scrollBy({ left: 260 });
			break;
		case "copy":
			await copy(selection || location.href);
			break;
		case "quote":
			comment(selection ? "> " + selection + "\n" : "");
			break;
		case "apply":
			comment(button?.dataset.template ?? "");
			break;
		case "theme": {
			const dark =
				root.classList.contains("dark") ||
				(!root.classList.contains("light") && matchMedia("(prefers-color-scheme:dark)").matches);
			root.classList.remove("light", "dark");
			const theme = dark ? "light" : "dark";
			root.classList.add(theme);
			document.cookie = "theme=" + theme + "; path=/; max-age=31536000; SameSite=Lax";
			break;
		}
		case "keys":
			keys = !keys;
			save("keys", keys ? "on" : "off");
			if (button) button.textContent = keys ? "快捷键已开启" : "快捷键已关闭";
			break;
		case "aside":
			save("aside", root.classList.toggle("hide-aside") ? "1" : "0");
			$("#control")?.closest("dialog")?.close();
			break;
		case "random": {
			const item = (await fetch("/api/random").then((r) => r.json())) as { slug?: string };
			if (item.slug) location.href = postPath(item.slug);
			else toast("暂无文章");
			break;
		}
		case "friend": {
			const links = all<HTMLAnchorElement>("[data-friend][href]:not([hidden])");
			if (links.length) links[Math.floor(Math.random() * links.length)].click();
			else toast("暂无可访问的友链");
			break;
		}
		case "share":
			if (navigator.share) await navigator.share({ title: document.title, url: location.href });
			else await copy(location.href);
			break;
		case "speak":
			speak();
			break;
		case "lang": {
			const use = get("traditional") !== "1";
			save("traditional", use ? "1" : "0");
			if (use) translate();
			else location.reload();
			break;
		}
	}
}
document.addEventListener("click", (e) => {
	menu.hidden = true;
	if (!(e.target instanceof Element)) return;
	const target = e.target.closest("button");
	if (target) {
		const d = target.dataset;
		if (d.open) openDialog(d.open);
		if (d.close !== undefined) target.closest("dialog")?.close();
		if (d.action) act(d.action, target).catch(() => toast("操作未完成"));
		if (d.slide !== undefined) slide(Number(d.slide));
		if (d.step) slide(current + Number(d.step));
		if (d.track && player) {
			player.src = d.track;
			play(player);
		}
		if (d.days || d.period) {
			target.parentElement
				?.querySelectorAll("button")
				.forEach((b) => b.classList.toggle("active", b === target));
			if (d.days) loadOverview(d.days);
			if (d.period) draw(d.period);
		}
	}
	if (e.target instanceof HTMLImageElement && e.target.closest(".prose")) {
		e.preventDefault();
		$<HTMLImageElement>("#lightbox img")!.src = e.target.currentSrc;
		openDialog("lightbox");
	}
});
addEventListener("keydown", (e) => {
	if (e.key === "Escape") menu.hidden = true;
	if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]"))
		return;
	const key = e.key.toLowerCase();
	if (keys && (e.ctrlKey || e.metaKey) && ["k", "f"].includes(key)) {
		e.preventDefault();
		openDialog("find");
		return;
	}
	if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || (!keys && key !== "k")) return;
	if (key === "a") openDialog("control");
	if (key === "h") location.href = "/";
	if (key === "l") location.href = "/link/";
	if (key === "c") openDialog("ask");
	if (key === "m") openDialog("player");
	if (key === "p") play($(".listen audio"));
	if (key === "d") act("theme");
	if (key === "k") act("keys");
	if (key === "t") speak();
});
$(".filter")?.addEventListener("input", (e) =>
	all("[data-friend]").forEach(
		(a) =>
			(a.hidden = !a.innerText
				.toLowerCase()
				.includes((e.target as HTMLInputElement).value.toLowerCase())),
	),
);
all<HTMLFormElement>(".question").forEach(
	(form) =>
		(form.onsubmit = async (e) => {
			e.preventDefault();
			const input = $<HTMLInputElement>("input", form)!;
			const question = input.value.trim();
			if (!question) return;
			openDialog("ask");
			const answer = $("#answer")!;
			answer.textContent = "正在查找本站文章…";
			const buttons = all<HTMLButtonElement>(".question button");
			buttons.forEach((b) => (b.disabled = true));
			try {
				const data = await post("chat", { question, slug });
				answer.textContent = data.answer || "暂时无法回答。";
				for (const source of data.sources ?? [])
					answer.appendChild(link(postPath(source.slug), source.title));
				if (data.search)
					answer.appendChild(
						link("/search?q=" + encodeURIComponent(question), "搜索「" + question + "」 ↗"),
					);
			} catch {
				answer.textContent = "请求失败，请稍后重试。";
			} finally {
				buttons.forEach((b) => (b.disabled = false));
			}
		}),
);

type Item = {
	title: string;
	slug: string;
	author?: string;
	body?: string;
	content_id?: string;
	collection?: string;
	id?: string;
	term?: string;
	views?: number;
};
type Metric = { day?: string; month?: string; pv: number; uv: number };
type Overview = {
	daily: Metric[];
	monthly: Metric[];
	calendar: { day: string; n: number }[];
	stats: Record<string, number>;
	topics?: Item[];
	faces: boolean;
	recent: Item[];
	hot: Item[];
	comments: Item[];
	must: Item[];
};
let summary: Overview;
const iso = (d: Date) => d.toISOString().slice(0, 10);
function draw(period: string) {
	const chart = $("#chart");
	if (!chart || !summary) return;
	chart.replaceChildren();
	const month = period === "month";
	const rows = month ? summary.monthly : summary.daily;
	const series = Array.from({ length: month ? 12 : 30 }, (_, i) => {
		const d = new Date();
		if (month) {
			d.setUTCDate(1);
			d.setUTCMonth(d.getUTCMonth() + i - 11);
		} else d.setUTCDate(d.getUTCDate() + i - 29);
		const key = iso(d).slice(0, month ? 7 : 10);
		return { key, ...rows.find((r) => (month ? r.month : r.day) === key) };
	});
	const max = Math.max(1, ...rows.map((r) => r.pv));
	for (const r of series) {
		const bar = el("div");
		bar.title = r.key + " · PV " + (r.pv ?? 0) + " · UV " + (r.uv ?? 0);
		bar.tabIndex = 0;
		bar.onfocus = bar.onmouseenter = () => {
			$("#range")!.innerText = bar.title;
		};
		for (const n of [r.pv, r.uv]) {
			const b = el("i");
			b.style.height = ((n ?? 0) * 100) / max + "%";
			bar.appendChild(b);
		}
		chart.appendChild(bar);
	}
	$("#range")!.innerText = series[0].key + " — " + series.at(-1)!.key;
}
function renderFeed(host: HTMLElement, items: Item[], limit: number) {
	host.replaceChildren();
	if (!items.length) {
		host.appendChild(el("small", "暂无记录"));
		return;
	}
	for (const row of items.slice(0, limit)) {
		const path = row.collection === "community" ? "/" + row.slug + "/" : postPath(row.slug);
		const a = link(path + (row.author ? "#comment-" + row.id : ""), "");
		a.appendChild(
			el("span", row.author ? row.author + " · " + row.body + " — " + row.title : row.title),
		);
		if (row.views && host.id === "ranking") a.appendChild(el("small", row.views + " 次阅读"));
		host.appendChild(a);
	}
}
async function loadOverview(days = "1") {
	try {
		const section = location.pathname.split("/")[1];
		const r = await fetch(
			"/api/overview?days=" +
				days +
				(["tags", "categories"].includes(section) ? "&section=" + section : ""),
		);
		if (!r.ok) throw Error();
		summary = (await r.json()) as Overview;
		all("[data-feed]").forEach((host) => {
			const key = host.dataset.feed as "recent" | "hot" | "comments" | "must";
			renderFeed(host, summary[key], host.id ? 50 : 5);
		});
		for (const host of all("[data-stats]")) {
			host.replaceChildren();
			for (const [label, value] of Object.entries(summary.stats)) {
				const line = el("div", label);
				line.appendChild(el("strong", String(value)));
				host.appendChild(line);
			}
		}
		if (summary.faces)
			all("[data-faces]").forEach((host) => {
				const names = new Set(
					summary.comments
						.filter((c) => c.content_id === host.dataset.faces)
						.map((c) => c.author),
				);
				host.replaceChildren();
				for (const name of Array.from(names).slice(0, 6)) {
					const face = el("span", Array.from(name ?? "")[0]);
					face.title = name ?? "";
					host.appendChild(face);
				}
			});
		all("[data-term]").forEach((host) =>
			renderFeed(
				host,
				(summary.topics ?? []).filter((t) => t.term === host.dataset.term),
				4,
			),
		);
		if ($("#years")) all("#years a:not(:first-child)").forEach((el) => el.remove());
		const calendar = new Map(summary.calendar.map((x) => [x.day, x.n]));
		const years = new Map<string, number>();
		for (const [key, n] of calendar) {
			const y = key.slice(0, 4);
			years.set(y, (years.get(y) || 0) + n);
		}
		for (const [year, n] of Array.from(years).reverse()) {
			const yearLink = link("?year=" + year, year);
			if (new URLSearchParams(location.search).get("year") === year) yearLink.className = "active";
			$("#years")?.appendChild(yearLink);
			$("#annual")?.appendChild(el("p", year + " 年 · " + n + " 篇"));
		}
		const heat = $("#heat")!;
		heat.replaceChildren();
		for (let i = 181; i >= 0; i--) {
			const key = iso(new Date(Date.now() - i * 86400000)),
				n = calendar.get(key) ?? 0;
			const cell = el("i");
			cell.title = key + " · " + n + " 篇";
			if (n) {
				cell.style.background = "var(--accent)";
				cell.style.opacity = String(Math.min(0.4 + n * 0.2, 1));
			}
			heat.appendChild(cell);
		}
		draw("day");
		if (get("traditional") === "1") translate();
	} catch {
		all("[data-feed],[data-stats]").forEach((host) => (host.innerText = "数据暂不可用"));
	}
}
async function translate() {
	const pairs = (await import("./traditional")).default;
	const map = new Map<string, string>();
	for (let i = 0; i < pairs.length; i += 2) map.set(pairs[i], pairs[i + 1]);
	const tree = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let n = tree.nextNode(); n; n = tree.nextNode()) {
		if (!n.parentElement?.closest("script,style,pre,code,textarea,[contenteditable]"))
			n.textContent = n.textContent?.replace(/[一-鿿]/g, (c) => map.get(c) ?? c) ?? "";
	}
	root.lang = "zh-Hant";
}
if (!location.search.includes("preview"))
	post("visit", { slug: slug ?? "" })
		.then((data) => {
			const v = $("[data-views]");
			if (v && data.views) {
				v.hidden = false;
				v.innerText = data.views + " 次阅读";
			}
		})
		.catch(() => {});
loadOverview();
export {};

const query = $<HTMLInputElement>("#find input");
let pending: AbortController | undefined;
let debounce = 0;
query?.addEventListener("input", () => {
	const out = $("#suggest")!;
	out.replaceChildren();
	pending?.abort();
	clearTimeout(debounce);
	const q = query.value.trim().slice(0, 100);
	if (!q) return;
	const controller = (pending = new AbortController());
	debounce = window.setTimeout(async () => {
		try {
			const r = await fetch("/search?q=" + encodeURIComponent(q), { signal: controller.signal });
			const page = new DOMParser().parseFromString(await r.text(), "text/html");
			if (controller.signal.aborted) return;
			const results = all<HTMLAnchorElement>(".result__link", page).slice(0, 6);
			for (const hit of results) {
				const a = link(hit.pathname, hit.textContent?.trim() ?? "");
				a.className = "row";
				out.appendChild(a);
			}
			if (!results.length) out.textContent = "没有匹配的文章";
		} catch {
			if (!controller.signal.aborted) out.textContent = "请按回车查看搜索结果";
		}
	}, 320);
});
