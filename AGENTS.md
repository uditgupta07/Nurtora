# Nurtora development instructions

This directory is the authoritative working checkout. The intended remote is the private repository `https://github.com/uditgupta07/Nurtora.git`, branch `main`. The owner has explicitly authorised routine commits and pushes of completed Nurtora development tasks to that private repository.

## Start each development task

1. Read [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [PROGRESS.md](PROGRESS.md), [TODO.md](TODO.md) and relevant source and documentation.
2. Inspect `git status --short --branch`, the current branch, and the configured remote. If the expected private remote is accessible, run `python scripts/sync.py start` before editing. This fetches the latest main and fast-forwards a clean checkout when possible.
3. Preserve existing uncommitted work. If the checkout is dirty and remote changes require integration, or histories diverge, inspect and resolve only conflicts that can safely be resolved without dropping anyone's work. Otherwise report the concrete conflict and retain all changes. Never force push, reset away changes, automatically stash edits, or publish to a different remote.
4. Implement the requested scope using existing modules, keep the demo local and synthetic, and run the relevant tests and production client build. Follow [CONTRIBUTING.md](CONTRIBUTING.md) for verification commands and fixture policy.
5. Review the diff and stage only intended project source, assets, tests and documentation. Exclude all real data, credentials, keys, databases, generated builds, dependencies, temporary files and private chats. Run `python scripts/check_staged.py` and inspect changes for sensitive material the scanner may miss. Update PROGRESS.md, CHANGELOG.md and the relevant canonical documents.
6. After successful validation, run `python scripts/sync.py finish -m "Meaningful description"`. It checks the staged snapshot, commits it, pushes to main and compares the remote commit ID to local HEAD. Report the commit ID, push result and any CI result actually observed. If a check fails, preserve the work locally and report the failure. Push existing verified local commits only after confirming their scope.
7. Verify that the repository still has private visibility using the authenticated GitHub integration before publishing. Where the environment requires network approval or GitHub authentication, use its supported permission flow. If local Git lacks a credential but GitHub Desktop is authenticated, use Desktop to fetch and push the reviewed local commits, then verify the commit through GitHub. An unavailable origin or failed push must never be reported as successful.

The workflow is task-based and applies to future Codex conversations working in this checkout. Do not deploy or change visibility without explicit authorisation. Do not record personal family data or private conversation history in project memory. Preserve the clinician-review gates for health and nutrition and the synthetic-only demo.

Read [SECURITY.md](SECURITY.md) for the data boundary, [FEATURES.md](FEATURES.md) for status and [DECISIONS.md](DECISIONS.md) for important implementation decisions.
