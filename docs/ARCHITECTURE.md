# Architecture

The available host had Node and Python but no Flutter, Docker daemon or PostgreSQL. Nurtora uses the responsive PWA fallback from the brief. Its static Next.js output and REST API share an origin. Native clients can use the same REST contract later.

| Component | Responsibilities |
| --- | --- |
| web/app | Next.js static shell, session bootstrap, navigation, active profile, theme, offline warning, shared write queue and visibility-aware refresh |
| web/account.jsx and ui.jsx | Registration, first-use forms, child and family settings, dialogs, common entry controls |
| web/home.jsx, planning.mjs, sleep.jsx and care.jsx | Daily plan, context-specific next action, linked slots, sleep timer, calendar, history, handover, wellbeing, health and report calculations |
| web/health.jsx and measurements.mjs | Measurement history, date-scaled plots, parent document folder and printable role-specific summary |
| server/documents.py and scan.py | Membership and child checks, per-database document encryption, separate file converter and attachment exports |
| web/library.jsx and commercial.jsx | Age-filtered sample catalogue, preference and allergy checks, education, recipe selection, mock bookings and plans |
| web/nora.jsx and server/conversations.py | Private saved turns, voice controls, server-side scope and provider opt-ins |
| server/nora.py and nora_content.py | Risk gate, trusted references, language and response styles, local retrieval and constrained provider selection |
| server/app.py, auth.py, google_login.py | Host and request checks, email or optional provider verification, server sessions and same-origin file delivery |
| server/family.py, sleep.py, storage.py | Membership-aware transactions, validation, timeline, active timers and migrations |
| server/admin.py and console | Independent operator surface, feature flags, triage, review history, explicit recipe publication and withdrawal |
| server/catalogue.py and recipes.json | Exact recipe snapshots, version matching, operator-controlled samples, selection validation and family-visible recipes |

The family API issues a full role-filtered snapshot. The client serializes writes, refreshes while visible every 30 seconds and refreshes when a tab is reactivated. Changing active family triggers a reload on the next poll. Each operation checks membership independently. Other devices may still display previously loaded data until refreshed. A shared plan is saved atomically and a stale timer identifier cannot close a replacement timer. The browser provides snapshot revisions with timeline edits and deletions. A conflict triggers a fresh read and a warning. Older API clients can omit the revision, and profile edits do not yet have preconditions.

Times are India wall time with minute precision. The calendar exports UTC start times and a 30-minute event placeholder. Reports attribute an entire sleep record to its start day. The timer contributes to totals only after it ends. Linked meal slots resolve against the current safe list for that date. Stored feeding records describe past entries and do not change after a menu swap.

The web shell uses React JavaScript components and self-hosted fonts. Build instructions follow the [Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation) and [static export guide](https://nextjs.org/docs/app/guides/static-exports). The public-only fallback uses a [service worker](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation). Backend request models follow [FastAPI](https://fastapi.tiangolo.com/tutorial/). State is not yet paginated. Introduce cursor-based day queries, optimistic edit versions and a typed generated client before large histories or native clients.
