# Security

The canonical [security and privacy review](docs/SECURITY.md) explains authentication, authorization, storage boundaries and release requirements. [Health document recovery](docs/HEALTH.md) and [AI safety](docs/AI-SAFETY.md) cover feature-specific restrictions.

Repository changes must exclude credentials, local databases, logs, document keys, private family data, unrelated personal files and private conversation history. Use the tracked .env.example and ignored local configuration. Run the staged snapshot scanner, review the diff and keep the remote private. Report any suspected credential exposure promptly and revoke affected credentials.
