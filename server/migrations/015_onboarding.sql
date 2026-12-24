ALTER TABLE users ADD COLUMN invite_only INTEGER NOT NULL DEFAULT 0;
CREATE TABLE relationships (
    family TEXT NOT NULL,
    user TEXT NOT NULL,
    child TEXT NOT NULL REFERENCES children ON DELETE CASCADE,
    label TEXT NOT NULL,
    revision TEXT NOT NULL,
    PRIMARY KEY (user, child),
    FOREIGN KEY (family, user) REFERENCES members(family, user) ON DELETE CASCADE
);
