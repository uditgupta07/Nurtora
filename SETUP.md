# Setup and recovery

## Fresh clone

Authenticate Git with your authorised GitHub account. The private repository is owned by uditgupta07. Git Credential Manager supports normal authenticated HTTPS operations.

```sh
git clone https://github.com/uditgupta07/Nurtora.git
cd Nurtora
```

Install Python 3.12, Node 24 and npm. Follow the [portable setup in README](README.md#portable-setup). On Windows use its PowerShell commands. On Linux or macOS use `python3.12 -m venv .venv`, `.venv/bin/python -m pip install -r requirements.txt`, then `cd web && npm ci && npm run build && cd ..` and `.venv/bin/python launch.py`.

The built frontend is generated from the tracked source and dependencies. A fresh clone includes no local database, document key or installed dependencies. The server creates a new database under `.local/` and applies SQL migrations. All optional environment variables are documented in [.env.example](.env.example). The launcher does not automatically load an env file.

Run the app at [localhost:8000](http://127.0.0.1:8000/) and verify the synthetic demo. See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks.

## Restore a prior working version

Inspect history with `git log --oneline --decorate` and `git tag --list`. The first verified remote release tag is `v0.1.1`. For a non-destructive historical preview use a new Git worktree, for example `git worktree add --detach ../nurtora-recovery v0.1.1`. Run the fresh setup there with a separate local database. For a rollback of the shared source branch, review the affected commits and use `git revert` followed by tests and a normal push. Preserve live working files.

Git backs up source only. Independently back up protected local data and keys with the documented [snapshot and recovery process](docs/DEPLOYMENT.md). Never add these materials to Git.
