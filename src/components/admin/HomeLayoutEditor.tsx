import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, X } from "lucide-react";
import { db } from "@/lib/db";
import { HOME_SECTIONS, homeSectionOrder, type SiteSettings } from "@/lib/cms-defaults";
import { getPressLinks, type PressLink } from "@/lib/press";
import { sortPress } from "@/components/site/PressCoverage";
import { abtn, Card, inputCls } from "@/components/admin/kit";

type Props = { settings: SiteSettings; setSettings: (s: SiteSettings) => void };

const move = <T,>(list: T[], i: number, by: number): T[] => {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
};

/** Move homepage sections up and down, and switch them on or off. */
export function HomeSectionsEditor({ settings, setSettings }: Props) {
  const home = settings.home;
  const order = homeSectionOrder(home.sectionOrder);
  const hidden = new Set(home.hiddenSections ?? []);
  const set = (patch: Partial<SiteSettings["home"]>) =>
    setSettings({ ...settings, home: { ...home, ...patch } });

  return (
    <Card>
      <h2 className="mb-1 text-[15px] font-bold">Homepage sections</h2>
      <p className="mb-3 text-[12.5px] text-muted-foreground">
        The order of the sections under the top of the homepage. Use the arrows to move a section,
        and the eye to hide or show it. Save to publish.
      </p>
      <ol className="divide-y divide-border rounded-sm border border-border">
        {order.map((id, i) => {
          const label = HOME_SECTIONS.find((s) => s.id === id)?.label ?? id;
          const off = hidden.has(id);
          return (
            <li key={id} className="flex items-center gap-3 px-3 py-2">
              <span className="w-6 text-center font-serif text-[15px] font-bold text-accent-deep">
                {i + 1}
              </span>
              <span
                className={`min-w-0 flex-1 text-[14px] font-semibold ${off ? "text-muted-foreground line-through" : ""}`}
              >
                {label}
                {off && <span className="ml-2 text-[12px] font-normal no-underline">(hidden)</span>}
              </span>
              <button
                className={abtn.icon}
                aria-label={`Move ${label} up`}
                disabled={i === 0}
                onClick={() => set({ sectionOrder: move(order, i, -1) })}
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                className={abtn.icon}
                aria-label={`Move ${label} down`}
                disabled={i === order.length - 1}
                onClick={() => set({ sectionOrder: move(order, i, 1) })}
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                className={abtn.icon}
                aria-label={off ? `Show ${label}` : `Hide ${label}`}
                title={off ? "Show on the homepage" : "Hide from the homepage"}
                onClick={() =>
                  set({
                    hiddenSections: off ? [...hidden].filter((h) => h !== id) : [...hidden, id],
                  })
                }
              >
                {off ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </li>
          );
        })}
      </ol>
      <button
        className={`${abtn.outline} mt-3`}
        onClick={() => set({ sectionOrder: [], hiddenSections: [] })}
      >
        Reset to the default order
      </button>
    </Card>
  );
}

type Option = { key: string; label: string; sub: string };

/** Choose and order the stories in the homepage news carousel. */
export function HomeNewsPicker({ settings, setSettings }: Props) {
  const home = settings.home;
  const chosen = home.featuredNews ?? [];
  const [options, setOptions] = useState<Option[] | null>(null);
  const [adding, setAdding] = useState("");
  const set = (featuredNews: string[]) =>
    setSettings({ ...settings, home: { ...home, featuredNews } });

  useEffect(() => {
    void (async () => {
      const [posts, press] = await Promise.all([
        db
          .from("news_posts")
          .select("slug,title,published_at,status")
          .eq("status", "published")
          .order("published_at", { ascending: false }),
        getPressLinks(),
      ]);
      const rows = (posts.data ?? []) as { slug: string; title: string; published_at: string }[];
      setOptions([
        ...rows.map((r) => ({
          key: `post:${r.slug}`,
          label: r.title,
          sub: `Press release · ${String(r.published_at ?? "").slice(0, 10)}`,
        })),
        ...sortPress(press).map((p: PressLink) => ({
          key: `press:${p.url}`,
          label: p.title,
          sub: `Media coverage · ${p.source}${p.date ? ` · ${p.date}` : ""}`,
        })),
      ]);
    })();
  }, []);

  const find = (k: string) => options?.find((o) => o.key === k);
  const available = (options ?? []).filter((o) => !chosen.includes(o.key));

  return (
    <Card>
      <h2 className="mb-1 text-[15px] font-bold">News on the homepage</h2>
      <p className="mb-3 text-[12.5px] text-muted-foreground">
        Pick the stories for the “News & updates” carousel and put them in order. With none picked,
        the homepage shows the 9 newest press releases and the 4 newest media-coverage stories
        automatically.
      </p>
      {chosen.length === 0 ? (
        <p className="mb-3 rounded-sm border border-dashed border-border px-3 py-3 text-[13px] text-muted-foreground">
          Automatic: newest stories first.
        </p>
      ) : (
        <ol className="mb-3 divide-y divide-border rounded-sm border border-border">
          {chosen.map((k, i) => {
            const o = find(k);
            return (
              <li key={k} className="flex items-center gap-3 px-3 py-2">
                <span className="w-6 text-center font-serif text-[15px] font-bold text-accent-deep">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">
                    {o?.label ?? "Story no longer available (it will be skipped)"}
                  </span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {o?.sub ?? k}
                  </span>
                </span>
                <button
                  className={abtn.icon}
                  aria-label="Move up"
                  disabled={i === 0}
                  onClick={() => set(move(chosen, i, -1))}
                >
                  <ArrowUp className="size-4" />
                </button>
                <button
                  className={abtn.icon}
                  aria-label="Move down"
                  disabled={i === chosen.length - 1}
                  onClick={() => set(move(chosen, i, 1))}
                >
                  <ArrowDown className="size-4" />
                </button>
                <button
                  className={abtn.icon}
                  aria-label="Remove from the homepage"
                  onClick={() => set(chosen.filter((c) => c !== k))}
                >
                  <X className="size-4" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          className={inputCls}
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          disabled={!options}
          aria-label="Story to add"
        >
          <option value="">{options ? "Choose a story to add…" : "Loading stories…"}</option>
          {available.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label} ({o.sub})
            </option>
          ))}
        </select>
        <button
          className={`${abtn.outline} shrink-0`}
          disabled={!adding}
          onClick={() => {
            set([...chosen, adding]);
            setAdding("");
          }}
        >
          <Plus className="size-4" /> Add to homepage
        </button>
        {chosen.length > 0 && (
          <button className={`${abtn.outline} shrink-0`} onClick={() => set([])}>
            Back to automatic
          </button>
        )}
      </div>
    </Card>
  );
}
