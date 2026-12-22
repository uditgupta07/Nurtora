-- Existing snapshots retain their revision until the first edit after upgrade.
ALTER TABLE children ADD COLUMN edit_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE records ADD COLUMN edit_version INTEGER NOT NULL DEFAULT 0;
