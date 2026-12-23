-- A cleared note retains a revision to reject stale first saves.
CREATE TABLE handovers (
    child TEXT PRIMARY KEY REFERENCES children ON DELETE CASCADE,
    author TEXT REFERENCES users ON DELETE SET NULL,
    body TEXT NOT NULL,
    updated TEXT NOT NULL,
    revision TEXT NOT NULL
);
