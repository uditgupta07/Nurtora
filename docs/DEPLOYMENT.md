# Local delivery and recovery

## Temporary Render demo

Use the private main branch with [render.yaml](../render.yaml). This is a disposable fictional-data preview for invited adults, separate from local development and production. Never upload a local database, .env, document key, operator token or other credentials.

1. Check the target workspace's [free allowance](https://render.com/docs/free) and Billing page before creating resources. Use a free workspace without a payment method or with overages blocked. Stop if payment, additional capacity or chargeable usage would be required. Free compute sleeps after 15 minutes without inbound traffic and cold starts can take about a minute. The 750 free instance hours per month, build minutes and outbound bandwidth are shared. Build and bandwidth overages can incur charges on a billed workspace.
2. Connect [GitHub](https://render.com/docs/git-provider) for only this private repository. In Render choose New → Blueprint, select uditgupta07/Nurtora, main and render.yaml. Review the plan for one Free Docker web service, no disk or database add-on. Apply only after CI passes. Render generates NURTORA_DEMO_CODE and supplies PORT and RENDER_EXTERNAL_HOSTNAME. Keep the assigned onrender.com host. Do not override the startup command or attach a custom domain.
3. The [Render proxy](https://render.com/docs/web-services) redirects HTTP to HTTPS. Only deploy behind that proxy. The single container listens on 0.0.0.0 and serves the frontend and API together. Missing or invalid host or secret stops startup. Render markers also activate protection independently of the demo flag. GET /api/health checks the static build and SQLite. The operator console, identity routes, API docs, documents, browser speech and external AI are disabled. No mail, real charges or consultations.
4. Before sharing, verify HTTPS, a fresh private window showing only the access form, a rejected wrong code, an unauthenticated 401 from /api/state and a successful login. Check the seeded dashboard, Nutrition, Development, Nora and Family. Confirm a second browser receives a separate family and End demo returns to the gate. Use the generated code from the service's Environment panel privately. Share the HTTPS URL and code separately with trusted testers. Never put the code in a URL, screenshot, log or repository.
5. One shared code admits anyone who has it. Each entry creates a new fictional family with a four-hour Secure, HttpOnly, Strict cookie. Testers can intentionally join another sample family with a separate family invite. Access attempts are capped at 30 per five minutes across the service and authenticated API use at 180 requests per minute per user. End demo invalidates that session. Reset all access by replacing the code with a new random 32-byte base64 value and redeploying. Every process starts with an empty temporary database. Restart, spin-down and redeploy lose sample work and invalidate previous sessions.
6. [Automatic deployments](https://render.com/docs/blueprint-spec) are configured after main checks pass. To repeat a verified release use Manual Deploy → Deploy latest commit. Review usage first. To stop, suspend the web service in Render. To remove it, disconnect the Blueprint sync, delete the web service from Settings and check the workspace for remaining resources. Removing only a Blueprint can leave its service running.

For a local test after building web and installing Playwright with Chromium, run `python scripts/test_preview.py` from the repository root. It creates a short-lived test certificate and code, maps a test hostname to loopback inside Chromium and stops the server afterwards. It does not verify Render's actual domain, certificate, build quota or GitHub connection.

## Running and configuration

Use [the README](../README.md) for the prebuilt Windows launch and source build. The project uses environment variables. [The example](../.env.example) is a list of inputs, not an automatically loaded secrets file. Keep secrets in the parent process or a secret manager. Only NEXT_PUBLIC_PREMIUM_INR and NEXT_PUBLIC_FAMILY_INR are frontend inputs. They require a rebuild.

- Default mail and Nora modes are local. SMTP requires NURTORA_MAIL=smtp, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM. App delivery, local inbox use and Google setup are described in [security notes](SECURITY.md).
- Optional play planning requires NORA_PROVIDER=openai, OPENAI_API_KEY, a suitable OPENAI_MODEL, the external_ai flag and an opted-in authorised parent. Keep it off during routine demos.
- The API writes a random admin credential alongside the database unless NURTORA_ADMIN_TOKEN is supplied. Use distinct tokens with at least 24 unpredictable ASCII characters. Leave reviewer configuration empty until a real qualified reviewer has been identified. Do not assign credentials for someone else's identity.
- To preview on an alternate port, set NURTORA_PORT and the matching NURTORA_ORIGIN, for example http://127.0.0.1:8012. The launcher still listens on loopback.

## Container path

Build from the project root with `docker compose up --build`. The client stage installs npm packages and prepares OCR and produce recognition before disabling networking. A cold build needs access to cdn.jsdelivr.net and storage.googleapis.com for the checksum-pinned model assets. Tests and the Next export then run offline. Compose maps only loopback port 8000 and uses a named data volume. Keep the volume across `docker compose down`. Inspect the service with `docker compose ps` and the local health path. The CI workflow uses a disposable runner database. GitHub Actions verifies the Linux Docker build, local Compose startup and protected container startup with a Render-style port and host.

## Encrypted local recovery drill

Use Python 3.12 with the requirements installed. Choose a protected key location separate from backup storage. These example directories are relative to a private development checkout. Do not export a key to source control or place it beside an archive. For a subsequent snapshot reuse the same key and choose a new output name.

```powershell
python -m server.backup new-key --key .local/keys/restore.key
python -m server.backup save --key .local/keys/restore.key --source .local/nurtora.sqlite --out .local/snapshots/day-one.enc
python -m server.backup restore --key .local/keys/restore.key --source .local/snapshots/day-one.enc --out .local/recovery/check.sqlite
```

This tool is for small local databases up to 64 MiB. It copies SQLite into memory, checks integrity and foreign keys, strips ephemeral authorisation data and encrypts the snapshot using [Fernet](https://cryptography.io/en/latest/fernet/) and the [SQLite backup API](https://docs.python.org/3.12/library/sqlite3.html#sqlite3.Connection.backup). The CLI authenticates a backup before writing to a new file and checks the restored database. It refuses to overwrite an existing key, archive or target. A restored database contains plaintext. Keep it on protected storage. Losing the key prevents recovery.

**Keep the document key separately.** If a [health folder](HEALTH.md) has been initialised, the snapshot contains encrypted copies and a key check. The document key is not in the snapshot. Back up that key independently of the snapshot key. By default it is adjacent to the original database with `.documents.key` appended. For the recovery example above, restore the matching document key to `.local/recovery/check.sqlite.documents.key` or point NURTORA_DOCUMENT_KEY_FILE to its secured copy. Never generate a replacement over a key. Verify an authorised parent can list and open a fictional document after reauthentication. Missing or wrong document keys lock the folder. Multiple folders and SQLite overhead can exceed the 64 MiB snapshot limit. Check the database size before relying on this utility.

Verify recovery in an isolated private directory. Stop the app, set NURTORA_DB to the absolute restored path and start the server. Check membership, counts, permissions and deletion requests against your recovery record. Users must sign in again. Anonymous demo sessions cannot be recovered. Issue invitations again only when appropriate. Keep the original database intact until the check is complete. In production use managed encryption, point-in-time recovery, retention expiry, key rotation, access auditing and independent restore drills.

Run `python -m server.cleanup --days 7` to preview stale demo families. Adding `--apply` permanently removes eligible families. This tool excludes registered owners and active sessions. There is no automated deletion schedule.

## Operations and budget

GET /api/health is a basic process check. Before production add database readiness, redacted error counts, authentication failures, request latency, provider fallback rates, backup age, review queue age and a named incident owner. Never log free-text questions, child profiles, tokens or full exports. Stage deployment with synthetic data and roll back using a matched web build and database snapshot.

The local demo has no required metered services. A small pilot planning allowance is **₹5,000–₹20,000/month** before labour, taxes and usage. These are assumed engineering budgets, not provider price quotes.

| Item | Monthly planning range |
| --- | --- |
| API compute and static delivery | ₹1,000–₹4,000 |
| Managed database and backup storage | ₹2,500–₹9,000 |
| Logging, alerts and transactional delivery | ₹1,500–₹7,000 |

Model calls, SMS, payment and video fees are variable and excluded. For example, 100 active families making 20 eligible requests each would generate 2,000 monthly provider calls before retries. Multiply measured input and output tokens by selected provider rates before enabling that feature. Budget separately for clinical review, translation, legal support and independent testing.
