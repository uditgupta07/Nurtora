-- Independent counters distinguish repeated writes, including A -> B -> A.
ALTER TABLE subscriptions ADD COLUMN edit_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE messages ADD COLUMN edit_version INTEGER NOT NULL DEFAULT 0;
