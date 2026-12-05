# ServeKerala.in — business growth and customer connection roadmap

## Product goal

Make ServeKerala the easiest trustworthy way to find and contact a local service provider across Kerala. A customer searches by **service + area**, sees relevant providers and useful details, and contacts a provider directly. A business owner can list once, manage the listing, choose only the areas and services they actually cover, and receive direct enquiries.

Growth must follow real coverage: do not publish a town/service landing page as a useful destination until ServeKerala can show providers there or provide an honest, useful no-results path. Do not claim a provider is verified or available unless the platform can explain and support that claim.

## Progress

- **Started:** Homepage service + location searches now preserve the selected location into the category results URL, and the results loader filters approved listings by that location.
- **Started:** Removed the hard-coded Serper provider key from the server endpoint and SEO tracker. Automated SERP checks now return a clear disabled response instead of storing a key in browser storage/Firestore or creating simulated ranking movement.
- **Next:** Verify the search flow against real listings and no-result cases, then normalize service-area data and improve the owner listing flow.

## Current-state findings

- The public homepage has separate service and location inputs, but `assets/js/search.js` currently routes from the service first and ignores the chosen location when selecting the result page. This breaks the central service + area journey.
- The current directory has many prebuilt area/service pages, but their provider cards load from Firestore in the browser. Server-rendered or statically rendered provider details are needed for resilient, crawlable landing pages.
- Listing, business-page, and owner profile data already exist in Firestore, and the admin already approves listings. This is a useful base for a service-area directory, but field consistency and area coverage need to be formalized before expanding to all 14 districts.
- Owner profile editing exists, but a growth-quality owner journey needs clearer onboarding, duplicate handling, verification status, completeness prompts, and a simple way to keep service areas current.
- Search has click tracking, but the product needs outcome reporting by service and town: searches, zero-result searches, profile visits, calls, WhatsApp clicks, enquiry submissions, and stale listings.
- A current SEO tracker implementation refers to live rank checks and contains a fallback provider key in `api/admin/serp-check.js`. Remove hard-coded API credentials, and do not make a third-party SERP service a dependency for the free growth roadmap.

## Experience principles

1. **One clear search:** service and town are both required where available. Preserve both values from input through results.
2. **Honest coverage:** show current listings, availability freshness, and a clear nearby/notify/list-your-business fallback when none exist.
3. **Useful choices:** providers show services, area coverage, last-confirmed date, contact choices, and only substantiated checks/reviews.
4. **Fast contact:** call and WhatsApp are visible and accessible on mobile; enquiries can optionally go to multiple suitable providers with user consent.
5. **Local language:** allow Malayalam and English navigation, labels, and business-provided summaries. Keep names and verified details faithful to owner submissions.
6. **One source of truth:** service and location taxonomy drives search, owner onboarding, admin review, internal linking, and eligible SEO pages.

## Phased delivery

### Phase 0 — safety, baseline, and product definitions

- Remove exposed provider credentials from source and rotate any real key that was committed or deployed. Keep API keys server-side and validate admin authorization on every privileged API.
- Audit Firebase rules, admin authentication, public listing reads, owner edit rights, and analytics writes before the growth launch.
- Record baseline metrics: indexed valid area/service pages, approved listings by service and town, listing completeness, site search usage, zero-result rate, profile-to-contact rate, phone/WhatsApp clicks, and listing submission completion.
- Decide and document what each trust label means: contact checked, business identity reviewed, qualification checked, owner claimed. Never use a generic verified claim without a defined check.

### Phase 1 — fix the customer discovery journey

- Replace static hard-coded search routing with a unified directory search using service, town, optional sub-service, and optional language.
- Results URL should retain the selection, support sharing/back navigation, and return matching providers rather than always sending a service-only search to `/services/`.
- Sort by exact service-area match, active/approved status, completeness, freshness, and quality signals. Make any paid/featured placement clearly labeled and never let it silently override relevance.
- Build useful empty states: nearest covered towns, other providers who explicitly cover the area, a request-provider form, and a relevant owner recruitment CTA. Do not misrepresent a nearby provider as local.
- Add accessible mobile filters and cards, loading/error states, result counts, clear reset controls, and keyboard/screen-reader labels.

### Phase 2 — build reliable provider profiles and owner onboarding

- Create a guided “List your business” flow: contact verification, business name, service categories/sub-services, districts/towns served, phone/WhatsApp, description, hours, languages, photos, website, and consent.
- Normalize phone numbers and names; detect likely duplicates; show a submission summary before sending to admin review.
- Use explicit states: draft, pending, approved, rejected, needs update, suspended. Only approved active profiles appear publicly.
- Give owners a dashboard to update coverage and contact details, see call/WhatsApp/enquiry counts, and confirm details periodically. Require admin review for sensitive changes/trust claims.
- Add completeness guidance and optional owner-claimed profiles. Never fabricate descriptions, licenses, ratings, or coverage.

### Phase 3 — model all-Kerala coverage and automate area/service pages

- Establish canonical master data for all 14 districts, approved local area names/aliases, service categories, and sub-services. Support Malayalam aliases and spelling variants mapped to one canonical area.
- Model coverage explicitly as service IDs × district IDs × town IDs on each listing. Support providers serving multiple towns without comma-text matching.
- Build a coverage matrix from approved listings. Generate or expose indexable pages only for combinations with meaningful active supply and unique useful content; noindex or omit empty/thin combinations from sitemap until useful.
- Render provider cards and essential page content in HTML at build/request time; add canonical URLs, breadcrumbs, appropriate structured data, and internal links from service, district, and town hubs.
- Regenerate sitemap from eligible pages only. Exclude admin/private/redirect/empty pages. Do not mass-produce near-duplicate text.
- Expand district-by-district using the coverage matrix and owner acquisition. “Across Kerala” means the discovery system supports all districts, with indexable pages becoming available as genuine provider coverage grows.

### Phase 4 — trust, content, and local relevance

- Publish service guides that answer real customer questions: what the service covers, what to ask before booking, safety/qualification checks where relevant, expected process, and service-area caveats.
- Make guides authored/reviewed by the ServeKerala team or a qualified provider; include review dates and clear attribution. Avoid generic keyword filler and fake FAQs.
- Add customer feedback only after a real contact/job interaction, with moderation and anti-spam controls. Clearly distinguish platform-verified interactions from open reviews.
- Create owner acquisition content: free listing benefits, direct lead/contact model, service-area control, profile examples, listing standards, and transparent paid-feature rules if introduced.
- Build local partnerships and owner referral loops; feature real business stories only with permission.

### Phase 5 — measurement and continuous optimization

- Maintain event definitions for `search_submitted`, `search_results_viewed`, `zero_results`, `profile_viewed`, `phone_clicked`, `whatsapp_clicked`, `lead_submitted`, `listing_started`, `listing_submitted`, and `listing_approved`.
- Build an admin growth dashboard by district/service with funnels and weekly changes. Exclude admin/test traffic and protect customer data.
- Use Search Console for impressions/clicks/average positions and manually imported competitor CSVs if desired. Search Console is free and measures ServeKerala only; competitor research can be added as labeled imported Semrush snapshots. Do not present estimates or mock scans as live rankings.
- Prioritize locations with customer demand but weak provider supply; recruit providers there before creating more landing pages.

## Release gates

- Service + town search returns the intended combination and preserves it in a shareable URL.
- Results include only approved, active providers whose declared coverage matches the requested area.
- Empty coverage is clear and offers an honest next step; it does not show fabricated or unrelated listings.
- Owner submissions can be reviewed, deduplicated, approved, edited, and removed with private data protected by Firebase rules.
- Public landing pages contain crawlable useful content and accurate canonicals; noindex/private pages are not in the sitemap.
- Call/WhatsApp/enquiry events can be attributed to the originating service, area, and provider without exposing sensitive data.
- Mobile task completion is checked on common phone widths before each phase is released.

## Recommended sequence

Start with **Phase 0 and Phase 1**, then deliver the owner onboarding and area data model together. Expand public landing pages only after those pieces work. The order matters: traffic sent to empty, stale, or mismatched results reduces customer trust and makes future owner recruitment harder.

## Decisions to confirm before implementation

- Does ServeKerala remain a direct-contact directory, or should customers also submit one request to several matching businesses?
- What does “verified” mean operationally, and what evidence can the team actually check?
- Which pilot districts should be brought to high-quality coverage first? Suggested pilot: existing Kottayam, Alappuzha, Kollam, and Pathanamthitta footprint, then expand by verified supply.
- Should owner listing remain free, and if any premium placement is introduced, how should it be labeled?
