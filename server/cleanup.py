"""Preview or remove unused local demo workspaces. Never select registered owners."""

import argparse
import os
from pathlib import Path

from .storage import ROOT, audit, instant, session


def cleanup(path, days=7, apply=False):
    if days < 0:
        raise ValueError("Days cannot be negative.")
    if not Path(path).is_file():
        raise FileNotFoundError("Database has not been created.")
    now = instant()
    with session(path) as db:
        unused = [
            r[0]
            for r in db.execute(
                """
            SELECT u.id FROM users u JOIN families f ON f.owner=u.id
             WHERE u.demo=1 AND u.created<=?
               AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.user=u.id AND s.expires>?)
               AND NOT EXISTS (SELECT 1 FROM members m WHERE m.family=f.id AND m.user<>u.id)
               AND NOT EXISTS (SELECT 1 FROM invitations i WHERE i.family=f.id AND i.valid_until>?)
        """,
                (now - days * 86400, now, now),
            )
        ]
        if apply:
            for user in unused:
                db.execute(
                    "DELETE FROM records WHERE user=? AND kind IN ('memory','wellbeing')",
                    (user,),
                )
                db.execute("DELETE FROM users WHERE id=? AND demo=1", (user,))
            if unused:
                audit(db, None, "demo.cleanup." + str(len(unused)))
    return len(unused)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "--days", type=int, default=7, help="Minimum age in full days since creation."
    )
    cli.add_argument(
        "--apply", action="store_true", help="Permanently remove matching demos."
    )
    args = cli.parse_args()
    db_path = Path(os.getenv("NURTORA_DB") or ROOT / ".local" / "nurtora.sqlite")
    count = cleanup(db_path, args.days, args.apply)
    print("Removed" if args.apply else "Would remove", count, "unused demo families.")
