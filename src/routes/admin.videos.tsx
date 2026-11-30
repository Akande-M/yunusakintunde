import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Video, Youtube } from "lucide-react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { youtubeId, youtubeThumb } from "@/lib/cms";
import { siteUrl } from "@/lib/asset-url";
import { getVideoCategoryMap, setVideoCategory, VIDEO_CATEGORIES } from "@/lib/videos";
import { MAX_VIDEO_MB, uploadMedia } from "@/components/admin/upload";
import {
  abtn,
  Badge,
  ConfirmButton,
  EditDialog,
  errMsg,
  Field,
  inputCls,
  PageTitle,
  Spinner,
} from "@/components/admin/kit";

export const Route = createFileRoute("/admin/videos")({
  component: VideosAdmin,
});

type Row = {
  id: string;
  kind: "image" | "youtube" | "video";
  url: string;
  thumbnail_url: string | null;
  caption: string;
  alt: string;
  published: boolean;
  sort_order: number;
};
type Item = Row & { videoCategory: string };

const thumbOf = (i: Row) =>
  siteUrl(i.thumbnail_url) || (i.kind === "youtube" ? (youtubeThumb(i.url) ?? "") : "");

function CategorySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">No category (shows under All only)</option>
      {VIDEO_CATEGORIES.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
}

function VideosAdmin() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [filter, setFilter] = useState("All");
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [uploadCat, setUploadCat] = useState<string>(VIDEO_CATEGORIES[0]);
  const [ytOpen, setYtOpen] = useState(false);
  const [yt, setYt] = useState({ url: "", caption: "", category: VIDEO_CATEGORIES[0] as string });
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [res, map] = await Promise.all([
      db
        .from("gallery_items")
        .select("id,kind,url,thumbnail_url,caption,alt,published,sort_order")
        .in("kind", ["video", "youtube"])
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      getVideoCategoryMap(),
    ]);
    if (res.error) toast.error(errMsg(res.error));
    setItems(((res.data as Row[]) ?? []).map((r) => ({ ...r, videoCategory: map[r.id] ?? "" })));
  }, []);
  useEffect(() => void load(), [load]);

  async function insert(row: Partial<Row>, category: string) {
    const top = Math.min(0, ...(items ?? []).map((i) => i.sort_order)) - 10;
    const { data, error } = await db
      .from("gallery_items")
      // "Videos" is the gallery category; the Videos-page category is filed separately.
      .insert({ ...row, category: "Videos", published: true, sort_order: top })
      .select("id")
      .single();
    if (error) throw error;
    if (category) await setVideoCategory((data as { id: string }).id, category);
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    let done = 0;
    for (const f of Array.from(files)) {
      setBusy(`Uploading ${f.name}… keep this tab open`);
      try {
        const url = await uploadMedia(f, "gallery");
        const caption = f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        await insert({ kind: "video", url, caption, alt: caption }, uploadCat);
        done++;
      } catch (e) {
        toast.error(`${f.name}: ${errMsg(e)}`);
      }
    }
    setBusy(null);
    if (fileRef.current) fileRef.current.value = "";
    if (done)
      toast.success(`${done} video${done > 1 ? "s" : ""} added. Add titles with the pencil icon.`);
    void load();
  }

  async function addYoutube() {
    if (!youtubeId(yt.url)) {
      toast.error("That doesn't look like a YouTube link.");
      return;
    }
    setSaving(true);
    try {
      await insert(
        { kind: "youtube", url: yt.url.trim(), caption: yt.caption.trim(), alt: yt.caption.trim() },
        yt.category,
      );
      toast.success("YouTube video added");
      setYtOpen(false);
      setYt({ url: "", caption: "", category: yt.category });
      void load();
    } catch (e) {
      toast.error(errMsg(e));
    }
    setSaving(false);
  }

  async function saveEdit() {
    if (!editing) return;
    setSaving(true);
    const { id, caption, published, thumbnail_url, videoCategory } = editing;
    const { error } = await db
      .from("gallery_items")
      .update({ caption, alt: caption, published, thumbnail_url })
      .eq("id", id);
    if (!error) {
      try {
        await setVideoCategory(id, videoCategory);
      } catch (e) {
        toast.error(errMsg(e));
      }
    }
    setSaving(false);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success("Saved");
    setEditing(null);
    void load();
  }

  async function move(item: Item, dir: -1 | 1) {
    if (!items) return;
    const list = items.map((x, i) => ({ ...x, sort_order: i * 10 }));
    const i = list.findIndex((x) => x.id === item.id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i]!.sort_order, list[j]!.sort_order] = [list[j]!.sort_order, list[i]!.sort_order];
    setItems([...list].sort((a, b) => a.sort_order - b.sort_order));
    await Promise.all(
      list.map((x) => db.from("gallery_items").update({ sort_order: x.sort_order }).eq("id", x.id)),
    );
  }

  async function toggle(item: Item) {
    const { error } = await db
      .from("gallery_items")
      .update({ published: !item.published })
      .eq("id", item.id);
    if (error) toast.error(errMsg(error));
    void load();
  }

  async function remove(item: Item) {
    const { error } = await db.from("gallery_items").delete().eq("id", item.id);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    await setVideoCategory(item.id, "").catch(() => undefined);
    toast.success("Video removed");
    void load();
  }

  const shown = (items ?? []).filter(
    (i) => filter === "All" || (filter === "none" ? !i.videoCategory : i.videoCategory === filter),
  );

  return (
    <>
      <PageTitle
        title="Videos"
        sub={`Videos on the Videos page (News & Media → Videos), in tabs by category. Upload a video file (over ${MAX_VIDEO_MB} MB it is made smaller automatically first; keep the tab open) or paste a YouTube link, which is best for long videos. Videos also appear under “Videos” on the Media gallery page.`}
      />

      <div className="mb-6 rounded-sm border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <Field label="Category for new videos">
            <CategorySelect value={uploadCat} onChange={setUploadCat} />
          </Field>
          <button
            type="button"
            className={`${abtn.primary} mb-4`}
            disabled={!!busy}
            onClick={() => fileRef.current?.click()}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Video className="size-4" />}{" "}
            Upload videos
          </button>
          <button
            type="button"
            className={`${abtn.outline} mb-4`}
            disabled={!!busy}
            onClick={() => {
              setYt({ url: "", caption: "", category: uploadCat });
              setYtOpen(true);
            }}
          >
            <Youtube className="size-4" /> Add YouTube link
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mov,.m4v"
            multiple
            hidden
            onChange={(e) => void uploadFiles(e.target.files)}
          />
        </div>
        {busy && <p className="text-[13px] font-semibold text-accent-deep">{busy}</p>}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {["All", ...VIDEO_CATEGORIES, "none"].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`rounded-full border px-3 py-1.5 text-[12.5px] font-semibold ${
              filter === c
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary"
            }`}
          >
            {c === "none" ? "No category" : c}{" "}
            <span className="opacity-70">
              {c === "All"
                ? (items ?? []).length
                : (items ?? []).filter((i) =>
                    c === "none" ? !i.videoCategory : i.videoCategory === c,
                  ).length}
            </span>
          </button>
        ))}
      </div>

      {!items ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <p className="rounded-sm border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No videos here yet. Upload a video or add a YouTube link above.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-sm border border-border bg-card">
          {shown.map((it) => {
            const i = (items ?? []).indexOf(it);
            return (
              <li key={it.id} className="flex items-center gap-3 p-3">
                <span className="relative block aspect-video w-32 shrink-0 overflow-hidden rounded-sm bg-black">
                  {thumbOf(it) ? (
                    <img src={thumbOf(it)} alt="" className="size-full object-cover" />
                  ) : (
                    <video
                      src={`${siteUrl(it.url)}#t=0.5`}
                      muted
                      preload="metadata"
                      className="size-full object-cover"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">
                    {it.caption || "Untitled video"}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <Badge tone="gold">{it.kind === "youtube" ? "YouTube" : "Video file"}</Badge>
                    <Badge tone={it.videoCategory ? "green" : "neutral"}>
                      {it.videoCategory || "No category"}
                    </Badge>
                    {!it.published && <Badge>Hidden</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1">
                  <button
                    className={abtn.icon}
                    aria-label="Move up"
                    disabled={i <= 0 || filter !== "All"}
                    onClick={() => void move(it, -1)}
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    className={abtn.icon}
                    aria-label="Move down"
                    disabled={i >= (items ?? []).length - 1 || filter !== "All"}
                    onClick={() => void move(it, 1)}
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  <button
                    className={abtn.icon}
                    aria-label={it.published ? "Hide" : "Show"}
                    title={it.published ? "Hide from the website" : "Show on the website"}
                    onClick={() => void toggle(it)}
                  >
                    {it.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </button>
                  <button
                    className={abtn.icon}
                    aria-label="Edit"
                    onClick={() => setEditing({ ...it })}
                  >
                    <Pencil className="size-4" />
                  </button>
                  <ConfirmButton
                    label="Delete"
                    title="Delete this video?"
                    description="It will be removed from the Videos and Media pages."
                    onConfirm={() => remove(it)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <EditDialog
        open={!!editing}
        title="Edit video"
        onClose={() => setEditing(null)}
        onSave={() => void saveEdit()}
        saving={saving}
      >
        {editing && (
          <>
            <Field
              label="Title"
              hint="Shown under the video, e.g. “Senator Akintunde on TVC’s Your View”."
            >
              <input
                className={inputCls}
                value={editing.caption}
                onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
              />
            </Field>
            <Field label="Category (tab on the Videos page)">
              <CategorySelect
                value={editing.videoCategory}
                onChange={(v) => setEditing({ ...editing, videoCategory: v })}
              />
            </Field>
            {editing.kind === "video" && (
              <Field
                label="Cover image link (optional)"
                hint="Shown before the video plays. Leave empty to use a frame from the video."
              >
                <input
                  className={inputCls}
                  value={editing.thumbnail_url ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, thumbnail_url: e.target.value || null })
                  }
                />
              </Field>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.published}
                onChange={(e) => setEditing({ ...editing, published: e.target.checked })}
              />
              Show on the website
            </label>
          </>
        )}
      </EditDialog>

      <EditDialog
        open={ytOpen}
        title="Add a YouTube video"
        onClose={() => setYtOpen(false)}
        onSave={() => void addYoutube()}
        saving={saving}
      >
        <Field label="YouTube link *" hint="Copy it from the Share button on YouTube.">
          <input
            className={inputCls}
            placeholder="https://youtu.be/…"
            value={yt.url}
            onChange={(e) => setYt({ ...yt, url: e.target.value })}
          />
        </Field>
        {youtubeThumb(yt.url) && (
          <img
            src={youtubeThumb(yt.url)!}
            alt=""
            className="mb-4 aspect-video w-full rounded-sm object-cover"
          />
        )}
        <Field label="Title">
          <input
            className={inputCls}
            value={yt.caption}
            onChange={(e) => setYt({ ...yt, caption: e.target.value })}
          />
        </Field>
        <Field label="Category (tab on the Videos page)">
          <CategorySelect value={yt.category} onChange={(v) => setYt({ ...yt, category: v })} />
        </Field>
      </EditDialog>
    </>
  );
}
