"""Task-level synchronization for the Nurtora main checkout."""

import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://github.com/uditgupta07/Nurtora.git"


def git(*args, capture=False, check=True):
    result = subprocess.run(
        ["git", *args], cwd=ROOT, check=check, text=True,
        stdout=subprocess.PIPE if capture else None,
    )
    return result.stdout.strip() if capture else result.returncode


def check_checkout():
    if git("branch", "--show-current", capture=True) != "main":
        raise RuntimeError("Switch to main or complete the task on the intended branch first.")
    if git("remote", "get-url", "origin", capture=True).lower() != ORIGIN.lower():
        raise RuntimeError("Origin does not match the authorised private Nurtora repository.")
    if git("remote", "get-url", "--push", "origin", capture=True).lower() != ORIGIN.lower():
        raise RuntimeError("Push origin does not match the authorised Nurtora repository.")


def start():
    check_checkout()
    git("fetch", "origin", "main")
    local = git("rev-parse", "HEAD", capture=True)
    remote = git("rev-parse", "origin/main", capture=True)
    if local == remote:
        print("Local main matches GitHub. Existing working changes, if any, are preserved.")
        return
    if git("merge-base", "--is-ancestor", remote, local, check=False) == 0:
        print("Local main already contains remote main and has unpublished commits. Review them before pushing.")
        return
    if git("status", "--porcelain", capture=True):
        raise RuntimeError("Remote changes and local edits need manual review. All work is preserved.")
    if git("merge-base", "--is-ancestor", local, remote, check=False):
        raise RuntimeError("Local and remote main have diverged. Review and integrate explicitly.")
    git("merge", "--ff-only", "origin/main")


def finish(message):
    check_checkout()
    git("diff", "--cached", "--check")
    subprocess.run([sys.executable, str(ROOT / "scripts/check_staged.py")], cwd=ROOT, check=True)
    if git("diff", "--cached", "--quiet", check=False) != 0:
        if not message:
            raise RuntimeError("Supply a meaningful message for the staged, tested changes.")
        git("commit", "-m", message)
    else:
        print("No staged changes; checking whether existing local commits need publication.")
    git("fetch", "origin", "main")
    if git("merge-base", "--is-ancestor", "origin/main", "HEAD", check=False):
        raise RuntimeError("Remote main advanced or diverged. Local commits are preserved; review the conflict.")
    git("push", "origin", "main:main")
    expected = git("rev-parse", "HEAD", capture=True)
    actual = git("ls-remote", "--exit-code", "origin", "refs/heads/main", capture=True).split()[0]
    if actual != expected:
        raise RuntimeError("Remote main differs from the local commit. Review its current state.")
    print(f"Verified GitHub main at {expected}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("start")
    end = commands.add_parser("finish")
    end.add_argument("-m", "--message", help="Commit message for reviewed, staged, tested changes")
    args = parser.parse_args()
    try:
        if args.action == "start":
            start()
        else:
            finish(args.message)
    except (RuntimeError, subprocess.CalledProcessError) as error:
        print(f"Synchronization incomplete. Work is preserved. {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
