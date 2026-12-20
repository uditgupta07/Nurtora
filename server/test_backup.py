from contextlib import closing
from pathlib import Path
import sqlite3
import tempfile
import unittest

from cryptography.fernet import Fernet, InvalidToken
from .backup import save, restore, write_new
from .storage import initialize, new_family, session


class SnapshotTests(unittest.TestCase):
    def test_backup_restores_data_without_replaying_sessions(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            key = root / "keys" / "key"
            db = root / "source.sqlite"
            recovered = root / "restored" / "care.sqlite"
            output = root / "copy.enc"
            initialize(db)
            with session(db) as con:
                user = new_family(
                    con, "Test Parent", "synthetic@example.invalid", demo=True
                )
                con.execute(
                    "INSERT INTO sessions VALUES(?,?,?)", ("sample", user, 9999999999)
                )
            write_new(key, Fernet.generate_key())
            save(db, key, output)
            self.assertNotIn(b"synthetic@example.invalid", output.read_bytes())
            with self.assertRaises(FileExistsError):
                save(db, key, output)
            wrong = root / "keys" / "wrong"
            write_new(wrong, Fernet.generate_key())
            with self.assertRaises(InvalidToken):
                restore(output, wrong, recovered)
            self.assertFalse(recovered.exists())
            restore(output, key, recovered)
            with self.assertRaises(FileExistsError):
                restore(output, key, db)
            for path, count in ((db, 1), (recovered, 0)):
                with closing(sqlite3.connect(path)) as con:
                    self.assertEqual(
                        con.execute("SELECT count(*) FROM sessions").fetchone()[0],
                        count,
                    )
                    self.assertEqual(
                        con.execute("SELECT name FROM users").fetchone()[0],
                        "Test Parent",
                    )
