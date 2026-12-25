# Nurtora development status

**Nora - Local knowledge and retrieval foundation.** Synthetic data only. No real payments, consultations or professional approval. Do not enter real family or health information.

Open [Start Nurtora.cmd](Start%20Nurtora.cmd) in this Windows workspace, then [the local app](http://127.0.0.1:8000/) if the browser does not open automatically. The packaged preview includes a working static Next.js export. Git checkouts build the export from source. The FastAPI server applies fifteen SQLite migrations. See [README](README.md) for setup and walkthrough, and [the full feature tracker](docs/TRACKER.md) for scope by requirement.

## Docker client build

- GitHub Actions run 51835568249 failed during offline asset preparation. The client stage now prepares pinned dependencies before network isolation and excludes local OCR caches. Verified a cold asset fetch, a second preparation with fetch blocked, 42 Node tests and the production export with all five model shards. Linux container checks run on GitHub Actions.

## Family preferences, learning and visits

- Settings separates personal choices from child-specific profile and video controls. A birth date correction below two revokes video consent. Six new activities include adaptations and optional notes. Playback awaits curated, reviewed content.
- Simulated requests use revision-checked parent and operator actions. Calendar reminders follow edits and cancellations in India time. Reports show scoped logs over up to 366 days and keep growth parent-only.
- Twelve Chromium scripts passed, including synthetic onboarding, saved routine, milk log, play observation, calendar and report checks. Next production export passed. 42 Node tests passed. Python ran 78 tests with one optional Gemini dependency skip. Reminders require the app to be open. No external delivery or real appointment service.

## Kitchen photos and label assessments

- Added local produce detection and printed-name recognition with explicit correction and confirmation. Inventory saves use existing feeding permissions. No recipe approvals or publishing rules changed.
- Label results distinguish direct and possible contact, explain age and panel concerns, and require confirmation before showing a limited no-match result. Professional review, physical camera testing and wider ingredient coverage remain open.
- Production build, dependency checks, npm audit, Python compilation and lint passed. Passed 75 Python tests with one optional skip and 37 Node tests. Synthetic Chromium tests exercise camera streams, upload, confirmation and profile changes.

## Age groups and household meal costs

- Added 11 Indian meal ideas. All 32 editions have explicit age bounds, slots, cost bands, texture, allergen tags and choking precautions. Previous review decisions cannot carry over to revised editions. All samples await professional review.
- Nutrition and Settings use the same per-adult budget preference. Browser checks verified that saved choices and grocery ingredients disappear when filtered and eligible choices return in Flexible mode.
- Passed 75 Python tests with one optional skip, 31 Node tests, production build, compilation, dependency and lint checks. Passed Chromium suites for [recipes](web/tests/recipes.cjs), main flows, usability, feeding and routines.

## Food label checker

- Added local English OCR and editable label text with ingredient extraction, profile matching and cross-contact prompts. Only people with feeding access can open the checker. Images and corrections are temporary. Review of terms and guidance remains open.
- Production build, dependency checks, npm audit, Python compilation and lint passed. Passed 74 Python tests with one optional skip and 29 Node tests. The [browser test](web/tests/labels.cjs) uses a synthetic label for upload and simulated camera capture. Physical camera testing remains open.

## Indian family meal planning

- Added 13 sample recipes for 13 months through age 18 alongside the original eight infant editions. New age limits, preparation notes and slots enter the exact review snapshot. All examples await independent professional review.
- Per-child pantry coverage ranks eligible suggestions. Explicit eligible swaps take priority. Unknown restrictions pause suggestions. Published-only routine links retain the existing fallback.
- Production build, Python compilation, dependency and lint checks passed. Passed 73 Python tests with one optional skip and 25 Node tests. Synthetic Chromium checks covered [pantry persistence and diet edits](web/tests/recipes.cjs), core flows, feeding, routines and usability.

## Feeding Basics and flexible milk feeds

- Milk choices remain parent-only. Home, Calendar, draft routines and Nutrition derive untimed blocks from the current profile. Optional feed observations follow existing category grants. No migration, automated feeds, stopping age or quantities. Education and recipes still require professional review.
- Local production build, compilation, lint and dependency checks passed. Passed 72 Python tests with one optional skip and 22 Node tests including age and milk combinations. Synthetic Chromium checks covered feeding, registration, routine editing and the main app.

## Daily routine planning

- Home and Calendar use one day editor. Suggestions respect saved plans and appointments, the selected time window, caregiver availability, child age, interests and existing play preferences. Availability is entered for the draft. Assignments use existing family display names. Play links retain the chosen activity while age eligible. No provider calls or feeding quantities.
- Tasks, appointments and assignment changes share the timeline. Skips leave open lists without recording completion. Repeat resets status and excludes appointments. A stale day or copy source returns 409. No migration needed.
- The meal planner can still preview labelled examples. Routine links display only eligible published editions, with a neutral placeholder if a parent’s selection becomes unavailable. Independent recipe review is still required.
- Local checks passed for the production build, 19 Node tests, 72 Python tests (one optional skip), lint, dependency checks and compilation. Synthetic Chromium checks exercised both modes, mobile editing, repeat, handover, reminders, role restrictions and stale drafts.

## Signup and child onboarding

- Email signup separates invited adults from guardian declarations. An invited account starts at family access. Family grants determine permissions independently of the adult's private relationship to each child. Profile and relationship edits use separate revisions.
- Optional height and weight save atomically with the child. Health stores cm and kg by measurement date. The profile separates parent notes from parent reports of clinician confirmation. There is no verified clinical input. Emergency sharing remains opt-in.
- Migration 015 passed a synthetic upgrade from 014 and repeat initialization with integrity and foreign-key checks. Passed 71 Python tests (one optional skip), 16 Node tests, lint, compilation, dependency checks and production build. Chromium covered minimal signup, mobile measurements, caregiver registration, profile conflicts, access and Health edits. Real consent verification and professional review remain open.

## In-app reminders

- Home and the bell previously dropped overdue reminders at midnight while Notifications retained them. Routine tasks had no due notice. A synthetic browser regression reproduced the missing notice after reload.
- One grouped notice uses the selected child's visible records and India time. Due tasks are for the current caregiver or anyone. Open tasks and reminders carry over, while visits age out at midnight. Viewing from the notice or dismissing it remembers record IDs and scheduled times per user, family and child in browser storage. Completion still uses the shared revision-checked write.
- Delivery depends on a successful state refresh while open, normally every 30 seconds or on return and reconnection. Clearing browser storage can bring back notices. No background delivery or external push.
- Passed 16 Node tests, 68 Python tests with one optional skip, production build, dependency and compilation checks, and the reminder, family, health, usability and main Chromium suites on synthetic data.

## Pillow dependency remediation

- Private main now includes all three previously pending commits, ending at `67d288b`. [Actions run 51143041349](https://github.com/uditgupta07/Nurtora/actions/runs/51143041349) passed the Docker and application job and failed the Python dependency audit on [CVE-2026-137940](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). Pillow 13.0.0 was the latest available release with no published patch.
- Replaced Pillow in the health-scan subprocess and test fixtures with pinned OpenCV headless and NumPy. Existing PDFium renders and creates image-only PDFs. JPEG/PNG conversion retains the size, transparency, orientation, metadata and animation controls. Existing document bytes, access rules and Nora provider configuration are unchanged. The normal security audit remains active. Native image parsing still requires the existing process limits and synthetic-data boundary.
- Local verification passed: direct dependency audit (zero known vulnerabilities), pip check, Python regression suite and added JPEG/PNG orientation test, optional Gemini SDK contract tests, lint, 13 Node tests, production build and health browser checks. This remediation is subject to the next GitHub Actions run and has not been independently verified on the live hosted service.

## Nora knowledge and retrieval

- Indexed 32 public translated sections and games from the existing authored library. Saved answers include versioned evidence and registry citations. Clinical boundaries, age rules and authorized context stay local. No database migration, live AI call or new medical guidance.
- Added optional Google GenAI SDK support for constrained play planning, separate Gemini consent, independently configured generation and embedding models, bounded retries, local fallback and usage totals. See [architecture and setup](docs/AI-SAFETY.md#knowledge-and-retrieval).
- All 67 Python tests passed with the optional SDK and mocked HTTP. The default installation passed 66 with the SDK-only check skipped. Also passed 13 Node tests, client production build, lint, compilation, dependency checks, five browser suites, mobile Gemini opt-in with online calls disabled and the isolated Render-style HTTPS simulation.
- Published on private GitHub main at `67d288b`. The subsequent application and Docker job passed. The dependency audit reported the Pillow issue documented above.

## Stabilization verification

- Migration 014 prevents old edits and deletes from succeeding after another session changes and restores profile or record values. The regression test failed for both resources before the fix. Nora now verifies ownership and child scope before checking the revision on deletion. Direct clients must send the revision query parameter.
- A delayed refresh can no longer restore a withdrawn note. A care form closes if its child disappears instead of following the next sibling. The browser checks include delayed response delivery, a 360-pixel phone and a two-tab Nora deletion conflict.
- Passed 57 Python tests, 13 Node tests, production build, lint, dependency and compilation checks, five browser suites and the local HTTPS Render simulation. A disposable migration 013 database kept its restricted note and revision through upgrade and repeat initialization. Integrity and foreign key checks passed.
- Published to private main in the three-commit synchronization.

## Individual note sharing

- Owners choose readers in Quick log or Care history. Existing notes keep Daily care sharing. Parents retain access. Selected caregivers and viewers need an active grant for the child and category. Editing their grant or rejoining requires a new selection.
- Migration 013 stores the audience separately and protects sharing changes with the record revision. Server filtering covers reads, exports and direct writes, even by a former author. Reports have no note metric and Nora continues to exclude standalone notes. Other record types keep their own rules.
- Verified with 56 Python and 13 Node tests, lint, dependency checks, compilation, production build and five browser suites plus the isolated HTTPS demo simulation. Two-browser checks covered mobile creation, history, handover and withdrawal while a note is open. Refresh cannot recall earlier downloads.
- Published to private main after authenticated visibility verification.

## Source control and project handover

The actual application root is connected to the GitHub repository [uditgupta07/Nurtora](https://github.com/uditgupta07/Nurtora) on main. The initial source commit passed 41 Python tests, 11 Node tests, the production client build, syntax lint, and the staged path and credential-pattern checks. The application root now has repository-level development instructions, project context, decisions, handover documentation and a staged-file security check. Task synchronization fetches main before changes and verifies the exact remote commit after a successful normal push. Git excludes local runtime files, generated builds, credentials and data. The working application and previously verified features are preserved.

The first hosted Actions run passed the clean Docker build, client and API tests, smoke checks, lint, Python audit, staged path checks and Gitleaks history scan. Its npm audit reported a vulnerable unused direct sharp 0.34.5 dependency. Removed that redundant dependency, retaining Next.js' patched sharp 0.35.6. The revised registry audit found zero vulnerabilities. See the [initial workflow](https://github.com/uditgupta07/Nurtora/actions/runs/50672205539) and [current workflow history](https://github.com/uditgupta07/Nurtora/actions).

The security fix is published as [v0.1.1](https://github.com/uditgupta07/Nurtora/tree/v0.1.1), source commit `b5f334b5ef97529a6fc25ae1ed674c3952b59660`. The task synchronization script successfully fetched, scanned 127 tracked paths, committed, pushed and independently matched the remote main SHA. [GitHub Actions run 3](https://github.com/uditgupta07/Nurtora/actions/runs/50676788451) passed both jobs. A new HTTPS clone of the same commit on Windows was rebuilt from the tracked files, npm cache and a freshly installed Python virtual environment. All 41 Python tests and 11 Node tests passed, the production client built, pip check succeeded, and the static app, health endpoint, authentication boundary and fictional demo passed smoke checks.

## Temporary Render demonstration

- Prepared a private-code Free Docker Blueprint, dynamic container port, readiness check, strict Render origin and host checks, expiring secure sessions, separate seeded temporary SQLite families and reset notices. Hosted registration, email, external AI, speech, document routes and operator access are disabled. Windows loopback and local Compose remain separate.
- Passed 55 Python tests, 13 client tests, lint, dependency checks, static production build, five existing Chromium suites including 85 responsive layouts and a local HTTPS simulation on mobile and desktop. The simulation covers access rejection, secure login, reload, main screens, local Nora, family invites, restricted features and logout. Added a protected container smoke check to CI.
- The previous Render deployment passed health and unauthenticated gate checks. Authenticated live verification remains pending. This local milestone has not been deployed. No real family records permitted.

## Latest implementation

- Reproduced unversioned plan and bookmark overwrites on main. Migration 012 adds independent counters for each family plan and each private answer. Existing history, trials, coupons and message data are preserved. Owner and operator plan changes use the same version. Trial expiry also invalidates open selections.
- Plan confirmations and Nora issue reports retain the original revision and draft during refresh. Conflicts display the latest saved values and require deliberate review before another save. Operators can reload current plans after a conflict. Missing or outdated revisions return 409 after access checks. Older API clients need the new revision fields described in [API](docs/API.md).
- Verified a clean database and two starts after an upgrade from migration 011. The [two-tab check](web/tests/conflicts.cjs) exercises owner and operator conflicts, coupon retention, explicit retry, saved answers, feedback drafts, deletion and reload. Simulated plans remain local. No payment or remote AI service was enabled.

## Previous invitation and sibling milestone

- Owners can review pending invitations in Family, match a reference to the one shown with the code and cancel unused codes. The list shows scope, role, categories and deadlines without exposing redeemable codes. If acceptance wins a race with cancellation, review the accepted member and revoke separately.
- Owners can share a fixed set of children with a caregiver or viewer at invitation or in Edit access. New profiles stay private unless all current and future children were selected. Removing a selected profile cancels affected pending codes and reduces accepted access to the remaining selection. Removing the last selected child revokes access.
- Settings use a version counter and keep stale drafts visible with an explicit reload action. Membership changes rotate revisions, including when restoring earlier permissions. Child and timeline updates and deletes, settings and revocations now reject missing or stale revisions. Older direct API clients need to send revisions from state.
- Migration 011 passed an upgrade and repeat startup on a disposable migration 010 database with existing records, a category-limited grant and a pending invitation. Foreign keys and database integrity checked cleanly.
- The two-session browser test covered pending code cancellation after reload, rejected redemption, sibling selection and editing, revocation and stale profile and settings drafts. Inspected mobile and desktop sharing screens and the mobile pending list. API tests also cover cross-family denial, hidden siblings, future children, deletion, stale revocations and blocked preference changes.

## Previous category sharing milestone

- Migration 010 adds five selectable shared care categories to caregiver and viewer grants. The family owner can choose categories when inviting someone or change them in **Family → Edit access** after acceptance. Legacy grants retain their previous shared access. A profile-only grant is supported. Parent-only records and personal chats, memories and check-ins retain their separate access rules.
- Category restrictions apply to timeline reads, exports, routines, sleep timers, record writes and the assistant's current context. Changes take effect on the next request. Restricted dashboards and reports omit hidden totals, and a sharing notice explains partial access. Public learning and safety information remains accessible.
- Profile updates and deletion from the browser now use snapshot revisions. When a parent opens an out-of-date profile, a conflicting update returns 409 and the draft stays visible for review. Editing a member's categories also requires their grant revision.
- An earlier download, screen capture or personal assistant conversation can contain information already seen. Open invitations are valid for up to 24 hours and must be shared privately.

## Previous health journal milestone

- Added [parent-only health documents](docs/HEALTH.md) to the existing Health screen. Save a flattened image or PDF, view its title and category, download one or all copies and delete with confirmation. The app checks the family, role and child before conversion and again before saving. Migration 009 encrypts file bytes and document details separately. Document data stays out of the shared state feed, general export, assistant and visit summary.
- Added dated weight, length or height and head circumference history. Any single measurement can be recorded. The chart preserves the time between entries, includes a keyboard-accessible list for editing, and links to the relevant WHO reference. Reports still show log counts and link to the measurements.
- Revised the Health layout, added an original folder illustration, adjusted small-screen controls and made shared appointment visibility clear. A [printable visit summary](docs/visit-example.pdf) groups visible records, questions and profile details. [Phone](docs/health-phone.png) and [desktop](docs/health-desktop.png) previews are included.
- Removed the arbitrary one-week date from check-up shortcuts. Vaccination, dental and vision reminders now use a date entered by the family. Upcoming appointments and outstanding check-ups appear together. Updated the Ministry of Health reference and replaced the generic emergency directory link in Health and Nora. The journal does not calculate vaccine due dates, medical percentiles or diagnoses.
- Local limits remain. The copies may lose fine detail or form data. Preserve the original. Downloads are unencrypted. Protect the separate document key described in [recovery](docs/DEPLOYMENT.md). The active database as a whole remains unencrypted. Production needs managed keys, isolated file processing, malware screening, retention controls and independent reviews.

## Previous visual and catalogue milestone

- Completed a [mobile and desktop review](docs/DESIGN.md) of the 17 parent pages, account setup, key dialogs, empty states, offline page and operator console. The [phone](docs/mobile.png) and [desktop](docs/dashboard.png) previews show the rebuilt app. Grouped navigation, quick logging, a time-aware routine, selected-child context, dark themes, bottom sheets and clear focus return are in place. Added four [illustrations](docs/ART.md).
- Brought the chart and Nora input higher on small screens. Replaced long filter lists, grouped history by day and added a reset. Promoted handover on phones, improved empty states and made sign-in and setup more consistent.
- Connected the operator [recipe release workflow](docs/REVIEW.md) to the planner. The eight examples now live in [server/recipes.json](server/recipes.json). Migration 008 stores the exact edition submitted to review. Publication needs a matching signed-off version and an explicit operator action. The current demo contains **no professionally reviewed recipes**.
- The server can run in published-only mode. Version changes or withdrawal remove suggestions from the planner, pantry results, grocery lists, favourites and linked routines on refresh. Stale selections are rejected at write time. An open recipe displays an unavailable state on refresh. Existing feeding observations remain editable.
- Limits remain. Visible tabs normally refresh every 30 seconds and on return. Disconnected devices can still display previously loaded content. The admin workflow uses local tokens and cannot verify qualifications. Source catalogue edits require a server restart. This is a demonstration for fictional profiles.

## Earlier implementation

The starting tree contained the app source, a compiled web export and early tests. It lacked a README and the original progress note still described the initial environment. Preserved the architecture and existing screens. Added the following changes.

- Synchronized generated meal slots with the selected day's eligible menu across the dashboard, history, calendar and handover. Previously the sample routine could retain an outdated suggestion after a swap or allergy edit. Past feeding observations remain intact.
- Added an atomic routine endpoint that installs or copies a full plan without overwriting existing tasks. Added a contextual next action and reason, with an age-appropriate play fallback.
- Added a persistent nap and night sleep timer, one per child, with shared status and one-time completion. Counts only completed entries. Caregivers can now see an emergency contact only when a parent explicitly shares it.
- Added opt-in Google Identity Services with a bound single-use nonce and identity collision checks. Google credentials were absent. Provider verification was simulated in tests.
- Added single-child caregiver and viewer invitations, scoped reads and writes, and revision conflict checks for timeline edits and deletes. Serialized client mutations, fixed stale polling after errors, exposed feedback inside dialogs and hid the growth shortcut for roles without access.
- Added a Windows launcher, browser regression workflow, encrypted small-database snapshot and restore utilities, configuration template and missing engineering documentation.

## Phase results

| Phase | Verified or implemented locally | Remaining gates |
| --- | --- | --- |
| 1 · Foundation and MVP | Email account lifecycle, progressive setup, multiple child profiles, personalised home, meal swaps and allergy filtering, activities, advice, Nora, myth checking and settings. Tested locally with the fictional 8-month demo and a new account. | Independent paediatric, nutrition, language and emergency review. Google, SMTP and remote play need configuration. Apple and phone login remain planned. |
| 2 · Daily care | Sleep timer, feeding, diapers, observations, measurement charts, encrypted document copies, shared calendar, handovers, manual check-ups, lessons, a printable visit summary, five category controls, selected sibling grants, invitation cancellation and revision checks. | Production-grade document handling, reviewed vaccine automation, validated growth interpretation, push, restrictions for other record kinds and versioning for remaining edits. |
| 3 · Personalisation | Local source retrieval and English, Hindi and Hinglish responses for covered topics. Memory controls, device-dependent speech, family explanation, practice simulator and wellbeing. | Broader dialogue evaluation, embeddings, reviewed regional translations, voice/device trials, safe image/OCR and document understanding. |
| 4 · Commercial | Free, Premium and Family simulations, trial, coupon, plan change history, synthetic expert appointments and separate local admin with incident tools, snapshot review and explicit recipe publication. | No money or expert service is live. Need entitlements, provider and store verification, real professional credentials, secure video/messages and audited publication controls. |
| 5 · Release preparation | Production client build, loopback launch, backup drill, safety tests, hosted Docker verification, security and deployment notes. | Production requires TLS, encrypted primary storage, PostgreSQL policies, independent security, legal and accessibility reviews, monitoring and operational recovery exercises. |

## Verification record

- Passed the production static build with Next.js 16.5.3, React 19.3.1 and Node 24.22.3. Started the FastAPI service using Python 3.12.14. Verified both the dashboard HTTP response and /api/health from a separate desktop process.
- Passed **55 Python tests** across API, provider boundaries, authorisation, backup restoration, recipe release controls and Nora. Passed **13 Node tests** for library rendering across ages, nutrition filters, meal resolution, withdrawal, sparse catalogues, time-aware task selection, dates, measurement plots, summaries and category access. A Starlette test-client warning about future migration from httpx to httpx2 remains.
- The new API cases verify category coverage of all shared record kinds, denied direct writes and exports, timers and routines, profile-only grants, viewer restrictions, stale grant and profile changes, and a permission change while Nora prepares a response. The updated two-browser family test verifies invitation category selection, live accepted-access editing, restricted reports, hidden announcements and stale profile draft preservation. The existing browser, health and responsive suites also passed.
- Passed [health.cjs](web/tests/health.cjs) against an isolated local database. Checked partial measurements, validation, chart updates, file persistence after reload, image and PDF conversion, individual and ZIP downloads, cancellation and deletion, all three check-up types, completion, report and settings links, and print privacy. Inspected the desktop and phone journal, a dark-mode document folder, the add form and the resulting one-page A4 PDF. [Server tests](server/test_documents.py) cover separate children, revoked access during upload, incorrect keys, restored files, duplicate and malformed inputs, quotas and deletion. The two-session browser check also verifies a caregiver cannot see the growth panel or folder.
- Passed [family.cjs](web/tests/family.cjs) with two browser sessions. Confirmed a sibling stays private, an outdated edit triggers a warning and revocation restores the original family. API tests also verify sibling exclusion from exports, timers and Nora. Passed [browser.cjs](web/tests/browser.cjs) on Chromium 151 against the built application. Tested feeding persistence, timer reload and finish, reduced workload, linked menus, profile edits, activity completion, calendar copy and ICS download, dosage refusal, bookmarks, cited myth response, caregiver invitation, observation, chart range selection, dark mode, signup, verification, onboarding, export and account deletion.
- Captured 44 screen states at both 390 × 844 and 1366 × 920 in Chromium. Passed [usability.cjs](web/tests/usability.cjs) for dialog focus return, history search and reset, play filters, chart selection, and all 17 pages at 320, 390, 768, 1024 and 1440 px with larger text, reduced motion and dark mode. The automated axe-core pass found no violations under its selected A/AA rules on the 17 routes at phone width in light mode and desktop width in dark mode. This does not establish WCAG compliance. Physical phones, assistive technologies, other browser engines and print pagination still need review.
- Supplemental checks included wellbeing, a dental reminder, PDF generation and offline fallback. The public cache contained only the fallback HTML, logo, family and birds artwork.
- Tested two live browser sessions on disposable storage with a temporary synthetic reviewer. Verified submission, independent approval, manual publication, withdrawal during an open recipe, favourites and routine updates, and the empty catalogue. API tests cover changed copies, conflicting actions, credential separation, blocked stale writes, historical feeds and the published-only setting. No test decision was applied to the working preview.
- The local admin was separately checked at mobile and desktop widths. A synthetic draft, revision and console lock were exercised. Admin API tests cover staff access separation. Only eligible catalogue editions can be published. General review decisions do not change the live content.
- Backup testing used synthetic data and verified a wrong key is rejected, existing files are protected and restored sessions are empty. The new recovery check also verifies the document folder can be read with the original document key after snapshot restoration.

## Next development step

For Nora, benchmark age-appropriate retrieval and safe abstention on independently labelled multilingual examples. Live quality, link and claim verification, production monitoring and professional approval remain open. Keep external calls disabled.

Keep manual check-up dates until a qualified professional has validated a versioned Indian schedule, catch-up rules and region-specific exceptions. Clinical growth interpretation and the exact recipe editions still need independent professional review. Before a real pilot, complete managed document storage and recovery, confirm staff identities, test offline recalls and verify Google and SMTP with authorised credentials.

See [security review](docs/SECURITY.md), [deployment and costs](docs/DEPLOYMENT.md) and [AI evaluation](docs/AI-SAFETY.md).
