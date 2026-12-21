# Paced — Business Launch Plan

**Status:** Pre-launch. Core app works. Monetization infrastructure does not exist yet.
**Date:** 2026-06-11
**Author:** Claude Fable 5 + Samuel & Hermes

---

## 0. Honest State

| Area                              | Current state                                                   | Severity                        |
| --------------------------------- | --------------------------------------------------------------- | ------------------------------- |
| Stripe integration                | **None.** No way to take money.                                 | 🔴 Hard blocker                 |
| Sync paywall                      | **None.** Sync would be free for everyone.                      | 🔴 Hard blocker                 |
| LICENSE file                      | **Missing.** Repo is legally "all rights reserved."             | 🔴 Blocker for any launch       |
| Terms of Service / Privacy Policy | **None.**                                                       | 🔴 Blocker for paid sync        |
| MCP server multi-tenancy          | **Single-tenant, single admin token.** One token = full access. | 🔴 Hard blocker for hosted sync |
| Pricing page                      | **None.**                                                       | 🟡 Needed before paid launch    |

**Key decision:** Launch free OSS _first_, build audience, then paid sync _second._ The current state forces this — and it's the strongest GTM for this audience anyway.

---

## Timeline

| When       | Milestone                                                     |
| ---------- | ------------------------------------------------------------- |
| Week 0     | LICENSE, README, landing page, install paths                  |
| Week 1     | Soft launch (r/commandline, r/selfhosted)                     |
| Week 2     | Show HN + Reddit wave (r/linux, r/productivity)               |
| Weeks 3–8  | Multi-tenant auth, paywall, Stripe, ToS/Privacy, pricing page |
| Weeks 8–10 | Hosted sync private beta                                      |
| Week ~10   | Paid launch + early-bird offer                                |

---

## Pricing Model

Three tiers:

- **Local** — Free forever. Full app, offline, no sync.
- **Self-Hosted Sync** — Free. You run PocketBase. Community support.
- **Paced Sync** — $3/mo or $30/yr. We run it. Email support, 48h.

The honest pitch: _We make money one way — running a sync server so you don't have to. No ads, no telemetry, no feature-gating._
