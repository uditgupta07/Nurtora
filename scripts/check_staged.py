"""Inspect exact Git index blobs without logging potential secret values."""

from pathlib import PurePosixPath
import re
import subprocess
import sys


EXCLUDED_PARTS = {
    ".local", ".venv", "venv", "node_modules", ".next", "out", "__pycache__",
    ".pytest_cache", ".ruff_cache", ".cache", "coverage", "playwright-report",
    "test-results", ".idea", ".vscode", "secrets", "credentials", "backups",
}
SECRET_PATTERNS = {
    "private key": re.compile(rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----"),
    "GitHub credential": re.compile(rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{45,})\b"),
    "OpenAI or Stripe credential": re.compile(rb"\b(?:sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{30,}|(?:sk|rk)_live_[A-Za-z0-9]{16,})\b"),
    "Google credential": re.compile(rb"\bAIza[A-Za-z0-9_-]{35}\b"),
    "AWS access key": re.compile(rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "Slack credential": re.compile(rb"\bxox[baprs]-[A-Za-z0-9-]{15,}\b"),
    "credential in URL": re.compile(rb"https?://[^\s/:@]+:[^\s/@]{5,}@"),
    "assigned secret": re.compile(rb"(?im)^\s*(?:export\s+)?(?:OPENAI_API_KEY|GITHUB_TOKEN|GH_TOKEN|NURTORA_(?:(?:ADMIN|REVIEWER)_TOKEN|DEMO_CODE)|SMTP_PASSWORD|AWS_SECRET_ACCESS_KEY)[ \t]*=[ \t]*(?:['\x22][^\r\n'\x22]{8,}['\x22][ \t]*,?|[^\s'\x22#,]{8,})[ \t]*$"),
}
ASSET_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".ico", ".pdf", ".woff", ".woff2"}


def git(*args):
    return subprocess.check_output(["git", *args])


def forbidden(path):
    name = path.name.lower()
    return (
        any(part.lower() in EXCLUDED_PARTS for part in path.parts)
        or (name.startswith(".env") and name != ".env.example")
        or name in {"admin-token", "credentials.json", "id_rsa", "id_ed25519"}
        or re.search(r"\.(?:db|sqlite|sqlite3)(?:[-.].*)?$", name)
        or path.suffix.lower() in {".key", ".pem", ".p12", ".pfx", ".enc", ".log", ".pyc", ".zip", ".bak", ".tmp"}
    )


def main():
    names = git("ls-files", "--cached", "-z").decode("utf-8").split("\0")
    violations = []
    count = 0
    for name in filter(None, names):
        path = PurePosixPath(name)
        count += 1
        if forbidden(path):
            violations.append((name, "excluded path"))
            continue
        data = git("show", ":" + name)
        if b"\0" in data and path.suffix.lower() not in ASSET_SUFFIXES:
            violations.append((name, "unexpected binary file"))
            continue
        for label, pattern in SECRET_PATTERNS.items():
            if pattern.search(data):
                violations.append((name, label))
    if violations:
        for name, label in violations:
            print(f"Review {name} ({label})", file=sys.stderr)
        return 1
    print(f"Inspected {count} staged/tracked paths. No configured secret patterns or excluded files found.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
