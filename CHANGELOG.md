# Changelog

## [0.1.52](https://github.com/samumartinf/paced/compare/paced-v0.1.51...paced-v0.1.52) (2027-01-02)


### Bug Fixes

* **habits:** completions modal no longer skips past the goal ([#192](https://github.com/samumartinf/paced/issues/192)) ([0859cce](https://github.com/samumartinf/paced/commit/0859cce04cebd81777036afff08cffae58e9e194))
* **sync:** make a habit tick idempotent on retry (SYNC-9) ([#196](https://github.com/samumartinf/paced/issues/196)) ([c34ba8e](https://github.com/samumartinf/paced/commit/c34ba8e71b3b921a516fc8d80b3ea15676eca9f4))
* **sync:** never let a change overtake an earlier one to the same record (SYNC-8) ([#195](https://github.com/samumartinf/paced/issues/195)) ([8826899](https://github.com/samumartinf/paced/commit/88268990d1473aa1c9942199d94cd191091fd2ec))
* **sync:** recognise 'id already exists' on the real SDK error shape (SYNC-7) ([#193](https://github.com/samumartinf/paced/issues/193)) ([1cff38c](https://github.com/samumartinf/paced/commit/1cff38cf5c9bd3306f5af4019438bad3b1385bcb))
* **sync:** retry immediately when back online, in the foreground, or on manual retry (SYNC-10) ([#194](https://github.com/samumartinf/paced/issues/194)) ([2032831](https://github.com/samumartinf/paced/commit/203283169ca42dc75763c306e65289df1dc53f82))
* **today:** show Habits before the task sections ([#182](https://github.com/samumartinf/paced/issues/182)) ([4e625a4](https://github.com/samumartinf/paced/commit/4e625a432e281d1e6b21191ebeac931df64f21a0))
* **ui:** clamp the icon picker to vertical scroll ([#190](https://github.com/samumartinf/paced/issues/190)) ([6c46a7a](https://github.com/samumartinf/paced/commit/6c46a7a85aa0e4279f374adacf058c961c39b36e))

## [0.1.51](https://github.com/samumartinf/paced/compare/paced-v0.1.50...paced-v0.1.51) (2026-12-31)


### Features

* **analytics:** self-hosted Umami on marketing pages with CTA events ([#173](https://github.com/samumartinf/paced/issues/173)) ([d35d49c](https://github.com/samumartinf/paced/commit/d35d49ca117671fb75969e797d1f980105d41674))
* indigo brand, dot-grid logo and refreshed screenshots ([#174](https://github.com/samumartinf/paced/issues/174)) ([c1cf4f5](https://github.com/samumartinf/paced/commit/c1cf4f58772ae72e4f4c16bcc5652f2ba1641279))


### Bug Fixes

* **icons:** icon picker offers only the curated HABIT_ICONS set ([#176](https://github.com/samumartinf/paced/issues/176)) ([e8c706f](https://github.com/samumartinf/paced/commit/e8c706f6aa98e6d59a1807ada4c972b0a97ba8c0))
* **release:** keep src-tauri/Cargo.lock's paced version in sync ([#168](https://github.com/samumartinf/paced/issues/168)) ([6d09ac8](https://github.com/samumartinf/paced/commit/6d09ac8901c48ca20dbfcb5ba318630e117ac9ae))
* **release:** the Cargo.lock jsonpath must read the tagged value ([#170](https://github.com/samumartinf/paced/issues/170)) ([ff5e096](https://github.com/samumartinf/paced/commit/ff5e0969a65fd007bb6214649f00ea244825d994))

## [0.1.50](https://github.com/samumartinf/paced/compare/paced-v0.1.49...paced-v0.1.50) (2026-12-29)


### Bug Fixes

* **sync:** explain rejected changes, make retry honest, lift the pill above the dock ([#165](https://github.com/samumartinf/paced/issues/165)) ([1de1872](https://github.com/samumartinf/paced/commit/1de187290b370ab3198e7a0c0f6afafdb885bfc2))

## [0.1.49](https://github.com/samumartinf/paced/compare/paced-v0.1.48...paced-v0.1.49) (2026-12-29)


### Bug Fixes

* **deps:** align [@tauri-apps](https://github.com/tauri-apps) JS packages with the Rust crates ([#164](https://github.com/samumartinf/paced/issues/164)) ([d5aa85f](https://github.com/samumartinf/paced/commit/d5aa85fb50443170ee9834e48946b14363b67938))
* **security:** allow the Tauri IPC scheme in the webview CSP ([#161](https://github.com/samumartinf/paced/issues/161)) ([7baa1bb](https://github.com/samumartinf/paced/commit/7baa1bb347139c3c24678330e1b9d20c9a977b84))

## [0.1.48](https://github.com/samumartinf/paced/compare/paced-v0.1.47...paced-v0.1.48) (2026-12-29)


### Bug Fixes

* **android:** build with NDK r28 so the app supports 16 KB page sizes ([#159](https://github.com/samumartinf/paced/issues/159)) ([ab3f6a6](https://github.com/samumartinf/paced/commit/ab3f6a6591897afb6092dd17bc10a96d1e8c7ca4))

## [0.1.47](https://github.com/samumartinf/paced/compare/paced-v0.1.46...paced-v0.1.47) (2026-12-29)


### Bug Fixes

* **theme:** stop rogue theme stores stripping html.dark (dark mode low contrast) ([#156](https://github.com/samumartinf/paced/issues/156)) ([0833073](https://github.com/samumartinf/paced/commit/08330733b363c9359711407d37825f08a4c9280b))

## [0.1.46](https://github.com/samumartinf/paced/compare/paced-v0.1.45...paced-v0.1.46) (2026-12-29)


### Features

* **tasks:** add completedAt so Done today knows when a task was ticked ([#152](https://github.com/samumartinf/paced/issues/152)) ([376df68](https://github.com/samumartinf/paced/commit/376df68c3573840ad39fdd19cee893b6876b1fc4))
* **today:** rebuild Home as one ranked Today list (FEAT-2, DES-4) ([#154](https://github.com/samumartinf/paced/issues/154)) ([826cbe7](https://github.com/samumartinf/paced/commit/826cbe7cd8961e5bda689f080bc45ff535f20cda))

## [0.1.45](https://github.com/samumartinf/paced/compare/paced-v0.1.44...paced-v0.1.45) (2026-12-28)


### Features

* **data:** export everything as JSON and import it back (FEAT-1, TRUTH-6) ([#147](https://github.com/samumartinf/paced/issues/147)) ([e45361f](https://github.com/samumartinf/paced/commit/e45361fa5f8ce62c4063e22b10fa2143e815386c))
* **settings:** allow deleting revoked MCP tokens ([#146](https://github.com/samumartinf/paced/issues/146)) ([7708c48](https://github.com/samumartinf/paced/commit/7708c480b3cdcb18ccc0ed323dd41cc960951669))

## [0.1.44](https://github.com/samumartinf/paced/compare/paced-v0.1.43...paced-v0.1.44) (2026-12-28)


### Bug Fixes

* **login:** restyle the 'Use my own server' control to match the login card ([#142](https://github.com/samumartinf/paced/issues/142)) ([eb5a677](https://github.com/samumartinf/paced/commit/eb5a677ae0ceee5e7a34c542a0e1ab1a6f786878))

## [0.1.43](https://github.com/samumartinf/paced/compare/paced-v0.1.42...paced-v0.1.43) (2026-12-28)


### Bug Fixes

* **mobile:** disable pinch and double-tap zoom again (revert DES-8) ([#139](https://github.com/samumartinf/paced/issues/139)) ([44aa6b2](https://github.com/samumartinf/paced/commit/44aa6b28848cc448ffbf8243086007d490169d1e))

## [0.1.42](https://github.com/samumartinf/paced/compare/paced-v0.1.41...paced-v0.1.42) (2026-12-28)


### Features

* **mcp:** read-only MCP tokens (FEAT-9) ([#136](https://github.com/samumartinf/paced/issues/136)) ([caa0b14](https://github.com/samumartinf/paced/commit/caa0b14be715b2fc0c7cc7c6f668bf8944cd7195))


### Bug Fixes

* **i18n:** translate the auth screens and auth store toasts (DES-11 remainder) ([#134](https://github.com/samumartinf/paced/issues/134)) ([8dd7524](https://github.com/samumartinf/paced/commit/8dd75247b55869d9ae92731a6d9c6a51efa3bba8))
* **mcp:** include shared projects and page every list tool (FEAT-9) ([#135](https://github.com/samumartinf/paced/issues/135)) ([2d608ea](https://github.com/samumartinf/paced/commit/2d608ea8278b7e6f788bee07bcdfadeab600b84a))

## [0.1.41](https://github.com/samumartinf/paced/compare/paced-v0.1.40...paced-v0.1.41) (2026-12-27)


### Bug Fixes

* **a11y/i18n:** contrast on habit colours, Spanish for Home and toasts, emoji leftovers (DES-9, DES-11, DES-12) ([#130](https://github.com/samumartinf/paced/issues/130)) ([da1b79c](https://github.com/samumartinf/paced/commit/da1b79c5416ab3d1d23db349e264646aad538a00))

## [0.1.40](https://github.com/samumartinf/paced/compare/paced-v0.1.39...paced-v0.1.40) (2026-12-27)


### Bug Fixes

* **design:** Home hides finished habits, habit grid clips at creation, Kanban dashed border only while dragging (DES-4, DES-6, DES-7) ([#126](https://github.com/samumartinf/paced/issues/126)) ([94c2498](https://github.com/samumartinf/paced/commit/94c24985bc817f5efc56edc1c09aae5c2318c7bf))
* **sync:** client-generated ids and a single writer for every record (SYNC-3) ([#128](https://github.com/samumartinf/paced/issues/128)) ([f7a5494](https://github.com/samumartinf/paced/commit/f7a54946bf4689abe44fde8b60cf54c384e29c18))

## [0.1.39](https://github.com/samumartinf/paced/compare/paced-v0.1.38...paced-v0.1.39) (2026-12-27)


### Bug Fixes

* **sync:** increment habit completions atomically on the server (SYNC-5c) ([#125](https://github.com/samumartinf/paced/issues/125)) ([2c58bb2](https://github.com/samumartinf/paced/commit/2c58bb2ca8f016423798c712d232cce1bae22e2a))
* **sync:** send only changed task fields on update (SYNC-5b) ([#123](https://github.com/samumartinf/paced/issues/123)) ([a2df582](https://github.com/samumartinf/paced/commit/a2df58236a0649a660fca3899b29b0573e8b7d32))

## [0.1.38](https://github.com/samumartinf/paced/compare/paced-v0.1.37...paced-v0.1.38) (2026-12-27)


### Features

* **self-host:** choose your own PocketBase server from the app (HOST-2) ([#116](https://github.com/samumartinf/paced/issues/116)) ([e55a691](https://github.com/samumartinf/paced/commit/e55a691b04ca736a37cbf4c1f9995661b09dc5d5))
* **self-host:** docker compose stack, published images, migrations-only setup (HOST-1) ([#117](https://github.com/samumartinf/paced/issues/117)) ([2182d1c](https://github.com/samumartinf/paced/commit/2182d1ce4d953530eb680a928f50214dc85ccb93))


### Bug Fixes

* **a11y:** allow pinch zoom (DES-8) ([#111](https://github.com/samumartinf/paced/issues/111)) ([74dcc80](https://github.com/samumartinf/paced/commit/74dcc805b372aa4fd04d48e66f9d5f6726ea01b9))
* **auth:** generate a valid username for OTP sign-ups ([#95](https://github.com/samumartinf/paced/issues/95)) ([ac8072c](https://github.com/samumartinf/paced/commit/ac8072c00b22f407d0d65c7b6109eb7b37bb3618))
* **ios:** hide external support links in the iOS app ([#104](https://github.com/samumartinf/paced/issues/104)) ([df40ea5](https://github.com/samumartinf/paced/commit/df40ea58a2c0aebeadff518b2bf12e37c8a8a395))
* **landing:** remove the unverifiable user-count claim from the footer ([#97](https://github.com/samumartinf/paced/issues/97)) ([42dadb5](https://github.com/samumartinf/paced/commit/42dadb5987c3d401eb64aa0f8d8de3143d6c264e))
* **mcp-worker:** escape user input in PocketBase filters ([#99](https://github.com/samumartinf/paced/issues/99)) ([7741929](https://github.com/samumartinf/paced/commit/77419298f1e6c8a7ba22c0f93c5348779f8139ed))
* **mcp-worker:** reject malformed MCP tokens before querying PocketBase ([#94](https://github.com/samumartinf/paced/issues/94)) ([2dc8573](https://github.com/samumartinf/paced/commit/2dc8573373b640fc00d2da46b212d2f897115692))
* **privacy:** use a fixed last-updated date ([#96](https://github.com/samumartinf/paced/issues/96)) ([0b301a4](https://github.com/samumartinf/paced/commit/0b301a4d9034b95bacd171221dee18ec1d2c2938))
* **security:** clear local data on logout and delete accounts server-side ([#107](https://github.com/samumartinf/paced/issues/107)) ([0112cad](https://github.com/samumartinf/paced/commit/0112cad462643e4cc472e743dc74b2735d761509))
* **security:** CSP for the Tauri webview + drop withGlobalTauri (SEC-6a) ([#115](https://github.com/samumartinf/paced/issues/115)) ([fadcb35](https://github.com/samumartinf/paced/commit/fadcb35e3b070ce0cca184d9f7f0d89b5e90e6ed))
* **security:** exact-match project membership with a verified email ([#101](https://github.com/samumartinf/paced/issues/101)) ([d4fe2be](https://github.com/samumartinf/paced/commit/d4fe2be200ae9f0b16fcd7efe7faffd7db6770e1))
* **security:** hash MCP tokens and mint user tokens per request ([#119](https://github.com/samumartinf/paced/issues/119)) ([89ba8ef](https://github.com/samumartinf/paced/commit/89ba8ef2c9267f584565568323f8284fd7af298b))
* **security:** stop logging request/response bodies and add a redacting logger ([#98](https://github.com/samumartinf/paced/issues/98)) ([28ac6e5](https://github.com/samumartinf/paced/commit/28ac6e5392a2ab0c7c1ca91fe07b673d8d15f85c))
* **security:** trust the proxy-appended hop and fail closed in people lookups ([#109](https://github.com/samumartinf/paced/issues/109)) ([45fc234](https://github.com/samumartinf/paced/commit/45fc23481fcad3acadcfb627c09258ac05b79591))
* **sync:** deliver deletion tombstones to project members (SYNC-5d) ([#122](https://github.com/samumartinf/paced/issues/122)) ([8b2dbac](https://github.com/samumartinf/paced/commit/8b2dbac6861175e7ca245aa65f3bf0a2d2d6670f))
* **sync:** offline status driven by the sync queue, honest copy, retry/discard UI ([#121](https://github.com/samumartinf/paced/issues/121)) ([328dd43](https://github.com/samumartinf/paced/commit/328dd43e9f84356cda36c23c86ea135d49652de6))
* **sync:** per-table pull cursors with an overlap window ([#120](https://github.com/samumartinf/paced/issues/120)) ([e403d99](https://github.com/samumartinf/paced/commit/e403d99432647ece931ae45f1f17252f9180b64a))
* **sync:** retry transient failures forever with capped backoff ([#103](https://github.com/samumartinf/paced/issues/103)) ([9d6d662](https://github.com/samumartinf/paced/commit/9d6d66269701186cc628928ba5912e344a9c6d71))
* **sync:** use bulkPut when bootstrapping the local cache ([#102](https://github.com/samumartinf/paced/issues/102)) ([3fd8fb0](https://github.com/samumartinf/paced/commit/3fd8fb03223f16fbc44111ef5b3677544492faae))
* **theme:** share one theme preference between landing, login and app (DES-10) ([#113](https://github.com/samumartinf/paced/issues/113)) ([d6cf999](https://github.com/samumartinf/paced/commit/d6cf9990bb6b8cd022d4fd51fedc81fa99f436e8))

## [0.1.37](https://github.com/samumartinf/paced/compare/paced-v0.1.36...paced-v0.1.37) (2026-12-26)


### Features

* **habits:** schedules — daily, specific days, N times a week, monthly ([#92](https://github.com/samumartinf/paced/issues/92)) ([ef96e6b](https://github.com/samumartinf/paced/commit/ef96e6bdcc34f582912c069b45f9b83611b29794))

## [0.1.36](https://github.com/samumartinf/paced/compare/paced-v0.1.35...paced-v0.1.36) (2026-12-26)


### Bug Fixes

* **habits:** colour the week-matrix icon when the selected day is done; unbreak the habit sheet header ([#90](https://github.com/samumartinf/paced/issues/90)) ([ae7b14f](https://github.com/samumartinf/paced/commit/ae7b14f7d30d97a2c930ea6e73e9792da9e911ee))

## [0.1.35](https://github.com/samumartinf/paced/compare/paced-v0.1.34...paced-v0.1.35) (2026-12-26)


### Bug Fixes

* **ios:** keep the rust staticlib out of the app's Resources phase ([#88](https://github.com/samumartinf/paced/issues/88)) ([dd395e6](https://github.com/samumartinf/paced/commit/dd395e67825aa030ed5eca4f9da59cb4fc24204b))

## [0.1.34](https://github.com/samumartinf/paced/compare/paced-v0.1.33...paced-v0.1.34) (2026-12-26)


### Bug Fixes

* **widgets:** draw the app's real Lucide logos in the widget tiles ([#86](https://github.com/samumartinf/paced/issues/86)) ([3d0cc36](https://github.com/samumartinf/paced/commit/3d0cc360c988729e40b785776535ca1a1d716d5f))

## [0.1.33](https://github.com/samumartinf/paced/compare/paced-v0.1.32...paced-v0.1.33) (2026-12-26)


### Bug Fixes

* **widgets:** register the Swift snapshot writer at startup instead of linking to it ([#84](https://github.com/samumartinf/paced/issues/84)) ([af69541](https://github.com/samumartinf/paced/commit/af695413fda9d9bc124743c54b5eb4e095d8b582))

## [0.1.32](https://github.com/samumartinf/paced/compare/paced-v0.1.31...paced-v0.1.32) (2026-12-26)


### Features

* **widgets:** native iOS bridge + PacedWidget WidgetKit extension (slice 2) ([#81](https://github.com/samumartinf/paced/issues/81)) ([51086b4](https://github.com/samumartinf/paced/commit/51086b4094122035ddf79eda9f4177288c4a7e27))
* **widgets:** widget snapshot contract + debounced sync (slice 1) ([#80](https://github.com/samumartinf/paced/issues/80)) ([2ca55a4](https://github.com/samumartinf/paced/commit/2ca55a4871c4053f9d96ce38d8ceedf6aefc27ad))

## [0.1.31](https://github.com/samumartinf/paced/compare/paced-v0.1.30...paced-v0.1.31) (2026-12-24)


### Features

* **habits:** add condensed HabitArcTile and WeekDotRow components ([#76](https://github.com/samumartinf/paced/issues/76)) ([89baa2c](https://github.com/samumartinf/paced/commit/89baa2c8983e278a6ca0ceef0e4ed9d8e997d8c8))
* **habits:** Day · Week · Cards views with a per-habit week matrix ([#79](https://github.com/samumartinf/paced/issues/79)) ([2116d08](https://github.com/samumartinf/paced/commit/2116d081d7865458e0f9ed51d4fb2441dd1de0e8))
* **habits:** wire WeekDotRow into Home and add a tile-grid view on Habits ([#77](https://github.com/samumartinf/paced/issues/77)) ([14f245a](https://github.com/samumartinf/paced/commit/14f245abf8a91cae60c93649655fea4e41ec80d0))
* **seo:** server-render the marketing pages; clean head, real JSON-LD, sitemap, llms.txt ([#73](https://github.com/samumartinf/paced/issues/73)) ([8590f15](https://github.com/samumartinf/paced/commit/8590f1596f74f71fef5490dc27e7d450f0b40c07))


### Bug Fixes

* **habits:** count completion units everywhere (multi-goal habits) ([#78](https://github.com/samumartinf/paced/issues/78)) ([0aefde7](https://github.com/samumartinf/paced/commit/0aefde7847c80bfbccc8e5e78a8eebe549a66e77))

## [0.1.30](https://github.com/samumartinf/paced/compare/paced-v0.1.29...paced-v0.1.30) (2026-12-23)


### Bug Fixes

* **build:** expose PUBLIC_* to import.meta.env so the App Review demo login works ([#70](https://github.com/samumartinf/paced/issues/70)) ([f7d4fb1](https://github.com/samumartinf/paced/commit/f7d4fb1ada6f6d66bef34eacc0eb6507d189641a))

## [0.1.29](https://github.com/samumartinf/paced/compare/paced-v0.1.28...paced-v0.1.29) (2026-12-23)


### Bug Fixes

* **ci:** bake PUBLIC_DEMO_EMAILS into mobile release builds so App Review can sign in ([#69](https://github.com/samumartinf/paced/issues/69)) ([74cee49](https://github.com/samumartinf/paced/commit/74cee496259e4b8a27d575baf7da9d8173843250))
* **ci:** mobile release builds under tauri-cli 2.13 ([#67](https://github.com/samumartinf/paced/issues/67)) ([d660b48](https://github.com/samumartinf/paced/commit/d660b480230e512dd750ef989234400718c8614d))

## [0.1.28](https://github.com/samumartinf/paced/compare/paced-v0.1.27...paced-v0.1.28) (2026-12-23)


### Features

* **landing:** state open source (AGPL-3.0) with repo link ([c946ecd](https://github.com/samumartinf/paced/commit/c946ecdf059df14a76231fb8a85fb739e75a53b0))
* **landing:** state open source (AGPL-3.0) with repo link ([a475411](https://github.com/samumartinf/paced/commit/a475411a0b2c162bd40a4e136caa0bb35cecbff9))
* **landing:** surface the GitHub link in hero CTA row and footer ([55eb420](https://github.com/samumartinf/paced/commit/55eb420757b8fb60f35b65e795e9df724369a404))
* **landing:** surface the GitHub link in hero CTA row and footer ([b2dd525](https://github.com/samumartinf/paced/commit/b2dd525ca5b71995ca0039066f3d45a67e27e64a))


### Bug Fixes

* **support:** replace dead one-time Polar checkout link ([764fae3](https://github.com/samumartinf/paced/commit/764fae360d0577e536a94cd059778550017873be))
* **support:** replace dead one-time Polar checkout link ([db0d23b](https://github.com/samumartinf/paced/commit/db0d23be8923ed73cb16bbdaa7012a7a2870657b))

## [0.1.27](https://github.com/samumartinf/paced/compare/paced-v0.1.26...paced-v0.1.27) (2026-12-22)


### Features

* **habits:** daily reminder for habits ([c05bfec](https://github.com/samumartinf/paced/commit/c05bfeca5699a7d5f46ae43b87c1a5280436d83c))
* **habits:** daily reminder for habits ([631d022](https://github.com/samumartinf/paced/commit/631d022ec020ae0ad8f53859aae8de192745b3f8))
* **notifications:** Mark done action and cold-start tap persistence ([426aeed](https://github.com/samumartinf/paced/commit/426aeed795026621571ca12d6fe35cc04f0f6a00))
* **notifications:** Mark done action and cold-start tap persistence ([f153787](https://github.com/samumartinf/paced/commit/f153787b57e245c57da8974aa77910048a88d05e))

## [0.1.26](https://github.com/samumartinf/paced/compare/paced-v0.1.25...paced-v0.1.26) (2026-12-22)


### Features

* **dock:** plus orb divides off the capsule (mitosis in, absorbed on exit) ([e485bbf](https://github.com/samumartinf/paced/commit/e485bbf0067c6af9ff826fb22b529551a0d8cafe))
* **dock:** the plus orb divides off the capsule (mitosis in, absorbed on exit) ([8d1f9e5](https://github.com/samumartinf/paced/commit/8d1f9e5ffac134f977f96bc4dc0d5468ac10ad94))


### Bug Fixes

* **mobile:** generate icons from the opaque full-bleed logo ([c615c1d](https://github.com/samumartinf/paced/commit/c615c1da0113f71cc106c79b79f14dad2a5ca135))
* **mobile:** generate icons from the opaque full-bleed logo (App Store rejects alpha) ([c7c7b49](https://github.com/samumartinf/paced/commit/c7c7b4922467fc8d72ea03b17e0399c1d6cf18d3))
* **mobile:** restore the Paced app icon, repair the mobile release workflow ([21db05b](https://github.com/samumartinf/paced/commit/21db05ba8ad4390f9fcebe11b1704acc2534190a))
* **mobile:** restore the Paced app icon, repair the mobile release workflow ([05cc871](https://github.com/samumartinf/paced/commit/05cc8715a77c289982b9da3f94137abb1223d0bb))
* **notifications:** make task reminders actually fire ([0b78d41](https://github.com/samumartinf/paced/commit/0b78d41c85f64f5b3171b846c389a23ba21d08e8))
* **notifications:** make task reminders actually fire ([1f1ca75](https://github.com/samumartinf/paced/commit/1f1ca75f35b2d73169f13aae8407e022a431b2f2))

## [0.1.25](https://github.com/samumartinf/paced/compare/paced-v0.1.24...paced-v0.1.25) (2026-12-22)


### Features

* bigger sheet close button, centred kanban carousel, simpler install drawer ([467777e](https://github.com/samumartinf/paced/commit/467777e609a04071223d3950f14fc5c316722460))
* **habits:** full-height habit list, drop page header, clear the FAB ([418f806](https://github.com/samumartinf/paced/commit/418f806644636071a86016cf0c7c51152927fd26))
* install modal redesign, drop habit completions tab, mobile kanban, Android safe area ([bc69d0b](https://github.com/samumartinf/paced/commit/bc69d0b5842eed0dab93e973abeec20b111aeb85))
* **nav:** dock the orbs with the tab bar, chrome for settings, Home tab ([20ce9a2](https://github.com/samumartinf/paced/commit/20ce9a219e84ce6098ef769177000212e3cbb8a2))
* **nav:** floating glass tab bar — Home · Tasks · Habits ([06e7e6e](https://github.com/samumartinf/paced/commit/06e7e6e5a7f5901397b3b9b0dbb5015e95834b4c))
* **nav:** floating glass tab bar (Home · Tasks · Habits + settings orb) ([2e0353a](https://github.com/samumartinf/paced/commit/2e0353a84d5071f9c5f9a5bb7742390d1a3e0cd4))
* **nav:** swipe canvas — Home · Tasks · Habits as one horizontal pager ([92c0b5a](https://github.com/samumartinf/paced/commit/92c0b5a6e6194ad8844528a13e1dc1a7c55ed5bf))
* **nav:** swipe canvas — the three tabs become one horizontal pager ([e4df87d](https://github.com/samumartinf/paced/commit/e4df87db61aeaaa877dbff9fae0c517dcb206772))
* **settings:** drop title banner, move destructive rows to bottom, fix mobile cutoff ([7e125b9](https://github.com/samumartinf/paced/commit/7e125b98a2e72025c45489a801d74f1594405297))
* **settings:** iOS-style grouped list on phones, two-panel on tablet/desktop ([ba6a24b](https://github.com/samumartinf/paced/commit/ba6a24b6dfb39485cc1ebddd29fa314f8f255cbb))
* **settings:** Support Paced as an in-settings detail screen ([f6534b8](https://github.com/samumartinf/paced/commit/f6534b8984422da46f2975eccdb28940038de901))
* **settings:** two-pane settings with sidebar, search and AI access section ([94d7bf7](https://github.com/samumartinf/paced/commit/94d7bf732d90a0eaffdd75f2af5a2a8c31b10020))
* **sharing:** Share sheet, people lookup hook and display names ([6cf12c2](https://github.com/samumartinf/paced/commit/6cf12c22ffed95b1ea79b17cc31fdcfa2ca4c2a2))
* **support:** Support Paced page with Polar checkout links ([0ce57de](https://github.com/samumartinf/paced/commit/0ce57deaff91311f1fbe66ccfb0c641812b13e5b))
* **ui:** motion pass — tab transitions, completion moment, FLIP lists, settings push/pop ([dde1349](https://github.com/samumartinf/paced/commit/dde13490667105fc89407335a8ca41cd505c15aa))
* **ui:** motion pass — tab transitions, completion moment, FLIP lists, settings push/pop ([6719c6b](https://github.com/samumartinf/paced/commit/6719c6bd64b28d820d731d4edea9a2e566fc466b))
* **ui:** tune motion timings, hold the skeleton, touch-drag on the kanban carousel ([3ded8c7](https://github.com/samumartinf/paced/commit/3ded8c78cb37f8977feda2105cad0a443b60f069))


### Bug Fixes

* **habits:** no skeleton when data is already cached ([b36fb74](https://github.com/samumartinf/paced/commit/b36fb74ad389e1b2b1ca6bee6a3c81bd358c6e00))
* long task descriptions could not be scrolled on a phone ([a21f1f4](https://github.com/samumartinf/paced/commit/a21f1f487016870e071a56d3bbf46ed3c34f199c))
* **ui:** slower tab glide, no autofocus, faster habit sheet, tap-to-open calendar ([ca580a7](https://github.com/samumartinf/paced/commit/ca580a7cc9efa2a0dd32b1f1e1942222b53328d0))
* **ui:** slower tab glide, no autofocus, faster habit sheet, tap-to-open calendar ([6491fc0](https://github.com/samumartinf/paced/commit/6491fc060927665bf7b02152f6c9578564913271))

## [0.1.24](https://github.com/samumartinf/paced/compare/paced-v0.1.23...paced-v0.1.24) (2026-12-21)


### Features

* Offline-first architecture ([bdad5b8](https://github.com/samumartinf/paced/commit/bdad5b8c4dd5767f759e514ed502eb0464c4932e))
* **pb:** schema migrations + verified tombstone pipeline, dev/prod promote flow ([a4b9de8](https://github.com/samumartinf/paced/commit/a4b9de8b162957c54437f155dc18f589661cfcda))


### Bug Fixes

* **auth:** own the local DB on bootstrap; single onChange handler ([ed82ead](https://github.com/samumartinf/paced/commit/ed82ead759ac24b5dcd4fe807c20ddd4fc896dd7))
* **db:** index projectId in Dexie schema (v2) ([4433bef](https://github.com/samumartinf/paced/commit/4433befd1ff6b68a78ff644e9fd084164b61655d))
* **db:** normalise Svelte $state proxies before Dexie writes ([0c513d4](https://github.com/samumartinf/paced/commit/0c513d40cfbbf31905dafbf6774aa175e91586f7))
* **debug:** reset per-user bootstrapped:&lt;id&gt; markers ([2274177](https://github.com/samumartinf/paced/commit/2274177590722a57e5b0d335078a296f37fadac1))
* **pb:** add created autodate field to deletions collection ([0efc27e](https://github.com/samumartinf/paced/commit/0efc27e560790419037199673d9a5f9db36674ba))
* **pb:** backfill habits.updatedAt on prod schema drift ([6b74c71](https://github.com/samumartinf/paced/commit/6b74c71a43b46c8ffb7952dfb9874309cd8caec8))
* **pb:** build native-arch PocketBase image via TARGETARCH ([38855a9](https://github.com/samumartinf/paced/commit/38855a9b48a54296324327d6c93e5ef5b8da8ada))
* **pb:** disable MFA on _superusers (init_schema exported it enabled) ([a69f9f4](https://github.com/samumartinf/paced/commit/a69f9f4535ffbbd686b110a646ba3d4acc40a16d))
* **pb:** pre-create /app/pb_data owned by pb so the mounted volume is writable ([9abaa62](https://github.com/samumartinf/paced/commit/9abaa6232a56cabb755846ec36281a19c4626b6b))
* **pb:** superuser MFA follows SMTP availability ([a3be25e](https://github.com/samumartinf/paced/commit/a3be25e3a31e65f8307b775f5b7f8f9ececc8895))
* **sync:** integrity check compares mapped records canonically ([8c295da](https://github.com/samumartinf/paced/commit/8c295da640c0af180177c8c160e5b11c4a48aba5))
* **sync:** PB-format sync token, guarded tombstones, terminal 404 update ([d392b26](https://github.com/samumartinf/paced/commit/d392b26d4113e559714717767194720283d38142))
* **sync:** shared-project visibility + store mapped server rows ([9995d31](https://github.com/samumartinf/paced/commit/9995d31d65fe31ade791172554284ea2a869d50f))

## 0.1.23 (2026-06-06)

### Features

- native notification scheduling + JIRA-style priority icons (#25) (b2c0c48)

## 0.1.22 (2026-06-03)

### Bug Fixes

- inject version via Vite define instead of importing package.json (e6c239f)

## 0.1.21 (2026-06-03)

### Bug Fixes

- **ci:** add -R flag to gh release view in desktop release workflow (96bef52)

## 0.1.20 (2026-06-03)

### Features

- add Cloudflare Worker MCP server for Hermes agent (a9c6a13)
- add Cloudflare Worker MCP server for Hermes agent (a9c6a13)
- add new types based on the new mcp_tokens collection (c6b039f)
- enhance security of MCP servers (c94f16b)
- MCP token auth system + Connect AI settings page (45e7752)
- **mcp:** add create_project tool (d0bbbb4)

### Bug Fixes

- escape characters and truncated placeholder in connect settings page (a11e173)
- Fix MCP worker PocketBase authentication (a0b8f7e)
- **mcp:** use ~ instead of = for localDate filter (datetime matching) (1782452)
- remove repeated entry in the settings (1c62ff5)
- **ui:** add border-border to Card component root (eeaaf3f)
- **ui:** add border-border to settings pages for dark mode harmony (9120f9a)
- use PocketBase client directly instead of server endpoints (453abf8)

## 0.1.19 (2026-06-01)

### Features

- add project sharing via email (6011214)
- add task reminder/notification system, deprecate size and effort UI (8538f5b)
- compact dashboard — HabitRow + TaskListItem with real components (cf609ea)
- Enhance KanbanListSelector with due date view and implement DueDateTaskList component (6571433)
- Implement ArchivedTaskList component and integrate task handling in the UI (85bf3d3)
- install polish, default to todos, fix + centering, sync version (f05cf32)
- new hero messaging + rating nudge modal (b50a9d6)
- redesign dashboard as home view with habits + tasks + overdue items (4d70f05)
- separate habits view, add nav tabs, Lucide icon component (94b9110)
- tip/donation nudge after 30 completed tasks (d92c62d)

### Bug Fixes

- Adjust modal layout for better responsiveness and visual alignment (5aa938b)
- align reminder types with PocketBase schema and switch to pnpm (be931bf)
- include shared project tasks in fetch and real-time subscription (346f038)
- Prevent parent modals from closing when pressing Escape in CreateProjectModal; update modal to handle close action (8d8c297)
- show tasks created by collaborators in owned shared projects (c0bf7e0)
- shrink Shared badge and checkmark to prevent horizontal scroll in project dropdown (4844030)
- three dots visibility, habit undo-complete, arc number centering (e99cb32)
- update pnpm lockfile and fix typo in CLAUDE.md (0b51684)
- use explicit project IDs for shared task filter (9c63776)
- use HabitCard/HabitList components, remove broken LucideIcon (9d480a4)
- use Popover component for dropdowns to prevent overflow clipping (d9e0194)
