# Marketing video tools — options and recommendation

**Status:** research note, 29 Dec 2026. Prices checked from vendor pages /
comparison posts dated Nov–Dec 2026; re-check before buying.

Two different jobs, and the store rules matter:

1. **App Store / Play preview video** — Apple guideline 2.3.4: previews "may
   only use video screen captures of the app itself" (text overlays and
   narration are allowed; 15–30 s, up to 3 per localisation). Play has its
   own preview slot. So this must be _real app footage_, recorded from the
   device or Simulator — 3D device-mockup animation does not qualify.
2. **Marketing video** (landing hero, YouTube Shorts, Reels, Product Hunt,
   posting) — anything goes: real recordings with animated zoom, 3D device
   mockups, Figma-driven motion.

## Options (as of Dec 2026)

| Tool                      | What it does                                                                                                                                | Price                                                                                    | Platform      | Good for                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------- |
| **Screen Studio**         | Records a Mac / tethered iPhone / iPad screen and adds automatic zooms and a smooth cursor; exports 16:9, 1:1, 9:16 up to 4K 60 fps.        | $29/mo, or about $9/mo billed yearly ($108/yr); lifetime licence around $229 (reported). | macOS         | The pragmatic pick for both jobs: clean captures of the real app + polished demo for the site.            |
| **Rotato**                | Screens inside a turning 3D device; mockup animations, batch store images.                                                                  | One-time $79 / $89 / $199 (device and export limits); free trial; web beta ~$15/mo.      | macOS (+ web) | Landing-page hero clip and social clips of a device turning with the Today screen. Not App Store preview. |
| **Jitter**                | Browser motion design from Figma frames: animated text, shapes, clips.                                                                      | Free tier (720p, watermark); Pro $15–19 per editor/month; 4K on Max.                     | Web           | Captions + UI panels animated by hand when you want a designed title sequence.                            |
| **Previewed**             | Browser device mockups, storyboard preview videos, store screenshots.                                                                       | Lite free with attribution; Plus $9.99 one-time; Pro ~$19–29/mo.                         | Web           | Quick mockup clips without installing anything.                                                           |
| **Matte**                 | Mac app for indie devs: App Store preview videos, 3D clips, templates.                                                                      | From ~$8/mo (yearly) or $199 lifetime.                                                   | macOS         | Budget all-rounder aimed at App Store previews.                                                           |
| **SmoothCapture**         | Mac App Store preview capture at Apple's exact sizes.                                                                                       | From $49 once.                                                                           | macOS         | Apple-size previews without manual resizing.                                                              |
| **CapCut / Canva / VEED** | General editors with auto-captions, templates.                                                                                              | Free–$20/mo.                                                                             | Web/mobile    | Cutting a 45 s demo into Reels/Shorts with captions.                                                      |
| **Arcade / Supademo**     | Clickable interactive product demos embedded in the landing page.                                                                           | Free tiers; paid from ~$50/mo.                                                           | Web           | "Try it" tour next to the store badges (optional, later).                                                 |
| **Free path**             | iOS Simulator + `xcrun simctl io booted recordVideo`, `ffmpeg` for captions/crop; Remotion or Motion Canvas if you want code-driven motion. | £0.                                                                                      | macOS         | A perfectly acceptable 20–30 s App Store preview if the recording is good and the captions are clean.     |

## Recommendation for Paced

- **Start with Screen Studio** (monthly $29, cancel after the launch; or the
  yearly/lifetime if it sticks). It covers the App Store preview (real
  capture, 9:16 at 1080×1920 / 1290×2796 crop) and the landing/YouTube demo in
  one tool, and its auto-zoom makes a habit-tick loop feel designed without
  keyframing.
- **Add Rotato only if the landing hero needs a 3D-device shot.** One-time
  purchase, no subscription; the current HeroDeviceShowcase could then play a
  10-second loop of the Today screen instead of a static mock.
- **Skip** Jitter/Matte/SmoothCapture for now — they overlap Screen Studio and
  add another learning curve.
- **Free path is viable**: Simulator `recordVideo` + ffmpeg drawtext captions,
  no new spend; good enough for a first App Store preview while we test.

## First storyboards

**App Store preview, 20 s, portrait, silent-first** (captions on screen,
no voiceover):

1. 0–3 s: Today list — tick an overdue task (Done today fills).
2. 3–6 s: create a task in one tap; tag it.
3. 6–10 s: Habits tab — complete a habit, the arc and streak move.
4. 10–14 s: swipe to Tasks board — drag a card.
5. 14–17 s: airplane mode banner/first frames: offline chip on, tick still works; back online, sync chip clears.
6. 17–20 s: Home Screen widget + end card: "Paced — habits and tasks, done today."

**Social/landing loop, 15–30 s, 16:9 and 9:16**: the same beats with the
device turning (Rotato) and one end frame with paced.app.

Keep every clip truthful to the shipping build, use realistic data, and
re-capture when the UI changes.
