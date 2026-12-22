-- Absent rows and NULL readers preserve standard daily care access.
CREATE TABLE note_sharing (
    record TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
    readers TEXT CHECK(readers IS NULL OR (json_valid(readers) AND json_type(readers)='array')),
    version INTEGER NOT NULL DEFAULT 1
);
