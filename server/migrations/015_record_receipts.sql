-- Retain the receipt after record deletion so a delayed retry cannot recreate it.
CREATE TABLE record_receipts (
    actor TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    child TEXT NOT NULL REFERENCES children ON DELETE CASCADE,
    token TEXT NOT NULL,
    fingerprint TEXT NOT NULL,
    record TEXT REFERENCES records ON DELETE SET NULL,
    PRIMARY KEY (actor, child, token)
);
CREATE INDEX receipt_record ON record_receipts(record);
