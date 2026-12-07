# Website CMS — setup & handover

The site now has a built-in admin at **`/admin`**. Everything that used to be hardcoded in
`src/lib/site-data.ts` (news, gallery, projects, promises, endorsements, contact details) is
editable there, and **Get Involved sign-ups are now saved** (before this, they were only
logged and then lost, because no webhook was configured).

## 1. Deploy (one time, ~10 minutes)

1. **Upload the files to GitHub.** Unzip the package. On github.com/Akande-M/yunusakintunde, click
   **Add file → Upload files**, drag in the `src` and `supabase` folders plus this file,
   and click **Commit changes**. Existing files get replaced; that's expected.
2. **Wait for Lovable to sync.** Open the project in Lovable. The commit shows up in the history within a minute or two.
3. **Create the database tables.** In the Lovable chat, send:
   > Apply the two SQL migrations in `supabase/migrations/` (`20261116090000_cms_schema.sql`, then
   > `20261116090100_cms_seed.sql`) to the Cloud database exactly as written. Do not change any other code.

   Approve the migration when Lovable asks. The seed copies today's content in, so the live site
   looks exactly the same afterwards.
4. **Publish** in Lovable.
5. **Create the first admin.** Go to **`<your-site>/admin/setup`**, enter the private setup code (sent
   separately; it is *not* in this repo), and enter the senator's team lead's name, email and a password.
   This page stops working as soon as one admin exists.
6. **Recommended:** in Lovable Cloud → Users/Auth settings, turn **off public sign-ups**. Staff
   accounts are only ever created from the admin's Team page.

> Until step 3 is done, the site keeps showing the original built-in content, so nothing breaks
> in between.

## 2. Who can do what

| | Editor | Admin |
|---|---|---|
| Write, edit, publish, unpublish news | ✅ | ✅ |
| Photos, videos, projects, promises, endorsements, homepage text, contact, socials | ✅ | ✅ |
| View sign-ups, mark them followed up, export to Excel | ✅ | ✅ |
| Delete sign-ups | — | ✅ |
| Add/remove team members, reset passwords, change roles | — | ✅ |

**Adding someone:** Team → Add team member. The site creates a temporary password. Copy the
message and send it privately (WhatsApp/call). They choose their own password at first sign-in.
**Forgotten password:** an admin clicks the key icon on that person's row.

## 3. Day-to-day

- **News.** *Publish* puts a story live immediately. Set a future date to schedule it. A story with no
  "Full story" text shows as a card only ("Full story coming soon"). Changing the web address of a
  live story breaks links that were already shared.
- **Media.** Upload several photos at once; they're shrunk automatically for mobile data. For videos,
  paste a **YouTube link** (best for anything long) or upload a short clip (50 MB max).
- **Homepage campaign film.** Site content → Homepage → paste the YouTube link. The placeholder
  disappears automatically.
- **Sign-ups.** Call or WhatsApp straight from the list, and tick "Followed up" when done. Export gives a
  CSV that opens in Excel or Google Sheets.
- **Placeholders.** Fields still containing `[brackets]` or the dummy phone number show a ⚠ warning.

## 4. Optional: forward sign-ups somewhere else

Sign-ups are always stored in the database. To *also* push each one to Mailchimp, Google Sheets,
Zapier or a CRM, add a secret **`SIGNUP_WEBHOOK_URL`** in Lovable Cloud → Secrets pointing at that
tool's webhook URL. The form only tells a visitor "success" if at least one of the two actually stored it.

## 5. Technical notes

- Tables: `news_posts`, `gallery_items`, `projects`, `commitments`, `endorsements`, `site_settings`,
  `signups`, `user_roles`. Storage bucket: `media` (public read, staff write, 50 MB/file).
- Row-level security: the public reads only published rows; only staff (`user_roles`) can write;
  nobody can grant themselves a role (roles are changed only by admin-checked server functions using
  the service role). `created_by` / `updated_by` are stamped automatically on every change.
- The public read layer (`src/lib/cms.ts`) always filters to published content, and falls back to the
  original static content if the database is unreachable.
- `src/lib/db.ts` uses a loosely-typed client, so the code compiles both before and after Lovable
  regenerates `integrations/supabase/types.ts`.
- Not yet in the CMS (still in code): the Biography page and the three "evidence" cards on Record &
  Agenda. The site header name and role also still come from `src/lib/site-data.ts`.

## Update 3 (Nov 2026): Major achievements + Support page

- **Homepage → Major achievements:** one card per local government (7 at launch) plus a
  Legislative Duties card, sliding right to left on their own. Editors manage them under
  **Admin → Achievements**: one achievement per line; figures are bolded and icons picked
  automatically. Add Oyo zone LGAs there.
- **/support:** the shareable "I SUPPORT SENATOR AKINTUNDE FOR 2027" card. On phones,
  "Share image" sends the picture itself to WhatsApp/Status/Instagram/Facebook. On computers it
  downloads, and link shares show the card as their preview. The photo and both logos are
  replaceable under Site content → Images ("Support card photo", "Support card: APC logo &
  thumbprint", "Support card: Senate logo").
- `public/support-card.jpg` is the pre-made preview image used by WhatsApp/Facebook link
  previews. If the support photo is changed, ask a developer to regenerate it.
- Database: apply `supabase/migrations/20261118090000_cms_achievements.sql`
  (and `20261117090000_cms_images_footer_copy.sql` if not applied yet).

## Update 5 (Nov 2026): View all achievements + photos

- **/achievements** shows every card at a glance: totals strip (LGAs, projects, streetlights,
  patients, added up from the wording), zone filter, and a photo tile for every achievement.
- **Admin → Achievements:** page heading/intro, the "Let's do more" tagline and the Senator's
  portrait (shown on every carousel card), and an **Add photo** button on every achievement.
  Achievements without a photo show a matching icon.
- Use only real photos of the actual projects. Don't use stock or internet images.
- Database: apply `supabase/migrations/20261118120000_cms_achievements_page.sql`.

## Update 6 (Nov 2026): images uploaded in the CMS always show

- Uploads are converted to web-safe formats automatically (iPhone/Mac **HEIC** photos → JPEG),
  and each upload is checked to load for visitors before it's accepted.
- Pasted image links that don't load are flagged in red.
- Site content page: a "Save all changes" bar appears whenever something isn't saved yet.
  Uploading a photo is not enough. It goes live only after saving.
- Admin dashboard → **Check all images** lists any image visitors can't see, with a Fix link.
- Storage: the `media` bucket must be **public**
  (`supabase/migrations/20261118140000_media_bucket_public.sql`).

## Update 7 (Nov 2026): moved off Lovable hosting + contact lists

**Sign-ups → Email list / Phone list:** one sheet each (duplicates removed, newest details
kept, numbers also given in +234 WhatsApp format). Export to **Excel** or **PDF**, or **Copy all**
(emails comma-separated for BCC, numbers one per line). The interest filter and search apply.

**Hosting:** the site now builds with standard tooling and deploys to **Vercel** (see README).
The database, logins and uploaded photos stay on **Lovable Cloud**.

### Go-live order (important)
1. In the Lovable chat, apply these migrations **in this order** *before* switching to Vercel
   (the new sign-up form relies on step c):
   a. `20261118120000_cms_achievements_page.sql` (skip if already applied)
   b. `20261118140000_media_bucket_public.sql` (harmless if storage is already public)
   c. `20261121090000_no_service_role.sql`
   d. `20261121100000_self_hosted_image_urls.sql`
2. Lovable → Cloud → Users → Auth settings: keep **sign-ups enabled**; add your Vercel URL and
   `https://yunusakintunde.com/**` to the allowed redirect URLs.
3. Deploy to Vercel (README). The build downloads the 20 built-in images automatically;
   run `npm run images` once locally and commit `public/site-images/` to remove the last
   dependency on Lovable hosting.
4. Point `yunusakintunde.com` at Vercel (Vercel → Domains shows the DNS records).
5. In Lovable → Project settings → GitHub: **disconnect** the repo, so Lovable's builder no longer
   edits this code. Keep the Lovable project itself: it hosts the database.

### Team changes
Adding staff no longer creates passwords. **Team → Invite**: the person creates their own
account at `/admin` ("Invited? Create your account"), confirms their email, and is given the
role automatically. Password resets are emailed ("Forgot password?" / key icon on Team).

## Update 8 (Nov 2026): database catch-up for Vercel
If the Team page says "Could not find the function public.list_staff", or the Get Involved form
fails on Vercel, the database update hasn't been applied yet. Open the Lovable project chat and send:
*"Run the SQL in supabase/APPLY_IN_LOVABLE.sql on the Cloud database exactly as written, as one migration."*
(If Lovable is disconnected from GitHub, paste the file's contents into the chat instead.)
New sign-up option: "Share project testimonial".

## Update 9 (Nov 2026): new menu, Pages and Menu editors
**Apply the database update first.** In the Lovable project chat, send:
*"Run the SQL in supabase/migrations/20261123090000_cms_pages_and_menu.sql on the Cloud database
exactly as written, as one migration."* Until it runs, the site shows a basic built-in menu
(Home, About, News & Media) and the Pages and Menu screens show a warning.

What's new:
- **Top menu**: Home · About · Legislative Work · Political & Party Leadership · News & Media, then
  the Get in touch button. Items with sub-links open on hover (and on click or keyboard). On phones,
  they open as an accordion. The APC Candidate badge is no longer in the header.
- **Admin → Pages**: the pages under the menu (Bills & Motions, Committees & Oversight, Outreach,
  Infrastructure Projects, Skills, Jobs & Empowerment, Recognition, Campaigns & Mobilisation,
  Constituency Engagements, Stakeholder Engagements, and any new ones). Each page has a title, a
  main photo, an intro and a list of sections:
  - Text (with an optional photo), Cards with photos, Photo gallery: typed in on the page.
  - Projects list, Bills & motions, Achievements by topic: pulled from Record & Agenda → Projects
    and Achievements, so you edit that content once and it updates everywhere.
  Use **Preview** to see unsaved changes. **Publish** puts it live. A **draft** is never shown to
  visitors. Its menu link opens a "Coming soon" page until you publish it.
- **Admin → Menu**: rename, reorder, show or hide, move under another item, or add links (to a
  page, a built-in page or any web address) up to three levels deep.
- The old **Record & Agenda** page is split: the promise tracker and 2027 agenda are now at the
  bottom of **Achievements**, and the projects list is on **Infrastructure Projects**.
  `/record-agenda` redirects to Achievements. (The admin screen is still called Record & Agenda.)

## Update 10 (Nov 2026): new header design
**Apply the database update first.** In the Lovable chat, send: *"Run the SQL in
supabase/migrations/20261123130000_header_and_menu_icons.sql on the Cloud database exactly as
written, as one migration."* Until it runs, the header uses its default wording and the icons are
picked automatically. The site works either way.

- Two-tier header: a green top bar (phone, email, "Follow us" with Facebook, X, YouTube and
  Instagram icons) above the dark green main bar (logo, menu, "Get in touch" button).
- **Admin → Site content → Header**: show or hide the top bar, phone, email and social icons; the
  "Follow us" text, the name beside the logo, and the button text and link.
- Social icons become clickable once their links are added under **Social links**.
- The phone number stays hidden while the Contact details phone is still a placeholder.
- Menu groups open a full-width panel listing their links with icons. Constituency Interventions
  & Development Projects opens its own drop-down beneath it.
- **Admin → Menu**: each link has an **Icon** choice ("Automatic" picks one from the wording).
- The active menu link is bold with a thick gold underline.
- Footer copyright: `{year}` is replaced with the current year (stray braces like `{2026}` are removed).

## Update 11 (Nov 2026): Recognition page, everything under Pages
**Apply the database update first.** In the Lovable chat, send: *"Run the SQL in
supabase/migrations/20261124090000_recognition_and_page_text.sql on the Cloud database exactly as
written, as one migration."* It fills in and publishes the Recognition page (only if it is still the
untouched draft) and lets the website read the Biography and page-heading text.
**Delete `src/routes/admin.menu.tsx`** in GitHub: the Menu screen has been removed.

- **Recognition** (About → Recognition): introduction, the honours text, a numbered list of public
  service roles and a photo gallery of 14 pictures with captions. Edit any of it in Pages →
  Recognition. Photos open large when clicked.
- **New section type, "Numbered list"**: one item per line, numbered automatically.
- **Pages** now lists every page. Main pages (Home, Header & top menu bar, Biography,
  Achievements, News & Updates, Media Gallery) open their own editors. **Achievements** and the
  new **Biography** editor live here, not in the sidebar.
- **Biography editor**: introduction, APC badge on/off, key facts, story, both photos, timeline.
- **News and Media**: the heading at the top of each page is editable ("Page heading" panel).
- **Menu screen removed.** Each page in Pages has a **Top menu** box: not in the menu, on the main
  bar, or under a group, plus the menu text and its position. Deleting a page also removes its
  menu link. Menu icons are picked automatically from the link text.

## Update 12 (Nov 2026): Bills & Motions content, "Content updates" (no more SQL for content)
No database step. Upload, deploy, then open the CMS dashboard.

- **Content updates**: new content prepared with the code (text, captions, photos) now shows up as
  a gold "Content updates ready" box on the Dashboard and on Pages. Click **Apply** to put it live,
  or **Don't apply** to skip it. Each update runs once and everything stays editable afterwards.
  Only changes to the database *structure* (new tables or settings) still need a migration.
- First update: **Bills & Motions**: the new introduction, 6 bills and 2 motions sponsored and
  supported (shown as bold title + description), the two bills at the stakeholders' engagement,
  and a 20-photo "In the Senate" gallery. The Legislative Duties card on Achievements gets the same
  list. Photos are in `public/site-images/legislative/` (the smaller ones were upscaled 2×).
- Numbered list sections: write `Title: description` on a line to show a bold title with the
  description under it.

## Update 13 (Nov 2026): last routine database step
**Apply once in the Lovable chat:** *"Run the SQL in
supabase/migrations/20261124130000_open_settings_reads.sql on the Cloud database exactly as
written, as one migration."* After this, new kinds of site settings show on the website without
any database change. Private settings (the content-updates log, and any key starting with
`private_`) stay hidden from visitors.

## Update 14 (Nov 2026): photo frames, Committees, Constituency pages
No database step. Upload, deploy, then click **Apply** in the dashboard's Content updates box.

- **Photo frame choice**: in Pages (main photo, text photos, cards, galleries) and on Achievements
  photos, each image has *Frame on the website*: Landscape, Portrait, Square or Original. Gallery
  photos default to Original (their own shape); the others default to Landscape. (The homepage
  carousels keep their fixed frames.)
- **List sections** can be numbered or bullet points.
- **Content update**: Bills & Motions (Geomatics bill corrected to 2024 (SB.496), police retirees
  section, public hearing photos, committee work photos, 5 more Senate photos), Committees &
  Oversight (published), a new Constituency Projects & Interventions page linked from its menu
  group, and new text at the top of Outreach, Infrastructure Projects and Skills, Jobs & Empowerment.

## Update 15 (Nov 2026): photos always show; Oversight, Outreach, Infrastructure content
No database step. Upload, deploy, then open the CMS dashboard.

- **Why some photos didn't show:** photos that come with a code update live in
  `public/site-images/…` and only exist on a host once that host has redeployed. The live site
  (lovable.yunusakintunde.com) hadn't been republished, so new photos were missing there.
- **Fix:** the dashboard now shows **"N photos to move into the media library"**. Click **Fix photos
  now**: each photo is copied from GitHub into the media library (where CMS uploads go) and the
  pages are updated. They then show on every host straight away. Content updates also do this
  automatically when you click Apply.
- Photos you upload in the CMS always go to the media library and show immediately.
- **Content update**: Committees & Oversight (Police Affairs engagements and the meeting with the
  Canadian High Commissioner), Outreach (optical and medical outreach), Infrastructure Projects
  (education infrastructure, ICT centres, water, Light Up Oyo Central, transformers, markets).
- List sections can have closing text under the list.

## Update 16: local government tabs, simpler admin, 20 photos

- **Admin menu**: Start here, Add photos, Pages, News, Sign-ups. Rarely used screens are under "More".
- **Add photos** (`/admin/photos`): pick a page, optionally a local government, a photo section (or start one), drop photos, add captions, Save.
- **Local government tabs**: every page section has a local government picker. Sections with one show under that local government's tab (zones: Ibadan, Oyo, Ogbomoso). A "Local government tabs" section sets where the tabs sit and their heading; the "Local government tabs from Outreach, Infrastructure & Skills" section (Constituency page) gathers all three pages' tabs.
- **List and card sections** can have their own photo beside the heading.
- **Dashboard "Website updates" box** stays visible and shows each step, success or the error, instead of disappearing.
- Content update `2026-11-24-local-government-tabs` rearranges Infrastructure, Outreach and Skills by local government, adds 20 photos (`public/site-images/infrastructure`, `public/site-images/skills`), adds tabs to the Constituency page, removes the sample "Delivered projects" list from Infrastructure, and regroups Achievements (adds Afijio, Atiba, Oyo East, Oyo West).

## Update 17: photos on achievements, Committees tabs, media library

- Achievement items and the "Second list" (e.g. schools renovated) each take a photo in Pages → Achievements. Items without a photo show a designed panel (icon + headline figure) instead of a blank box.
- The Senate "Legislative Duties" card is no longer shown on Achievements; the bills and motions live on Bills & Motions.
- Any page section can be given a **Tab** name; sections sharing a name show together in that tab (used on Committees & Oversight). Text sections can have a **second photo**.
- The Media page now includes every photo used on any page or achievement card automatically, in tabs by page (In the Senate, Committees & Oversight, Recognition & Awards, Infrastructure, Outreach, Skills & Empowerment), plus the Media gallery items.
- `STOCK_IMAGES` in `src/lib/cms.ts` lists the template pictures from the first build; they are never shown in the media library. Content update `2026-11-25-photos-and-committee-tabs` removes them from pages and hides them in the gallery.

## Update 18: Political Leadership & Oversight pages, Skills content

- New section type "Tabs of the pages under this page in the menu" (`subpages`): one tab per page linked under this page in the top menu, showing that page's content. Used on Political Leadership & Party Engagement. Edit each sub-page and the tabs follow; menu order sets tab order.
- New pages: political-leadership-and-party-engagement (menu group now links to it), constituency-engagements, campaigns-and-mobilisation, stakeholder-engagements, oversight-and-institutional-engagement ("Oversight" in the menu).
- Skills, Jobs & Empowerment: five topic tabs plus local government tabs; Job Beneficiaries photos.

## Update 19: In the press, FCE (Special) Oyo, the book

- **In the press** (Admin → News, bottom): paste an article link; the server reads its preview (headline, picture, description, date) like a social-media link preview (`src/lib/press.functions.ts`). Stored in `site_settings.press_links`. Shown on /news, 16 per page with "Page x of y" arrows; Read opens a reader on the site (YouTube links play there); the full article opens on the publisher's site in a new tab.
- Biography parts can each have a photo and caption.
- The Media page also shows Biography photos.

## Update 20: clean-up after QA

- Political & Party Leadership is one page with four tabs; the old sub-page links redirect to their tab (`MOVED` in `src/routes/$slug.tsx`).
- Infrastructure and Outreach sections are grouped into topic tabs (the Tab field in the page editor).
- Biography: each part shows its photo beside the text, alternating sides; timeline in its own band.
- Endorsements with placeholder names ("[Party Leader Name]") are never shown, and the section hides when there are none. The sample news stories with no text are drafts.
- Home: no "Campaign film coming soon" placeholder; the APC badge reads "APC, Oyo Central".
- Media: "In Office" is the first tab after All.

## Update 21: campaign jingle, local contacts, large videos

- Home: the "Quote & campaign film" band sits just above Major achievements. The film plays from `public/site-videos/campaign-jingle.mp4` (re-encoded to 720p, 10 MB, so it streams on phones) with a cover still; the cover can be changed under Header, footer & home → Homepage → Film cover.
- Home → News & updates also shows the four newest "In the press" stories; Read opens the same reader as the News page.
- "In the press" cards whose website gave no picture show a photo of the Senator (`SENATOR_PHOTOS` in `PressCoverage.tsx`) with the outlet's name on it.
- Get Involved: "Contact Us" with a tab per local government (CRC first, then LOs, then SAs; phone numbers call when tapped). Edit under Header, footer & home → Local contacts (stored in `site_settings.lga_contacts`). Link to one tab with `/get-involved#contact-oyo-east`.
- Video uploads over 50 MB are made smaller in the browser before upload (720p, bitrate chosen to fit). It runs in real time, so the tab must stay open; very long videos lose quality, so YouTube is still best for anything over about 10 minutes. True "unlimited" uploads need the storage bucket's 50 MB limit raised in the database.

## Update 22: photos with national leaders

- Political Leadership & Party Engagement → Stakeholder Engagements tab ends with a "With National Leaders" gallery (7 photos in `public/site-images/stakeholders/`). Captions are editable in Pages.

## Update 24: rollback of Update 23, then the office's facts in the existing layout

- All code is back to Update 22. Start here → "Undo the master-content update" restores the content as it was after Update 22 (from a snapshot taken just before Update 23).
- Then "The office's facts, in the current page layout" corrects figures and wording in place (streetlights, boreholes, optical outreach, jobs, bills SB.497 and SB.1017, motions, roads, community development, awards, committee names, the Senator's full name, third-person wording) and adds the Oyo State 2026 APC Presidential Rally photos. No layout changes.
- Three files from Update 23 are empty placeholders and can be deleted on GitHub: src/components/site/ProjectFinder.tsx, src/components/site/ProjectStatus.tsx, src/content-updates/2026-11-26-master-content.ts.

## Update 25: the office's feedback (manifesto scorecard, one photo in one place)

After uploading and republishing, open **Start here** and apply “Office feedback: 2023 manifesto scorecard…”.

- **2023 manifesto scorecard** on the homepage (after Major achievements) and on Achievements. Edit it under
  **Record & Agenda → 2023 promises**: each promise has a status (Delivered, Facilitated, Ongoing, Not yet delivered)
  and “What was done”. `{projects}` in the text shows the live project count. The old tracker rows and the 2027
  agenda are hidden (not deleted) until the current manifesto is supplied.
- **Key figures** (homepage and Achievements) are edited in one place: **Header, footer & home → Key figures**.
  `{projects}` counts the achievement-card items automatically. “The record at a glance” tiles are edited there too.
- **No repeated photos**: achievement cards keep only four accurate photos; every photo appears once across the site
  (page header photos are not repeated in the page body). The Media Gallery is the archive; the rally photos are in
  both the gallery and Campaigns & Mobilisation, as requested.
- **Recognition**: awards showcase at the top (links to “Recognition in pictures”), then lists by category; COP29 added.
- **CMS Pages**: Biography and Achievements are listed under About with Recognition.
- **Contact** page is “Get in touch”: office (Owode, Oyo town), email, enquiry form, local liaison contacts.
  Phone and opening hours stay hidden until they are entered under Header, footer & home → Contact.
- **Menu**: Constituency submenu (Education, Healthcare & Outreach, Roads & Infrastructure, Water & Solar Lighting,
  Markets & Electricity, Skills, Jobs & Empowerment, Agriculture), Political submenu (4 tabs), News & Media → Press Releases.
- **News** has the six categories from the office’s guide; press items show “From {source}”.

## Update 26: Oyo-zone achievement lists, homepage order and news picker

After uploading and republishing, open **Start here** and apply “Full achievement lists for Afijio, Atiba, Oyo East and Oyo West”.

- **Achievement cards**: Afijio (12), Atiba (11), Oyo East (11) and Oyo West (13) now carry the office’s full lists and
  “Schools renovated”. They feed the Achievements page and the homepage “Major achievements” carousel.
- **Homepage sections**: Header, footer & home → Homepage → “Homepage sections”. Arrows move a section, the eye hides
  or shows it. The top of the page (headline and photo carousel) always stays first.
- **News on the homepage**: same tab → “News on the homepage”. Add stories (news posts or “In the press” items) and
  order them. With none picked, the newest 9 posts and 4 press stories show automatically.
- The figure card under the hero photo is gone, an empty line under the hero no longer leaves a gap, section spacing
  is tighter on phones and desktop, and the achievements carousel now fits each local government’s card instead of
  the tallest one.

## Update 27: Recognition awards carousel, news categories, Press Releases vs News & Updates

After uploading and republishing, open **Start here** and apply “Recognition: the office’s 15 awards and award carousel…”.

- **Recognition**: the top of the page is a carousel of the 15 award graphics; “Awards and honours at a glance” lists
  the same 15 awards. Any page can have a header carousel: **Pages → (page) → More photos at the top (carousel)**.
- **Achievements**: four key figures are back at the top (edit them in Header, footer & home → Key figures).
- **News page** has two tabs:
  - **News & Updates**: links to stories on other websites, added under **News → Media coverage**.
  - **Press Releases**: stories written in the CMS (**News → New press release**). The menu’s “Press Releases” opens this tab.
- **Categories**: “Press Release” is a category; pick **+ New category…** in a story’s Category box to add your own.
  Media coverage links can be given a category too (or left on automatic).
- Story pages no longer show a “Photos from the event” heading; extra photos (optional) show under the story.

## Update 28: news save fix, videos in news, Videos page, contact button

After uploading and republishing, open **Start here** and apply “Add the Videos page to the News & Media menu”.

- **News save error fixed** (“violates check constraint news_posts_category_check”): the database only accepts its four
  original categories, so the chosen category (Press Release, Others, any new one) is now stored separately in
  site_settings (`news_post_categories`) and the table gets the nearest original value. No database change needed.
- **Videos in news stories**: “More photos and videos” accepts video files (mp4, mov, webm) and YouTube links.
- **Videos page** (`/videos`, News & Media → Videos): tabs for Media rounds, Projects, Endorsements, Testimonials,
  Recognition and awards. Add videos in the CMS under **Videos** (upload a file or paste a YouTube link, pick the tab).
  The tab is stored in site_settings (`video_categories`).
- **Contact page**: the gold “Send an enquiry” button is at the top right, above the local government tabs, and scrolls
  to the form.

## Update 29: “Add achievement” works; sitemap and robots.txt

- **Achievement cards → Edit → “Add achievement”** (both lists, e.g. the achievements and “Schools renovated”) now adds
  a new empty row to type into. Before, the new row was removed instantly because it was empty. Empty rows are still
  dropped when you save. The “10 major achievements” count on the website follows the number of items.
- `public/sitemap.xml` and `public/robots.txt` (admin excluded) for search engines.

## Update 31: Kit mailing list (welcome email)

- Footer on every page: “Get updates from the Senator’s office” (first name + email → Kit).
- Contact page enquiry form: optional box “Also send me email updates…” (adds them to Kit after the enquiry is saved).
- Each sign-up is added to Kit and tagged with tag 26934224 (`KIT_TAG_ID`); the tag starts the welcome email.
- **Server setting required:** `KIT_API_KEY` = the Kit v4 API key. Set it on the host (Vercel → Settings → Environment
  Variables; cPanel → Setup Node.js App → Environment variables), never in this public repository.

## Update 32: Kit set-up check in the CMS

**Sign-ups → Mailing list (Kit): check the set-up.** Run on the live server: confirms KIT_API_KEY is set, Kit accepts it,
tag 26934224 exists (and its name), and whether an email is in Kit, active and tagged. “Send test sign-up” signs an
address up the same way as the footer form. Each failed step says what to fix.
