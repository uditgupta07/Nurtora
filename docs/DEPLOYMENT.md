# Local delivery and recovery

## Running and configuration

Use [the README](../README.md) for the prebuilt Windows launch and source build. The project uses environment variables. [The example](../.env.example) is a list of inputs, not an automatically loaded secrets file. Keep secrets in the parent process or a secret manager. Only NEXT_PUBLIC_PREMIUM_INR and NEXT_PUBLIC_FAMILY_INR are frontend inputs. They require a rebuild.

- Default mail and Nora modes are local. SMTP requires NURTORA_MAIL=smtp, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and SMTP_FROM. App delivery, local inbox use and Google setup are described in [security notes](SECURITY.md).
- Optional play planning requires NORA_PROVIDER=openai, OPENAI_API_KEY, a suitable OPENAI_MODEL, the external_ai flag and an opted-in authorised parent. Keep it off during routine demos.
- The API writes a random admin credential alongside the database unless NURTORA_ADMIN_TOKEN is supplied. Use distinct tokens with at least 24 unpredictable ASCII characters. Leave reviewer configuration empty until a real qualified reviewer has been identified. Do not assign credentials for someone else's identity.
- To preview on an alternate port, set NURTORA_PORT and the matching NURTORA_ORIGIN, for example http://127.0.0.1:8012. The launcher still listens on loopback.

## Container path

Build from the project root with `docker compose up --build`. The multi-stage Dockerfile runs web tests and exports the Next client. Compose maps only loopback port 8000 and uses a named data volume. Keep the volume across `docker compose down`. Inspect the service with `docker compose ps` and the local health path. The CI workflow uses a disposable runner database. Docker and hosted CI were unavailable in the development environment. Verify Linux builds, volume ownership and clean installs before relying on this path.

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
