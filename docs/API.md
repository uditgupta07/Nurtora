# Nurtora local API

Start at the [README](../README.md). With the server running, open [interactive API documentation](http://127.0.0.1:8000/api/docs) or [download OpenAPI JSON](http://127.0.0.1:8000/api/openapi.json). The Swagger UI can require network access for its assets. Use the same origin for the web app and API. The API does not enable cross-origin credential sharing.

## Request conventions

Send JSON objects and `Content-Type: application/json` on writes with bodies. Writes require a known body length and have a 32 KiB limit. Only a POST to the exact per-child documents path allows up to 6 MiB of JSON including base64 encoding. Use the issued HTTP-only, SameSite Strict cookie. Browser requests use the same origin. Native clients need their own cookie jar. The default allowed origins are localhost and 127.0.0.1 on ports 8000 and 3000. To test an additional local origin, set `NURTORA_ORIGIN` to its full origin before starting the server.

Errors are JSON objects with an `error` string. Expected status codes include 401 for no valid session, 403 for insufficient permissions, 404 for inaccessible resources, 409 for a state conflict, 413 for excessive size, 415 for content type, 422 for invalid input and 429 for a rate limit. The API does not echo credentials in validation errors. Clients should surface errors, refresh stale state and avoid blindly replaying writes.

Most successful user mutations return the full active workspace snapshot. This keeps the first client straightforward. Re-read `GET /api/state` after family changes. All identifiers are opaque strings. Use calendar dates of the form `YYYY-MM-DD` and local times in India of the form `YYYY-MM-DDTHH:mm`. Timeline entries sort by event time descending. Messages sort by insertion order, newest first.

```json
{
  "user": {"id":"u","name":"Ananya","email":"demo@example.invalid","demo":true,"preferences":{}},
  "family": {"id":"f","name":"Ananya’s family","role":"owner","members":[{"id":"u","name":"Ananya","role":"owner","expires":null}]},
  "children": [{"id":"c","name":"Mira","dob":"2026-04-20","profile":{"diet":"Vegetarian","allergies":[]}}],
  "records": [{"id":"r","childId":"c","kind":"sleep","at":"2026-12-20T10:00","title":"Morning nap","data":{"minutes":75},"author":"Ananya","mine":true}],
  "subscription":{"revision":"<owner version>","plan":"Family","cycle":"monthly","coupon":"","trialEnds":null,"history":[]},
  "messages":[]
}
```

## Routes

Every path below starts with `/api`. Fields followed by a question mark are optional.

| Method and path | Input and result |
| --- | --- |
| GET /health | Liveness and local environment |
| GET /auth/options | Returns whether Google Identity Services is configured |
| POST /auth/google/start | Empty object. Sets an HTTP-only device cookie and returns public clientId and a single-use nonce for five minutes. |
| POST /auth/google | credential, nonce, consent true. Requires a matching device, verified ID token, supported email and Google subject. No automatic account linking. |
| POST /routines | childId, day and 1–24 items with title, time (HH:mm), icon?, subtitle?, assignee?, mealSlot?, autoPlay?, playId?, kind? (task or new appointment) and id? (existing open task). Without baseline, requires an empty task day. To edit, send baseline mapping all task and appointment IDs on the day to their revisions. Omitted rows remain untouched. Copy uses sourceDay and sourceRevisions for tasks only. A stale schedule returns 409 and rolls back the batch. |
| POST /sleep/start | childId, label (Nap or Night sleep), optional at in India time within the last day. One active timer per child, returned in state.timers. |
| POST /sleep/finish | childId, timerId, optional discard boolean. Consumes the matching timer once and records 1–1440 elapsed minutes unless discarded. |
| POST /demo | Empty object. Creates an isolated fictional family and session each time. |
| POST /register | name, email, password (8–256 characters), consent true, optional inviteOnly boolean for an invited adult. Invite-only owners need a family grant before accessing child records. Returns delivery and optionally a local code. |
| POST /verify | email, code. Activates the account, sets the cookie and returns the initial empty workspace. |
| POST /login | email, password. Issues a new session and returns state. |
| POST /forgot | email. Returns delivery and possibly a local code. |
| POST /reset | email, code, password. Invalidates previous sessions and issues a new one. |
| POST /logout | Revokes this session and clears the cookie. Returns ok. |
| DELETE /account | Deletes the user and owned family. Shared contributions elsewhere may remain without authorship. Returns ok. |
| GET /state | Latest active family snapshot scoped to the session. Includes the available recipe catalogue. Exports exclude this shared content. |
| GET /export | Download active snapshot plus the user's consent history. Export other accessible family contexts separately before switching. |
| PATCH /user | Required user.revision as revision, name?, preferences? (merge). A stale or missing revision returns 409. Memory and remote opt-in changes are recorded. |
| POST /children | name, dob, optional relationship and profile. profile.allergies is a string list. Parent-only profile.feedingMethod accepts Breast milk, Formula, Both, Neither or an empty string. Older Breastfeeding and Mixed feeding values remain readable. Solid foods and Other remain unspecified for milk. Optional height and weight each take {value, unit, date} with cm/in or kg/lb and YYYY-MM-DD from birth through today. Matching dates share a growth record. |
| PATCH /children/{id}/relationship | Any active member with access to the child can edit only their own relationship. Send relationship (1–64 characters) and relationshipRevision from the child. Stale or missing revisions return 409. Parents can also send this pair with a profile PATCH. |
| PATCH or DELETE /children/{id} | Partial update including profile merge, or owner-only cascade deletion. Parent state includes a child revision. Send it as PATCH `revision` or DELETE query `revision`. Stale edits and deletes return 409. Missing revisions also return 409. |
| GET /children/{id}/documents | Owner and parent only. Returns items with id, title, category, date, format and size. Includes used and capacity in bytes plus a file count limit. Excluded from state and the general JSON export. |
| POST /children/{id}/documents | title (1–100 characters), category (Visit note, Vaccination card, Test result, Prescription or Other), date (1900-01-01 through today) and content (base64 without a data URL prefix). Returns the updated folder. Duplicate source within this child returns 409. See [limits](HEALTH.md). |
| GET /children/{id}/documents/{ident} | Download a verified converted copy as a JPEG or PDF attachment. |
| GET /children/{id}/documents/export | Download a ZIP of this child's copies with an index.json manifest. Empty folders return 404. |
| DELETE /children/{id}/documents/{ident} | Permanently remove a stored copy from the active database. Returns the updated folder. |
| POST /records or PATCH /records/{id} for notes | Only the owner can send top-level `noteReaders`. Omit it to preserve existing sharing, send null for all eligible readers, [] for parents and owner only, or a list of current family member revision strings for selected caregivers and viewers. Only owners receive the list. An expired, wrong-child, stale or ineligible selection returns 409. Readers still need Daily care access. |
| POST /records | childId, kind, title, at?, data?. Defaults to the current minute in India. A growth entry requires at least one of data.kg, data.cm or data.headCm and cannot be future dated. A manual check-up uses kind reminder and data.careType set to checkup. For plan, favorite and recipe-linked feeds, data.recipe and data.recipeVersion must match the current catalogue. Stale links return 409. |
| Appointment records | data.remindBefore uses minutes before the event in India time. Values are -1 (off), 0 (at start), 15, 30, 60 or 1440. Legacy appointments default to 0. PATCH data.cancelled true to retain history and suppress reminders. |
| POST /records for a booking | Owner or parent only. Supply a future sample slot, data.expert, data.demo true and optional topic and remindBefore. Starts as requested. Generic record edits and deletes are blocked. |
| PATCH /bookings/{id} | Parent or owner sends revision and action. Use confirm to accept a proposal, request with at for another slot, cancel to close, or feedback with feedback text after completion. A conflicting slot or revision returns 409. |
| PATCH or DELETE /records/{id} | title?, at?, data?. Data merges by field. Send null to remove a data field. Child and type are immutable. Provide the snapshot revision in the PATCH body or the DELETE revision query parameter. A stale version returns 409. Missing revisions also return 409. |
| POST /invite | role of parent, caregiver or viewer and optional expires date, inclusive. Caregiver and viewer can specify categories and a nonempty list of distinct family childIds or one legacy childId. Null or omitted selection grants family-wide access including future children. Parent access is always family-wide. Null categories preserve all shared categories, while an empty list shares only profile and allowed safety information. Valid keys are feeding, sleep, daily, activities and schedule. Returns state plus inviteCode. A code is single-use within 24 hours. |
| DELETE /invitations/{id} | Owner only. Use the opaque id from family.invitations. This owner-only list includes pending codes' role, childIds, categories, expires and validUntil (Unix seconds). It never contains codes or digests. Cancellation and redemption are serialized. An unavailable invitation returns 404. |
| POST /join | code and optional relationship. Activates the invited family and fills unset personal labels for the children in scope. |
| POST /leave | Leaves a shared workspace and returns to the owned family. |
| PATCH /members/{id}/access | Owner updates a caregiver or viewer's categories with categories (list or null) and the member revision from state. Optional childIds replaces the selection, null includes all current and future children and omission preserves scope. Role and expiry stay unchanged. Read family.childIds and members[].childIds for the selection. Legacy scope identifies only the first selected child. A stale revision returns 409. |
| DELETE /members/{id} | Owner revokes an accepted invitation using the member revision in the revision query parameter. Missing or stale revisions return 409. Next read or write checks current membership. |
| POST /subscription | Owner only. Send revision from subscription.revision when the selection began. Missing or stale versions return 409 without a history entry. Send plan of Free, Premium or Family. Optional cycle monthly or annual, coupon GROW20, trial boolean. One simulated 14-day trial per family. Free cancels. No transactions or paid access enforcement. |
| POST /nora | childId, question (1–4000 characters), mode? chat or myth, style?, language?, allowRemote?. Returns state with a private answer. New answers include evidence (versioned chunk IDs), sources with sourceId and sourceVersion, provider, providerStatus and usage. The server selects playProvider. Gemini needs the separate allowGemini preference and request allowRemote. Changes to settings or authorized context while answering can return 409. |
| PATCH or DELETE /messages/{id} | PATCH requires revision from the private message snapshot and accepts saved? boolean, feedback? string. Bookmark and feedback share one version per answer. Missing or stale versions return 409 after access checks. Deleted messages return 404. DELETE requires the same revision as a query parameter. Refresh and confirm again after a conflict. Only the author can edit or erase a message while authorized for the family. |

Record types are enumerated in [storage.py](../server/storage.py). Common examples include feed with ml, sleep with minutes, task with subtitle and done, growth with kg and cm, expense with amount and memory with the private text in title. Data values are simple scalars, with string lists for ingredients and items. Limits and validation are defined in [family.py](../server/family.py).

Assistant messages carry id, childId, at, question, mode, language, style, answer, saved and feedback. The answer includes text, source links, risk, provider, topic, verdict and usage. Continuity uses at most eight recent turns and the first 1,000 characters of memory when memoryEnabled is true. Remote mode requires an enabled operational switch, owner or parent role, both persisted and request-level opt-in, and server provider configuration. See [AI safety](AI-SAFETY.md).

## Authentication modes

The default `NURTORA_MAIL=local` does not verify control of a real inbox. Signup shows a local code. For password reset, the original registration browser can preview a code for 24 hours or until reset. Otherwise the development server prints the reset code. The code lasts 10 minutes and only works once. In local mode use fictional data on a trusted computer. For the SMTP adapter set `NURTORA_MAIL=smtp`, `SMTP_HOST`, `SMTP_PORT` (default 465), `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM`. It connects using implicit TLS. Live delivery was not exercised. Social and SMS providers are pending.

## Operations console

Open [Operations](http://127.0.0.1:8000/api/admin). On first startup the server creates a random `admin-token` file next to the database, normally `.local/admin-token`. Alternatively supply a random `NURTORA_ADMIN_TOKEN` containing at least 24 ASCII characters. Never include this value in frontend builds or screenshots. The console keeps it in memory until lock or navigation. Calls require an Authorization Bearer header.

| Method and path | Action |
| --- | --- |
| PATCH /admin/bookings/{id} | Local operator only. Send revision and action accept, decline, propose with at, or complete after a confirmed visit time. Returns the updated console. |
| GET /admin/overview | Counts, latest accounts, source catalog, review queue and history, controls, safety metadata and audit log |
| PATCH /admin/accounts/{id} | Set enabled. Suspension revokes sessions. |
| PATCH /admin/accounts/{id}/plan | Send plan and revision from the selected overview account’s planRevision. Admin and owner changes share one version. Missing or stale versions return 409. Refresh and review before resubmitting. |
| PATCH /admin/flags/{key} | Set enabled for external_ai, demo_access, new_invites or sample_recipes. The server can disable samples independently. |
| POST /admin/recipes/{key}/submit | Submit the exact version from the operator catalogue. The server snapshots the recipe and takes it out of circulation pending a decision. |
| PATCH /admin/recipes/{id}/release | The review ID identifies the precise edition. Supply status published or withdrawn and a reason in note. Returns 409 on stale or out-of-order transitions. |
| POST /admin/drafts | Submit title, category, audience, HTTPS source url and draft text. |
| PATCH /admin/drafts/{id} | Record status needs revision, rejected or approved plus note. A decision is final for that draft. |
| PATCH /admin/issues/{messageId} | Mark an item open, triaged or closed without exposing private chat text. |

Approval additionally requires `X-Reviewer-Token` matching a separate `NURTORA_REVIEWER_TOKEN` of 24 or more characters and a configured `NURTORA_REVIEWER_NAME`. Keep both unset until a qualified reviewer has been independently verified. This is a local workflow demonstration. Credentials do not prove licensed status. After separate sign-off, an operator can explicitly publish a matching recipe version. General drafts cannot enter the planner. See [the workflow](REVIEW.md). Production needs individual accounts, scoped reviewer permissions, MFA, independent reviewer identity verification and controlled publication.

Reference implementations follow [FastAPI response cookies](https://fastapi.tiangolo.com/advanced/response-cookies/) and [Pydantic models](https://docs.pydantic.dev/latest/concepts/models/).
