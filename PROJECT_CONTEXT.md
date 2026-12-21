# Nurtora project context

Nurtora is an India-first parenting companion for adult caregivers. Its main demonstration path supports babies aged 6–12 months, with general profile and care logging across childhood. It runs as a responsive PWA with a Next.js static frontend and a FastAPI/SQLite backend, using same-origin session cookies and a private loopback HTTP server by default.

## Source locations

- `web/app/` contains the shell, responsive layout, route selection and style sheets. `web/home.jsx`, `library.jsx`, `care.jsx`, `health.jsx`, `account.jsx`, `commercial.jsx` and `nora.jsx` implement screens. `model.mjs`, `planning.mjs` and `measurements.mjs` contain shared logic.
- `server/app.py` mounts the frontend and APIs. `auth.py`, `google_login.py`, `storage.py`, `family.py`, `sleep.py`, `documents.py` and `conversations.py` implement account, roles, records and private features. `nora.py` and `nora_content.py` implement the local answer and safety system. `admin.py` and `catalogue.py` handle independent operator controls and recipe release. SQL migrations are applied in order from `server/migrations/`.
- `web/public/` contains original illustration exports and icons. Fonts are locally bundled from packages in the npm lockfile and installed during build. See [art notes](docs/ART.md).
- `server/test_*.py`, `web/tests/`, and `.github/workflows/` hold automated verification.

## Current implementation

The verified demo includes personalised Home, meals and swaps, play, learning, Nora and myth-checking, accounts and invitations, multi-child roles with configurable care categories, sleep timers, feeding and diaper logs, calendar, reminders, growth measurement history and parent-only encrypted document copies, visit PDFs, wellbeing, subscription and expert booking simulations, settings, a local operator console and recipe review/version publication. Owners can cancel unused invitations and select fixed sibling groups. Required revisions protect settings, profile and timeline edits, permission changes, member revocation, simulated plans and private Nora bookmark and feedback edits. The detailed feature matrix is in [docs/TRACKER.md](docs/TRACKER.md). The current verification record and next priorities are maintained in [PROGRESS.md](PROGRESS.md).

Production integrations and review gates remain open, including clinical and nutrition approval, real SMTP/Google credentials, payment/booking delivery, encryption and isolation of all sensitive primary data, production access policies, and deployment verification. Manual clinician dates are used for check-up reminders. The local demo creates fictional family profiles, and remote AI is opt-in and constrained to eligible play requests. Treat all files and screenshots included here as synthetic product demonstration assets.

## Hosted preview

The opt-in [Render demo](docs/DEPLOYMENT.md#temporary-render-demo) is restricted to invited adults and temporary fictional families. Local development remains loopback-only. Never connect hosted preview storage to local records.

## Continue development

Follow [AGENTS.md](AGENTS.md) for automatic task synchronization and [SETUP.md](SETUP.md) for a fresh clone. Use [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md), [FEATURES.md](FEATURES.md), [ROADMAP.md](ROADMAP.md), [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md), [TODO.md](TODO.md), and [SECURITY.md](SECURITY.md) as the persistent project memory. Keep the linked canonical documents up to date. Read the relevant implementation before making changes. Avoid replacing working modules without a concrete need.
