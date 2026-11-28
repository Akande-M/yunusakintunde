import { db } from "@/lib/db";

/*
 * The office's full lists for Afijio, Atiba, Oyo East and Oyo West (28 Nov 2026), in the same
 * shape as the Ibadan-zone cards: numbered achievements plus "Schools renovated".
 * The accurate photos already on these cards stay with the item they show.
 */

type Item = { text: string; image: string };

const CARDS: {
  title: string;
  items: string[];
  schools: string[];
  /** Keep the card's existing photo on the item matching this pattern. */
  photo?: RegExp;
}[] = [
  {
    title: "Afijio Local Government",
    photo: /NAPTIN/i,
    items: [
      "573 solar-powered streetlights across all 10 wards, including the Awe, Jobele, Ilora and Fiditi divisional police headquarters",
      "Solar-powered boreholes, one per ward: 9 completed, with the final ward under way",
      "Tailoring training for unemployed youths, with 14 beneficiaries receiving sewing machines and honoraria",
      "GSM repair training for 27 youths, each receiving a toolkit starter pack and honoraria",
      "ICT training for 36 youths, each receiving an Android tablet and honoraria",
      "Digital skills for 5 artisans, each receiving a laptop and honoraria",
      "Grinding machines for 7 beneficiaries, and full toolboxes for 4 welders and 4 auto mechanics",
      "Eye care outreach treating 435 patients, with ₦50,000 cash support to 28 beneficiaries",
      "Three blocks of six classrooms with toilets at Ilu-Aje Community High School (ongoing)",
      "Solar lighting at Iware Market",
      "Solar PV and entrepreneurship training with NAPTIN at Akinmoorin (September 2025)",
      "Over 200 eco-friendly cookstoves, plus farm support: over 200 bags of fertiliser, over 100 knapsack sprayers, herbicides, safety boots and gloves, and yam, maize and tomato seeds",
    ],
    schools: [
      "Baptist Secondary School, Oke Isanmi, Ilora",
      "Ilora Muslim Grammar School, Oke Isanmi",
      "Imini Community Grammar School, Imini",
    ],
  },
  {
    title: "Atiba Local Government",
    items: [
      "545 solar-powered streetlights across all 10 wards, including the Atiba divisional police headquarters",
      "11 solar-powered boreholes: one in each of the 10 wards, plus one at Sabo Market",
      "Tailoring training for unemployed youths, with 26 beneficiaries receiving sewing machines and honoraria",
      "GSM repair training for 36 youths, each receiving a toolkit starter pack and honoraria",
      "ICT training for 35 youths, each receiving an Android tablet and honoraria",
      "Digital skills for 3 artisans, each receiving a laptop and honoraria",
      "Grinding machines for 8 beneficiaries, and full toolboxes for 4 welders and 4 auto mechanics",
      "Eye care outreach treating 249 patients, with ₦50,000 cash support to 48 beneficiaries",
      "New classroom block at Oranyan Grammar School, Sabo, Oyo, plus two blocks of six classrooms, a 500-capacity multipurpose hall and an e-library (ongoing)",
      "Sponsored 2 participants for a three-day UN Women training on ending violence against women and girls",
      "Over 350 eco-friendly cookstoves, plus farm support: over 200 bags of fertiliser, over 100 knapsack sprayers, herbicides, safety boots and gloves, and yam, maize and tomato seeds",
    ],
    schools: [
      "St Andrew's College Demonstration (Special) School, Oke Ebo, Oyo",
      "Commercial Grammar School, Oke Oroki, Isale, Oyo",
      "L.A. School, Sabo",
    ],
  },
  {
    title: "Oyo East Local Government",
    photo: /borehole/i,
    items: [
      "587 solar-powered streetlights across all 10 wards, including the Oyo Area Command, Durbar Divisional Headquarters and the Immigration Office, Apitipiti",
      "11 solar-powered boreholes: one in each of the 10 wards, plus one at the School of Nursing, Oyo campus",
      "Tailoring training for unemployed youths, with 22 beneficiaries receiving sewing machines and honoraria",
      "GSM repair training for 33 youths, each receiving a toolkit starter pack and honoraria",
      "ICT training for 44 youths, each receiving an Android tablet and honoraria",
      "Digital skills for 3 artisans, each receiving a laptop and honoraria",
      "Grinding machines for 10 beneficiaries, and full toolboxes for 4 welders and 4 auto mechanics",
      "Eye care outreach treating 250 patients, with ₦50,000 cash support to 39 beneficiaries",
      "New, furnished classroom block at L.A. Primary School, Jabata",
      "Solar lighting at Araromi Market",
      "Over 240 eco-friendly cookstoves, plus farm support: over 200 bags of fertiliser, over 100 knapsack sprayers, herbicides, safety boots and gloves, and yam, maize and tomato seeds",
    ],
    schools: [
      "Durbar Grammar School, Oyo",
      "Ansar-Ud-Deen Primary School, Oke Balogun, Oyo",
      "Oba Adeyemi High School, Oyo",
      "Abiodun Atiba Memorial Institute, Kosobo, Oyo",
    ],
  },
  {
    title: "Oyo West Local Government",
    photo: /Primary Healthcare Centre/i,
    items: [
      "791 solar-powered streetlights across all 10 wards, including the Ojongbodu divisional police headquarters",
      "11 solar-powered boreholes: one in each of the 10 wards, plus one at Lanlokun, Cele area",
      "Tailoring training for unemployed youths, with 45 beneficiaries receiving sewing machines and honoraria",
      "GSM repair training for 40 youths, each receiving a toolkit starter pack and honoraria",
      "ICT training for 39 youths, each receiving an Android tablet and honoraria",
      "New ICT centre at Army Children Secondary School, Isokun, Oyo",
      "Digital skills for 5 artisans, each receiving a laptop and honoraria",
      "Grinding machines for 8 beneficiaries, and full toolboxes for 5 welders and 5 auto mechanics",
      "Eye care outreach treating 224 patients, with ₦50,000 cash support to 60 beneficiaries",
      "New ultra-modern Irepo Market (ongoing)",
      "Erosion control and channelisation at the Gedu Scheme, and construction of the Gedu Scheme road",
      "New 20-bed Primary Healthcare Centre at Isokun, and renovation of the existing centre; new classroom block at ADS Grammar School, Opapa",
      "Over 400 eco-friendly cookstoves, plus farm support: over 200 bags of fertiliser, over 100 knapsack sprayers, herbicides, safety boots and gloves, and yam, maize and tomato seeds",
    ],
    schools: [
      "Ansar-Ud-Deen Primary School, Alagbon, Oyo",
      "L.A. Town School, Idi Ope, Oyo",
      "Ifedapo Community Primary School, Opapa, Oyo",
    ],
  },
];

export async function applyOyoZoneAchievements(progress: (msg: string) => void) {
  const { data, error } = await db.from("achievement_cards").select("id,title,items,extra_items");
  if (error) throw error;
  const rows = (data ?? []) as {
    id: string;
    title: string;
    items: (Item | string)[] | null;
    extra_items: (Item | string)[] | null;
  }[];
  for (const c of CARDS) {
    const row = rows.find((r) => r.title.trim().toLowerCase() === c.title.toLowerCase());
    if (!row) {
      progress(`${c.title}: card not found, skipped.`);
      continue;
    }
    progress(`Updating ${c.title}…`);
    // The one accurate photo already on this card (Update 25 kept at most one per card).
    const photo =
      [...(row.items ?? []), ...(row.extra_items ?? [])]
        .map((it) => (typeof it === "string" ? "" : (it.image ?? "")))
        .find(Boolean) ?? "";
    const items: Item[] = c.items.map((text) => ({
      text,
      image: photo && c.photo?.test(text) ? photo : "",
    }));
    const r = await db
      .from("achievement_cards")
      .update({
        heading: `${c.items.length} major achievements`,
        items,
        extra_heading: "Schools renovated",
        extra_items: c.schools.map((text) => ({ text, image: "" })),
      })
      .eq("id", row.id);
    if (r.error) throw r.error;
  }
}
