# Local storage and production migration

## Storage contract

The runnable database is SQLite, one file per server, on a trusted development computer. Default path is `.local/nurtora.sqlite`. Set `NURTORA_DB` to an absolute file path to isolate a test or move the storage directory. Keep the file, its sidecars, the adjacent admin token and any backups outside builds, public directories and source control.

The application creates missing directories, turns on write-ahead logging, enables foreign key checks per connection, and applies ordered files in [server/migrations](../server/migrations) automatically. Each migration and its entry in the migrations table share one transaction. Never edit an applied migration. Stop all but one local process while upgrading. Restore a pre-upgrade backup to roll back.

| Data | Ownership, relationships and storage |
| --- | --- |
| users, families, members | Each user owns a workspace and may join others. The active family pointer is only a selection. Reads and writes also resolve a valid membership and inclusive expiry date. Owner deletion cascades to their family. |
| consent_events | Versioned guardian declaration and changes to the user's optional AI preferences. Account deletion removes them. This is a self-declaration. Independent parental verification is pending. |
| sessions, signup_devices, challenges, invitations | Opaque session, development mailbox, short-lived verification or reset code and invitation digests. Each references the related user or family. |
| children, allergies | One family per child. Birth date and nickname are separate columns. Optional profile attributes, including diet, live in JSON. Allergy names have a unique case-insensitive composite key per child. |
| handovers | Migration 016 stores one shared message per child with the last editor, server time and random revision. Clearing retains the revision to prevent stale writes. Child deletion cascades. Removing an author account leaves the message attributed to a former caregiver. |
| record_receipts | Migration 015 stores request and payload hashes with actor, child and record references. Record deletion clears the reference and preserves retry protection. Actor or child deletion removes the receipt. No response bodies or draft text are stored here. |
| children.edit_version, records.edit_version | Migration 014 adds per-row counters. Existing revisions remain valid until an edit. Each successful profile or timeline PATCH advances the counter, even if an earlier value is restored. |
| note_sharing | Migration 013 adds an optional row per note, removed on record deletion. Missing rows or null readers preserve Daily care access. An array stores current membership revision hashes. An empty array limits access to parents and the owner. Changes advance the sharing version included in record conflict checks. |
| records | Typed observations and plans with child, author, title, India-local time and a small validated JSON payload. Compound child/time and child/type/time indexes support lookup. |
| health_documents, document_store | Migration 009 adds encrypted metadata and converted content per child. Child deletion cascades to the folder. A singleton key check persists across deletes. Preserve the separate [document key](HEALTH.md) for recovery. |
| messages | User-private assistant turns scoped to a child with style, language, generated response, source metadata, usage, save flag and feedback. Deleting a child or user removes the linked conversations. |
| subscriptions, plan_changes | One current simulated plan per family and change history. Migration 012 adds edit_version counters to subscriptions and messages. Each successful edit advances only the affected counter. Trial expiry changes the effective plan revision without a write. Elapsed trials evaluate to Free during reads. There are no charges or actual payment rows. |
| recipe_editions | Migration 008 links the review ID to one exact catalogue version, canonical JSON snapshot and time of sign-off. The latest submission for a recipe determines visibility. Only an exact current match can be released. |
| flags, reviews, review_history, incident_actions | Operations switches, draft content, decisions and triage state. Incident rows disappear when the corresponding message is deleted. Approval does not publish content. |
| audit, limits | Minimal event log without chat text, plus independent time-window counters. Actor references clear on deletion. |
| migrations | Applied filename and epoch timestamp. |
| external_identities, signin_nonces | Unique Google identity by subject, with user deletion cascade. Expiring single-use nonce and browser binding are stored as digests. |
| active_sleep | Child primary key prevents duplicate timers across caregivers. Start time and author remain visible to authorised readers until the timer is finished or discarded. |
| members.scope and invitations.scope | Migration 011 keeps the first selected child as a cascading foreign key and stores additional same-family IDs in siblings (JSON). Null scope covers current and future children. The deletion transaction cancels affected invitations and moves the foreign key to a surviving selection before deleting a child. Losing the last selection revokes the grant. Parent grants cover the family. |
| invitations.public_id, members.grant_id, users.settings_version | Migration 011 backfills random management identifiers for pending codes. Each new grant or permission edit rotates its identifier to prevent stale edits even after restoring previous permissions. A trigger advances the account settings version on name or preference writes. |
| members.categories and invitations.categories | Migration 010 adds optional JSON care-category lists. Null preserves legacy shared access. An empty array grants profile and allowed safety information only. Categories are combined with role, child scope and expiry on every read and write. |

The timeline unifies feeding, sleep, diaper, growth, vaccination, symptom, appointment, activity, learning, reminders, tasks, grocery inventory, planning, expenses, journaling and other records. The user controls their own memory via private memory entries. Reports are computed from accessible records. Recipes, ingredient lists, activities, lessons, advice, synthetic expert directory and Nora references remain versioned in source files. The database stores selections by ID, adds recipe versions for new links and retains the submitted snapshots and decision history. No synthetic external service results are written as live professional or payment records.

The application uses opaque random IDs, parameterized SQL, date checks and per-request transactions. Session cookies contain random values stored only as digests on the server and have a seven-day absolute lifetime. Passwords use salted scrypt with N=32768, r=8, p=3. See [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [Python sqlite3 transactions](https://docs.python.org/3/library/sqlite3.html).

## Permissions

| Capability | Owner | Parent | Caregiver | Viewer |
| --- | --- | --- | --- | --- |
| Invite, edit shared categories, revoke, change plan, remove child | Yes | No | No | No |
| Create and update children | Yes | Yes | No | No |
| List, save, download, export and delete health document copies | Yes | Yes | No | No |
| See full profile, growth, health observations, vaccine, booking, expense, milestone and journal | Yes | Yes | No | No |
| Read ordinary shared records | Yes | Yes | Shared categories | Shared categories |
| Read profile basics, allergy and dietary information | Yes | Yes | Yes | Yes |
| See emergency contact | Yes | Yes | Only if parents enabled sharing | No |
| Start or stop sleep timer | Yes | Yes | If sleep is shared | No |
| Write ordinary shared records | Yes | Yes | Own plus tasks, checklists, reminders and grocery records within shared categories | No |
| Private chats, memory, wellbeing | Own only | Own only | Own only | Own only |
| Export | Visible snapshot | Visible snapshot | Visible snapshot | Visible snapshot |

Revocation and category changes are checked on the next server request. A previously downloaded export or already read personal chat cannot be recalled. Put sensitive observations in parent-only records. The owner can restrict standalone notes further. Text attached to another entry, including an appointment, follows that entry's permissions. Deleting an account removes the owned family and private memories, check-ins and chats across families. Ordinary contributions to other families may remain with a null author.

The five categories group existing record kinds. Feeding includes meals, plans, pantry, groceries and foods tried. Sleep includes sleep entries and active timers. Daily care includes diapers, mood and notes. Activities includes play, lessons and saved tips. Schedule includes routines, reminders, appointments, checklists and announcements. Parent-only health, expense and milestone records and user-owned private records retain their own rules. Optional sleep, interests and foods-enjoyed profile fields follow their related categories. Basic identity, dietary preferences, restrictions, allergy information and explicitly shared emergency contact follow the profile rules.

## Local operations

- Run `python -m server.cleanup` to preview removal of unused demos at least seven days old. Use `--days 0` to include younger sessions after logout. Add `--apply` only after checking the preview. Demos with active sessions, additional members or unexpired invitation codes are excluded. Registered owners are never selected.
- For backup, stop the local server, then use the SQLite backup API to copy into a new, access-controlled location on an encrypted volume. Never package the token or database into a distributable ZIP. Keep a separate secret inventory and issue a fresh admin token on restore.
- For recovery, restore into a **different** file, verify integrity and all foreign keys, invalidate all sessions and outstanding codes, and point a local test instance at that file with `NURTORA_DB`. Confirm account isolation and migration behavior before considering a restore successful. Reconcile deletions made after the backup.

Example from the repository root after stopping the server, using an unused destination path on an encrypted volume.

```python
import os, sqlite3
from pathlib import Path

source = Path(os.getenv("NURTORA_DB") or ".local/nurtora.sqlite")
backup = Path(os.environ["NURTORA_BACKUP_PATH"])
if not source.is_file() or backup.exists():
    raise RuntimeError("Check source and choose a fresh backup file")
with sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True) as src:
    with sqlite3.connect(backup) as dst:
        src.backup(dst)
        if dst.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise RuntimeError("Backup integrity check failed")
        if dst.execute("PRAGMA foreign_key_check").fetchall():
            raise RuntimeError("Invalid references in backup")
```

## Release gates

SQLite provides no native family row policies in this implementation. Access is enforced by the API. Direct database access exposes every row. The local file is not encrypted by the app. SQLite secure deletion does not guarantee removal from transaction journals, storage media or old snapshots. Use synthetic data only.

Before handling real family data, migrate to managed PostgreSQL with enforced row-level security, a least-privilege runtime role, transaction-local verified identities, family membership and expiry checks for both reads and writes, explicit checks for private messages, separate privileged workflows, and automated policy tests. Introduce normalized versioned content, professional credentials, consent evidence, provider events and payment ledgers as those services become real. Split clinical attributes into constrained columns with unit validation. Add cursor pagination and incremental synchronization, encrypted storage and backup recovery drills, retention and purge jobs for all derivatives, and independently reviewed authorization. No PostgreSQL migration, RLS enforcement, production backup service or compliance certification is claimed.
