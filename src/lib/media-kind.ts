import { youtubeId } from "@/lib/cms";

/** What a news photo entry holds: a photo, an uploaded video file, or a YouTube video. */
export type MediaKind = "image" | "video" | "youtube";

export function mediaKind(url: string): MediaKind {
  if (youtubeId(url)) return "youtube";
  if (/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url)) return "video";
  return "image";
}
