import { createFileRoute, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { youtubeId } from "@/lib/cms";
import { getVideos, VIDEO_CATEGORIES, type VideoItem } from "@/lib/videos";
import { categorySlug } from "@/lib/press";
import { PageHeader } from "@/components/site/ui";
import { Reveal } from "@/components/site/Reveal";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "Videos | Senator Dr Yunus Abiodun Akintunde" },
      {
        name: "description",
        content:
          "Videos of Senator Akintunde: media rounds, projects, endorsements, testimonials, and recognition and awards.",
      },
    ],
  }),
  loader: () => getVideos(),
  component: Videos,
});

function Player({ item }: { item: VideoItem }) {
  if (item.kind === "youtube") {
    const id = youtubeId(item.url);
    return (
      <div className="relative aspect-video bg-black">
        {id && (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={item.caption || item.alt || "Video"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        )}
      </div>
    );
  }
  return (
    <video
      src={item.url}
      poster={item.thumb || undefined}
      controls
      autoPlay
      playsInline
      className="max-h-[80vh] w-full bg-black"
    />
  );
}

function Videos() {
  const videos = Route.useLoaderData();
  const [tab, setTab] = useState("All");
  const [open, setOpen] = useState<VideoItem | null>(null);
  const count = (c: string) => videos.filter((v) => v.videoCategory === c).length;
  const shown = videos.filter((v) => tab === "All" || v.videoCategory === tab);

  // /videos#media-rounds etc. opens that tab.
  const hash = useRouterState({ select: (st) => st.location.hash });
  useEffect(() => {
    const h = window.location.hash.replace(/^#/, "");
    const hit = VIDEO_CATEGORIES.find((c) => categorySlug(c) === h);
    if (hit) setTab(hit);
  }, [hash]);

  const choose = (c: string) => {
    setTab(c);
    window.history.replaceState(null, "", c === "All" ? "#" : `#${categorySlug(c)}`);
  };

  return (
    <>
      <PageHeader
        eyebrow="News & Media"
        title="Videos"
        lede="Media rounds, projects, endorsements, testimonials, and recognition and awards."
      />
      <section className="py-10 sm:py-12">
        <div className="wrap">
          <div
            role="tablist"
            aria-label="Video categories"
            className="mb-8 flex gap-1 overflow-x-auto border-b border-border [scrollbar-width:none]"
          >
            {["All", ...VIDEO_CATEGORIES].map((c) => {
              const n = c === "All" ? videos.length : count(c);
              return (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={tab === c}
                  onClick={() => choose(c)}
                  className={`-mb-px shrink-0 cursor-pointer border-b-2 px-3.5 py-3 text-[14.5px] font-bold whitespace-nowrap transition-colors sm:px-4 ${
                    tab === c
                      ? "border-accent text-primary-deep"
                      : "border-transparent text-muted-foreground hover:text-primary"
                  }`}
                >
                  {c}
                  <span className="ml-1.5 text-[12px] font-semibold text-muted-foreground">
                    {n}
                  </span>
                </button>
              );
            })}
          </div>

          {shown.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">
              {tab === "All"
                ? "Videos will appear here soon."
                : `No ${tab.toLowerCase()} videos yet.`}
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((v, i) => (
                <Reveal key={v.id} delay={(i % 3) * 70}>
                  <button
                    type="button"
                    onClick={() => setOpen(v)}
                    className="group block w-full cursor-pointer text-left"
                    aria-label={`Play video: ${v.caption || v.alt || "video"}`}
                  >
                    <span className="relative block aspect-video overflow-hidden rounded-sm bg-primary-deep">
                      {v.thumb ? (
                        <img
                          src={v.thumb}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <video
                          src={`${v.url}#t=0.5`}
                          muted
                          playsInline
                          preload="metadata"
                          className="size-full object-cover"
                        />
                      )}
                      <span className="absolute inset-0 grid place-items-center bg-black/15 transition-colors group-hover:bg-black/30">
                        <span className="grid size-14 place-items-center rounded-full bg-accent text-accent-foreground shadow-lg">
                          <Play className="ml-0.5 size-6 fill-current" />
                        </span>
                      </span>
                    </span>
                    {v.videoCategory && (
                      <span className="mt-3 block text-[12px] font-bold text-accent-deep">
                        {v.videoCategory}
                      </span>
                    )}
                    <span className="mt-1 block text-[15.5px] leading-snug font-semibold">
                      {v.caption || v.alt || "Video"}
                    </span>
                  </button>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-4xl border-0 bg-black p-0">
          <DialogTitle className="sr-only">{open?.caption || "Video"}</DialogTitle>
          {open && <Player item={open} />}
          {open?.caption && (
            <p className="bg-card px-5 py-3 text-sm text-foreground">{open.caption}</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
