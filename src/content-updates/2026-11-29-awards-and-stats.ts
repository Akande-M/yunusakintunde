import { db } from "@/lib/db";
import { hostBundledImages } from "@/lib/bundled-images";
import { PAGE_SLIDES_KEY } from "@/lib/pages";

/*
 * 29 Nov 2026: the office's list of 15 awards for "Awards and honours at a glance" (newest
 * first), the same awards in the category lists below it, and the key figures back at the top
 * of the Achievements page.
 */

type Sec = Record<string, unknown> & {
  type: string;
  heading?: string;
  items?: unknown[];
  images?: unknown[];
};

/** [award, "who · when"] in the office's order. */
const AWARDS: [string, string][] = [
  [
    "Vanguard of the Ballot and Guardian of Democratic Conscience Award",
    "Centre for Human Rights and Ethics in Development, VOTAS and CODIN · Nov 2026",
  ],
  ["Award of Excellence", "Akinyele Youths Forum · Nov 2026"],
  ["Best-Performing Senator of the Year 2026", "Radio Nigeria, Ibadan Zonal Station · 2 Nov 2026"],
  ["Award of Excellence", "Federal College of Education (Special), Oyo · Apr 2026"],
  ["Honorary Fellowship Award", "Federal School of Surveying, Oyo · Dec 2025"],
  ["Best Senator of the Year 2025", "Nigeria Union of Journalists, Oyo State Council · Oct 2025"],
  ["Environmental Health Benefactor Award", "Environmental Health Council of Nigeria · Feb 2025"],
  ["Responsive Representation for Good Governance Award", "Senate Press Corps · Dec 2024"],
  ["University Award of Honour", "University of Uyo · Oct 2024"],
  // The month (January or February) is still to be confirmed by the office.
  ["Vice-Chancellor’s Special Meritorious Service Award", "Federal University Oye-Ekiti · 2024"],
  ["UI@75 Ambassador", "University of Ibadan · Nov 2023"],
  ["10th Anniversary Award", "Newspeak & Associates · Jan 2023"],
  ["Award of Excellence", "Nigeria Union of Teachers · Dec 2022"],
  ["Patron", "National Youth Council of Nigeria, Oyo State Chapter · Since 2017"],
  ["Meritorious Service Award", "Nigerian Society of Engineers, Ibadan Branch · 2012"],
];

/** The office's 15 award graphics, in the same order, for the carousel at the top of Recognition. */
const AWARD_GRAPHICS = [
  "vanguard-of-the-ballot",
  "akinyele-youths-forum",
  "radio-nigeria-2026",
  "fce-oyo",
  "surveying-fellowship",
  "nuj-2025",
  "environmental-health",
  "senate-press-corps",
  "university-of-uyo",
  "fuoye",
  "ui75-ambassador",
  "newspeak",
  "nut",
  "nycn-patron",
  "nse-ibadan",
].map((n, i) => `/site-images/recognition/award-${String(i + 1).padStart(2, "0")}-${n}.jpg`);

const LISTS: Record<string, string[]> = {
  "Academic Recognition and Lectures": [
    "Award of Excellence, Federal College of Education (Special), Oyo, April 2026.",
    "Honorary Fellowship Award, Federal School of Surveying, Oyo, December 2025.",
    "Guest Lecturer and University Award of Honour, University of Uyo, October 2024: Second edition of the Prof. Nyaudoh U. Ndaeyo Public Lecture Series.",
    "Vice-Chancellor’s Special Meritorious Service Award, Federal University Oye-Ekiti, 2024: For contributions relating to environmental management.",
    "UI@75 Ambassador, University of Ibadan, November 2023: Recognised as an ambassador during the University of Ibadan’s 75th anniversary.",
    "Guest Lecturer, LAUTECH Alumni Association: Invited to deliver the association’s 17th Annual Lecture.",
  ],
  "Professional Awards": [
    "Vanguard of the Ballot and Guardian of Democratic Conscience Award, Centre for Human Rights and Ethics in Development, VOTAS and CODIN, November 2026.",
    "Best-Performing Senator of the Year 2026, Radio Nigeria, Ibadan Zonal Station: Conferred on 2 November 2026.",
    "Best Senator of the Year 2025, Nigeria Union of Journalists, Oyo State Council, October 2025.",
    "Environmental Health Benefactor Award, Environmental Health Council of Nigeria, February 2025.",
    "Responsive Representation for Good Governance Award, Senate Press Corps, December 2024.",
    "10th Anniversary Award, Newspeak & Associates, January 2023.",
    "Award of Excellence, Nigeria Union of Teachers, December 2022.",
    "Meritorious Service Award, Nigerian Society of Engineers, Ibadan Branch, 2012.",
  ],
  "Youth and Community Leadership": [
    "Award of Excellence, Akinyele Youths Forum, November 2026.",
    "Patron, National Youth Council of Nigeria, Oyo State Chapter, since 2017.",
    "First President, Centre for Petroleum, Energy Economics and Law Students Association (CPEELSA), University of Ibadan.",
  ],
};

/** The figures at the top of the Achievements page (matching "The record at a glance"). */
const MORE_STATS = [
  { n: "9,000+", l: "Solar streetlights installed" },
  { n: "89", l: "Solar-powered boreholes delivered" },
  { n: "7", l: "Bills sponsored and supported" },
];

export async function applyAwardsAndStats(progress: (msg: string) => void) {
  progress("Uploading the 15 award graphics…");
  const graphics = await hostBundledImages(AWARD_GRAPHICS, (d, t) =>
    progress(`Uploading the award graphics (${d} of ${t})…`),
  );

  progress("Updating “Awards and honours at a glance” on Recognition…");
  const { data, error } = await db
    .from("site_pages")
    .select("sections,hero_image")
    .eq("slug", "recognition")
    .maybeSingle();
  if (error) throw error;
  const row = data as { sections: unknown; hero_image: string | null } | null;
  const secs = (row?.sections ?? null) as Sec[] | null;
  if (Array.isArray(secs)) {
    const oldHero = (row?.hero_image ?? "").split("#")[0]!;
    const out = secs.map((s) => {
      if (s.type === "cards" && /at a glance/i.test(String(s.heading ?? "")))
        return { ...s, items: AWARDS.map(([title, text]) => ({ title, text, image: "" })) };
      // The old header photo (UI@75) goes back into the gallery, so it is still on the page.
      if (s.type === "gallery" && /in pictures/i.test(String(s.heading ?? "")) && oldHero) {
        const imgs = (s.images ?? []) as { url: string; caption: string }[];
        if (!imgs.some((im) => im.url.split("#")[0] === oldHero)) {
          const at = imgs.findIndex((im) => /07-ui75/.test(im.url));
          const next = [...imgs];
          next.splice(at >= 0 ? at : next.length, 0, {
            url: oldHero,
            caption: "Recognised as a UI@75 Ambassador by the University of Ibadan.",
          });
          return { ...s, images: next };
        }
      }
      const list = LISTS[String(s.heading ?? "")];
      return s.type === "list" && list ? { ...s, items: list } : s;
    });
    const r = await db
      .from("site_pages")
      .update({
        sections: out,
        hero_image: `${graphics[0]}#shape=portrait`,
        hero_alt: "Senator Akintunde’s awards and honours",
      })
      .eq("slug", "recognition");
    if (r.error) throw r.error;

    // The other 14 graphics slide after the first one.
    const cur = await db
      .from("site_settings")
      .select("value")
      .eq("key", PAGE_SLIDES_KEY)
      .maybeSingle();
    const all = ((cur.data as { value: Record<string, string[]> } | null)?.value ?? {}) as Record<
      string,
      string[]
    >;
    const w = await db
      .from("site_settings")
      .upsert(
        { key: PAGE_SLIDES_KEY, value: { ...all, recognition: graphics.slice(1) } },
        { onConflict: "key" },
      );
    if (w.error) throw w.error;
  }

  progress("Putting the key figures back at the top of the Achievements page…");
  const h = await db.from("site_settings").select("value").eq("key", "home").maybeSingle();
  if (h.error) throw h.error;
  const home = ((h.data as { value: Record<string, unknown> } | null)?.value ?? {}) as Record<
    string,
    unknown
  >;
  const stats = (Array.isArray(home["stats"]) ? home["stats"] : []) as { n: string; l: string }[];
  // Keep what the office set (e.g. "88+ Projects delivered across 11 Local Governments").
  const next = stats.length
    ? [...stats]
    : [{ n: "{projects}", l: "Projects delivered across 11 Local Governments" }];
  for (const s of MORE_STATS)
    if (!next.some((x) => x.l.toLowerCase() === s.l.toLowerCase())) next.push(s);
  const w = await db
    .from("site_settings")
    .upsert({ key: "home", value: { ...home, stats: next.slice(0, 4) } }, { onConflict: "key" });
  if (w.error) throw w.error;
}
