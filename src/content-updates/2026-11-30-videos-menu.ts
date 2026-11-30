import { db } from "@/lib/db";

/** Adds "Videos" (the new Videos page) to the News & Media menu, after Media Gallery. */
export async function applyVideosMenu(progress: (msg: string) => void) {
  progress("Adding Videos to the News & Media menu…");
  const { data, error } = await db.from("menu_items").select("id,label,parent_id,href");
  if (error) throw error;
  const rows = (data ?? []) as {
    id: string;
    label: string;
    parent_id: string | null;
    href: string | null;
  }[];
  const parent = rows.find((r) => !r.parent_id && /news\s*&\s*media/i.test(r.label));
  if (!parent) {
    progress("No “News & Media” menu found; add Videos (/videos) under Pages → Menu instead.");
    return;
  }
  if (rows.some((r) => r.parent_id === parent.id && (r.href === "/videos" || r.label === "Videos")))
    return;
  const r = await db.from("menu_items").insert({
    parent_id: parent.id,
    label: "Videos",
    href: "/videos",
    page_slug: null,
    sort_order: 25,
    visible: true,
  });
  if (r.error) throw r.error;
}
