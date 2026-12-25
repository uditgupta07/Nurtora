# Changelog

Changes are grouped by completed development milestone. [PROGRESS.md](PROGRESS.md) contains detailed test evidence.

## Unreleased

- Fixed cold Docker builds by fetching verified kitchen recognition assets before offline client tests and export.

- Separated account preferences from child settings and added parent-controlled Learning Videos preferences with an unavailable state and six new guided activities.
- Added simulated booking decisions, parent confirmation, optional India-time visit reminders, calendar cancellations and date-filtered care reports.

- Added local kitchen photo recognition, correction and confirmation before recipe matching. Food label checks now quote potential concerns by age and allergy profile, separate possible cross-contact, and accept optional panel values.

- Expanded the collection to 32 sample recipes across four age groups. Each edition now includes cost, texture, allergen tags and choking precautions. Budget-friendly mode keeps only lower-cost options throughout meal planning.

- Added on-device English label scanning from camera or image files, editable transcriptions and potential allergy matches for the active child. No new storage or upload endpoint.

- Added 13 Indian family meal drafts for ages 13 months through 18 years. Pantry ranking, diet and ingredient exclusions apply across the planner and linked routines. Age ranges and meal slots travel with the recipe through professional review.

- Connected the private milk preference to flexible routine and meal planner blocks with optional feeding logs. Added seven source-linked Feeding Basics topics pending professional review.

- Added editable suggested and custom routines on Home and Calendar. Day saves check for concurrent edits. Skips stay separate from completions. Meal links display eligible published editions only.

- Added invited adult email signup, private per-child relationship labels, optional dated measurements in Health and parent-only care details. Profile entries never establish clinician verification.

- Grouped due reminders and assigned or unassigned routine tasks for the selected child. Overdue items survive midnight and dismissal syncs across tabs in the same browser.

- Removed Pillow from the document converter and test fixtures in response to CVE-2026-137940. Reused PDFium with OpenCV headless for flattened copies.

- Added versioned Nora passages and citations, narrower child context and a disabled-by-default Gemini adapter. Optional embeddings rank public games only. Local deterministic safety and responses remain available without an SDK or credentials.

- Protected profile and timeline writes after values are restored. Nora deletion now checks the answer revision. Older browser refreshes cannot replace newer access decisions, and an open care form stays bound to its original child.

- Owners can limit a standalone note to parents or selected people with Daily care access. Existing notes keep their current audience until edited.

- Added a protected Render demo configuration with temporary fictional families, restricted integrations, secure sessions and separate local HTTPS and container checks.

- Protected simulated plan changes across owner and operator sessions and private Nora bookmark and feedback edits across tabs. These writes now require the revision seen at edit time. Conflicts prompt review before resubmission.

- Added owner cancellation of unredeemed invitations and fixed sibling selections for caregiver and viewer access. Removing a profile cancels affected codes and narrows active grants.
- Required revisions for account settings, child and timeline edits and deletes, and member revocation. Direct API clients must send the current revision. The settings form keeps conflicting drafts available for review.

- Added category-level access controls for caregiver and viewer invitations, with live permission changes for accepted members and enforcement across records, exports, routines, sleep timers and assistant context.
- Added profile revision checks and permission-aware care reports, shared access notices and invitation controls.

## 0.1.1 — 2026-12-21

- Removed the unused direct `sharp` development dependency in the vulnerable 0.34 series. Next.js retains its patched 0.35.6 dependency. The revised npm lockfile passed the registry audit with zero vulnerabilities.
- Verified authenticated Git access and the task synchronization fetch against the private repository. Hosted application verification, Python dependency audit, lint and source-history secret scan passed on the initial workflow.

## 0.1.0 — 2026-12-21

- Initial source-control baseline for the working Nurtora local MVP.
- Responsive parenting dashboard, account and family sharing, meals, learning, Nora, calendar, care logging, health records and local operator console.
- Versioned recipe review and withdrawal, parent-only encrypted document copies, measurement history, manual check-up reminders and printable visit summary.
- Includes source, migrations, original assets, dependencies, tests, operational documentation and task-based Git synchronization.
- Created and verified the private GitHub repository on main. Documented the authenticated desktop fallback and remote-visibility checks.
