# Contributing

Read [AGENTS.md](AGENTS.md) for task synchronization, [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for the project map and [SETUP.md](SETUP.md) to prepare a fresh checkout.

## Verification

From the project root with the Python 3.12 virtual environment activated:

```sh
python -m unittest discover -v
python -m pip check
python -m compileall -q server scripts
cd web
npm test
npm run build
cd ..
```

Use an isolated synthetic database for tests and previews. See the [README browser checks](README.md#verify) for Chromium tests covering main flows, family isolation, health documents and responsive usability. CI also performs dependency audits and repository secret scanning. Review any failures, preserve local changes, and never claim successful checks that were not executed.

Use scoped, descriptive commit messages. Before publishing, inspect `git diff --cached --stat`, `git diff --cached` and run `python scripts/check_staged.py`. The scanner is a supplemental safeguard. Do not put real user data or secrets into test fixtures, docs or images. See [AGENTS.md](AGENTS.md) for the normal finish command.
