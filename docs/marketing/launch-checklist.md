# Paced launch checklist

**Status:** working draft — 29 Dec 2026. Owner tags: **[S]** Samuel,
**[H]** Hermes (can do with tools). Tick boxes as they land; anything that
changes a claim gets mirrored into `docs/store-listings.md` and the stores.

Companion docs: `docs/marketing/screenshots.md`,
`docs/marketing/listing-copy.md`, `docs/marketing/video-tools.md`,
`docs/design/analytics.md`.

## 0. Store compliance and release hygiene (do first)

- [ ] **[S] App Privacy label** in App Store Connect (web UI only, no API):
      Data Linked to You → App Functionality, per the table in
      `docs/store-listings.md`. Live page still says Data Not Collected.
- [ ] **[S] 0.1.47 App Store review** outcome — awaiting review; auto-releases
      on approval. On approval: confirm live listing shows the 0.1.47 copy.
- [ ] **[H] Play production release name**: rename the live release from
      "1047 (0.1.47)" to "0.1.48" and attach the en-GB/es-ES 0.1.48 notes
      (needs the production permission on the Play service account, or 30 s in
      the Console).
- [ ] **[S] Play service account production permission** — so future releases
      and listings can be updated via API instead of hand.
- [ ] **[S] Release 0.1.49** (release-please PR #162 open) — includes the Tauri
      CSP fix; decide whether it goes to TestFlight/Play right away or rides
      with the next feature.
- [ ] **[S] App Store next version** (0.1.49 draft) with the refreshed copy
      once `listing-copy.md` is signed off; 0.1.47 is in review — don't touch it.
- [ ] **[S] Play Data safety form** matches reality (no data collected except
      account + user content, no third-party analytics, no ads).

## 1. Assets

- [ ] **[S+H] New screenshot set** — 6 panels, template and captions in
      `docs/marketing/screenshots.md`; capture in the Simulator, compose,
      check at 300 px, upload to ASC and Play; es-ES set too.
      → en-GB done — v2 set (31 Dec, indigo dark): `docs/store-screenshots/{app-store,play}/en-GB/`
      (the 30 Dec v1 indigo set is superseded). Play phone screenshots swapped to v2;
      App Store 0.1.51 still carries v1 (swap needs the version out of review); es-ES still to do.
- [ ] **[S+H] App Store preview video (optional)** — 15–30 s, real app
      screen capture only (Screen Studio or free Simulator + ffmpeg path,
      see `video-tools.md`).
- [ ] **[S+H] Landing/YouTube demo video** — 30–60 s of the core loop
      (Today → complete → add task → offline → widget).
- [ ] **[S] Play feature graphic** (1024 × 500) refreshed with the Today screen.
      → v2 art ready in `docs/store-assets/play/feature-graphic-1024x500.png` (+ `icon-512.png`
      for the new app icon); upload both by hand in Play Console.
- [ ] **[H] Landing image swap** — hero mock and DeviceShowcase use the new
      Today captures (light + dark); `docs/screenshots/` refreshed.
- [ ] **[S] Social card / OG image** matches the new hero.

## 2. Website

- [ ] **[S+H] Landing copy pass**: hero headline benefit-led, one clear CTA
      (App Store badge, Play badge, "try in the browser" secondary), no
      unprovable claims (see `docs/store-listings.md` claims table).
- [ ] **[H] Store badges verified** — App Store badge points at the live app;
      Play label shows when the app is found by search.
- [ ] **[H] Support link** (Polar "Support Paced" / Buy Me a Coffee) visible
      in footer as today; check it resolves.
- [ ] **[H] Self-hosting docs** linked from footer/support (self-hosters are a
      launch channel).
- [ ] **[H] Basic site QA**: all pages 200, sitemap includes new pages, meta +
      og tags, Lighthouse performance pass, works without JS errors.
- [ ] **[H] Uptime check** on https://paced-pb.samuelmf.com/api/health and
      https://paced.app (cron or Vercel monitor), alert if down.

## 3. Measurement (see `docs/design/analytics.md` for the spec)

- [ ] **[S] Sign off analytics spec** (tool choice, subdomain, wording).
- [ ] **[H] Deploy analytics** (self-hosted Umami + stats.paced.app) and wire
      the marketing layout + `cta_click` attributes.
- [ ] **[H] Privacy page paragraph** live before the analytics script is.
- [ ] **[H] Growth SQL** (`scripts/growth-metrics.sql`) producing signups,
      activation, D7/D30; numbers in the Sunday weekly review.
- [ ] **[S] Baseline written down** before launch (current signups/WAU/installs).

## 4. Reliability and QA before traffic

- [ ] **[S] Transactional email on prod PocketBase** — signup / verification /
      password reset reach a real inbox (Resend). New traffic hits this first.
- [ ] **[S] Reminders fire with the app killed** on a real iPhone and Android
      (native scheduling; the notification-tap path). Core retention promise.
- [ ] **[S+H] Two-device sync smoke**: create on web, see on phone; offline
      create on phone, sync when back; conflict/no-duplicate check.
- [ ] **[S] Signup → onboarding → Today first-run** walked on a clean device
      (video/screenshots from this are the honest demo).
- [ ] **[S] Account deletion** works in-app (App Review requirement).
- [ ] **[H] Backup/restore** of prod PocketBase verified this month (restore
      rehearsal into scratch).
- [ ] **[S] MCP connection** tested from a fresh assistant session with a
      read-only token (the "works with Claude" claim).

## 5. Legal and claims

- [ ] **[S] Privacy policy** current (analytics paragraph, hosted vs self-host,
      data deletion) — one page, human readable.
- [ ] **[S] Terms** (optional for stores; expected for a paid-support product).
- [ ] **[S] Store copy claims** check: no "first MCP app", no user counts, no
      lock-screen widgets, no third-party analytics/tracking — all true.
- [ ] **[S] Polar "Support" product** terms/pricing page correct.

## 6. Soft launch (before the big day)

- [ ] **[S] 10–20 testers** (friends, TestFlight Friends group, Play internal
      → promote); ask one question: what stopped you opening it a second time?
- [ ] **[S] Collect 3–5 short quotes** (with permission) for the landing page /
      Product Hunt gallery.
- [ ] **[S] App Store rating prompt** in-app (SKStoreReviewController through
      Tauri plugin if one exists; optional) or at least be ready to ask early
      users for a review.

## 7. Launch day

- [ ] **[S] Show HN draft** — angle: offline-first habits+tasks, own data,
      MCP, single Rust/Tauri codebase; be around to answer for 2–3 h.
- [ ] **[S] r/selfhosted post** — self-hosting guide + screenshots; read the
      sub rules first (no pure promo, disclose you're the author).
- [ ] **[S] r/productivity / r/ADHD? / r/GetMotivated** — only where a
      usefulness-first post fits; no drive-by links.
- [ ] **[S] Product Hunt** — gallery assets (new screenshots + 30 s demo),
      tagline from the subtitle, maker comment with the story.
- [ ] **[S] X/Mastodon thread** with 15 s clip; LinkedIn optional.
- [ ] **[S] YouTube Short** (9:16) from the same demo; description links.
- [ ] **[H] Monitoring**: check API health, error rate, signup spikes the same
      day; have the rollback path (revert release) in mind.

## 8. After launch

- [ ] **[H] Week-1 review** — traffic by source, CTA clicks, signups,
      activation, D7; all four analytics questions.
- [ ] **[S] Reply to every store review and HN/Reddit comment** in the first
      week.
- [ ] **[H] Screenshot A/B** on the first panel once there is enough traffic
      (App Store Product Page Optimization, Play listing experiments).
- [ ] **[S] Decide what the numbers say** — double down on the channel that
      converted, drop the one that did not.

## Parked (not launch blocking)

- Dependabot majors (zod 4, vitest 4, wrangler, MCP SDK) + close duplicates.
- Tauri JS/Rust version alignment (currently needs `--ignore-version-mismatches`).
- Desktop signing (macOS notarisation / Windows cert) — needed before
  promoting the desktop downloads.
- Cloudflare token for local MCP worker deploys.
- `any` reduction, more e2e specs.
