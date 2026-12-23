# Changelog

Changes are grouped by completed development milestone. [PROGRESS.md](PROGRESS.md) contains detailed test evidence.

## Quick-action retry reliability

- Reuse the original request ID when a caregiver retries an unconfirmed quick action, including after reloading the same tab. Allow an explicit separate save and keep independent sessions distinct.
- Added regression coverage for interrupted saves, concurrent requests, reload, reconnection and revoked caregiver access.

## Growth and health records

- Fixed same-minute growth ordering and rejected dates before birth on create and edit.
- Added health search and type filters, draft review for concurrent edits and a selectable, permission-scoped visit preview for printing or saving as PDF.

## Family caregiver handover

- Added a Home shortcut, recent care across midnight and a pending schedule preview with Calendar access.
- Added one shared, versioned handover per child with author and India time. Conflicts keep the local draft for review. Schedule permissions apply to reads, writes and exports.

## Offline and reconnection experience

- Warn when records may be stale and show progress and persistent save errors inside the timeline entry form.
- Added optional request IDs and migration 015 to prevent duplicate creates when confirmation is lost.
- Tested failed startup, offline fallback, cache contents, slow responses, reconnect and session expiry.

## Reminder reliability and multi-device synchronization

- Calendar follows India midnight in Today mode. Home and Calendar now share a clock and Health uses the same pending visit rules as Notifications.
- Refresh on reconnect, wait for slow scheduled reads and discard superseded responses.
- Reject duplicate reminder and appointment submissions while preserving distinct records. Added concurrent completion, isolation, persistence and browser regression coverage.

## Phase 1 reliability

- Improved local Nora routing for Hindi and Hinglish toy and feeding terms, sleep and story overlaps, follow-ups, unsupported questions and safety rule overrides. Added 54 offline cases.
- Kept unfinished overdue reminders visible on Home and the bell, consistent with Notifications. Home reserves room for upcoming events.

## Unreleased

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
