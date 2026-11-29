import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getNewsList } from "@/lib/cms";
import {
  categoryOf,
  categorySlug,
  getNewsCategories,
  getPressLinks,
  postCategory,
} from "@/lib/press";
import { PressCoverage } from "@/components/site/PressCoverage";
import { useSiteSettings } from "@/lib/use-settings";
import { Chip, NewsCard, PageHeader } from "@/components/site/ui";

export const Route = createFileRoute("/news/")({
  head: () => ({
    meta: [
      { title: "News & Updates | Senator Dr Yunus Abiodun Akintunde, Oyo Central" },
      {
        name: "description",
        content:
          "Senate business, constituency work and 2027 campaign-trail activity from the office of Senator Dr Yunus Abiodun Akintunde.",
      },
      { property: "og:title", content: "News & Updates | Akintunde 2027" },
      {
        property: "og:description",
        content: "Senate floor, constituency and campaign updates from Oyo Central.",
      },
    ],
  }),
  loader: async () => {
    const [news, press, categories] = await Promise.all([
      getNewsList(),
      getPressLinks(),
      getNewsCategories(),
    ]);
    return { news, press, categories };
  },
  component: News,
});

type Tab = "news" | "press";
const TABS: { id: Tab; label: string; hash: string; lede: string }[] = [
  {
    id: "news",
    label: "News & Updates",
    hash: "news-updates",
    lede: "Coverage of the Senator’s work from newspapers, websites and broadcasters.",
  },
  {
    id: "press",
    label: "Press Releases",
    hash: "press-releases",
    lede: "Statements and updates issued by the office of Senator Akintunde.",
  },
];

function News() {
  const heading = useSiteSettings().page_headers.news;
  const { news, press, categories } = Route.useLoaderData();
  const [tab, setTab] = useState<Tab>("news");
  const [filter, setFilter] = useState("All");

  const postCat = (n: (typeof news)[number]) => postCategory(n.category, n.title);
  // Categories in the CMS order, then any others found on stories.
  const order = (found: string[]) => [
    ...categories.filter((c) => found.includes(c)),
    ...[...new Set(found)].filter((c) => !categories.includes(c)),
  ];
  const newsCats = order(press.map((p) => categoryOf(p)));
  const pressCats = order(news.map(postCat));

  // /news#press-releases, /news#news-updates or /news#<category> (from the menu or links).
  const routerHash = useRouterState({ select: (st) => st.location.hash });
  useEffect(() => {
    const h = window.location.hash.replace(/^#/, "");
    if (!h) return;
    const t = TABS.find((x) => x.hash === h || (x.id === "news" && h === "media-coverage"));
    if (t) {
      setTab(t.id);
      setFilter("All");
      return;
    }
    const inNews = newsCats.find((c) => categorySlug(c) === h);
    const inPress = pressCats.find((c) => categorySlug(c) === h);
    if (inNews || inPress) {
      setTab(inNews ? "news" : "press");
      setFilter((inNews ?? inPress)!);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routerHash]);

  const cats = tab === "news" ? newsCats : pressCats;
  const count = (c: string) =>
    tab === "news"
      ? press.filter((p) => categoryOf(p) === c).length
      : news.filter((n) => postCat(n) === c).length;
  const stories = press.filter((p) => filter === "All" || categoryOf(p) === filter);
  const releases = news.filter((n) => filter === "All" || postCat(n) === filter);
  const current = TABS.find((t) => t.id === tab)!;

  const choose = (t: Tab) => {
    setTab(t);
    setFilter("All");
    const h = TABS.find((x) => x.id === t)!.hash;
    window.history.replaceState(null, "", `#${h}`);
  };

  return (
    <>
      <PageHeader {...heading} />
      <section className="pt-8 pb-2 sm:pt-10">
        <div className="wrap">
          <div role="tablist" aria-label="News" className="mb-5 flex gap-1 border-b border-border">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={t.hash}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => choose(t.id)}
                className={`-mb-px cursor-pointer scroll-mt-28 border-b-2 px-4 py-3 text-[15px] font-bold transition-colors sm:px-5 ${
                  tab === t.id
                    ? "border-accent text-primary-deep"
                    : "border-transparent text-muted-foreground hover:text-primary"
                }`}
              >
                {t.label}
                <span className="ml-2 text-[12px] font-semibold text-muted-foreground">
                  {t.id === "news" ? press.length : news.length}
                </span>
              </button>
            ))}
          </div>
          <p className="mb-5 text-[15px] text-muted-foreground">{current.lede}</p>
          {cats.length > 1 && (
            <div className="flex flex-wrap gap-2.5">
              <Chip active={filter === "All"} onClick={() => setFilter("All")}>
                All
              </Chip>
              {cats.map((c) => (
                <Chip key={c} active={filter === c} onClick={() => setFilter(c)}>
                  {c} <span className="ml-1 opacity-70">{count(c)}</span>
                </Chip>
              ))}
            </div>
          )}
        </div>
      </section>

      {tab === "news" ? (
        stories.length ? (
          <PressCoverage key={filter} items={stories} />
        ) : (
          <Empty />
        )
      ) : releases.length ? (
        <section className="py-8 sm:py-10">
          <div className="wrap">
            <div className="hairline-grid grid sm:grid-cols-2 lg:grid-cols-3">
              {releases.map((n) => (
                <NewsCard key={n.postKey ?? n.title} {...n} />
              ))}
            </div>
          </div>
        </section>
      ) : (
        <Empty />
      )}
    </>
  );
}

function Empty() {
  return (
    <section className="py-10">
      <div className="wrap">
        <p className="text-sm text-muted-foreground">Nothing here yet.</p>
      </div>
    </section>
  );
}
