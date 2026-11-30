import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  Loader2,
  Trash2,
  Youtube,
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { toParagraphs, youtubeId, youtubeThumb } from "@/lib/cms";
import { mediaKind } from "@/lib/media-kind";
import {
  addNewsCategory,
  dbCategory,
  getNewsCategories,
  getPostCategoryMap,
  NEWS_CATEGORIES,
  postCategory,
  setPostCategory,
} from "@/lib/press";
import { MAX_VIDEO_MB, uploadMedia } from "@/components/admin/upload";
import {
  abtn,
  Badge,
  Card,
  errMsg,
  Field,
  ImageField,
  inputCls,
  Spinner,
} from "@/components/admin/kit";
import { siteUrl } from "@/lib/asset-url";

export const Route = createFileRoute("/admin/news/$id")({
  component: NewsEditor,
});

type Photo = { url: string; alt: string; caption: string };
type Post = {
  id?: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  body: string;
  hero_image_url: string | null;
  hero_alt: string;
  photos: Photo[];
  status: "draft" | "published";
  published_at: string;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/, "");

const toLocalInput = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm");

function blank(): Post {
  return {
    slug: "",
    title: "",
    summary: "",
    category: "Press Release",
    body: "",
    hero_image_url: null,
    hero_alt: "",
    photos: [],
    status: "draft",
    published_at: new Date().toISOString(),
  };
}

function NewsEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(isNew ? blank() : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [categories, setCategories] = useState<string[]>([...NEWS_CATEGORIES]);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const [ytLink, setYtLink] = useState("");
  useEffect(() => void getNewsCategories().then(setCategories), []);
  const photoInput = useRef<HTMLInputElement>(null);
  // The web address the story was loaded/saved under (its category is filed under it).
  const savedSlug = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (isNew) return;
    void Promise.all([
      db
        .from("news_posts")
        .select(
          "id,slug,title,summary,category,body,hero_image_url,hero_alt,photos,status,published_at",
        )
        .eq("id", id)
        .maybeSingle(),
      getPostCategoryMap(),
    ]).then(([{ data, error }, chosen]) => {
      if (error || !data) {
        toast.error(error ? errMsg(error) : "Story not found");
        void navigate({ to: "/admin/news" });
        return;
      }
      const d = data as Post;
      savedSlug.current = d.slug;
      setPost({
        ...d,
        // The chosen category; older stories ("Senate floor"…) show as the office's categories.
        category: postCategory(d.category, d.title, chosen[d.slug]),
        photos: Array.isArray(data.photos) ? (data.photos as Photo[]) : [],
      });
    });
  }, [id, isNew, navigate]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (!post) return <Spinner />;

  const set = <K extends keyof Post>(k: K, v: Post[K]) => {
    setDirty(true);
    setPost((p) => {
      if (!p) return p;
      const next = { ...p, [k]: v };
      if (k === "title" && !slugTouched) next.slug = slugify(String(v));
      return next;
    });
  };

  const setPhoto = (i: number, patch: Partial<Photo>) =>
    set(
      "photos",
      post.photos.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    );
  const movePhoto = (i: number, d: -1 | 1) => {
    const list = [...post.photos];
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j]!, list[i]!];
    set("photos", list);
  };

  function addYoutube() {
    if (!youtubeId(ytLink)) {
      toast.error("That doesn't look like a YouTube link.");
      return;
    }
    set("photos", [...(post?.photos ?? []), { url: ytLink.trim(), alt: "", caption: "" }]);
    setYtLink("");
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    if (Array.from(files).some((f) => f.type.startsWith("video/")))
      toast.message("Uploading video… keep this tab open until it finishes.");
    const added: Photo[] = [];
    for (const f of Array.from(files)) {
      try {
        added.push({ url: await uploadMedia(f, "news"), alt: "", caption: "" });
      } catch (e) {
        toast.error(`${f.name}: ${errMsg(e)}`);
      }
    }
    setUploading(false);
    if (photoInput.current) photoInput.current.value = "";
    if (added.length) set("photos", [...(post?.photos ?? []), ...added]);
  }

  async function save(status: Post["status"]) {
    if (!post) return;
    const p = { ...post, status, slug: post.slug.replace(/^-+|-+$/g, "") || slugify(post.title) };
    if (!p.title.trim()) {
      toast.error("Add a headline first.");
      return;
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) {
      toast.error("The web address can only use lowercase letters, numbers and dashes.");
      return;
    }
    if (status === "published") {
      if (!p.summary.trim()) {
        toast.error("Add a short summary. It shows on the news card.");
        return;
      }
      if (!p.hero_image_url) {
        toast.error("Add a main photo before publishing.");
        return;
      }
    }
    setSaving(true);
    const payload = {
      slug: p.slug,
      title: p.title.trim(),
      summary: p.summary.trim(),
      // The table only accepts its original four values; the chosen category is filed below.
      category: dbCategory(p.category),
      body: p.body.trim(),
      hero_image_url: p.hero_image_url || null,
      hero_alt: p.hero_alt.trim(),
      photos: p.photos.filter((x) => x.url),
      status,
      published_at: p.published_at,
    };
    const res = p.id
      ? await db.from("news_posts").update(payload).eq("id", p.id).select("id").single()
      : await db.from("news_posts").insert(payload).select("id").single();
    if (!res.error) {
      try {
        await setPostCategory(p.slug, p.category, savedSlug.current);
        savedSlug.current = p.slug;
      } catch (e) {
        toast.error(`Saved, but the category wasn't: ${errMsg(e)}`);
      }
    }
    setSaving(false);
    if (res.error) {
      toast.error(errMsg(res.error));
      return;
    }
    setDirty(false);
    const future = new Date(p.published_at) > new Date();
    toast.success(
      status === "draft"
        ? "Saved as draft (not on the website)"
        : future
          ? `Scheduled to go live ${format(new Date(p.published_at), "d MMM, HH:mm")}`
          : "Published. It's live now",
    );
    if (!p.id) {
      void navigate({
        to: "/admin/news/$id",
        params: { id: res.data.id as string },
        replace: true,
      });
    } else {
      setPost({ ...p, status });
    }
  }

  const live = post.status === "published";
  const paragraphs = toParagraphs(post.body).length;

  return (
    <>
      <Link
        to="/admin/news"
        className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-primary"
      >
        <ArrowLeft className="size-4" /> All stories
      </Link>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[24px] font-semibold text-primary-deep">
          {isNew ? "New story" : "Edit story"}
        </h1>
        {live ? <Badge tone="green">Live</Badge> : <Badge>Draft</Badge>}
        {dirty && <Badge tone="gold">Unsaved changes</Badge>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <Card className="mb-5">
            <Field label="Headline *">
              <input
                className={`${inputCls} text-[16px] font-semibold`}
                value={post.title}
                onChange={(e) => set("title", e.target.value)}
              />
            </Field>
            <Field
              label="Summary *"
              hint={`Shown on the news card and in WhatsApp/Facebook link previews. ${post.summary.length}/200`}
            >
              <textarea
                className={inputCls}
                rows={2}
                maxLength={300}
                value={post.summary}
                onChange={(e) => set("summary", e.target.value)}
              />
            </Field>
            <Field
              label="Full story"
              hint={`Leave an empty line between paragraphs. ${paragraphs} paragraph${paragraphs === 1 ? "" : "s"}. If empty, the card shows “Full story coming soon”.`}
            >
              <textarea
                className={`${inputCls} font-serif text-[15.5px] leading-relaxed`}
                rows={16}
                value={post.body}
                onChange={(e) => set("body", e.target.value)}
                placeholder={"First paragraph…\n\nSecond paragraph…"}
              />
            </Field>
          </Card>

          <Card className="mb-5">
            <h2 className="mb-3 text-[15px] font-bold">Main photo *</h2>
            <ImageField
              value={post.hero_image_url}
              onChange={(url) => set("hero_image_url", url || null)}
              folder="news"
            />
            <div className="mt-3">
              <Field
                label="Describe the photo"
                hint="For visually impaired readers and Google, e.g. “Senator Akintunde addressing residents in Ogbomoso”."
              >
                <input
                  className={inputCls}
                  value={post.hero_alt}
                  onChange={(e) => set("hero_alt", e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold">More photos and videos (optional)</h2>
              <button
                type="button"
                className={abtn.outline}
                disabled={uploading}
                onClick={() => photoInput.current?.click()}
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}{" "}
                Add photos or videos
              </button>
              <input
                ref={photoInput}
                type="file"
                accept="image/*,.heic,.heif,video/mp4,video/webm,video/quicktime,.mov,.m4v"
                multiple
                hidden
                onChange={(e) => void addPhotos(e.target.files)}
              />
            </div>
            <div className="mb-3 flex flex-col gap-2 sm:flex-row">
              <input
                className={inputCls}
                placeholder="Or paste a YouTube link"
                value={ytLink}
                onChange={(e) => setYtLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addYoutube();
                  }
                }}
              />
              <button
                type="button"
                className={`${abtn.outline} shrink-0`}
                disabled={!ytLink.trim()}
                onClick={addYoutube}
              >
                <Youtube className="size-4" /> Add YouTube video
              </button>
            </div>
            {post.photos.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Leave empty for a story with just the main photo. Photos and videos added here show
                under the story, without a heading. You can select several at once. Video files over{" "}
                {MAX_VIDEO_MB} MB are made smaller automatically first; for long videos, a YouTube
                link is best.
              </p>
            )}
            <ul className="space-y-3">
              {post.photos.map((ph, i) => (
                <li key={ph.url + i} className="flex gap-3 rounded-sm border border-border p-3">
                  {mediaKind(ph.url) === "video" ? (
                    <video
                      src={siteUrl(ph.url)}
                      muted
                      preload="metadata"
                      className="size-20 shrink-0 rounded-sm bg-black object-cover"
                    />
                  ) : (
                    <img
                      src={
                        mediaKind(ph.url) === "youtube"
                          ? (youtubeThumb(ph.url) ?? "")
                          : siteUrl(ph.url)
                      }
                      alt=""
                      className="size-20 shrink-0 rounded-sm object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      className={inputCls}
                      placeholder="Caption (shown under the photo or video)"
                      value={ph.caption}
                      onChange={(e) => setPhoto(i, { caption: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="Describe the photo or video"
                      value={ph.alt}
                      onChange={(e) => setPhoto(i, { alt: e.target.value })}
                    />
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      className={abtn.icon}
                      disabled={i === 0}
                      onClick={() => movePhoto(i, -1)}
                      aria-label="Move up"
                    >
                      <ArrowUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={abtn.icon}
                      disabled={i === post.photos.length - 1}
                      onClick={() => movePhoto(i, 1)}
                      aria-label="Move down"
                    >
                      <ArrowDown className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={abtn.icon}
                      onClick={() =>
                        set(
                          "photos",
                          post.photos.filter((_, j) => j !== i),
                        )
                      }
                      aria-label="Remove photo"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <div className="flex flex-col gap-2">
              {live ? (
                <>
                  <button
                    className={abtn.primary}
                    disabled={saving}
                    onClick={() => void save("published")}
                  >
                    {saving && <Loader2 className="size-4 animate-spin" />} Update live story
                  </button>
                  <button
                    className={abtn.outline}
                    disabled={saving}
                    onClick={() => void save("draft")}
                  >
                    Unpublish (back to draft)
                  </button>
                  {post.body.trim() && !isNew && (
                    <a
                      className={abtn.outline}
                      href={`/news/${post.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink className="size-4" /> View on site
                    </a>
                  )}
                </>
              ) : (
                <>
                  <button
                    className={abtn.gold}
                    disabled={saving}
                    onClick={() => void save("published")}
                  >
                    {saving && <Loader2 className="size-4 animate-spin" />} Publish
                  </button>
                  <button
                    className={abtn.outline}
                    disabled={saving}
                    onClick={() => void save("draft")}
                  >
                    Save draft
                  </button>
                </>
              )}
            </div>
          </Card>
          <Card>
            <Field
              label="Category"
              hint="Every story written here is listed under Press Releases on the News page; the category is the filter within it."
            >
              <select
                className={inputCls}
                value={post.category}
                onChange={(e) =>
                  e.target.value === "__new__"
                    ? setNewCategory("")
                    : set("category", e.target.value)
                }
              >
                {[...new Set([...categories, post.category].filter(Boolean))].map((c) => (
                  <option key={c}>{c}</option>
                ))}
                <option value="__new__">+ New category…</option>
              </select>
              {newCategory !== null && (
                <div className="mt-2 flex gap-2">
                  <input
                    autoFocus
                    className={inputCls}
                    placeholder="Name of the new category"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`${abtn.primary} shrink-0`}
                    disabled={!newCategory.trim()}
                    onClick={() =>
                      void addNewsCategory(newCategory)
                        .then((list) => {
                          setCategories(list);
                          const name =
                            list.find(
                              (c) => c.toLowerCase() === newCategory.trim().toLowerCase(),
                            ) ?? newCategory.trim();
                          set("category", name);
                          setNewCategory(null);
                          toast.success(`Category “${name}” added.`);
                        })
                        .catch((e) => toast.error(errMsg(e)))
                    }
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    className={`${abtn.outline} shrink-0`}
                    onClick={() => setNewCategory(null)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </Field>
            <Field label="Date shown on the story" hint="Set a future time to schedule it.">
              <input
                className={inputCls}
                type="datetime-local"
                value={toLocalInput(post.published_at)}
                onChange={(e) =>
                  e.target.value && set("published_at", new Date(e.target.value).toISOString())
                }
              />
            </Field>
            <Field
              label="Web address"
              hint={
                live && !isNew
                  ? "Changing this breaks links already shared on WhatsApp/social media."
                  : `/news/${post.slug || "…"}`
              }
            >
              <input
                className={inputCls}
                value={post.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set(
                    "slug",
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, "-")
                      .replace(/-{2,}/g, "-"),
                  );
                }}
              />
            </Field>
          </Card>
        </aside>
      </div>
    </>
  );
}
