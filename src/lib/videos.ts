import { db } from "@/lib/db";
import { getGallery, type GalleryView } from "@/lib/cms";

/*
 * Videos page. Videos are gallery_items (kind "video" = uploaded file, "youtube" = link) with the
 * gallery category "Videos". Their Videos-page category is kept in site_settings, because the
 * gallery table only accepts its original categories (no database change needed).
 */
export const VIDEO_CATEGORIES = [
  "Media rounds",
  "Projects",
  "Endorsement & Testimonials",
  "Legislative",
  "Recognition and awards",
] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

/** site_settings key: { [gallery item id]: Videos-page category }. */
export const VIDEO_CATEGORY_KEY = "video_categories";

export type VideoItem = GalleryView & { videoCategory: string };

export const isVideo = (g: { kind: string }) => g.kind === "video" || g.kind === "youtube";

export async function getVideoCategoryMap(): Promise<Record<string, string>> {
  try {
    const { data } = await db
      .from("site_settings")
      .select("value")
      .eq("key", VIDEO_CATEGORY_KEY)
      .maybeSingle();
    const v = (data as { value: unknown } | null)?.value;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export async function setVideoCategory(id: string, category: string) {
  const map = await getVideoCategoryMap();
  if (category) map[id] = category;
  else delete map[id];
  const { error } = await db
    .from("site_settings")
    .upsert({ key: VIDEO_CATEGORY_KEY, value: map }, { onConflict: "key" });
  if (error) throw error;
}

/** Every published video, in the CMS order, with its Videos-page category. */
export async function getVideos(): Promise<VideoItem[]> {
  const [gallery, map] = await Promise.all([getGallery(), getVideoCategoryMap()]);
  return gallery
    .filter((g) => isVideo(g) && !g.archived)
    .map((g) => ({ ...g, videoCategory: map[g.id] ?? "" }));
}
