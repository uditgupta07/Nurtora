"""Small local databases only. Use a distinct key location and a private restore directory."""

import argparse
from contextlib import closing
import os
from pathlib import Path
import sqlite3

from cryptography.fernet import Fernet, InvalidToken

MAGIC = b"Nurtora SQLite backup v1\n"
MAX_BYTES = 64 * 1024 * 1024


def write_new(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    # Never replace a key, a previous snapshot or a live database.
    fd = os.open(
        path, os.O_CREAT | os.O_EXCL | os.O_WRONLY | getattr(os, "O_BINARY", 0), 0o600
    )
    with os.fdopen(fd, "wb") as f:
        f.write(payload)
        f.flush()
        os.fsync(f.fileno())


def verify(db):
    if (
        db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]
        or db.execute("PRAGMA foreign_key_check").fetchone()
    ):
        raise ValueError("Database integrity check failed.")
    db.execute("SELECT file FROM migrations LIMIT 1")


def save(db_path, key_path, target):
    if key_path.resolve().parent == target.resolve().parent:
        raise ValueError("Keep your key separate from your backup.")
    cipher = Fernet(key_path.read_bytes())
    with (
        closing(
            sqlite3.connect(db_path.resolve().as_uri() + "?mode=ro", uri=True)
        ) as source,
        closing(sqlite3.connect(":memory:")) as copy,
    ):
        if (
            source.execute("PRAGMA page_count").fetchone()[0]
            * source.execute("PRAGMA page_size").fetchone()[0]
            > MAX_BYTES
        ):
            raise ValueError("Use a managed backup service for databases above 64 MiB.")
        source.backup(copy)
        verify(copy)
        copy.execute("PRAGMA secure_delete=ON")
        # A restored workspace must require fresh sign-in and invitations.
        with copy:
            for table in (
                "sessions",
                "signup_devices",
                "challenges",
                "invitations",
                "signin_nonces",
                "limits",
            ):
                copy.execute("DELETE FROM " + table)
        write_new(target, cipher.encrypt(MAGIC + copy.serialize()))


def restore(source, key_path, target):
    if target.exists():
        raise FileExistsError("Restore target already exists.")
    if source.stat().st_size > MAX_BYTES * 2:
        raise ValueError("Backup is too large.")
    raw = Fernet(key_path.read_bytes()).decrypt(source.read_bytes())
    if not raw.startswith(MAGIC):
        raise ValueError("Unknown backup format.")
    if any(Path(str(target) + ext).exists() for ext in ("-wal", "-shm", "-journal")):
        raise ValueError("Use an empty restore location.")
    write_new(target, raw[len(MAGIC) :])
    with closing(sqlite3.connect(target)) as db:
        verify(db)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("new-key", "save", "restore"))
    parser.add_argument("--key", required=True, type=Path)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    try:
        if args.action == "new-key":
            write_new(args.key, Fernet.generate_key())
        elif not args.source or not args.out:
            parser.error("Supply --source and --out.")
        else:
            (save if args.action == "save" else restore)(
                args.source, args.key, args.out
            )
    except InvalidToken:
        parser.error("Wrong key or damaged backup.")
    except (OSError, ValueError, sqlite3.DatabaseError) as exc:
        parser.error(str(exc))
    print("Completed", args.action)


if __name__ == "__main__":
    main()
