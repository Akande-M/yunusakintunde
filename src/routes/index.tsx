import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useState } from "react";
import {
  getAchievements,
  getEndorsements,
  getNewsList,
  getRecord,
  youtubeId,
  type NewsCardData,
} from "@/lib/cms";
import { ManifestoScorecard } from "@/components/site/ManifestoScorecard";
import { RecordAtAGlance } from "@/components/site/RecordAtAGlance";
import { countProjects } from "@/lib/key-figures";
import {
  DEFAULT_ENGAGEMENT_LINE,
  DEFAULT_GLANCE_TILES,
  homeSectionOrder,
  type HomeSectionId,
} from "@/lib/cms-defaults";
import { AchievementsSection } from "@/components/site/Achievements";
import { useSiteSettings } from "@/lib/use-settings";
import { AutoCarousel } from "@/components/site/AutoCarousel";
import { Play } from "lucide-react";
import { NewsCard, SectionHead, Eyebrow, btn, SmartImage } from "@/components/site/ui";
import { Reveal } from "@/components/site/Reveal";

import { ApcBadge } from "@/components/site/ApcBadge";
import { getPressLinks, type PressLink } from "@/lib/press";
import { PressCard, PressReader, sortPress } from "@/components/site/PressCoverage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Senator Dr Yunus Abiodun Akintunde | Oyo Central Re-Election 2027" },
      {
        name: "description",
        content:
          "Senator Dr Yunus Abiodun Akintunde represents Oyo Central in the 10th Senate: 7 bills, more than 9,000 solar streetlights, 89 solar-powered boreholes and projects across 11 local governments.",
      },
      { property: "og:title", content: "Senator Dr Yunus Abiodun Akintunde | Oyo Central" },
      {
        property: "og:description",
        content:
          "The record of a sitting Senator for Oyo Central, and the case for a second term in 2027.",
      },
    ],
  }),
  loader: async () => {
    const [news, endorsements, achievements, press, record] = await Promise.all([
      getNewsList(),
      getEndorsements(),
      getAchievements(),
      getPressLinks().catch(() => []),
      getRecord(),
    ]);
    // All stories are loaded so the CMS can pick which ones the homepage shows.
    return {
      news,
      endorsements,
      achievements,
      press: sortPress(press),
      promises: record.kept,
    };
  },
  component: Home,
});

const VALUE_PROPS = [
  {
    tag: "Delivered",
    title: "A record you can check, ward by ward",
    body: "More than 9,000 solar streetlights, 89 solar-powered boreholes, classrooms, roads and healthcare across the Ibadan, Oyo and Ogbomoso zones.",
  },
  {
    tag: "Active",
    title: "A voice in the Senate for Oyo Central",
    body: "7 bills sponsored and supported, Pioneer Chairman of the Senate Committee on South West Development Commission, and Deputy Chairman of the Senate Committee on Police Affairs.",
  },
  {
    tag: "Accountable",
    title: "Every 2023 promise, scored honestly",
    body: "The manifesto scorecard shows each promise as delivered, facilitated or not yet delivered, with what was done and where to see the evidence.",
  },
];

function CampaignVideo({
  url,
  caption,
  poster,
}: {
  url: string;
  caption: string;
  poster?: string | undefined;
}) {
  const yt = youtubeId(url);
  const [failed, setFailed] = useState(false);
  return (
    <figure className="overflow-hidden rounded-lg border border-on-dark-line bg-primary/25">
      <div className="relative aspect-video bg-black">
        {yt ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${yt}?rel=0`}
            title={caption || "Akintunde 2027 campaign video"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            className="absolute inset-0 size-full"
          />
        ) : failed ? (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-on-dark-muted">
            {poster && (
              <img
                src={poster}
                alt=""
                className="absolute inset-0 size-full object-cover opacity-40"
              />
            )}
            <span className="relative">
              The film couldn't load right now.{" "}
              <a
                href={url}
                className="font-semibold text-on-dark underline"
                target="_blank"
                rel="noreferrer"
              >
                Open it directly
              </a>
            </span>
          </div>
        ) : (
          <video
            src={url}
            poster={poster || undefined}
            controls
            playsInline
            preload="metadata"
            controlsList="nodownload"
            onError={() => setFailed(true)}
            className="absolute inset-0 size-full bg-black object-contain"
          >
            <track kind="captions" />
          </video>
        )}
      </div>
      {caption && (
        <figcaption className="border-t border-on-dark-line px-5 py-3.5 text-[13px] text-on-dark-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

type Story = { kind: "post"; post: NewsCardData } | { kind: "press"; press: PressLink };

/** The stories chosen in the CMS, in order; with none chosen, the 9 newest posts and 4 newest press stories. */
function homeStories(
  chosen: string[] | undefined,
  news: NewsCardData[],
  press: PressLink[],
): Story[] {
  const picked = (chosen ?? [])
    .map((k): Story | null => {
      if (k.startsWith("post:")) {
        const post = news.find((n) => n.postKey === k.slice(5));
        return post ? { kind: "post", post } : null;
      }
      if (k.startsWith("press:")) {
        const it = press.find((p) => p.url === k.slice(6));
        return it ? { kind: "press", press: it } : null;
      }
      return null;
    })
    .filter((x): x is Story => x !== null);
  if (picked.length) return picked;
  return [
    ...news.slice(0, 9).map((post): Story => ({ kind: "post", post })),
    ...press.slice(0, 4).map((it): Story => ({ kind: "press", press: it })),
  ];
}

function Home() {
  const { news, endorsements, achievements, press, promises } = Route.useLoaderData();
  const [reading, setReading] = useState<PressLink | null>(null);
  const { home, images } = useSiteSettings();
  const projects = countProjects(achievements);
  const stories = homeStories(home.featuredNews, news, press);
  const engagement = (home.engagementLine ?? DEFAULT_ENGAGEMENT_LINE).trim();
  const hidden = new Set(home.hiddenSections ?? []);

  const sections: Record<HomeSectionId, React.ReactNode> = {
    case: (
      <section className="py-12 sm:py-14">
        <div className="wrap">
          <SectionHead
            eyebrow="The case for a second term"
            title="Why Oyo Central should re-elect Akintunde"
          />
          <div className="hairline-grid grid sm:grid-cols-3">
            {VALUE_PROPS.map((v, i) => (
              <Reveal
                key={v.title}
                delay={i * 90}
                className="bg-card px-6 py-6 transition-all duration-300 hover:-translate-y-1 hover:bg-primary-tint/40 hover:shadow-[0_14px_30px_rgba(18,52,36,.09)] sm:py-7"
              >
                <span className="text-xs font-bold text-accent-deep">{v.tag}</span>
                <h3 className="mt-2 text-[19px] leading-snug font-semibold">{v.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{v.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    ),
    film: (
      <section className="bg-primary-deep py-12 text-on-dark sm:py-14">
        <div className="wrap grid items-center gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-10">
          <Reveal>
            <blockquote className="max-w-[46ch] font-serif text-[21px] leading-[1.4] italic sm:text-[26px]">
              “{home.quote}”
            </blockquote>
            <div className="mt-5 text-sm font-semibold text-on-dark-muted">
              Senator Dr Yunus Abiodun Akintunde, Oyo Central Senatorial District
            </div>
            <ApcBadge variant="dark" className="mt-5" />
          </Reveal>

          <Reveal delay={120}>
            {home.campaignVideoUrl ? (
              <CampaignVideo
                url={home.campaignVideoUrl}
                caption={home.campaignVideoCaption}
                poster={home.campaignVideoPoster || images.filmCover}
              />
            ) : (
              <figure className="overflow-hidden rounded-lg border border-on-dark-line">
                <img
                  src={images.filmCover}
                  alt="Senator Akintunde in Oyo Central"
                  loading="lazy"
                  className="aspect-video size-full object-cover object-[center_25%]"
                />
              </figure>
            )}
          </Reveal>
        </div>
      </section>
    ),
    glance: (
      <RecordAtAGlance
        tiles={home.glanceTiles?.length ? home.glanceTiles : DEFAULT_GLANCE_TILES}
        projects={projects}
      />
    ),
    achievements: <AchievementsSection cards={achievements} />,
    scorecard: <ManifestoScorecard items={promises} projects={projects} compact />,
    news: stories.length ? (
      <section className="py-12 sm:py-14">
        <div className="wrap">
          <SectionHead
            eyebrow="Latest from the office"
            title="News & updates"
            action={
              <Link to="/news" className={btn.outline}>
                View all news
              </Link>
            }
          />
          <Reveal>
            <AutoCarousel
              label="Latest news and updates"
              gapClassName="-ml-5"
              slideClassName="basis-[88%] pl-5 sm:basis-1/2 lg:basis-1/3"
            >
              {stories.map((st) =>
                st.kind === "post" ? (
                  <div
                    key={`post-${st.post.postKey ?? st.post.title}`}
                    className="flex h-full border border-border bg-card [&>article]:w-full"
                  >
                    <NewsCard {...st.post} />
                  </div>
                ) : (
                  <div key={`press-${st.press.url}`} className="flex h-full">
                    <PressCard it={st.press} onOpen={setReading} />
                  </div>
                ),
              )}
            </AutoCarousel>
          </Reveal>
        </div>
      </section>
    ) : null,
    endorsements:
      endorsements.length > 0 ? (
        <section className="py-12 sm:py-14">
          <div className="wrap">
            <SectionHead eyebrow="Endorsements" title="Standing with Akintunde 2027" />
            <Reveal>
              <AutoCarousel
                label="Endorsements for Senator Akintunde"
                interval={5000}
                gapClassName="-ml-5"
                slideClassName="basis-full pl-5 sm:basis-1/2"
                arrows
              >
                {endorsements.map((e) => (
                  <article
                    key={e.name + e.role}
                    className="flex h-full flex-col border-l-2 border-accent bg-card py-6 pr-6 pl-6 transition-shadow duration-300 hover:shadow-[0_10px_26px_rgba(18,52,36,.1)]"
                  >
                    <blockquote className="font-serif text-[17px] leading-relaxed text-foreground italic">
                      “{e.quote.replace(/^“|”$/g, "")}”
                    </blockquote>
                    <div className="mt-auto pt-4">
                      <span className="block text-sm font-bold text-primary-deep">{e.name}</span>
                      <span className="block text-[13px] text-muted-foreground">{e.role}</span>
                    </div>
                  </article>
                ))}
              </AutoCarousel>
            </Reveal>
          </div>
        </section>
      ) : null,
    contact: (
      <section className="border-t border-border bg-paper-2 py-12 sm:py-14">
        <div className="wrap text-center">
          <h2 className="text-[24px] font-semibold sm:text-[28px]">Contact the Senator’s office</h2>
          <p className="mx-auto mt-3 mb-6 max-w-[58ch] text-[16px] text-muted-foreground sm:text-[17px]">
            Send an enquiry, reach the liaison officers in your local government, or explore the
            record.
          </p>
          <div className="mx-auto grid max-w-[420px] grid-cols-2 gap-2.5 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-3">
            <Link to="/get-involved" className={`${btn.gold} col-span-2 px-7 text-[15px]`}>
              Get in touch
            </Link>
            <Link to="/achievements" className={btn.outline}>
              Achievements
            </Link>
            <Link to="/$slug" params={{ slug: "bills-and-motions" }} className={btn.outline}>
              Legislative record
            </Link>
            <Link
              to="/$slug"
              params={{ slug: "constituency-interventions-and-development-projects" }}
              className={btn.outline}
            >
              Constituency projects
            </Link>
            <Link to="/news" className={btn.outline}>
              Latest news
            </Link>
          </div>
        </div>
      </section>
    ),
  };

  return (
    <>
      <section className="bg-gradient-to-b from-paper to-paper-2 pt-8 pb-10 sm:pt-12 sm:pb-12">
        <div className="wrap">
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_.95fr] lg:gap-12">
            <div className="rise-in">
              <Eyebrow>{home.heroEyebrow}</Eyebrow>
              <h1 className="text-[30px] leading-[1.08] font-semibold sm:text-[40px] lg:text-[48px]">
                {home.heroTitle}
              </h1>
              <p className="mt-4 max-w-[62ch] text-[17px] text-muted-foreground sm:text-lg">
                {home.heroBody}
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link to="/get-involved" className={btn.gold}>
                  Get in touch
                </Link>
                <Link to="/achievements" className={btn.outline}>
                  Explore achievements
                </Link>
              </div>
              <ApcBadge size="lg" className="mt-6" />
            </div>

            <div className="relative rise-in">
              <div className="relative overflow-hidden rounded-lg">
                <AutoCarousel
                  label="Photos of Senator Akintunde"
                  dotsClassName="absolute right-0 bottom-4 left-0 mt-0"
                >
                  {home.heroSlides.map((slide, i) => (
                    <SmartImage
                      key={slide.url + i}
                      src={slide.url}
                      alt={slide.alt}
                      ratio="aspect-[4/5]"
                      priority={i === 0}
                      imgStyle={{ objectPosition: slide.focus || "center 20%" }}
                    />
                  ))}
                </AutoCarousel>
              </div>
              <span className="absolute top-3 right-3 rounded-sm bg-accent px-3 py-1.5 text-xs font-extrabold text-accent-foreground shadow-lg sm:top-5 sm:-right-3 sm:rotate-3 sm:px-4 sm:py-2 sm:text-[13px]">
                RE-ELECT 2027
              </span>
            </div>
          </div>

          {engagement && (
            <p className="mt-10 border-t border-border pt-5 text-center text-[13.5px] font-semibold text-muted-foreground">
              {engagement}
            </p>
          )}
        </div>
      </section>

      {homeSectionOrder(home.sectionOrder)
        .filter((id) => !hidden.has(id))
        .map((id) => (
          <Fragment key={id}>{sections[id]}</Fragment>
        ))}

      <PressReader open={reading} onClose={() => setReading(null)} />
    </>
  );
}
