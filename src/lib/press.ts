import { db } from "@/lib/db";

/** A news article (or video) about the Senator on another website, shown as a preview card. */
export type PressLink = {
  url: string;
  title: string;
  source: string;
  /** yyyy-mm-dd when known. */
  date: string;
  image: string;
  summary: string;
  /** Chosen in the CMS; empty = worked out from the headline. */
  category?: string;
};

export const PRESS_KEY = "press_links";

const SOURCES: Record<string, string> = {
  "punchng.com": "Punch",
  "tribuneonlineng.com": "Nigerian Tribune",
  "africanotrumpeters.com": "Africano Trumpeters",
  "dailytimesng.com": "Daily Times",
  "freshpage.com.ng": "Freshpage",
  "thenationonlineng.net": "The Nation",
  "oyoinsight.com": "Oyo Insight",
  "youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "facebook.com": "Facebook",
  "vanguardngr.com": "Vanguard",
  "guardian.ng": "The Guardian",
  "premiumtimesng.com": "Premium Times",
  "channelstv.com": "Channels TV",
  "thisdaylive.com": "ThisDay",
  "dailytrust.com": "Daily Trust",
  "leadership.ng": "Leadership",
};

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^(www|m|amp)\./, "");
  } catch {
    return "";
  }
}

export function sourceOf(url: string): string {
  const h = hostOf(url);
  return SOURCES[h] ?? h;
}

/** A readable title from the link itself, used until the real headline is fetched. */
export function titleFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter((p) => p && p !== "amp" && !/^\d+$/.test(p));
    if (parts[0] === "tag" && parts[1])
      return `More coverage: ${parts[1].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}`;
    const slug = parts[parts.length - 1] ?? "";
    if (!slug || /watch/.test(slug)) return `${sourceOf(url)} video`;
    const t = slug.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  } catch {
    return url;
  }
}

/** Canonical form for spotting the same article twice (ignores ?amp, /amp/ and trailing slash). */
export function canonicalUrl(url: string): string {
  try {
    const u = new URL(url.trim());
    u.hash = "";
    u.search = u.hostname.includes("youtube") ? `?v=${u.searchParams.get("v") ?? ""}` : "";
    u.pathname = u.pathname.replace(/\/amp\/?$/, "/").replace(/\/+$/, "");
    u.hostname = u.hostname.replace(/^(www|m|amp)\./, "");
    return u.toString();
  } catch {
    return url.trim();
  }
}

export function youtubeIdOf(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/);
  return m ? m[1]! : null;
}

export function normalizePress(v: unknown): PressLink[] {
  const list = Array.isArray(v)
    ? v
    : Array.isArray((v as { items?: unknown })?.items)
      ? (v as { items: unknown[] }).items
      : [];
  return list
    .map((x) => x as Partial<PressLink>)
    .filter((x) => typeof x.url === "string" && /^https?:\/\//.test(x.url))
    .map((x) => ({
      url: x.url!,
      title: String(x.title || titleFromUrl(x.url!)),
      source: String(x.source || sourceOf(x.url!)),
      date: String(x.date ?? ""),
      image: String(x.image ?? ""),
      summary: String(x.summary ?? ""),
      category: String(x.category ?? ""),
    }));
}

export async function getPressLinks(): Promise<PressLink[]> {
  try {
    const { data, error } = await db
      .from("site_settings")
      .select("value")
      .eq("key", PRESS_KEY)
      .maybeSingle();
    if (error) throw error;
    return normalizePress((data as { value: unknown } | null)?.value);
  } catch (err) {
    console.warn("[cms] press links", err);
    return [];
  }
}

export async function savePressLinks(items: PressLink[]) {
  const { error } = await db
    .from("site_settings")
    .upsert({ key: PRESS_KEY, value: { items } }, { onConflict: "key" });
  if (error) throw error;
}

/** The News & Media categories the office asked for. More can be added in the CMS. */
export const NEWS_CATEGORIES = [
  "Press Release",
  "Legislative Activities",
  "Constituency Projects",
  "Community Engagements",
  "Political Activities",
  "Media Interviews",
] as const;
export type NewsCategory = string;

/** site_settings key: the categories added in the CMS (string[]). */
export const NEWS_CATEGORIES_KEY = "news_categories";

/** The built-in categories followed by the ones added in the CMS. */
export function allCategories(extra: unknown): string[] {
  const added = Array.isArray(extra)
    ? extra.filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim())
    : [];
  return [...new Set<string>([...NEWS_CATEGORIES, ...added])];
}

export async function getNewsCategories(): Promise<string[]> {
  try {
    const { data } = await db
      .from("site_settings")
      .select("value")
      .eq("key", NEWS_CATEGORIES_KEY)
      .maybeSingle();
    return allCategories((data as { value: unknown } | null)?.value);
  } catch {
    return [...NEWS_CATEGORIES];
  }
}

/** Adds a category to the CMS list (no-op if it is already there). */
export async function addNewsCategory(name: string): Promise<string[]> {
  const cur = await getNewsCategories();
  const clean = name.trim();
  const added = cur.filter((c) => !(NEWS_CATEGORIES as readonly string[]).includes(c));
  if (clean && !cur.some((c) => c.toLowerCase() === clean.toLowerCase())) added.push(clean);
  const { error } = await db
    .from("site_settings")
    .upsert({ key: NEWS_CATEGORIES_KEY, value: added }, { onConflict: "key" });
  if (error) throw error;
  return allCategories(added);
}

export const categorySlug = (c: string) =>
  c
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const CATEGORY_RULES: [string, RegExp][] = [
  ["Media Interviews", /youtube\.com|youtu\.be|interview|on video|tells? (tvc|channels|arise)/i],
  [
    "Legislative Activities",
    /senate|\bbill\b|motion|budget|plenary|committee|geomatics|upgrade|public hearing|constitution amendment/i,
  ],
  [
    "Constituency Projects",
    /project|commission|empowers?|recruitment|borehole|streetlight|classroom|road|grant|farmers|laptops|years in office|days in office|transforming/i,
  ],
  ["Community Engagements", /stakeholders?|community|town hall|security|visit|courtesy|meets?\b/i],
];

/** A media-coverage story's category: the one chosen in the CMS, or worked out from the headline. */
export function categoryOf(it: {
  title: string;
  url?: string;
  source?: string;
  category?: string;
}): NewsCategory {
  if (it.category?.trim()) return it.category.trim();
  const text = `${it.title} ${it.url ?? ""} ${it.source ?? ""}`;
  return CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] ?? "Political Activities";
}

/*
 * The news_posts table only accepts its four original categories ('Senate floor', 'Constituency',
 * '2027 Campaign trail', 'Media coverage'). The category chosen in the CMS is kept in site_settings
 * (by story web address) and the table gets the nearest original value.
 */
export const NEWS_POST_CATEGORY_KEY = "news_post_categories";

/** The nearest value the news_posts table accepts. */
export function dbCategory(category: string): string {
  if (/legislat|senate/i.test(category)) return "Senate floor";
  if (/political|campaign/i.test(category)) return "2027 Campaign trail";
  if (/media/i.test(category)) return "Media coverage";
  return "Constituency";
}

export async function getPostCategoryMap(): Promise<Record<string, string>> {
  try {
    const { data } = await db
      .from("site_settings")
      .select("value")
      .eq("key", NEWS_POST_CATEGORY_KEY)
      .maybeSingle();
    const v = (data as { value: unknown } | null)?.value;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Records a story's chosen category (and drops the entry under its old web address). */
export async function setPostCategory(slug: string, category: string, oldSlug?: string) {
  const map = await getPostCategoryMap();
  if (oldSlug && oldSlug !== slug) delete map[oldSlug];
  map[slug] = category;
  const { error } = await db
    .from("site_settings")
    .upsert({ key: NEWS_POST_CATEGORY_KEY, value: map }, { onConflict: "key" });
  if (error) throw error;
}

/** The office's own news posts (press releases), by their CMS category. */
export function postCategory(category: string, title: string, chosen?: string): NewsCategory {
  if (chosen?.trim()) return chosen.trim();
  const c = (category ?? "").trim();
  // Categories from before the office's list.
  if (/^senate( floor)?$/i.test(c)) return "Legislative Activities";
  if (/^constituency$/i.test(c)) return "Constituency Projects";
  if (/campaign/i.test(c)) return "Political Activities";
  if (/^media( coverage)?$/i.test(c)) return "Media Interviews";
  if (/^community$/i.test(c)) return "Community Engagements";
  if (c) return c;
  return categoryOf({ title });
}
