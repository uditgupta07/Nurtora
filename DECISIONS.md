# Development decisions

| Decision | Rationale |
| --- | --- |
| Next.js static export and FastAPI/SQLite | Available development tools and a portable responsive MVP. Keep API and frontend same origin. |
| Loopback-only synthetic demo | Allows meaningful testing without collecting real child information or requiring provider credentials. |
| Child-scoped timeline and active family membership | Reuse one model with consistent role, expiry and child checks. Sensitive records remain parent-only or personal. |
| Shared care category grants and revision checks | Owner-selected categories combine with existing roles and child scope. Legacy grants retain all shared categories. A fixed sibling selection excludes future children. Removing its last child revokes access. Required revisions detect conflicting settings, child, record and membership changes within a transaction. |
| Versioned recipe approval and withdrawal | The exact catalogue edition determines availability. Require explicit publication and preserve fictional demo boundaries. |
| Local Nora with constrained optional remote play | Provide source-linked responses and deterministic safety boundaries. Medical questions remain local. |
| Dedicated encrypted health copies | Keep document metadata and bytes outside ordinary state, AI and general exports. Preserve the separate key and flatten uploaded synthetic copies. |
| Manual clinician check-up dates and descriptive growth plots | Organise parent-entered information while clinical reference interpretation awaits independent review. |
| GitHub private main and completion-based synchronization | Keep one source history, verify changes before publishing, never force-push or discard uncommitted work. |

See [architecture](docs/ARCHITECTURE.md), [health documentation](docs/HEALTH.md), and the [phase report](PROGRESS.md) for details and limitations.
